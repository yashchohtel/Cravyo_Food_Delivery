import Notification from "../../models/notification.model.js";
import ErrorHandler from "../../utils/errorHandler.js";

// Return the logged-in recipient's recent notifications and unread total.
export const getMyNotifications = async (req, res) => {
    
    const [notifications, unreadCount] = await Promise.all([
        Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(50),
        Notification.countDocuments({ recipient: req.user._id, readAt: null })
    ]);

    return res.status(200).json({ success: true, notifications, unreadCount });
};

// Mark one notification read only when it belongs to the current user.
export const markNotificationRead = async (req, res, next) => {
    const notification = await Notification.findOneAndUpdate(
        { _id: req.params.id, recipient: req.user._id, readAt: null },
        { $set: { readAt: new Date() } },
        { new: true }
    );

    if (!notification) {
        const existing = await Notification.exists({ _id: req.params.id, recipient: req.user._id });
        if (!existing) return next(new ErrorHandler("Notification not found", 404));
        return res.status(200).json({ success: true, message: "Notification already read" });
    }

    return res.status(200).json({ success: true, notification });
};

// Mark only this user's unread notifications as read.
export const markAllNotificationsRead = async (req, res) => {
    await Notification.updateMany(
        { recipient: req.user._id, readAt: null },
        { $set: { readAt: new Date() } }
    );

    return res.status(200).json({ success: true, message: "Notifications marked as read" });
};
