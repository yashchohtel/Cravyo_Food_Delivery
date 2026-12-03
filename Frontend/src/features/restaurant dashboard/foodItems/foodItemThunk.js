import { createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../../api/axios.js";

// Create food item
export const createFoodItem = createAsyncThunk("foodItem/createFoodItem", async (formData, { rejectWithValue }) => {

    try {

        const { data } = await api.post("/api/foodItem/createFoodItem", formData);

        return data;

    } catch (error) {

        return rejectWithValue(error.response?.data?.message || "Food item creation failed");
    }

});

// Get all food items
export const getAllFoodItems = createAsyncThunk("foodItem/getAllFoodItems", async (_, { rejectWithValue }) => {

    try {

        const { data } = await api.get("/api/foodItem/getAllFoodItems");

        return data;

    } catch (error) {

        return rejectWithValue(
            error.response?.data?.message ||
            "Food items fetch failed"
        );
    }
});

export const getFoodItemById = createAsyncThunk("foodItem/getFoodItemById", async (id, { rejectWithValue }) => {
    try {
        const { data } = await api.get(`/api/foodItem/getFoodItem/${id}`);
        return data.foodItem;
    } catch (error) {
        return rejectWithValue(error.response?.data?.message || "Food item fetch failed");
    }
});

// Add or update the logged-in user's review for one food item.
export const addFoodItemReview = createAsyncThunk("foodItem/addFoodItemReview", async ({ id, rating, comment }, { rejectWithValue }) => {
    try {
        const { data } = await api.post(`/api/foodItem/addReview/${id}`, { rating, comment });
        return data;
    } catch (error) {
        return rejectWithValue(error.response?.data?.message || "Food review could not be submitted");
    }
});

// update food item
export const updateFoodItem = createAsyncThunk("foodItem/updateFoodItem", async ({ id, formData }, { rejectWithValue }) => {

    try {

        const { data } = await api.put(`/api/foodItem/updateFoodItem/${id}`, formData);

        return data;

    } catch (error) {

        return rejectWithValue(
            error.response?.data?.message ||
            "Food item update failed"
        );
    }

});

// delete food item
export const deleteFoodItem = createAsyncThunk("foodItem/deleteFoodItem", async (id, { rejectWithValue }) => {

    try {

        const { data } = await api.delete(`/api/foodItem/deleteFoodItem/${id}`)

        return data;

    } catch (error) {

        return rejectWithValue(
            error.response?.data?.message ||
            "Failed to delete food itme"
        );
    }

});

// Get popular food near you
export const getPopularFoodNearYou = createAsyncThunk("foodItem/getPopularFoodNearYou", async (params, { rejectWithValue }) => {

    try {

        const { city, foodPreference = "all", category } = typeof params === "string"
            ? { city: params }
            : params;

        const categoryQuery = category ? `&category=${encodeURIComponent(category)}` : "";
        const { data } = await api.get(`/api/foodItem/getPopularFoodNearYou?city=${encodeURIComponent(city)}&foodPreference=${foodPreference}${categoryQuery}`);

        return data;

    } catch (error) {

        return rejectWithValue(
            error.response?.data?.message ||
            "Popular food fetch failed"
        );
    }

});

// Fetch one page of high-rated dishes for the vertical Home feed.
export const getTopRatedFoodNearYou = createAsyncThunk("foodItem/getTopRatedFoodNearYou", async (params, { rejectWithValue }) => {

    try {
        const { city, foodPreference = "all", category, page = 1, limit = 6 } = params;
        const query = new URLSearchParams({
            city,
            foodPreference,
            page: String(page),
            limit: String(limit)
        });
        if (category) query.set("category", category);

        const { data } = await api.get(`/api/foodItem/getTopRatedFoodNearYou?${query.toString()}`);
        return data;
    } catch (error) {
        return rejectWithValue(error.response?.data?.message || "Top-rated food fetch failed");
    }

});
