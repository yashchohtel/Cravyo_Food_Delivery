import { FiArrowLeft, FiCheck, FiCheckCircle, FiClock, FiMapPin, FiPackage, FiPhoneCall, FiTruck, FiUser, FiXCircle } from "react-icons/fi";
import "./OrderDetails.css";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { getMyOrders } from "../../features/order/orderThunk";
import DeliveryTrackingMap from "../../Components/Ui/Delivery Tracking Map/DeliveryTrackingMap";

const OrderDetails = () => {

    const [failedDeliveryBoyImage, setFailedDeliveryBoyImage] = useState("");

    const navigate = useNavigate();
    const { state } = useLocation();
    const { orderId } = useParams();

    const dispatch = useDispatch();

    const { orders, ordersLoading } = useSelector(
        (state) => state.order
    );

    // Fetch latest orders when Order Details page opens
    useEffect(() => {
        dispatch(getMyOrders());
    }, [dispatch, orderId]);

    // Find the latest order from Redux
    const order = orders.find(
        (item) => item._id === orderId
    ) || state?.order;

    if (!order && ordersLoading) {
        return <p>Loading order details...</p>;
    }

    if (!order) {
        return <p>Order not found.</p>;
    }

    console.log(order);

    const isCancelled = order.status === "cancelled";
    const isDelivered = order.status === "delivered";

    // Keep the customer-facing delivery stage in sync with pickup confirmation.
    const isOutForDelivery = !isCancelled && !isDelivered && Boolean(order.deliveryAssignment?.orderPicked);
    const deliveryBoy = order.deliveryAssignment?.assignedTo;
    const customerLocation = order.deliveryAddress;
    const restaurantLocation = order.restaurant?.restaurantId?.address;
    const deliveryBoyCoordinates = deliveryBoy?.location?.coordinates;
    const deliveryBoyLocation = Array.isArray(deliveryBoyCoordinates) &&
        Number.isFinite(deliveryBoyCoordinates[0]) &&
        Number.isFinite(deliveryBoyCoordinates[1]) &&
        !(deliveryBoyCoordinates[0] === 0 && deliveryBoyCoordinates[1] === 0)
        ? {
            longitude: deliveryBoyCoordinates[0],
            latitude: deliveryBoyCoordinates[1]
        }
        : null;
    const showDeliveryBoyImage = Boolean(deliveryBoy?.profileImage) && failedDeliveryBoyImage !== deliveryBoy.profileImage;

    const displayStatus = isOutForDelivery ? "out_for_delivery" : order.status === "out_for_delivery" ? "preparing" : order.status;

    const statuses = [
        {
            value: "pending",
            label: "Pending",
            icon: <FiClock />
        },
        {
            value: "confirmed",
            label: "Confirmed",
            icon: <FiCheck />
        },
        {
            value: "preparing",
            label: "Preparing",
            icon: <FiPackage />
        },
        {
            value: "out_for_delivery",
            label: "Out for Delivery",
            icon: <FiTruck />
        },
        {
            value: "delivered",
            label: "Delivered",
            icon: <FiCheckCircle />
        }
    ];

    const selectedIndex = statuses.findIndex(
        (status) => status.value === displayStatus
    );

    const isStepCompleted = (index) => {

        if (isCancelled) {
            return false;
        }

        if (isDelivered) {
            return true;
        }

        return index < selectedIndex;
    };

    const getStatusContent = () => {

        if (isCancelled) {
            return {
                title: "Order Cancelled",
                description: "This order has been cancelled.",
                icon: <FiXCircle />
            };
        }

        if (isDelivered) {
            return {
                title: "Delivered Successfully",
                description: "Your order has been delivered.",
                icon: <FiCheckCircle />
            };
        }

        const content = {
            pending: {
                title: "Order placed",
                description: "Your order has been placed successfully.",
                icon: <FiClock />
            },

            confirmed: {
                title: "Order confirmed",
                description: "The restaurant has confirmed your order.",
                icon: <FiCheck />
            },

            preparing: {
                title: "Food is being prepared",
                description: "Your order is being prepared by the restaurant.",
                icon: <FiPackage />
            },

            out_for_delivery: {
                title: "Out for Delivery",
                description: "Your order is on the way.",
                icon: <FiTruck />
            }
        };

        return content[displayStatus];
    };

    const statusContent = getStatusContent();

    const getStatusBannerClass = () => {

        if (isCancelled) {
            return "order-details-status-cancelled";
        }

        if (isDelivered) {
            return "order-details-status-delivered";
        }

        return "order-details-status-active";
    };

    return (

        <main className="order-details-page container">

            {/* Header */}
            <header className="order-details-header">

                <button
                    type="button"
                    className="order-details-back-button"
                    onClick={() => navigate(-1)}
                >
                    <FiArrowLeft />
                </button>

                <h1>Order Details</h1>

            </header>

            {/* Restaurant */}
            <section className="order-details-restaurant">

                <div className="order-details-restaurant-image">
                    <img
                        src={order.restaurant?.restaurantId?.image}
                        alt={order.restaurant?.restaurantName}
                    />
                </div>

                <div className="order-details-restaurant-info">

                    <h2>
                        {order.restaurant?.restaurantName}
                    </h2>

                    <p>
                        {order.deliveryAddress?.area},{" "}
                        {order.deliveryAddress?.city}
                    </p>

                </div>

                <button
                    type="button"
                    className="order-details-rate-button"
                >
                    Rate
                </button>

            </section>

            {/* Status Banner */}
            {!isOutForDelivery && (

                <section className={`order-details-status-banner ${getStatusBannerClass()}`}>

                    <div className="order-details-status-icon">
                        {statusContent?.icon}
                    </div>

                    <div>
                        <h3>{statusContent?.title}</h3>
                        <p>{statusContent?.description}</p>
                        <span>
                            {new Date(order.createdAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric"
                            })}
                            {" • "}
                            {new Date(order.createdAt).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit"
                            })}
                        </span>
                    </div>

                </section>

            )}

            {/* Keep the placeholder condition separate from the status banner. */}
            {isOutForDelivery && (

                <section className="order-details-map-placeholder" aria-label="Delivery tracking map placeholder">

                    <DeliveryTrackingMap
                        customerLocation={customerLocation}
                        restaurantLocation={restaurantLocation}
                        deliveryBoyLocation={deliveryBoyLocation}
                    />

                </section>
            )}

            {/* Progress */}
            {!isCancelled && (
                <section className="order-details-progress">

                    {statuses.map((status, index) => {

                        const completed = isStepCompleted(index);

                        const current =
                            !isDelivered &&
                            status.value === displayStatus;

                        return (
                            <div
                                className="order-details-progress-step"
                                key={status.value}
                            >

                                <div
                                    className={`
                                        order-details-progress-circle
                                        ${completed ? "completed" : ""}
                                        ${current ? "current" : ""}
                                    `}
                                >
                                    {completed
                                        ? <FiCheck />
                                        : status.icon}
                                </div>

                                <span>{status.label}</span>

                                {index < statuses.length - 1 && (
                                    <div
                                        className={`
                                            order-details-progress-line
                                            ${completed ? "completed" : ""}
                                        `}
                                    />
                                )}

                            </div>
                        );
                    })}

                </section>
            )}

            {/* delivery boy */}
            {!isCancelled && !isDelivered && deliveryBoy && (
                <section className="order-details-delivery-hero">
                    {showDeliveryBoyImage ? (
                        <img
                            className="order-details-delivery-hero-image"
                            src={deliveryBoy.profileImage}
                            alt={deliveryBoy.fullName || "Delivery partner"}
                            onError={() => setFailedDeliveryBoyImage(deliveryBoy.profileImage)}
                        />
                    ) : (
                        <div className="order-details-delivery-hero-avatar" aria-hidden="true">
                            <FiUser />
                        </div>
                    )}

                    <div className="order-details-delivery-hero-info">
                        <span>Your Delivery Hero</span>
                        <strong>{deliveryBoy.fullName || "Delivery partner"}</strong>
                    </div>

                    {deliveryBoy.mobileNumber ? (
                        <a
                            className="order-details-delivery-hero-call"
                            href={`tel:${deliveryBoy.mobileNumber}`}
                            aria-label={`Call delivery partner ${deliveryBoy.fullName || ""}`}
                        >
                            <FiPhoneCall />
                        </a>
                    ) : (
                        <span className="order-details-delivery-hero-call unavailable" aria-label="Phone number unavailable">
                            <FiPhoneCall />
                        </span>
                    )}
                </section>
            )}

            {/* Preparing Information */}
            {!isDelivered && !isCancelled && displayStatus !== "out_for_delivery" && (

                <section className="order-details-info-banner">

                    <div className="order-details-info-icon">
                        <FiPackage />
                    </div>

                    <div>

                        <strong>
                            {displayStatus === "preparing"
                                ? "The restaurant is preparing your food"
                                : "Your order is being processed"}
                        </strong>

                        <p>
                            {displayStatus === "preparing"
                                ? "Your delicious food is being prepared with care."
                                : "We'll update you when your order moves to the next step."}
                        </p>

                    </div>

                </section>
            )}

            {/* Order Items */}
            <section className="order-details-card">

                <div className="order-details-section-title">

                    <h2>
                        Order Items ({order.items?.length || 0})
                    </h2>

                </div>

                <div className="order-details-items">

                    {order.items?.map((item) => (

                        <div
                            className="order-details-item"
                            key={item._id}
                        >

                            <div className="order-details-item-image">

                                <img
                                    src={item.image}
                                    alt={item.name}
                                />

                            </div>

                            <div className="order-details-item-info">

                                <h3>{item.name}</h3>

                                <p>× {item.quantity}</p>

                            </div>

                            <strong>
                                ₹{item.price * item.quantity}
                            </strong>

                        </div>

                    ))}

                </div>

            </section>

            {/* Payment Summary */}
            <section className="order-details-card">

                <h2>Payment Summary</h2>

                <div className="order-details-price-row">
                    <span>Item Total</span>
                    <span>₹{order.pricing?.itemTotal}</span>
                </div>

                <div className="order-details-price-row">
                    <span>Delivery Fee</span>
                    <span>₹{order.pricing?.deliveryFee}</span>
                </div>

                <div className="order-details-price-row">
                    <span>Taxes</span>
                    <span>₹{order.pricing?.taxes}</span>
                </div>

                <div className="order-details-total-row">
                    <strong>Total Paid</strong>
                    <strong>₹{order.pricing?.totalAmount}</strong>
                </div>

            </section>

            {/* Payment Method */}
            <section className="order-details-info-card">

                <div className="order-details-info-card-icon payment">
                    💳
                </div>

                <div>
                    <strong>Payment Method</strong>
                    <p>{order.paymentMethod}</p>

                    <span>
                        {order.paymentMethod === "COD"
                            ? "Cash on Delivery"
                            : "Online Payment"}
                    </span>
                </div>

            </section>

            {/* Delivery Address */}
            <section className="order-details-info-card">

                <div className="order-details-info-card-icon address">
                    <FiMapPin />
                </div>

                <div>

                    <strong>Delivery Address</strong>

                    <p>
                        {order.deliveryAddress?.houseNumber},{" "}
                        {order.deliveryAddress?.area}
                    </p>

                    <span>
                        {order.deliveryAddress?.city},{" "}
                        MP {order.deliveryAddress?.pincode}
                    </span>

                </div>

            </section>

            {/* Cancelled Help */}
            {isCancelled && (

                <section className="order-details-help">

                    <div className="order-details-help-icon">
                        <FiXCircle />
                    </div>

                    <div>
                        <strong>Need Help?</strong>
                        <p>
                            Contact our support team for any queries.
                        </p>
                    </div>

                    <span>›</span>

                </section>

            )}

        </main>
    );
};

export default OrderDetails;
