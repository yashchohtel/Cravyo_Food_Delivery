import { useEffect } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { LuHouse, LuStore } from "react-icons/lu";
import "leaflet/dist/leaflet.css";
import "./DeliveryTrackingMap.css";

const isValidLocation = (location) => Number.isFinite(location?.latitude) && Number.isFinite(location?.longitude);

const customerIcon = L.divIcon({
  className: "delivery-tracking-marker-icon",
  html: renderToStaticMarkup(
    <span className="delivery-tracking-marker customer">
      <LuHouse />
    </span>,
  ),
  iconSize: [40, 40],
  iconAnchor: [20, 20],
});

const restaurantIcon = L.divIcon({
  className: "delivery-tracking-marker-icon",
  html: renderToStaticMarkup(
    <span className="delivery-tracking-marker restaurant">
      <LuStore />
    </span>,
  ),
  iconSize: [40, 40],
  iconAnchor: [20, 20],
});

const MapOrderLocations = ({ customerLocation, restaurantLocation }) => {
  const map = useMap();
  const validCustomerLocation = isValidLocation(customerLocation);
  const validRestaurantLocation = isValidLocation(restaurantLocation);

  useEffect(() => {
    const locations = [
      validCustomerLocation && [customerLocation.latitude, customerLocation.longitude],
      validRestaurantLocation && [restaurantLocation.latitude, restaurantLocation.longitude],
    ].filter(Boolean);

    if (locations.length === 2) {
      map.fitBounds(L.latLngBounds(locations), { padding: [30, 30], maxZoom: 15 });
    } else if (locations.length === 1) {
      map.setView(locations[0], 15);
    }
  }, [
    map,
    customerLocation?.latitude,
    customerLocation?.longitude,
    restaurantLocation?.latitude,
    restaurantLocation?.longitude,
    validCustomerLocation,
    validRestaurantLocation,
  ]);

  return (
    <>
      {validCustomerLocation && (
        <Marker
          position={[customerLocation.latitude, customerLocation.longitude]}
          icon={customerIcon}
          title="Customer location"
        />
      )}
      {validRestaurantLocation && (
        <Marker
          position={[restaurantLocation.latitude, restaurantLocation.longitude]}
          icon={restaurantIcon}
          title="Restaurant location"
        />
      )}
    </>
  );
};

const DeliveryTrackingMap = ({ customerLocation, restaurantLocation }) => {
  const initialLocation = isValidLocation(customerLocation)
    ? customerLocation
    : isValidLocation(restaurantLocation)
      ? restaurantLocation
      : null;

  return (
    <div className="delivery-tracking-map">
      <MapContainer
        className="delivery-tracking-map-canvas"
        center={initialLocation
          ? [initialLocation.latitude, initialLocation.longitude]
          : [20.5937, 78.9629]}
        zoom={initialLocation ? 13 : 5}
        scrollWheelZoom
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapOrderLocations
          customerLocation={customerLocation}
          restaurantLocation={restaurantLocation}
        />
      </MapContainer>
    </div>
  );
};

export default DeliveryTrackingMap;
