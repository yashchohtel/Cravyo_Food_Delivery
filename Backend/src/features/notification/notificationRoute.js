import express from "express";
import { isUserAuth } from "../../middleware/auth.js";
import catchAsyncError from "../../middleware/catchAsyncError.js";
import {
    getMyNotifications,
    markAllNotificationsRead,
    markNotificationRead
} from "./notificationController.js";

const notificationRouter = express.Router();

// Require login for every notification inbox action.
notificationRouter.use(isUserAuth);
notificationRouter.get("/", catchAsyncError(getMyNotifications));
notificationRouter.patch("/read-all", catchAsyncError(markAllNotificationsRead));
notificationRouter.patch("/:id/read", catchAsyncError(markNotificationRead));

export default notificationRouter;
