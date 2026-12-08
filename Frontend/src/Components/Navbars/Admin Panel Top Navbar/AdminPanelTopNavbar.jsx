import { Link, useLocation } from 'react-router-dom';
import './AdminPanelTopNavbar.css'
import { useSelector } from 'react-redux';
import { FiUser } from "react-icons/fi";
import { LuBike, LuHouse, LuStore, LuUserRound } from "react-icons/lu";
import { useEffect, useRef, useState } from 'react';
import NotificationBell from '../../Notifications/NotificationBell.jsx';

const AdminPanelTopNavbar = () => {

    // initilize user location
    const location = useLocation();

    // Get auth state from Redux store
    const { user } = useSelector((state) => state.auth);

    // state to set profile image error
    const [isProfileImageError, setIsProfileImageError] = useState(false);
    const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
    const accountMenuRef = useRef(null);

    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (!accountMenuRef.current?.contains(event.target)) {
                setIsAccountMenuOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") setIsAccountMenuOpen(false);
        };

        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    const accountLinks = [
        { label: "Customer Home", description: "Browse Cravyo", to: "/home", icon: LuHouse },
        { label: "My Profile", description: "View your account", to: "/profile", icon: LuUserRound },
        ...(user?.roles?.includes("restaurantOwner") ? [
            { label: "Restaurant Dashboard", description: "Manage your restaurant", to: "/restaurant/admin-panel", icon: LuStore }
        ] : []),
        ...(user?.roles?.includes("deliveryBoy") ? [
            { label: "Delivery Dashboard", description: "Manage your deliveries", to: "/delivery-boy", icon: LuBike }
        ] : [])
    ];

    // lookup object for page names 
    const pageNames = {
        
        // Admin panel
        "/admin": "Dashboard",
        "/admin/banners": "Promotion Banners",
        "/admin/food-categories": "Food Categories",

        // Restaurant owner panel
        "/restaurant/admin-panel": "Dashboard",
        "/restaurant/admin-panel/my-restaurant": "My Restaurant",
        "/restaurant/admin-panel/food-items": "Food Items",
        "/restaurant/admin-panel/orders": "Orders",
        "/restaurant/admin-panel/earnings": "Earnings",
        
    };

    // get current page name
    const currentPage = pageNames[location.pathname] || "Admin";

    return (

        <>
            <nav className="admin-navbar container">

                {/* Left */}
                <div className="navbar-left">

                    <div className="navbar-logo">
                        <img src="/logosmall.png" alt="Cravyo" />
                    </div>

                    <div className="navbar-page">
                        <h2>{currentPage}</h2>
                    </div>

                </div>

                {/* Right */}
                <div className="navbar-right" ref={accountMenuRef}>

                    {/* Restaurant owners receive incoming order notifications in this dashboard. */}
                    {user?.roles?.includes("restaurantOwner") && <NotificationBell />}

                    {/* Admin Profile */}
                    <button
                        className="admin-options-btn"
                        type="button"
                        aria-label="Open account menu"
                        aria-haspopup="menu"
                        aria-expanded={isAccountMenuOpen}
                        aria-controls="admin-account-menu"
                        onClick={() => setIsAccountMenuOpen((open) => !open)}
                    >

                        {/* Profile */}
                        <div className="icon-btn">

                            {user?.profileImage && !isProfileImageError ? (
                                <img
                                    src={user.profileImage}
                                    alt={user.fullName}
                                    className="profile-image"
                                    onError={() => setIsProfileImageError(true)}
                                />
                            )
                                : (<FiUser />)
                            }

                        </div>

                        {/* Admin Info */}
                        <div className="admin-info">

                            <span className="admin-name">
                                {user?.fullName || "Admin"}
                            </span>

                            <span className="more-options-text">
                                More Options
                            </span>

                        </div>

                    </button>

                    {isAccountMenuOpen && (
                        <div className="admin-account-menu" id="admin-account-menu" role="menu">
                            <div className="admin-account-menu-heading">
                                <strong>{user?.fullName || "Admin"}</strong>
                                <span>{user?.email || "Account options"}</span>
                            </div>
                            {accountLinks.map(({ label, description, to, icon: Icon }) => (
                                <Link
                                    key={to}
                                    className="admin-account-menu-link"
                                    to={to}
                                    role="menuitem"
                                    onClick={() => setIsAccountMenuOpen(false)}
                                >
                                    <span className="admin-account-menu-icon"><Icon aria-hidden="true" /></span>
                                    <span className="admin-account-menu-copy">
                                        <strong>{label}</strong>
                                        <small>{description}</small>
                                    </span>
                                </Link>
                            ))}
                        </div>
                    )}

                </div>

            </nav>
        </>

    )

}

export default AdminPanelTopNavbar;
