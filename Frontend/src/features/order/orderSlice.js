import { createSlice } from "@reduxjs/toolkit";
import { createOrder, getMyOrders, getRestaurantOrders, updateOrderStatus, verifyOrderPayment } from "./orderThunk";

// Include assignment timestamps because pickup changes can leave the parent order timestamp unchanged.
const getOrderFreshness = (order) => Math.max(
    Date.parse(order?.updatedAt || "") || 0,
    Date.parse(order?.deliveryAssignment?.updatedAt || "") || 0
);

const initialState = {
    order: null,
    orders: [],
    restaurantOrders: [],
    loading: false,
    paymentVerificationLoading: false,
    ordersLoading: false,
    restaurantOrdersLoading: false,
    updateOrderStatusLoading: false,
    errorMessage: null,
    successMessage: null
};

const orderSlice = createSlice({

    name: "order",

    initialState,

    reducers: {

        clearOrderMessages: (state) => {
            state.errorMessage = null;
            state.successMessage = null;
        },

        clearOrder: (state) => {
            state.order = null;
        },

        // Replace cached order data when the customer's authenticated socket receives an update.
        receiveLiveOrder: (state, action) => {
            const liveOrder = action.payload;
            if (!liveOrder?._id) return;

            const orderIndex = state.orders.findIndex((order) => String(order._id) === String(liveOrder._id));
            if (orderIndex === -1) state.orders.unshift(liveOrder);
            else state.orders[orderIndex] = liveOrder;

            if (String(state.order?._id) === String(liveOrder._id)) {
                state.order = liveOrder;
            }
        }

    },

    extraReducers: (builder) => {

        builder

            /* ----------- CREATE ORDER ↓ */

            .addCase(createOrder.pending, (state) => {
                state.loading = true;
                state.errorMessage = null;
                state.successMessage = null;
            })
            .addCase(createOrder.fulfilled, (state, action) => {
                state.loading = false;
                state.order = action.payload.order;
                if (action.payload.order.paymentMethod !== "ONLINE") {
                    state.orders.unshift(action.payload.order);
                }
                state.successMessage = action.payload.message;
            })
            .addCase(createOrder.rejected, (state, action) => {
                state.loading = false;
                state.errorMessage = action.payload;
            })

            .addCase(verifyOrderPayment.pending, (state) => {
                state.paymentVerificationLoading = true;
                state.errorMessage = null;
            })
            .addCase(verifyOrderPayment.fulfilled, (state, action) => {
                state.paymentVerificationLoading = false;
                state.order = action.payload.order;
                state.orders = [
                    action.payload.order,
                    ...state.orders.filter((order) => order._id !== action.payload.order._id)
                ];
                state.successMessage = action.payload.message;
            })
            .addCase(verifyOrderPayment.rejected, (state, action) => {
                state.paymentVerificationLoading = false;
                state.errorMessage = action.payload;
            })

            /* ----------- GET MY ORDER ↓ */
            .addCase(getMyOrders.pending, (state) => {
                state.ordersLoading = true;
                state.errorMessage = null;
            })
            .addCase(getMyOrders.fulfilled, (state, action) => {
                state.ordersLoading = false;
                const fetchedOrders = action.payload.orders || [];
                state.orders = fetchedOrders.map((fetchedOrder) => {
                    const cachedOrder = state.orders.find((order) => String(order._id) === String(fetchedOrder._id));
                    return cachedOrder && getOrderFreshness(cachedOrder) > getOrderFreshness(fetchedOrder)
                        ? cachedOrder
                        : fetchedOrder;
                });
            })
            .addCase(getMyOrders.rejected, (state, action) => {
                state.ordersLoading = false;
                state.errorMessage = action.payload;
            })

            /* ----------- GET RESTAURANT ORDER ↓ */
            .addCase(getRestaurantOrders.pending, (state) => {
                state.restaurantOrdersLoading = true;
                state.errorMessage = null;
            })
            .addCase(getRestaurantOrders.fulfilled, (state, action) => {
                state.restaurantOrdersLoading = false;
                state.restaurantOrders = action.payload.orders;
            })
            .addCase(getRestaurantOrders.rejected, (state, action) => {
                state.restaurantOrdersLoading = false;
                state.errorMessage = action.payload;
            })

            /* ----------- UPDATE ORDER STATUS ↓ */
            .addCase(updateOrderStatus.pending, (state) => {
                state.updateOrderStatusLoading = true;
                state.errorMessage = null;
            })
            .addCase(updateOrderStatus.fulfilled, (state, action) => {
                state.updateOrderStatusLoading = false;

                const updatedOrder = action.payload.order;

                state.restaurantOrders = state.restaurantOrders.map((order) =>
                    order._id === updatedOrder._id
                        ? updatedOrder
                        : order
                );
            })
            .addCase(updateOrderStatus.rejected, (state, action) => {
                state.updateOrderStatusLoading = false;
                state.errorMessage = action.payload;
            })

    },

});

export const {
    clearOrderMessages,
    clearOrder,
    receiveLiveOrder
} = orderSlice.actions;

export default orderSlice.reducer;
