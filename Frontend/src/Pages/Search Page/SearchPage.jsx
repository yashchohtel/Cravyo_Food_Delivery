import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { FiSearch } from "react-icons/fi";
import { IoArrowBack, IoClose } from "react-icons/io5";
import RestaurantCard from "../../Components/Ui/Restaurant Card/RestaurantCard";
import { getAllFoodItems } from "../../features/restaurant dashboard/foodItems/foodItemThunk";
import { getNearbyRestaurants } from "../../features/restaurant dashboard/restaurant/restaurantThunk";
import "./SearchPage.css";

const normalize = (value) => String(value || "").trim().toLowerCase();

const SearchPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const searchInputRef = useRef(null);
  const requestedCatalogRef = useRef(false);
  const requestedCityRef = useRef("");

  const { foodItems, getLoading: foodItemsLoading } = useSelector((state) => state.foodItem);
  const { nearbyRestaurants, nearbyRestaurantsLoading } = useSelector((state) => state.restaurant);
  const { userCurrentLocation } = useSelector((state) => state.location);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [foodType, setFoodType] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("userFoodPreference")) === "veg" ? "veg" : "all";
    } catch {
      return "all";
    }
  });
  const [resultType, setResultType] = useState("all");
  const [foodLoadError, setFoodLoadError] = useState("");
  const [restaurantLoadError, setRestaurantLoadError] = useState("");

  const handleClose = useCallback(() => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate("/home");
    }
  }, [navigate]);

  // Load the searchable food catalog once when this page opens.
  useEffect(() => {
    if (requestedCatalogRef.current) return;
    requestedCatalogRef.current = true;

    if (foodItems.length === 0 && !foodItemsLoading) {
      dispatch(getAllFoodItems())
        .unwrap()
        .catch((error) => setFoodLoadError(String(error)));
    }

  }, [dispatch, foodItems.length, foodItemsLoading]);

  // Ensure restaurant results are available for the user's current city.
  useEffect(() => {
    const city = userCurrentLocation?.city;
    const latitude = userCurrentLocation?.latitude;
    const longitude = userCurrentLocation?.longitude;
    const cityKey = normalize(city);

    if (!cityKey || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    if (requestedCityRef.current === cityKey) return;
    requestedCityRef.current = cityKey;

    const hasCityResults = nearbyRestaurants.some(
      (restaurant) => normalize(restaurant.address?.city) === cityKey,
    );
    if (hasCityResults) return;

    dispatch(getNearbyRestaurants({ city, latitude, longitude }))
      .unwrap()
      .catch((error) => setRestaurantLoadError(String(error)));
  }, [dispatch, userCurrentLocation, nearbyRestaurants]);

  // Wait briefly before filtering so typing stays smooth with a larger catalog.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(timeoutId);
  }, [query]);

  useEffect(() => {
    searchInputRef.current?.focus();
    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape") handleClose();
    };

    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [handleClose]);

  const normalizedQuery = normalize(debouncedQuery);
  const currentCity = normalize(userCurrentLocation?.city);

  const filteredFoods = useMemo(() => foodItems.filter((food) => {
    const shopCity = normalize(food.shop?.address?.city);
    if (currentCity && shopCity && shopCity !== currentCity) return false;
    if (food.isAvailable === false) return false;
    if (foodType === "veg" && !food.isVeg) return false;
    if (foodType === "nonVeg" && food.isVeg) return false;

    if (!normalizedQuery) return true;

    return [food.name, food.description, food.category, food.shop?.name]
      .some((value) => normalize(value).includes(normalizedQuery));
  }), [foodItems, currentCity, foodType, normalizedQuery]);

  const matchingFoodShopIds = useMemo(
    () => new Set(filteredFoods.map((food) => String(food.shop?._id || food.shop)).filter(Boolean)),
    [filteredFoods],
  );

  const filteredRestaurants = useMemo(() => nearbyRestaurants.filter((restaurant) => {
    const restaurantId = String(restaurant._id);
    const hasMatchingFood = matchingFoodShopIds.has(restaurantId);
    const restaurantMatchesQuery = !normalizedQuery || [
      restaurant.name,
      restaurant.description,
      restaurant.address?.city,
    ].some((value) => normalize(value).includes(normalizedQuery));

    if (foodType === "veg" && restaurant.foodType !== "pureVeg") return false;
    if (foodType === "nonVeg" && restaurant.foodType === "pureVeg") return false;
    if (foodType === "nonVeg" && !hasMatchingFood) return false;
    if (normalizedQuery && !restaurantMatchesQuery && !hasMatchingFood) return false;

    return true;
  }), [nearbyRestaurants, matchingFoodShopIds, normalizedQuery, foodType]);

  const hasSearchIntent = Boolean(
    query.trim() || foodType !== "all" || resultType !== "all",
  );
  const isDebouncing = normalize(query) !== normalizedQuery;
  const isLoading = foodItemsLoading || nearbyRestaurantsLoading || isDebouncing;
  const showFoods = resultType === "all" || resultType === "food";
  const showRestaurants = resultType === "all" || resultType === "restaurants";
  const showNoResults =
    (!showFoods || filteredFoods.length === 0) &&
    (!showRestaurants || filteredRestaurants.length === 0);

  const retrySearchData = () => {
    setFoodLoadError("");
    setRestaurantLoadError("");
    dispatch(getAllFoodItems())
      .unwrap()
      .catch((error) => setFoodLoadError(String(error)));

    if (userCurrentLocation?.city && Number.isFinite(userCurrentLocation.latitude) && Number.isFinite(userCurrentLocation.longitude)) {
      dispatch(getNearbyRestaurants({
        city: userCurrentLocation.city,
        latitude: userCurrentLocation.latitude,
        longitude: userCurrentLocation.longitude,
      })).unwrap().catch((error) => setRestaurantLoadError(String(error)));
    }
  };

  const openFoodRestaurant = (food) => {
    const shopId = food.shop?._id || food.shop;
    if (shopId) navigate(`/restaurant/${shopId}`);
  };

  return (
    <main className="search-page-overlay" role="dialog" aria-modal="true" aria-label="Search food and restaurants">
      <div className="search-page-shell">
        <header className="search-page-header">
          <button type="button" className="search-page-back" onClick={handleClose} aria-label="Back">
            <IoArrowBack />
          </button>
          <div className="search-page-input-wrap">
            <FiSearch aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search food or restaurants"
              aria-label="Search food or restaurants"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
                <IoClose />
              </button>
            )}
          </div>
        </header>

        <section className="search-page-filters" aria-label="Search filters">
          <div className="search-page-filter-row search-page-result-tabs" role="tablist" aria-label="Result type">
            {[
              ["all", "All"],
              ["food", "Food"],
              ["restaurants", "Restaurants"],
            ].map(([value, label]) => (
              <button
                type="button"
                role="tab"
                aria-selected={resultType === value}
                className={resultType === value ? "active" : ""}
                key={value}
                onClick={() => setResultType(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="search-page-filter-row" aria-label="Food type">
            {[
              ["all", "All types"],
              ["veg", "Veg"],
              ["nonVeg", "Non-Veg"],
            ].map(([value, label]) => (
              <button
                type="button"
                className={foodType === value ? "active" : ""}
                key={value}
                onClick={() => setFoodType(value)}
              >
                {label}
              </button>
            ))}
          </div>

        </section>

        <section className="search-page-results" aria-live="polite">
          {!hasSearchIntent ? (
            <div className="search-page-prompt">
              <span className="search-page-prompt-icon"><FiSearch /></span>
              <h1>What are you craving?</h1>
              <p>Search dishes or restaurants near you.</p>
            </div>
          ) : isLoading ? (
            <div className="search-page-loading" role="status">
              <span className="search-page-spinner" />
              <p>Searching near you...</p>
              <div className="search-page-skeleton" />
              <div className="search-page-skeleton" />
            </div>
          ) : showNoResults ? (
            <div className="search-page-empty">
              {foodLoadError || restaurantLoadError ? (
                <>
                  <h2>Search couldn’t load</h2>
                  <p>{foodLoadError || restaurantLoadError}</p>
                  <button type="button" onClick={retrySearchData}>Try again</button>
                </>
              ) : (
                <>
                  <h2>No results found</h2>
                  <p>
                    {!userCurrentLocation?.city
                      ? "Set your delivery location to find nearby restaurants. You can also try another search."
                      : "Try another name or change your filters."}
                  </p>
                </>
              )}
            </div>
          ) : (
            <>
              {foodLoadError && (
                <div className="search-page-inline-error" role="alert">
                  <span>Food search could not load. Other results may still be available.</span>
                  <button type="button" onClick={retrySearchData}>Retry</button>
                </div>
              )}
              {restaurantLoadError && (
                <div className="search-page-inline-error" role="alert">
                  <span>Restaurant search could not load. Food results may still be available.</span>
                  <button type="button" onClick={retrySearchData}>Retry</button>
                </div>
              )}

              {showFoods && filteredFoods.length > 0 && (
                <section className="search-page-result-section">
                  <h2>Food <span>{filteredFoods.length}</span></h2>
                  <div className="search-page-food-list">
                    {filteredFoods.map((food) => (
                      <button
                        type="button"
                        className="search-page-food-result"
                        key={food._id}
                        onClick={() => openFoodRestaurant(food)}
                        disabled={!food.shop?._id && typeof food.shop !== "string"}
                      >
                        <img src={food.image} alt="" loading="lazy" />
                        <span className="search-page-food-copy">
                          <strong>{food.name}</strong>
                          <span>{food.shop?.name || "Restaurant"}</span>
                          <small>{food.category} · ★ {Number(food.rating || 0).toFixed(1)}</small>
                        </span>
                        <span className="search-page-food-price">₹{food.price}</span>
                        <span className={`search-page-food-type ${food.isVeg ? "veg" : "non-veg"}`} aria-label={food.isVeg ? "Vegetarian" : "Non vegetarian"} />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {showRestaurants && filteredRestaurants.length > 0 && (
                <section className="search-page-result-section">
                  <h2>Restaurants <span>{filteredRestaurants.length}</span></h2>
                  <div className="search-page-restaurant-list">
                    {filteredRestaurants.map((restaurant) => (
                      <RestaurantCard key={restaurant._id} restaurant={restaurant} />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
};

export default SearchPage;
