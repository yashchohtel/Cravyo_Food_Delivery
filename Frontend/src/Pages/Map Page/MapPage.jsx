/* eslint-disable react-hooks/set-state-in-effect */
import './MapPage.css';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaArrowLeft, FaLocationDot } from "react-icons/fa6";
import SearchBar from '../../Components/Ui/SearchBar/SearchBar';
import Map from '../../Components/Ui/Map/Map';
import { FaLocationCrosshairs } from "react-icons/fa6";
import { useDispatch, useSelector } from 'react-redux';
import { useEffect, useState } from 'react';
import LocationDataSkeleton from '../../Components/Skeletons/Location Data Skeleton/LocationDataSkeleton';
import { setSelectedLocation } from '../../features/location/locationSlice';
import { calculateDistance } from '../../utils/getLocation';

const MapPage = () => {

    // useNavigate hook to navigate to previous page
    const navigate = useNavigate();

    /* -------------------------------------- */

    // initilize use dispatch
    const dispatch = useDispatch();

    /* -------------------------------------- */

    // get locaiton data from local storage
    const { isMapLocationLoading, userCurrentLocation } = useSelector((state) => state.location);

    /* -------------------------------------- */

    // initilize use location
    const location = useLocation();

    // extract the passed locatoin data
    const passedLocation = location.state?.location;

    const [mapSearchQuery, setMapSearchQuery] = useState(
        passedLocation?.addressTitle || ""
    );

    /* -------------------------------------- */

    // state to trigger map recenter action
    const [recenterMap, setRecenterMap] = useState(0);

    /* -------------------------------------- */

    // state to store user selected locaion to show on display
    const [locationData, setLocationData] = useState({
        latitude: null,
        longitude: null,
        addressTitle: "",
        address: "",
    });

    // state to store distrom from current locaion to selected another location
    const [distanceFromCurrentLocation, setDistanceFromCurrentLocation] = useState(null);

    // funciton to save searched location to local storge as recent search
    const saveRecentLocation = (locationData) => {

        // Get recent locations from localStorage
        const recentLocations = JSON.parse(localStorage.getItem("recentSearches")) || [];

        // Remove same location if it already exists
        const updatedLocations = [
            locationData,
            ...recentLocations.filter((item) => (
                item.latitude !== locationData.latitude ||
                item.longitude !== locationData.longitude
            ))
        ].slice(0, 5);

        // Save updated recent locations
        localStorage.setItem("recentSearches", JSON.stringify(updatedLocations));

    };

    // function to save user selected location
    const handleConfirmLocation = () => {

        // Persist user-selected addresses instead of showing the old demo addresses.
        let savedAddresses = [];
        try { savedAddresses = JSON.parse(localStorage.getItem("userSavedLocations") || "[]"); } catch { /* reset invalid data */ }
        const existing = savedAddresses.find((item) => (
            Math.abs(item.latitude - locationData.latitude) < 0.00001 &&
            Math.abs(item.longitude - locationData.longitude) < 0.00001
        ));
        const savedAddress = {
            ...locationData,
            id: existing?.id || `address-${Date.now()}`,
            addressType: existing?.addressType || "other",
            selected: true,
        };
        savedAddresses = savedAddresses.map((item) => ({ ...item, selected: false }));
        const existingIndex = savedAddresses.findIndex((item) => item.id === savedAddress.id);
        if (existingIndex >= 0) savedAddresses[existingIndex] = savedAddress;
        else savedAddresses.unshift(savedAddress);
        localStorage.setItem("userSavedLocations", JSON.stringify(savedAddresses));

        // Save selected location to session storage
        sessionStorage.setItem("selectedLocation", JSON.stringify(savedAddress));

        // Update selected location in Redux
        dispatch(setSelectedLocation(savedAddress));

        // Save location to recent searches
        saveRecentLocation(locationData);

        // Redirect to Home
        navigate("/");

    };

    // effect to set location data when location data is passed via location
    useEffect(() => {

        if (!passedLocation) {
            return;
        }

        setLocationData({
            latitude: passedLocation.latitude,
            longitude: passedLocation.longitude,
            addressTitle: passedLocation.addressTitle,
            address: passedLocation.address,
        });

        // calculate distance of user current location and selected location
        const distance = calculateDistance(
            userCurrentLocation.latitude,
            userCurrentLocation.longitude,
            passedLocation.latitude,
            passedLocation.longitude
        );

        // set distance 
        setDistanceFromCurrentLocation(distance);

    }, [dispatch, passedLocation, userCurrentLocation.latitude, userCurrentLocation.longitude]);

    return (

        <>

            <div className="mapPage container">

                {/* location page header */}
                <div className="mapHeader">

                    <div
                        className="mapIconBack"
                        onClick={() => navigate(-1)}
                    >
                        <FaArrowLeft />

                    </div>

                    {/* search bar */}
                    <SearchBar
                        value={mapSearchQuery}
                        readOnly={true}
                        onClick={() => navigate(-1)}
                    />

                </div>

                {/* map */}
                <div className="mapContainer">

                    <Map
                        recenterMap={recenterMap}
                        setLocationData={setLocationData}
                        passedLocation={passedLocation}
                        setMapSearchQuery={setMapSearchQuery}
                        setDistanceFromCurrentLocation={setDistanceFromCurrentLocation}
                    />

                </div>

                {/* button adress detail */}
                <div className="addressDetail">

                    {/* current locaiton button */}
                    <button
                        className='currentLocation'
                        onClick={() => {
                            setMapSearchQuery("");
                            setRecenterMap(prev => prev + 1);
                        }}
                    >
                        <span className="icon"> <FaLocationCrosshairs /> </span> Current location
                    </button>

                    {/* details */}
                    <div className="details">

                        {/* description */}
                        <div className="desc">

                            <div className="descText">
                                <span>Order will be delivered here</span>
                                <span>Place the pin at exact delivery location</span>
                            </div>

                        </div>

                        {/* locaiton data */}
                        <div className="locaitonDataContainer">

                            {isMapLocationLoading ?

                                <LocationDataSkeleton />

                                :

                                <div className="locationData">

                                    <div className="locationDataTitle">

                                        <div className="locationDataIcon">
                                            <FaLocationDot />
                                        </div>

                                        <h2>{locationData.addressTitle}</h2>

                                    </div>

                                    <p className="locationDataAddress">
                                        {locationData.address} 
                                    </p>

                                    {/* distance data  */}
                                    {distanceFromCurrentLocation > 0.05 && (
                                        <p className="distance">
                                            This is{" "}
                                            {distanceFromCurrentLocation < 1
                                                ? `${Math.round(distanceFromCurrentLocation * 1000)} m`
                                                : `${Math.round(distanceFromCurrentLocation)} km`
                                            }{" "}
                                            away from your current location
                                        </p>
                                    )}

                                    <button
                                        className="locationDataButton"
                                        onClick={handleConfirmLocation}
                                    >
                                        Confirm & proceed
                                    </button>

                                </div>

                            }

                        </div>

                    </div>

                </div>

            </div>

        </>

    )

}

export default MapPage;
