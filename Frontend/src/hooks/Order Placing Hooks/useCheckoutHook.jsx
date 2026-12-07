import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { createOrder, verifyOrderPayment } from "../../features/order/orderThunk";
import { clearCart } from "../../features/cart/cartSlice";
import { clearOrder } from "../../features/order/orderSlice";
import toast from "react-hot-toast";

const loadRazorpayCheckout = () => new Promise((resolve, reject) => {
    if (window.Razorpay) {
        resolve();
        return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => window.Razorpay ? resolve() : reject(new Error("Razorpay Checkout could not be loaded"));
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout. Check your internet connection and retry."));
    document.body.appendChild(script);
});

const loadRazorpayLogo = async () => {
    const logoUrl = new URL("/logosmall.png", window.location.origin).href;

    try {
        const response = await fetch(logoUrl);
        if (!response.ok) return logoUrl;

        const logoBlob = await response.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : logoUrl);
            reader.onerror = () => resolve(logoUrl);
            reader.readAsDataURL(logoBlob);
        });
    } catch {
        return logoUrl;
    }
};

const readPendingPaymentVerification = () => {
    try {
        return JSON.parse(sessionStorage.getItem("pendingRazorpayVerification") || "null");
    } catch {
        return null;
    }
};

const useCheckoutHook = () => {

    const dispatch = useDispatch();
    const navigate = useNavigate();

    // get cart data from 
    const { restaurant, items } = useSelector((state) => state.cart);

    /* STATES ------------------------------------------- */

    // Add address modal
    const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);

    // Address form data
    const [addressForm, setAddressForm] = useState({
        latitude: null,
        longitude: null,

        houseNumber: "",
        area: "",
        city: "",
        pincode: ""
    });

    useEffect(() => {
        const savedData = JSON.parse(localStorage.getItem("userSavedData")) || [];

        if (savedData.length > 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setAddressForm(savedData[savedData.length - 1]);
        }

    }, []);

    // Keep a successful Checkout response so verification can be retried without charging again.
    const [pendingPaymentVerification, setPendingPaymentVerification] = useState(readPendingPaymentVerification);
    const [isCheckoutProcessing, setIsCheckoutProcessing] = useState(false);
    const checkoutLock = useRef(false);

    // payment method
    const [paymentMethod, setPaymentMethod] = useState(() => pendingPaymentVerification ? "ONLINE" : "COD");

    /* FUNCTIONS ------------------------------------------- */

    // Open address modal
    const openAddressModal = () => {
        setIsAddressModalOpen(true);
    };

    // Close address modal
    const closeAddressModal = () => {
        setIsAddressModalOpen(false);
    };

    // Handle address inputs
    const handleAddressChange = (e) => {

        const { name, value } = e.target;

        setAddressForm((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    // Handle map location
    const handleMapLocation = useCallback((lat, lng) => {

        setAddressForm((prev) => {

            // same location hai to state update mat karo
            if (
                prev.latitude === lat &&
                prev.longitude === lng
            ) {
                return prev;
            }

            return {
                ...prev,
                latitude: lat,
                longitude: lng
            };
        });

    }, []);

    // Save address
    const handleSaveAddress = () => {

        // Check all address fields
        if (
            addressForm.latitude === null ||
            addressForm.longitude === null ||
            !addressForm.houseNumber.trim() ||
            !addressForm.area.trim() ||
            !addressForm.city.trim() ||
            !addressForm.pincode.trim()
        ) {
            return;
        }

        // get saved data from local storage
        let savedAddresses = JSON.parse(localStorage.getItem("userSavedData")) || [];

        // push new address
        savedAddresses.push(addressForm);

        // keep only latest 5 addresses
        if (savedAddresses.length > 5) {
            savedAddresses = savedAddresses.slice(-5);
        }

        // save to local storage
        localStorage.setItem(
            "userSavedData",
            JSON.stringify(savedAddresses)
        );

        // close modal
        closeAddressModal();
    };

    const finishCheckoutProcessing = () => {
        checkoutLock.current = false;
        setIsCheckoutProcessing(false);
    };

    const finishSuccessfulOrder = () => {
        sessionStorage.removeItem("pendingRazorpayVerification");
        setPendingPaymentVerification(null);
        sessionStorage.setItem("orderJustPlaced", "true");
        dispatch(clearCart());
        toast.success("Order placed successfully");
        navigate("/order-success");
    };

    const discardPendingTestPayment = () => {
        if (!import.meta.env.DEV || !pendingPaymentVerification) return;

        const confirmation = window.prompt(
            "This clears only the saved retry data in this browser. It does not cancel or refund a payment. Use only for Razorpay Test Mode. Type TEST to continue."
        );
        if (confirmation !== "TEST") return;

        sessionStorage.removeItem("pendingRazorpayVerification");
        setPendingPaymentVerification(null);
        setPaymentMethod("ONLINE");
        toast("Saved test attempt cleared. You can start a fresh test payment.");
    };

    // Place a COD order or start and verify an online payment.
    const placeOrder = async () => {

        // A payment already completed in Checkout: retry only the server verification.
        if (pendingPaymentVerification) {
            if (checkoutLock.current) return;
            checkoutLock.current = true;
            setIsCheckoutProcessing(true);
            try {
                await dispatch(verifyOrderPayment(pendingPaymentVerification)).unwrap();
                finishSuccessfulOrder();
            } catch (error) {
                toast.error(typeof error === "string" ? error : "Payment confirmation failed. Please retry.");
            } finally {
                finishCheckoutProcessing();
            }
            return;
        }

        // Check restaurant
        if (!restaurant) {
            toast.error("Restaurant is missing");
            return;
        }

        // Check cart
        if (!items || items.length === 0) {
            toast.error("Cart is empty");
            return;
        }

        // Check address
        if (
            !addressForm ||
            addressForm.latitude === null ||
            addressForm.longitude === null ||
            !addressForm.houseNumber ||
            !addressForm.area ||
            !addressForm.city ||
            !addressForm.pincode
        ) {
            toast.error("Please add your delivery address");
            return;
        }

        // Check payment method
        if (!paymentMethod) {
            toast.error("Please select payment method");
            return;
        }

        if (checkoutLock.current) return;
        checkoutLock.current = true;
        setIsCheckoutProcessing(true);

        let checkoutOpened = false;

        try {
            // Load Checkout first so a script/network error does not create an unused backend order.
            if (paymentMethod === "ONLINE") await loadRazorpayCheckout();

            const orderData = {
                restaurant: {
                    restaurantId: restaurant.id
                },

                items: items.map((item) => ({
                    foodId: item.foodId,
                    quantity: item.quantity
                })),

                deliveryAddress: {
                    latitude: addressForm.latitude,
                    longitude: addressForm.longitude,
                    houseNumber: addressForm.houseNumber,
                    area: addressForm.area,
                    city: addressForm.city,
                    pincode: addressForm.pincode
                },

                paymentMethod
            };

            const created = await dispatch(createOrder(orderData)).unwrap();

            if (paymentMethod === "COD") {
                finishSuccessfulOrder();
                return;
            }

            if (!created.razorpay?.keyId || !created.razorpay?.orderId || !created.order?._id) {
                throw new Error("Razorpay order details were missing. Please retry.");
            }

            let paymentResponseReceived = false;
            let paymentFailureHandled = false;
            const checkoutLogo = await loadRazorpayLogo();
            const checkout = new window.Razorpay({
                key: created.razorpay.keyId,
                amount: created.razorpay.amount,
                currency: created.razorpay.currency,
                name: "Cravyo",
                image: checkoutLogo,
                description: `Order from ${restaurant.name || "Cravyo restaurant"}`,
                order_id: created.razorpay.orderId,
                handler: async (response) => {
                    paymentResponseReceived = true;
                    const verificationData = {
                        orderId: created.order._id,
                        razorpay_order_id: response.razorpay_order_id,
                        razorpay_payment_id: response.razorpay_payment_id,
                        razorpay_signature: response.razorpay_signature
                    };

                    sessionStorage.setItem("pendingRazorpayVerification", JSON.stringify(verificationData));
                    setPendingPaymentVerification(verificationData);

                    try {
                        await dispatch(verifyOrderPayment(verificationData)).unwrap();
                        finishSuccessfulOrder();
                    } catch (error) {
                        dispatch(clearOrder());
                        toast.error(`${typeof error === "string" ? error : "Payment confirmation failed"}. Tap “Retry Payment Verification” to retry without paying again.`);
                    } finally {
                        finishCheckoutProcessing();
                    }
                },
                modal: {
                    ondismiss: () => {
                        if (paymentResponseReceived) return;
                        dispatch(clearOrder());
                        if (!paymentFailureHandled) toast("Payment cancelled. Your cart is unchanged.");
                        finishCheckoutProcessing();
                    }
                },
                theme: { color: "#ff5a1f" }
            });

            checkout.on("payment.failed", (response) => {
                paymentFailureHandled = true;
                toast.error(response.error?.description || "Payment failed. Your cart is unchanged.");
            });

            checkout.open();
            checkoutOpened = true;
        } catch (error) {
            toast.error(typeof error === "string" ? error : error.message || "Could not start checkout. Please retry.");
        } finally {
            if (!checkoutOpened) finishCheckoutProcessing();
        }
    };

    return {
        // modal
        isAddressModalOpen,
        openAddressModal,
        closeAddressModal,

        // address
        addressForm,
        handleAddressChange,
        handleMapLocation,
        handleSaveAddress,

        // payment method
        paymentMethod,
        setPaymentMethod,
        pendingPaymentVerification,
        isCheckoutProcessing,
        discardPendingTestPayment,

        // place order
        placeOrder
    };

};


export default useCheckoutHook;
