import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { updateUserLocation } from "../../features/user/userThunk";

const useUpdateLocation = (enabled = true) => {

    const dispatch = useDispatch();

    useEffect(() => {

        if (!enabled || !navigator.geolocation) return undefined;

        const watchId = navigator.geolocation.watchPosition(

            (position) => {

                const latitude = position.coords.latitude;
                const longitude = position.coords.longitude;

                // Dispatch thunk to update user location in the backend
                dispatch(updateUserLocation({ latitude, longitude }));

            },

            (error) => {
                console.log("Location error:", error.message);
            }

        );

        return () => {
            navigator.geolocation.clearWatch(watchId);
        };

    }, [dispatch, enabled]);

};

export default useUpdateLocation;
