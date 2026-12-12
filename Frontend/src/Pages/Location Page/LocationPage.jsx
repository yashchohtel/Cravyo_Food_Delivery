/* eslint-disable react-hooks/set-state-in-effect */
import './LocationPage.css'
import { useNavigate } from 'react-router-dom';
import SearchBar from '../../Components/Ui/SearchBar/SearchBar';
import { FaArrowLeft } from "react-icons/fa6";
import { BiTargetLock } from "react-icons/bi"; import { MdOutlineAddBox } from "react-icons/md";
import LocationCard from '../../Components/Ui/LocationCard/LocationCard';
import { useEffect, useRef, useState } from 'react';
import { getSearchLocations } from '../../utils/getLocation';
import NoResult from '../../Components/Ui/NoReuslt/NoResult';
import LocationCardSkeleton from '../../Components/Skeletons/Location Card Skeleton/LocationCardSkeleton';

const LocationPage = () => {

    // useNavigate hook to navigate to previous page
    const navigate = useNavigate();

    /* SAVED ADDRESS MENU ↓ -------------------------------------- */

    // state to store the id of the editing saved address, to manage the open/close state of the dropdown menu for each address card
    const [openMenuId, setOpenMenuId] = useState(null);
    const [savedAddresses, setSavedAddresses] = useState(() => {
        try { return JSON.parse(localStorage.getItem("userSavedLocations") || "[]"); }
        catch { return []; }
    });

    /* SEARCHING LOCATION ↓ -------------------------------------- */

    // state to store the search query entered by the user in the search bar
    const [searchQuery, setSearchQuery] = useState(() => {
        return sessionStorage.getItem("locationSearchQuery") || "";
    });

    // state to store the search results based on the user's query
    const [searchResults, setSearchResults] = useState(() => {
        const savedResults = sessionStorage.getItem("locationSearchResults");
        return savedResults ? JSON.parse(savedResults) : [];
    });

    // Get saved search results
    const savedSearchResults = sessionStorage.getItem("locationSearchResults");

    // Get saved search results
    const isRestoringSearch = useRef(Boolean(savedSearchResults));

    // state to track if the user is currently searching for a location
    const [isSearching, setIsSearching] = useState(false);

    // state to track if the user has performed a search, used to conditionally render the "No Result" UI
    const [hasSearched, setHasSearched] = useState(() => {
        const savedResults = sessionStorage.getItem("locationSearchResults");
        return savedResults ? JSON.parse(savedResults).length > 0 : false;
    });

    // Show all saved addresses by default, or only those that match the searched city
    const matchedSavedAddresses = searchQuery.trim() ? savedAddresses.filter((savedAddress) => (
        searchResults.some((location) => location.city === savedAddress.city)
    )) : savedAddresses;

    // Get recent searches from local storage
    let recentSearches = [];
    try { recentSearches = JSON.parse(localStorage.getItem("recentSearches") || "[]"); } catch { /* ignore invalid local data */ }

    /* EFFECTS ↓ -------------------------------------- */

    // Search locations when query changes
    useEffect(() => {

        // Reset when query is empty
        if (!searchQuery.trim()) {

            // set search result to empty when no query
            setSearchResults([]);
            setHasSearched(false);

            // clear temperory storage data when string is empty
            sessionStorage.removeItem("locationSearchQuery");
            sessionStorage.removeItem("locationSearchResults");

            return;
        }

        // if resulst are stored in session storage then stop api calling
        if (isRestoringSearch.current) {
            isRestoringSearch.current = false;
            return;
        }

        const timeout = setTimeout(async () => {

            setIsSearching(true);

            const results = await getSearchLocations(searchQuery);

            const locations = results.map((item) => ({

                // Unique identifier for the location
                id: item.place_id,

                // Display
                addressTitle: item.name,
                address: item.formatted,

                // Coordinates
                latitude: item.lat,
                longitude: item.lon,

                // Location Details
                city: item.city,
                state: item.state,
                country: item.country,
                postcode: item.postcode,

                // Metadata
                category: item.category,
                resultType: item.result_type,

                // Saved Address Fields (future)
                addressType: null,
                selected: false,
            }));

            // Update the search results state with the fetched locations
            setSearchResults(locations);

            // save search query to persiest the result
            if (searchQuery.trim()) {
                sessionStorage.setItem("locationSearchQuery", searchQuery);
            }

            // save location search result to persist
            sessionStorage.setItem("locationSearchResults", JSON.stringify(locations));

            // Update the searching and searched states
            setIsSearching(false);
            setHasSearched(true);

        }, 300);

        return () => clearTimeout(timeout);

    }, [isRestoringSearch, searchQuery]);

    return (

        <>

            {/* overlay */}
            {openMenuId && <div
                className="menuOverlay"
                onClick={() => setOpenMenuId(null)}
            >
            </div>}

            {/* location page */}
            <div className="locationPage container">

                {/* location page header */}
                <div className="locationHeader">

                    <FaArrowLeft
                        className="backIcon"
                        onClick={() => {
                            setSearchQuery("");
                            navigate(-1);
                        }}
                    />

                    <h2>Select Your Location</h2>

                </div>

                {/* search bar */}
                <SearchBar
                    value={searchQuery} // pass the search query state as the value of the search bar input
                    onChange={(e) => setSearchQuery(e.target.value)} // update the search query state when the user types in the search bar
                    onClear={() => setSearchQuery("")}
                />

                {/* locaiton actions */}
                <div className={`locationActions ${searchQuery.trim() ? "hide" : ""}`}>

                    <button
                        className="locationAction"
                        onClick={() => navigate("/map")}
                    >
                        <BiTargetLock />
                        <p>Use Current Location</p>
                    </button>

                    <button
                        className="locationAction"
                        onClick={() => navigate("/map")}
                    >
                        <MdOutlineAddBox />
                        <p>Add New Address</p>
                    </button>

                </div>

                {/* location card skeleton for search loaidng*/}
                {isSearching && searchQuery.trim() && (

                    <div className="skeletonContainer">
                        {
                            Array.from({ length: 5 }).map((_, index) => (
                                <LocationCardSkeleton key={index} />
                            ))
                        }
                    </div>

                )}

                {/* no result ui */}
                {!isSearching && hasSearched && searchQuery.trim() && searchResults.length === 0 && (
                    <NoResult />
                )}

                {/* Saved Addresses */}
                {!isSearching && matchedSavedAddresses.length > 0 && (

                    <>

                        <h3 className="sectionHeading">SAVED ADDRESSES</h3>

                        {matchedSavedAddresses.map((address) => (

                            <LocationCard
                                key={address.id}
                                data={address}
                                type="saved"
                                openMenuId={openMenuId}
                                setOpenMenuId={setOpenMenuId}
                                onDelete={(id) => {
                                    const updated = savedAddresses.filter((item) => item.id !== id);
                                    localStorage.setItem("userSavedLocations", JSON.stringify(updated));
                                    setSavedAddresses(updated);
                                    setOpenMenuId(null);
                                }}
                            />

                        ))}

                    </>

                )}

                {!isSearching && !searchQuery.trim() && matchedSavedAddresses.length === 0 && (
                    <p className="emptySavedAddresses">No saved addresses yet. Search a place or add one, then tap “Confirm &amp; proceed” to save it.</p>
                )}

                {/* show search result */}
                {!isSearching && hasSearched && searchQuery.trim() && searchResults.length > 0 && (

                    <>

                        <div className="sectionHeading">Search result</div>

                        {searchResults.map((location) => (
                            <LocationCard
                                key={location.id}
                                data={location}
                                type="search"
                            />
                        ))}

                    </>

                )}

                {/* recent search */}
                {!isSearching && !searchQuery.trim() && recentSearches.length > 0 && (

                    <>
                        <h3 className="sectionHeading">RECENT SEARCHES</h3>

                        {recentSearches.map((address) => (
                            <LocationCard
                                key={`${address.latitude}-${address.longitude}`}
                                data={address}
                                type="recent"
                            />
                        ))}
                    </>

                )}

            </div>

        </>

    )

}

export default LocationPage;
