import { useEffect, useMemo, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { updateUserLocation } from "../../features/user/userThunk";

const distanceInMeters = (first, second) => {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const value = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(first.latitude)) * Math.cos(radians(second.latitude)) *
    Math.sin(longitudeDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
};

// Share rider GPS only while at least one assigned order is picked up and in transit.
const useDeliveryLocationSharing = () => {
  const dispatch = useDispatch();
  const { myAssignments, selectedAssignment } = useSelector((state) => state.deliveryAssignment);
  const lastSentRef = useRef(null);
  const requestInFlightRef = useRef(false);

  const activeAssignment = useMemo(() => {
    const candidates = [selectedAssignment, ...(myAssignments || [])].filter(Boolean);
    return candidates.find((assignment) =>
      assignment.orderPicked === true &&
      assignment.status === "assigned" &&
      assignment.order?.status === "out_for_delivery"
    ) || null;
  }, [myAssignments, selectedAssignment]);

  useEffect(() => {
    if (!activeAssignment?._id || !navigator.geolocation) return undefined;

    lastSentRef.current = null;
    let hasShownLocationError = false;
    const watchId = navigator.geolocation.watchPosition(async (position) => {
      const location = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      };
      const now = Date.now();
      const lastSent = lastSentRef.current;
      const movedEnough = !lastSent || distanceInMeters(lastSent.location, location) >= 5;
      const heartbeatDue = !lastSent || now - lastSent.time >= 5000;

      if (requestInFlightRef.current || (!movedEnough && !heartbeatDue) || (lastSent && now - lastSent.time < 1500)) return;

      lastSentRef.current = { location, time: now };
      requestInFlightRef.current = true;
      try {
        await dispatch(updateUserLocation(location)).unwrap();
      } catch (error) {
        console.warn("Could not share delivery location:", error);
      } finally {
        requestInFlightRef.current = false;
      }
    }, (error) => {
      if (hasShownLocationError) return;
      hasShownLocationError = true;
      if (error.code === 1) toast.error("Allow location access to share live delivery updates.");
      console.warn("Delivery location permission or GPS error:", error.message);
    }, {
      enableHighAccuracy: true,
      maximumAge: 3000,
      timeout: 15000
    });

    return () => {
      navigator.geolocation.clearWatch(watchId);
      lastSentRef.current = null;
    };
  }, [activeAssignment?._id, dispatch]);
};

export default useDeliveryLocationSharing;
