import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

// Authenticate each socket from the same HTTP-only login cookie used by API requests.
const registerSocketHandlers = (io) => {

    io.use(async (socket, next) => {
        try {
            const token = socket.request.cookies?.token;
            if (!token) return next(new Error("Authentication required"));

            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decoded.id).select("_id");
            if (!user) return next(new Error("User not found"));

            socket.data.userId = user._id.toString();
            next();
        } catch {
            next(new Error("Invalid or expired login session"));
        }
    });

    io.on("connection", async (socket) => {

        // Keep each connection inside its owner's private room for targeted notifications.
        const userRoom = `user:${socket.data.userId}`;
        await socket.join(userRoom);
        console.log(`Socket.IO client connected: ${socket.id} joined ${userRoom}`);

        // Log why a connection ended; clients cannot select their own notification room.
        socket.on("disconnect", (reason) => {
            console.log(`Socket.IO client disconnected: ${reason}`);
        });
        
    });

};

export default registerSocketHandlers;
