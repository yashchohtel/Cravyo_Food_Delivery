import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiBell, FiCheck, FiX } from "react-icons/fi";
import toast from "react-hot-toast";
import api from "../../api/axios";
import { socket } from "../../socketClient";
import "./NotificationBell.css";

const formatTime = (value) => new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
});

// Show persisted notifications and append new private Socket.IO events in real time.
const NotificationBell = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const panelRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        let isMounted = true;

        // Refresh after reconnect so inbox events sent while offline are not missed.
        const loadNotifications = () => api.get("/api/notifications")
            .then(({ data }) => {
                if (!isMounted) return;
                setNotifications(data.notifications || []);
                setUnreadCount(data.unreadCount || 0);
            })
            .catch((error) => console.error("Could not load notifications:", error.message));
        loadNotifications();

        const handleSocketConnect = () => loadNotifications();

        // Add live notifications to the inbox and refresh the unread badge immediately.
        const handleNewNotification = (notification) => {
            setNotifications((current) => [
                notification,
                ...current.filter((item) => item._id !== notification._id)
            ].slice(0, 50));
            if (!notification.readAt) setUnreadCount((count) => count + 1);
            toast(notification.title, { icon: "🔔" });
        };

        socket.on("notification:new", handleNewNotification);
        socket.on("connect", handleSocketConnect);
        return () => {
            isMounted = false;
            socket.off("notification:new", handleNewNotification);
            socket.off("connect", handleSocketConnect);
        };
    }, []);

    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (!panelRef.current?.contains(event.target)) setIsOpen(false);
        };
        const handleEscape = (event) => {
            if (event.key === "Escape") setIsOpen(false);
        };
        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    // Mark one inbox item read, then open the page that can act on it.
    const openNotification = async (notification) => {
        if (!notification.readAt) {
            try {
                await api.patch(`/api/notifications/${notification._id}/read`);
                setNotifications((current) => current.map((item) =>
                    item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item
                ));
                setUnreadCount((count) => Math.max(0, count - 1));
            } catch (error) {
                toast.error(error.response?.data?.message || "Could not update notification");
            }
        }

        setIsOpen(false);
        if (["new_order", "restaurant_order_status"].includes(notification.type)) {
            navigate("/restaurant/admin-panel/orders");
        } else if (notification.order) {
            navigate(`/order/${notification.order}`);
        }
    };

    // Mark the current user's full inbox as read without changing other recipients' notifications.
    const markAllRead = async () => {
        try {
            await api.patch("/api/notifications/read-all");
            setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
            setUnreadCount(0);
        } catch (error) {
            toast.error(error.response?.data?.message || "Could not update notifications");
        }
    };

    return (
        <div className="notification-bell" ref={panelRef}>
            <button
                className="notification-bell__button"
                type="button"
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
                aria-expanded={isOpen}
                onClick={() => setIsOpen((open) => !open)}
            >
                <FiBell aria-hidden="true" />
                {unreadCount > 0 && <span className="notification-bell__badge">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </button>

            {isOpen && (
                <section className="notification-panel" aria-label="Notifications">
                    <header className="notification-panel__header">
                        <div><h2>Notifications</h2><span>{unreadCount} unread</span></div>
                        <div className="notification-panel__actions">
                            {unreadCount > 0 && <button type="button" onClick={markAllRead}><FiCheck /> Mark all read</button>}
                            <button className="notification-panel__close" type="button" aria-label="Close notifications" onClick={() => setIsOpen(false)}><FiX /></button>
                        </div>
                    </header>
                    <div className="notification-panel__list">
                        {notifications.length ? notifications.map((notification) => (
                            <button
                                className={`notification-item${notification.readAt ? " is-read" : ""}`}
                                key={notification._id}
                                type="button"
                                onClick={() => openNotification(notification)}
                            >
                                <span className="notification-item__dot" aria-hidden="true" />
                                <span className="notification-item__content">
                                    <strong>{notification.title}</strong>
                                    <span>{notification.message}</span>
                                    <time dateTime={notification.createdAt}>{formatTime(notification.createdAt)}</time>
                                </span>
                            </button>
                        )) : <p className="notification-panel__empty">No notifications yet.</p>}
                    </div>
                </section>
            )}
        </div>
    );
};

export default NotificationBell;
