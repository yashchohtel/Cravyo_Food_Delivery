import { useEffect, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { LuHouse, LuStore } from "react-icons/lu";
import "leaflet/dist/leaflet.css";
import "./DeliveryTrackingMap.css";

// is valid location object with latitude and longitude
const isValidLocation = (location) => Number.isFinite(location?.latitude) && Number.isFinite(location?.longitude);

// customer icon for the map marker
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

// restaurant icon for the map marker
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

// Custom scooter marker for the delivery boy's saved location.
const deliveryBoyIcon = L.icon({
  iconUrl: "/delivery%20boy.png",
  iconSize: [44, 44],
  iconAnchor: [22, 22],
});

// Fetch and draw the driving route from the customer's home to the restaurant.
const HomeToRestaurantRoute = ({ customerLocation, restaurantLocation }) => {

  const map = useMap();
  const [routeResult, setRouteResult] = useState({ key: "", positions: [] });
  const customerLatitude = customerLocation?.latitude;
  const customerLongitude = customerLocation?.longitude;
  const restaurantLatitude = restaurantLocation?.latitude;
  const restaurantLongitude = restaurantLocation?.longitude;
  const hasValidLocations =
    isValidLocation(customerLocation) && isValidLocation(restaurantLocation);
  const routeKey = hasValidLocations
    ? `${customerLatitude},${customerLongitude}|${restaurantLatitude},${restaurantLongitude}`
    : "";

  useEffect(() => {

    if (!hasValidLocations) return;

    const controller = new AbortController();
    const routeUrl = `https://router.project-osrm.org/route/v1/driving/${customerLongitude},${customerLatitude};${restaurantLongitude},${restaurantLatitude}?overview=full&geometries=geojson`;

    const fetchRoute = async () => {
      try {
        const response = await fetch(routeUrl, { signal: controller.signal });
        if (!response.ok) return;

        const routeData = await response.json();
        const coordinates = routeData.routes?.[0]?.geometry?.coordinates;
        if (!coordinates?.length) return;

        const positions = coordinates.map(([longitude, latitude]) => [latitude, longitude]);
        setRouteResult({ key: routeKey, positions });
        const routeBounds = L.latLngBounds([
          ...positions,
          [restaurantLatitude, restaurantLongitude],
        ]);
        if (map.getBounds().isValid()) routeBounds.extend(map.getBounds());
        map.fitBounds(routeBounds, { padding: [30, 30], maxZoom: 15 });
      } catch (error) {
        if (error.name !== "AbortError") {
          setRouteResult({ key: routeKey, positions: [] });
        }
      }
    };

    fetchRoute();

    return () => controller.abort();

  }, [
    map,
    hasValidLocations,
    routeKey,
    customerLatitude,
    customerLongitude,
    restaurantLatitude,
    restaurantLongitude,
  ]);

  const routePositions = routeResult.key === routeKey ? routeResult.positions : [];

  if (routePositions.length === 0) return null;

  const roadEnd = routePositions[routePositions.length - 1];
  const restaurantPosition = [restaurantLatitude, restaurantLongitude];

  return (
    <>
      <Polyline
        positions={routePositions}
        pathOptions={{ color: "#83cfff", weight: 5, opacity: 0.8 }}
      />
      <Polyline
        positions={[roadEnd, restaurantPosition]}
        pathOptions={{
          color: "#83cfff",
          weight: 4,
          opacity: 0.95,
          dashArray: "1 7",
          lineCap: "round",
        }}
      />
    </>
  );
};

// component to render markers for customer and restaurant locations on the map
const MapOrderLocations = ({ customerLocation, restaurantLocation, deliveryBoyLocation }) => {

  const map = useMap();
  const validCustomerLocation = isValidLocation(customerLocation);
  const validRestaurantLocation = isValidLocation(restaurantLocation);
  const validDeliveryBoyLocation = isValidLocation(deliveryBoyLocation);

  useEffect(() => {

    const locations = [
      validCustomerLocation && [customerLocation.latitude, customerLocation.longitude],
      validRestaurantLocation && [restaurantLocation.latitude, restaurantLocation.longitude],
      validDeliveryBoyLocation && [deliveryBoyLocation.latitude, deliveryBoyLocation.longitude],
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
    deliveryBoyLocation?.latitude,
    deliveryBoyLocation?.longitude,
    validCustomerLocation,
    validRestaurantLocation,
    validDeliveryBoyLocation,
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
      {validDeliveryBoyLocation && (
        <Marker
          position={[deliveryBoyLocation.latitude, deliveryBoyLocation.longitude]}
          icon={deliveryBoyIcon}
          title="Delivery boy location"
        />
      )}
    </>
  );
};

const DeliveryTrackingMap = ({ customerLocation, restaurantLocation, deliveryBoyLocation }) => {

  const initialLocation = isValidLocation(customerLocation)
    ? customerLocation
    : isValidLocation(restaurantLocation) ? restaurantLocation : null;

  return (
    <div className="delivery-tracking-map">

      {/* map container */}
      <MapContainer
        className="delivery-tracking-map-canvas"
        center={initialLocation
          ? [initialLocation.latitude, initialLocation.longitude]
          : [20.5937, 78.9629]}
        zoom={initialLocation ? 13 : 5}
        scrollWheelZoom
      >

        {/* tile layer */}
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        <HomeToRestaurantRoute
          customerLocation={customerLocation}
          restaurantLocation={restaurantLocation}
        />

        {/* marker */}
        <MapOrderLocations
          customerLocation={customerLocation}
          restaurantLocation={restaurantLocation}
          deliveryBoyLocation={deliveryBoyLocation}
        />

      </MapContainer>
    </div>
  );
};

export default DeliveryTrackingMap;
