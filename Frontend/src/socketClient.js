import { io } from "socket.io-client";

// Reuse the backend URL configured for the app's API requests.
const socketUrl = import.meta.env.VITE_BACKEND_URL?.replace(/\/+$/, "");

// Export one shared client and let App.jsx control when it connects.
export const socket = io(socketUrl, {
    autoConnect: false,
    withCredentials: true
});
