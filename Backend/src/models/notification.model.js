import mongoose from "mongoose";

// Store notifications so recipients can still see them after reconnecting or refreshing.
const notificationSchema = new mongoose.Schema({
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    type: {
        type: String,
        enum: ["new_order", "order_status", "delivery_assigned", "restaurant_order_status"],
        required: true
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    order: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Order",
        required: true
    },
    readAt: { type: Date, default: null }
}, { timestamps: true });

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
