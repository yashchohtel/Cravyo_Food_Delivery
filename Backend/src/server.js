// Importing required modules
import express from "express"; // Express framework for building APIs
import dotenv from "dotenv"; // Import dotenv for environment variables
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser"; // Import cookie-parser middleware
import cors from "cors"; // Middleware to enable CORS (Cross-Origin Resource Sharing)
import connectDB from "./config/dataBase.js"; // Import the function to connect to MongoDB
import errorMiddleware from "./middleware/error.js"; // Import errorMIddleware
import authRouter from "./features/auth/authRoutes.js"; // import auth router
import platformActionRouter from "./features/platform/platformActionRoutes.js"; // import platform action router
import shopRouter from "./features/shop/shopRoutes.js";
import foodItemRouter from "./features/foodItem/foodItemRoutes.js";
import orderRouter from "./features/order/orderRoute.js";
import userRouter from "./features/user/userRoutes.js";
import deliveryAssignmentRouter from "./features/delivery Assignment/deliveryAssignmentRoute.js";

// -------------------- CONFIGURATION -------------------- //

// Load this Backend folder's .env regardless of the shell's current directory.
dotenv.config({
    path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env"),
    override: process.env.NODE_ENV !== "production"
});

// Initialize the Express app
const app = express();

// -------------------- MIDDLEWARES -------------------- //

// Enable JSON parsing for request bodies
app.use(express.json());
app.set('query parser', 'extended');

// Enable CORS to allow frontend to communicate with backend
app.use(cors({
    // Allow requests from this origin
    origin: [
        "http://localhost:5173",
        "http://10.74.227.238:5173",
        "https://mycravo.netlify.app/"
    ],
    credentials: true, // Allow cookies to be sent with requests
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"], // Allowed HTTP methods
}));

// Enable cookie parsing for incoming requests
app.use(cookieParser());

// -------------------- CONNECT TO MONGODB -------------------- //

connectDB() // Call the function to connect to MongoDB

// -------------------- ROUTES -------------------- //

// authentication routes `/api/auth` - Use authRouter for handling auth-related routes
app.use("/api/auth", authRouter);

// user routes `/api/user` - Use userRouter for handling user-related routes
app.use("/api/user", userRouter);

// platform action routes `/api/platformAction` - use platformActionRouter for handling platform-related routes
app.use("/api/platformAction", platformActionRouter);

// shop routes `/api/shop` - Use shopRouter for handling shop-related routes
app.use("/api/shop", shopRouter);

// food item routes `/api/foodItem` - Use foodItemRouter for handling food item-related routes
app.use("/api/foodItem", foodItemRouter);

// order Router `/api/order` - Use orderRouter for handling order related routes
app.use("/api/order", orderRouter);

// Delivery Assignment Router `/api/deliveryAssignment` - Use deliveryAssignmentRouter for handling delivery assignment related routes
app.use("/api/deliveryAssignment", deliveryAssignmentRouter);

// -------------------- ERROR MIDDLEWARES -------------------- //

app.use(errorMiddleware); // Use error middleware

// -------------------- SERVER -------------------- //

// Port number for the server to listen on 
const PORT = process.env.PORT || 4000;

// Start the server and listen for requests
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
