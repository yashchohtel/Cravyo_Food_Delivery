import Notification from "../../models/notification.model.js";

// Save first, then send the same notification to the recipient's authenticated socket room.
export const createAndEmitNotification = async ({ io, recipientId, type, title, message, orderId }) => {

    try {

        const notification = await Notification.create({
            recipient: recipientId,
            type,
            title,
            message,
            order: orderId
        });

        const payload = {
            _id: notification._id,
            type: notification.type,
            title: notification.title,
            message: notification.message,
            order: notification.order,
            readAt: notification.readAt,
            createdAt: notification.createdAt
        };

        const recipientRoom = `user:${recipientId}`;
        const connectedRecipients = io?.sockets.adapter.rooms.get(recipientRoom)?.size || 0;
        console.info(`Emitting ${type} notification to ${recipientRoom} (${connectedRecipients} connected)`);
        io?.to(recipientRoom).emit("notification:new", payload);
        return notification;

    } catch (error) {

        // A notification failure must not undo an order or payment that was already saved.
        console.error("Could not create order notification:", error.message);
        return null;

    }
    
};
