import Order from "../../models/order.modal.js";

// Send the latest customer-visible order snapshot after a saved order or assignment change.
export const emitOrderUpdated = async (io, orderId) => {
    const order = await Order.findById(orderId)
        .populate("user", "fullName email mobileNumber")
        .populate("restaurant.restaurantId", "name image owner address.latitude address.longitude")
        .populate({
            path: "deliveryAssignment",
            populate: {
                path: "assignedTo",
                select: "fullName mobileNumber profileImage location"
            }
        });

    if (!order) return null;

    const orderSnapshot = order.toObject();
    const roomIds = new Set([
        order.user?._id?.toString() || order.user?.toString(),
        order.restaurant?.restaurantId?.owner?.toString(),
        order.deliveryAssignment?.assignedTo?._id?.toString() || order.deliveryAssignment?.assignedTo?.toString()
    ].filter(Boolean));

    for (const userId of roomIds) {
        io?.to(`user:${userId}`).emit("order:updated", orderSnapshot);
    }

    return orderSnapshot;
};
