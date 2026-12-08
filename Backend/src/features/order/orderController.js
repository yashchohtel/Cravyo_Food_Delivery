import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import FoodItem from "../../models/food.item.model.js";
import Order from "../../models/order.modal.js";
import Shop from "../../models/shop.model.js";
import ErrorHandler from "../../utils/errorHandler.js";
import { createDeliveryAssignment } from "../../utils/utilityFunctions.js";
import { createAndEmitNotification } from "../notification/notificationService.js";
import { emitOrderUpdated } from "./orderSocketService.js";

// get razarpay client id and secret
const getRazorpayClient = () => {

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
        throw new Error("Razorpay credentials are not configured");
    }

    return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

// increment food order counts for cod
const incrementFoodOrderCounts = async (items) => {
    for (const item of items) {
        await FoodItem.findByIdAndUpdate(item.foodId, { $inc: { totalOrders: item.quantity } });
    }
};

// Create Order
export const createOrder = async (req, res, next) => {

    const { restaurant, items, deliveryAddress, paymentMethod } = req.body;

    // Check restaurant
    if (!restaurant?.restaurantId) {
        return next(new ErrorHandler("Restaurant is required", 400));
    }

    // Check items
    if (!items || items.length === 0) {
        return next(new ErrorHandler("Order items are required", 400));
    }

    // Check delivery address
    if (
        deliveryAddress?.latitude === undefined ||
        deliveryAddress?.longitude === undefined ||
        !deliveryAddress?.houseNumber ||
        !deliveryAddress?.area ||
        !deliveryAddress?.city ||
        !deliveryAddress?.pincode
    ) {
        return next(new ErrorHandler("Complete delivery address is required", 400));
    }

    // Check payment method
    if (!["COD", "ONLINE"].includes(paymentMethod)) {
        return next(new ErrorHandler("Choose a valid payment method", 400));
    }

    let razorpay;
    if (paymentMethod === "ONLINE") {
        try {
            razorpay = getRazorpayClient();
        } catch {
            return next(new ErrorHandler("Online payment is not configured yet", 503));
        }
    }

    // Find restaurant
    const shop = await Shop.findById(restaurant.restaurantId);

    if (!shop) {
        return next(new ErrorHandler("Restaurant not found", 404));
    }

    // Prepare order items
    const orderItems = [];
    let itemTotal = 0;

    for (const item of items) {

        // Check food item and quantity
        if (!item.foodId || !item.quantity || item.quantity < 1) {
            return next(new ErrorHandler("Valid food item and quantity are required", 400));
        }

        // Find food item
        const foodItem = await FoodItem.findById(item.foodId);

        if (!foodItem) {
            return next(new ErrorHandler("Food item not found", 404));
        }

        // Check food belongs to restaurant
        if (foodItem.shop.toString() !== shop._id.toString()) {
            return next(new ErrorHandler("Food item does not belong to this restaurant", 400));
        }

        // Check food availability
        if (!foodItem.isAvailable) {
            return next(new ErrorHandler(`${foodItem.name} is not available`, 400));
        }

        // Calculate item total
        itemTotal += foodItem.price * item.quantity;

        // Add verified food details
        orderItems.push({
            foodId: foodItem._id,
            name: foodItem.name,
            image: foodItem.image,
            price: foodItem.price,
            quantity: item.quantity,
            isVeg: foodItem.isVeg
        });
    }

    // Calculate delivery fee
    const deliveryFee = itemTotal <= 150 ? 30 : 0;

    // Calculate taxes
    const taxes = Math.round(itemTotal * 0.05);

    // Calculate final amount
    const totalAmount = itemTotal + deliveryFee + taxes;

    // Create order
    const order = await Order.create({

        user: req.user._id,

        restaurant: {
            restaurantId: shop._id,
            restaurantName: shop.name
        },

        items: orderItems,

        deliveryAddress: {
            latitude: deliveryAddress.latitude,
            longitude: deliveryAddress.longitude,
            houseNumber: deliveryAddress.houseNumber,
            area: deliveryAddress.area,
            city: deliveryAddress.city,
            pincode: deliveryAddress.pincode
        },

        pricing: {
            itemTotal,
            deliveryFee,
            taxes,
            totalAmount
        },

        paymentMethod,
        paymentStatus: paymentMethod === "ONLINE" ? "pending" : "not_required",

        status: "pending"
    });

    let razorpayOrder = null;

    if (paymentMethod === "ONLINE") {
        try {
            razorpayOrder = await razorpay.orders.create({
                amount: Math.round(totalAmount * 100),
                currency: "INR",
                receipt: order._id.toString(),
                notes: {
                    localOrderId: order._id.toString(),
                    userId: req.user._id.toString()
                }
            });
            order.razorpayOrderId = razorpayOrder.id;
            await order.save();
        } catch {
            await Order.deleteOne({ _id: order._id, user: req.user._id, paymentStatus: "pending" });
            return next(new ErrorHandler("Could not start online payment. Please try again.", 502));
        }
    }

    await order.populate({
        path: "restaurant.restaurantId",
        select: "name image owner",
        populate: {
            path: "owner",
            select: "fullName email mobileNumber"
        }
    });

    // Count COD orders now; online orders are counted only after payment is confirmed.
    if (paymentMethod === "COD") await incrementFoodOrderCounts(orderItems);

    // Tell the restaurant owner about confirmed COD orders; online orders wait for payment verification.
    if (paymentMethod === "COD" && shop.owner) {
        // Send the saved order snapshot so the restaurant's order list updates with its notification.
        await emitOrderUpdated(req.app.get("io"), order._id);
        await createAndEmitNotification({
            io: req.app.get("io"),
            recipientId: shop.owner,
            type: "new_order",
            title: "New order received",
            message: `Order #${order._id.toString().slice(-6)} is waiting for your confirmation.`,
            orderId: order._id
        });
    }

    res.status(201).json({
        success: true,
        message: paymentMethod === "ONLINE" ? "Payment order created" : "Order placed successfully",
        order,
        ...(razorpayOrder ? {
            razorpay: {
                keyId: process.env.RAZORPAY_KEY_ID,
                orderId: razorpayOrder.id,
                amount: razorpayOrder.amount,
                currency: razorpayOrder.currency
            }
        } : {})
    });

};

// Verify Razorpay Checkout response and confirm the local order only after capture.
export const verifyOrderPayment = async (req, res, next) => {

    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return next(new ErrorHandler("Payment verification details are incomplete", 400));
    }

    const order = await Order.findOne({ _id: orderId, user: req.user._id });

    if (!order) return next(new ErrorHandler("Order not found", 404));
    if (order.paymentMethod !== "ONLINE" || !order.razorpayOrderId) {
        return next(new ErrorHandler("This order is not an online payment order", 400));
    }

    if (order.paymentStatus === "paid") {

        if (order.razorpayPaymentId === razorpay_payment_id && order.razorpayOrderId === razorpay_order_id) {
            return res.status(200).json({ success: true, message: "Payment already verified", order });
        }

        return next(new ErrorHandler("This order has already been paid", 409));

    }

    if (order.paymentStatus !== "pending" || order.razorpayOrderId !== razorpay_order_id) {
        return next(new ErrorHandler("Payment does not match this order", 400));
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keySecret) return next(new ErrorHandler("Online payment is not configured yet", 503));

    const expectedSignature = createHmac("sha256", keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest();
    const receivedSignature = /^[a-f\d]{64}$/i.test(razorpay_signature)
        ? Buffer.from(razorpay_signature, "hex")
        : Buffer.alloc(0);

    if (receivedSignature.length !== expectedSignature.length || !timingSafeEqual(receivedSignature, expectedSignature)) {
        return next(new ErrorHandler("Payment signature verification failed", 400));
    }

    let razorpay;
    let payment;
    try {
        razorpay = getRazorpayClient();
        payment = await razorpay.payments.fetch(razorpay_payment_id);

        const expectedAmount = Math.round(order.pricing.totalAmount * 100);
        if (
            payment.order_id !== order.razorpayOrderId ||
            payment.amount !== expectedAmount ||
            payment.currency !== "INR"
        ) {
            return next(new ErrorHandler("Payment details do not match this order", 400));
        }

        if (payment.status === "authorized") {
            await razorpay.payments.capture(
                razorpay_payment_id,
                expectedAmount,
                "INR"
            );
            payment = await razorpay.payments.fetch(razorpay_payment_id);
        }
    } catch {
        return next(new ErrorHandler("Could not verify payment with Razorpay. Please retry.", 502));
    }

    if (payment.status !== "captured") {
        return next(new ErrorHandler("Payment has not been captured", 409));
    }

    const paidOrder = await Order.findOneAndUpdate(
        { _id: order._id, user: req.user._id, paymentStatus: "pending", razorpayOrderId: razorpay_order_id },
        { $set: { paymentStatus: "paid", razorpayPaymentId: razorpay_payment_id } },
        { new: true }
    );

    if (!paidOrder) {
        const latestOrder = await Order.findOne({ _id: order._id, user: req.user._id });
        if (latestOrder?.paymentStatus === "paid" && latestOrder.razorpayPaymentId === razorpay_payment_id) {
            return res.status(200).json({ success: true, message: "Payment already verified", order: latestOrder });
        }
        return next(new ErrorHandler("Could not confirm this payment. Please retry.", 409));
    }

    await incrementFoodOrderCounts(paidOrder.items);

    // Make the newly paid order appear in the restaurant's open orders screen immediately.
    await emitOrderUpdated(req.app.get("io"), paidOrder._id);

    // Notify the restaurant only after Razorpay capture and local payment confirmation succeed.
    const paidRestaurant = await Shop.findById(paidOrder.restaurant.restaurantId).select("owner");
    if (paidRestaurant?.owner) {
        await createAndEmitNotification({
            io: req.app.get("io"),
            recipientId: paidRestaurant.owner,
            type: "new_order",
            title: "New paid order received",
            message: `Order #${paidOrder._id.toString().slice(-6)} is ready for confirmation.`,
            orderId: paidOrder._id
        });
    }

    return res.status(200).json({
        success: true,
        message: "Payment verified and order confirmed",
        order: paidOrder
    });

};

// Get logged-in user's orders
export const getMyOrders = async (req, res, next) => {

    // Fetch orders for the logged-in user
    const orders = await Order.find({ user: req.user._id })
        .populate({
            path: "restaurant.restaurantId",
            select: "name image owner address.latitude address.longitude",
            populate: {
                path: "owner",
                select: "fullName email mobileNumber"
            }
        })
        .populate({
            path: "deliveryAssignment",
            populate: {
                path: "assignedTo",
                select: "fullName mobileNumber profileImage location"
            }
        })
        .sort({ createdAt: -1 });

    // Return the orders
    return res.status(200).json({
        success: true,
        message: "Orders fetched successfully",
        orders
    });

};

// Get restaurant owner's orders
export const getRestaurantOrders = async (req, res, next) => {

    const restaurant = await Shop.findOne({ owner: req.user._id }).select("_id");

    if (!restaurant) {
        return next(new ErrorHandler("Restaurant not found", 404));
    }

    const orders = await Order.find({
        "restaurant.restaurantId": restaurant._id
    })
        .populate("user", "fullName email mobileNumber")
        .sort({ createdAt: -1 });

    return res.status(200).json({
        success: true,
        message: "Restaurant orders fetched successfully",
        orders
    });

};

// Update restaurant order status
export const updateOrderStatus = async (req, res, next) => {

    // Extract the new status from the request body
    const { status } = req.body;

    // Define allowed statuses for validation
    const allowedStatuses = [
        "pending",
        "confirmed",
        "preparing",
        "out_for_delivery",
        "delivered",
        "cancelled"
    ];

    // Validate the provided status
    if (!allowedStatuses.includes(status)) {
        return next(new ErrorHandler("Invalid order status", 400));
    }

    // Find the restaurant owned by the logged-in user
    const restaurant = await Shop.findOne({
        owner: req.user._id
    }).select("_id address.latitude address.longitude");

    // If the restaurant is not found, return an error
    if (!restaurant) {
        return next(new ErrorHandler("Restaurant not found", 404));
    }

    // Find the order by ID and ensure it belongs to the restaurant
    const order = await Order.findOne({
        _id: req.params.id,
        "restaurant.restaurantId": restaurant._id
    });

    // If the order is not found, return an error
    if (!order) {
        return next(new ErrorHandler("Order not found", 404));
    }

    const previousStatus = order.status;

    // Update the order status
    order.status = status;

    // Create delivery assignment when order goes out for delivery
    if (status === "out_for_delivery" && !order.deliveryAssignment) {

        // create delivery assignment utility funciton
        await createDeliveryAssignment(order, restaurant, req.app.get("io"));

    }

    // Populate the user details for the order
    await order.populate("user", "fullName email mobileNumber");

    // Save the updated order to the database
    await order.save();

    // Send the populated latest order to the customer's open order-details page.
    await emitOrderUpdated(req.app.get("io"), order._id);

    // Notify the customer only after a real status change is saved successfully.
    if (previousStatus !== status) {
        const statusLabels = {
            pending: "pending",
            confirmed: "confirmed",
            preparing: "being prepared",
            out_for_delivery: "out for delivery",
            delivered: "delivered",
            cancelled: "cancelled"
        };
        await createAndEmitNotification({
            io: req.app.get("io"),
            recipientId: order.user._id || order.user,
            type: "order_status",
            title: "Order status updated",
            message: `Your order #${order._id.toString().slice(-6)} is ${statusLabels[status]}.`,
            orderId: order._id
        });
    }

    // Return the updated order details in the response
    return res.status(200).json({
        success: true,
        message: "Order status updated successfully",
        order
    });

};
