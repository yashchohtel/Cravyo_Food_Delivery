import Order from "../../models/order.modal.js";

// Send the latest customer-visible order snapshot after a saved order or assignment change.
export const emitOrderUpdated = async (io, orderId) => {
    const order = await Order.findById(orderId)
        .populate("restaurant.restaurantId", "name image address.latitude address.longitude")
        .populate({
            path: "deliveryAssignment",
            populate: {
                path: "assignedTo",
                select: "fullName mobileNumber profileImage location"
            }
        });

    if (!order) return null;

    const orderSnapshot = order.toObject();
    io?.to(`user:${order.user}`).emit("order:updated", orderSnapshot);
    return orderSnapshot;
};
