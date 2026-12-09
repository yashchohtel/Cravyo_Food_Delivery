import { createSlice } from "@reduxjs/toolkit";
import { acceptDeliveryAssignment, cancelDeliveryOrder, getAvailableAssignments, getDeliveryAssignmentById, getMyDeliveryAssignments, markOrderDelivered, markOrderPickedUp } from "./deliveryAssignmentThunk";

const initialState = {
    assignments: [], // List of available delivery assignments
    assignmentsLoading: false, // Loading state while fetching available assignments
    assignmentsError: null,
    myAssignments: [], // Assignments accepted by this delivery boy
    myAssignmentsLoading: false,
    myAssignmentsError: null,
    acceptAssignmentLoading: false, // Loading state while accepting an assignment
    selectedAssignment: null, // Currently selected delivery assignment details
    assignmentDetailsLoading: false, // Loading state while fetching assignment details
    markOrderPickedUpLoading: false, // Loading state while marking order as picked up
    markOrderDeliveredLoading: false, // Loading state while marking order as delivered
    cancelDeliveryOrderLoading: false, // Loading state while cancelling a delivery order
    errorMessage: null, // Stores error messages from assignment-related API calls
    successMessage: null // Stores success messages from assignment-related API calls
};

const deliveryAssignmentSlice = createSlice({

    name: "deliveryAssignment",

    initialState,

    reducers: {

        // Clear delivery assignment messages
        clearDeliveryAssignmentMessages: (state) => {
            state.errorMessage = null;
            state.successMessage = null;
        },

        // Insert a newly broadcast assignment into this delivery boy's available list.
        receiveBroadcastAssignment: (state, action) => {
            const assignment = action.payload;
            if (!assignment?._id || state.assignments.some((item) => String(item._id) === String(assignment._id))) return;
            state.assignments.unshift(assignment);
        },

        // Remove a broadcast offer as soon as any delivery boy accepts it.
        removeBroadcastAssignment: (state, action) => {
            state.assignments = state.assignments.filter((item) => String(item._id) !== String(action.payload));
        },

        // Keep the delivery partner's own active map marker in sync with GPS updates.
        receiveLiveDeliveryLocation: (state, action) => {
            const { assignmentId, deliveryBoyLocation } = action.payload || {};
            if (!assignmentId || !deliveryBoyLocation) return;

            const updateLocation = (assignment) => {
                if (String(assignment?._id) !== String(assignmentId)) return;
                assignment.deliveryBoyLocation = deliveryBoyLocation;
            };

            updateLocation(state.selectedAssignment);
            state.myAssignments.forEach(updateLocation);
        },

        // Keep delivery state current when the customer or restaurant changes the order.
        receiveLiveDeliveryOrder: (state, action) => {
            const order = action.payload;
            if (!order?._id) return;
            const updateOrder = (assignment) => {
                if (String(assignment?.order?._id) === String(order._id)) assignment.order = order;
            };

            updateOrder(state.selectedAssignment);
            state.myAssignments.forEach(updateOrder);
        }

    },

    extraReducers: (builder) => {

        builder

            /* ----------- GET AVAILABLE ASSIGNMENTS ↓ */

            .addCase(getAvailableAssignments.pending, (state) => {
                state.assignmentsLoading = true;
                state.assignmentsError = null;
                state.errorMessage = null;
            })
            .addCase(getAvailableAssignments.fulfilled, (state, action) => {
                state.assignmentsLoading = false;
                state.assignments = action.payload.assignments || [];
                state.assignmentsError = null;
                state.successMessage = action.payload.message;
            })
            .addCase(getAvailableAssignments.rejected, (state, action) => {
                state.assignmentsLoading = false;
                state.assignmentsError = action.payload;
                state.errorMessage = action.payload;
            })

            /* ----------- GET OWNED DELIVERY ASSIGNMENTS ↓ */

            .addCase(getMyDeliveryAssignments.pending, (state) => {
                state.myAssignmentsLoading = true;
                state.myAssignmentsError = null;
            })
            .addCase(getMyDeliveryAssignments.fulfilled, (state, action) => {
                state.myAssignmentsLoading = false;
                state.myAssignments = action.payload.assignments || [];
                state.myAssignmentsError = null;
            })
            .addCase(getMyDeliveryAssignments.rejected, (state, action) => {
                state.myAssignmentsLoading = false;
                state.myAssignmentsError = action.payload;
            })

            /* ----------- ACCEPT DELIVERY ASSIGNMENT ↓ */

            .addCase(acceptDeliveryAssignment.pending, (state) => {
                state.acceptAssignmentLoading = true;
                state.errorMessage = null;
                state.successMessage = null;
            })
            .addCase(acceptDeliveryAssignment.fulfilled, (state, action) => {

                state.acceptAssignmentLoading = false;

                // Remove the accepted assignment from available assignments
                state.assignments = state.assignments.filter(
                    (assignment) => assignment._id !== action.payload.assignment._id
                );

                // Update selected assignment details
                state.selectedAssignment = action.payload.assignment;
                state.myAssignments = [
                    action.payload.assignment,
                    ...state.myAssignments.filter((item) => String(item._id) !== String(action.payload.assignment._id))
                ];

                state.successMessage = action.payload.message;

            })
            .addCase(acceptDeliveryAssignment.rejected, (state, action) => {
                state.acceptAssignmentLoading = false;
                state.errorMessage = action.payload;
            })

            /* ----------- GET DELIVERY ASSIGNMENT DETAILS */

            .addCase(getDeliveryAssignmentById.pending, (state) => {
                state.assignmentDetailsLoading = true;
                state.selectedAssignment = null;
                state.successMessage = null;
                state.errorMessage = null;
            })
            .addCase(getDeliveryAssignmentById.fulfilled, (state, action) => {
                state.assignmentDetailsLoading = false;
                state.selectedAssignment = action.payload.assignment;
            })
            .addCase(getDeliveryAssignmentById.rejected, (state, action) => {
                state.assignmentDetailsLoading = false;
                state.errorMessage = action.payload;
            })

            /* ----------- MARK ORDER AS PICKED UP ↓ */

            .addCase(markOrderPickedUp.pending, (state) => {
                state.markOrderPickedUpLoading = true;
                state.errorMessage = null;
                state.successMessage = null;
            })
            .addCase(markOrderPickedUp.fulfilled, (state, action) => {
                state.markOrderPickedUpLoading = false;
                state.selectedAssignment = action.payload.assignment;
                state.myAssignments = state.myAssignments.map((assignment) =>
                    String(assignment._id) === String(action.payload.assignment._id)
                        ? action.payload.assignment
                        : assignment
                );
                state.successMessage = action.payload.message;
            })
            .addCase(markOrderPickedUp.rejected, (state, action) => {
                state.markOrderPickedUpLoading = false;
                state.errorMessage = action.payload;
            })

            /* ----------- MARK ORDER AS DELIVERED ↓ */

            .addCase(markOrderDelivered.pending, (state) => {
                state.markOrderDeliveredLoading = true;
                state.errorMessage = null;
                state.successMessage = null;
            })
            .addCase(markOrderDelivered.fulfilled, (state, action) => {
                state.markOrderDeliveredLoading = false;
                state.selectedAssignment = action.payload.assignment;
                state.myAssignments = state.myAssignments.map((assignment) =>
                    String(assignment._id) === String(action.payload.assignment._id)
                        ? action.payload.assignment
                        : assignment
                );
                state.successMessage = action.payload.message;
            })
            .addCase(markOrderDelivered.rejected, (state, action) => {
                state.markOrderDeliveredLoading = false;
                state.errorMessage = action.payload;
            })

            /* ----------- CANCEL DELIVERY ORDER ↓ */

            .addCase(cancelDeliveryOrder.pending, (state) => {
                state.cancelDeliveryOrderLoading = true;
                state.errorMessage = null;
                state.successMessage = null;
            })
            .addCase(cancelDeliveryOrder.fulfilled, (state, action) => {
                state.cancelDeliveryOrderLoading = false;
                state.selectedAssignment = action.payload.assignment;
                state.myAssignments = state.myAssignments.map((assignment) =>
                    String(assignment._id) === String(action.payload.assignment._id)
                        ? action.payload.assignment
                        : assignment
                );
                state.successMessage = action.payload.message;
            })
            .addCase(cancelDeliveryOrder.rejected, (state, action) => {
                state.cancelDeliveryOrderLoading = false;
                state.errorMessage = action.payload;
            })

    }

});

export const {
    clearDeliveryAssignmentMessages,
    receiveBroadcastAssignment,
    removeBroadcastAssignment,
    receiveLiveDeliveryLocation,
    receiveLiveDeliveryOrder
} = deliveryAssignmentSlice.actions;

export default deliveryAssignmentSlice.reducer;
