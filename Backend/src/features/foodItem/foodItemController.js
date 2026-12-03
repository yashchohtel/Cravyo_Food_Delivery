import FoodItem from "../../models/food.item.model.js";
import Shop from "../../models/shop.model.js";
import ErrorHandler from "../../utils/errorHandler.js";
import { deleteFromCloudinary, uploadBufferToCloudinary } from "../../utils/uploadImage.js";

// Create Food Item
export const createFoodItem = async (req, res, next) => {

    // Find shop
    const shop = await Shop.findById(req.body.shop);

    if (!shop) {
        return next(new ErrorHandler("Shop not found", 404));
    }

    if (shop.owner.toString() !== req.user._id.toString()) {
        return next(new ErrorHandler("You are not authorized to add food item to this shop", 403));
    }

    // Check food item image
    if (!req.file) {
        return next(new ErrorHandler("Food item image is required", 400));
    }

    let image = null;

    try {

        // Upload food item image to Cloudinary
        image = await uploadBufferToCloudinary(req.file.buffer, "cravyo/food-items");

        // Create food item
        const foodItem = await FoodItem.create({
            name: req.body.name,
            image: image.secure_url,
            imagePublicId: image.public_id,
            description: req.body.description,
            price: Number(req.body.price),
            category: req.body.category,
            isVeg: req.body.isVeg,
            isAvailable: req.body.isAvailable,
            preparationTime: Number(req.body.preparationTime),
            discount: Number(req.body.discount),
            shop: shop._id
        });

        // Add food item to shop
        shop.foodItems.push(foodItem._id);

        await shop.save();

        res.status(201).json({
            success: true,
            message: "Food item created successfully",
            foodItem,
        });

    } catch (error) {

        // Delete uploaded image if food item creation fails
        if (image?.public_id) {
            await deleteFromCloudinary(image.public_id);
        }

        return next(error);
    }

};

// Get Single Food Item
export const getFoodItem = async (req, res, next) => {

    // Find food item
    const foodItem = await FoodItem.findById(req.params.id).populate("shop", "name");

    if (!foodItem) {
        return next(new ErrorHandler("Food item not found", 404));
    }

    res.status(200).json({
        success: true,
        message: "Food item fetched successfully",
        foodItem,
    });

};

// Get All Food Items
export const getAllFoodItems = async (req, res, next) => {

    // Find all food items
    const foodItems = await FoodItem.find().populate("shop", "name address.city");

    res.status(200).json({
        success: true,
        message: "Food items fetched successfully",
        foodItems,
    });

};

// Update Food Item
export const updateFoodItem = async (req, res, next) => {

    // Find food item
    const foodItem = await FoodItem.findById(req.params.id);

    if (!foodItem) {
        return next(new ErrorHandler("Food item not found", 404));
    }

    // Find shop
    const shop = await Shop.findById(foodItem.shop);

    if (!shop) {
        return next(new ErrorHandler("Shop not found", 404));
    }

    // Check shop ownership
    if (shop.owner.toString() !== req.user._id.toString()) {
        return next(new ErrorHandler("You are not authorized to update this food item", 403));
    }

    // Update name
    if (req.body.name !== undefined) {
        foodItem.name = req.body.name;
    }

    // Update description
    if (req.body.description !== undefined) {
        foodItem.description = req.body.description;
    }

    // Update price
    if (req.body.price !== undefined) {

        const price = Number(req.body.price);

        if (price < 0) {
            return next(new ErrorHandler("Price cannot be negative", 400));
        }

        foodItem.price = price;
    }

    // Update category
    if (req.body.category !== undefined) {
        foodItem.category = req.body.category;
    }

    // Update vegetarian status
    if (req.body.isVeg !== undefined) {
        foodItem.isVeg = req.body.isVeg;
    }

    // Update availability
    if (req.body.isAvailable !== undefined) {
        foodItem.isAvailable = req.body.isAvailable;
    }

    // Update preparation time
    if (req.body.preparationTime !== undefined) {

        const preparationTime = Number(req.body.preparationTime);

        if (preparationTime < 0) {
            return next(new ErrorHandler("Preparation time cannot be negative", 400));
        }

        foodItem.preparationTime = preparationTime;
    }

    // Update discount
    if (req.body.discount !== undefined) {

        const discount = Number(req.body.discount);

        if (discount < 0 || discount > 100) {
            return next(new ErrorHandler("Discount must be between 0 and 100 percent", 400));
        }

        foodItem.discount = discount;
    }

    // Replace image
    let oldPublicId = null;

    if (req.file) {

        const newImage = await uploadBufferToCloudinary(
            req.file.buffer,
            "cravyo/food-items"
        );

        oldPublicId = foodItem.imagePublicId;

        foodItem.image = newImage.secure_url;
        foodItem.imagePublicId = newImage.public_id;
    }

    await foodItem.save();

    // Delete old image only after successful save
    if (req.file && oldPublicId) {
        await deleteFromCloudinary(oldPublicId);
    }

    res.status(200).json({
        success: true,
        message: "Food item updated successfully",
        foodItem
    });
};

// Delete Food Item
export const deleteFoodItem = async (req, res, next) => {

    // Find food item
    const foodItem = await FoodItem.findById(req.params.id);

    if (!foodItem) {
        return next(new ErrorHandler("Food item not found", 404));
    }

    // Find shop
    const shop = await Shop.findById(foodItem.shop);

    if (!shop) {
        return next(new ErrorHandler("Shop not found", 404));
    }

    // Check shop ownership
    if (shop.owner.toString() !== req.user._id.toString()) {
        return next(new ErrorHandler("You are not authorized to delete this food item", 403));
    }

    // Delete food item image from Cloudinary
    if (foodItem.imagePublicId) {
        await deleteFromCloudinary(foodItem.imagePublicId);
    }

    // Delete food item
    await FoodItem.findByIdAndDelete(req.params.id);

    // Remove food item from shop
    await Shop.findByIdAndUpdate(
        foodItem.shop,
        {
            $pull: {
                foodItems: foodItem._id
            }
        }
    );

    res.status(200).json({
        success: true,
        message: "Food item deleted successfully"
    });

};

// Add Food Item Review
export const addFoodItemReview = async (req, res, next) => {

    const foodItem = await FoodItem.findById(req.params.id);

    if (!foodItem) {
        return next(new ErrorHandler("Food item not found", 404));
    }

    if (!req.body.rating) {
        return next(new ErrorHandler("Rating is required", 400));
    }

    const rating = Number(req.body.rating);

    if (rating < 1 || rating > 5) {
        return next(new ErrorHandler("Rating must be between 1 and 5", 400));
    }

    const existingReview = foodItem.reviews.find(
        (review) => review.user.toString() === req.user._id.toString()
    );

    if (existingReview) {
        existingReview.rating = rating;
        existingReview.comment = req.body.comment || "";
    } else {
        foodItem.reviews.push({
            user: req.user._id,
            rating,
            comment: req.body.comment || ""
        });
    }

    const totalRating = foodItem.reviews.reduce((sum, review) => sum + review.rating, 0);

    foodItem.totalReviews = foodItem.reviews.length;
    foodItem.rating = totalRating / foodItem.totalReviews;

    await foodItem.save();

    res.status(201).json({
        success: true,
        message: "Review added successfully",
        foodItem
    });

};

// Get Food Item Reviews
export const getFoodItemReviews = async (req, res, next) => {

    const foodItem = await FoodItem.findById(req.params.id).populate("reviews.user", "name");

    if (!foodItem) {
        return next(new ErrorHandler("Food item not found", 404));
    }

    res.status(200).json({
        success: true,
        message: "Reviews fetched successfully",
        reviews: foodItem.reviews
    });

};

// Delete Food Item Review
export const deleteFoodItemReview = async (req, res, next) => {

    const foodItem = await FoodItem.findById(req.params.id);

    if (!foodItem) {
        return next(new ErrorHandler("Food item not found", 404));
    }

    const review = foodItem.reviews.id(req.params.reviewId);

    if (!review) {
        return next(new ErrorHandler("Review not found", 404));
    }

    if (review.user.toString() !== req.user._id.toString()) {
        return next(new ErrorHandler("You are not authorized to delete this review", 403));
    }

    review.deleteOne();

    const totalRating = foodItem.reviews.reduce((sum, review) => sum + review.rating, 0);

    foodItem.totalReviews = foodItem.reviews.length;
    foodItem.rating = foodItem.totalReviews > 0 ? totalRating / foodItem.totalReviews : 0;

    await foodItem.save();

    res.status(200).json({
        success: true,
        message: "Review deleted successfully"
    });

};

// Get Popular Food Near You
export const getPopularFoodNearYou = async (req, res, next) => {

    try {

        const { city, category } = req.query;
        const foodPreference = req.query.foodPreference === "veg" ? "veg" : "all";

        // Check user city
        if (!city) {
            return next(new ErrorHandler("User city is required", 400));
        }

        // Find restaurants from user's city
        const shopQuery = {
            "address.city": {
                $regex: `^${city}$`,
                $options: "i"
            }
        };

        if (foodPreference === "veg") {
            shopQuery.foodType = "pureVeg";
        }

        const shops = await Shop.find(shopQuery).select("_id");

        const shopIds = shops.map((shop) => shop._id);

        // Find available food items from those restaurants
        const foodQuery = {
            shop: { $in: shopIds },
            isAvailable: true
        };

        if (foodPreference === "veg") {
            foodQuery.isVeg = true;
        }

        if (typeof category === "string" && category.trim()) {
            const escapedCategory = category.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            foodQuery.category = { $regex: `^${escapedCategory}$`, $options: "i" };
        }

        const foodItems = await FoodItem.find(foodQuery)
            .populate("shop", "name image address deliveryTime")
            .sort({ rating: -1, totalReviews: -1 })
            .limit(10);

        res.status(200).json({
            success: true,
            message: "Popular food fetched successfully",
            foodItems
        });

    } catch (error) {

        return next(new ErrorHandler("Failed to fetch popular food", 500));

    }
};

// Get top-rated food near the user's city in pages for the Home feed.
export const getTopRatedFoodNearYou = async (req, res, next) => {

    try {

        const { city, category } = req.query;
        const foodPreference = req.query.foodPreference === "veg" ? "veg" : "all";
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const pageSize = Math.min(12, Math.max(1, Number.parseInt(req.query.limit, 10) || 6));

        if (!city) {
            return next(new ErrorHandler("User city is required", 400));
        }

        const shopQuery = {
            "address.city": { $regex: `^${city}$`, $options: "i" }
        };

        if (foodPreference === "veg") {
            shopQuery.foodType = "pureVeg";
        }

        const shops = await Shop.find(shopQuery).select("_id");
        const foodQuery = {
            shop: { $in: shops.map((shop) => shop._id) },
            isAvailable: true,
            rating: { $gte: 4 },
            totalReviews: { $gte: 1 }
        };

        if (foodPreference === "veg") {
            foodQuery.isVeg = true;
        }

        if (typeof category === "string" && category.trim()) {
            const escapedCategory = category.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            foodQuery.category = { $regex: `^${escapedCategory}$`, $options: "i" };
        }

        const [foodItems, totalCount] = await Promise.all([
            FoodItem.find(foodQuery)
                .populate("shop", "name image address deliveryTime")
                .sort({ rating: -1, totalReviews: -1, _id: 1 })
                .skip((page - 1) * pageSize)
                .limit(pageSize),
            FoodItem.countDocuments(foodQuery)
        ]);

        return res.status(200).json({
            success: true,
            message: "Top-rated food fetched successfully",
            foodItems,
            page,
            pageSize,
            totalCount,
            hasMore: page * pageSize < totalCount
        });

    } catch (error) {
        return next(new ErrorHandler("Failed to fetch top-rated food", 500));
    }
};
