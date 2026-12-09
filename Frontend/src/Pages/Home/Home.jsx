import { useCallback, useEffect, useRef, useState } from 'react';
import NavbarBottom from '../../Components/Navbars/Navbar Bottom/NavbarBottom';
import CustomerBottomNavigation from '../../Components/Navbars/Customer Bottom Navigation/CustomerBottomNavigation';
import NavbarTop from '../../Components/Navbars/Navbar Top/NavbarTop';
import './home.css';
import Modal from '../../Components/Modal/Modal';
import FoodPreferenceDialog from '../../Components/Dialogs/Food Preference Dialog/FoodPreferenceDialog';
import { handleGetLocation } from '../../utils/getLocation';
import LocationErrorDialog from '../../Components/Dialogs/Location Error Dialog/LocationErrorDialog';
import LocationLoadingSplash from '../../Components/Splash Screens/Location Loading Splash/LocationLoadingSplash';
import { useDispatch, useSelector } from 'react-redux';
import { setIsLocationErrorDialogOpen } from '../../features/location/locationSlice.js';
import HomePromotionSlider from '../../Components/Sliders/Home Promotion Slider/HomePromotionSlider.jsx';
import FoodCategorySlider from '../../Components/Sliders/Food Category Slider/FoodCategorySlider.jsx';
import AllCategoryPage from '../../Pages/AllCategoryPage/AllCategoryPage.jsx';
import useFoodCategories from '../../hooks/Home Hooks/useFoodCategories.jsx';
import useFoodPreference from '../../hooks/Home Hooks/useFoodPreference.jsx';
import { getPromotionBanners } from '../../features/platform/promotionBanners/promotionBannersThunk.js';
import { getFoodCategories } from '../../features/platform/topFoodCategories/topFoodCategoriesThunk.js';
import HomeBannerSkeleton from '../../Components/Skeletons/Home Banner Skeleton/HomeBannerSkeleton.jsx';
import FoodCategorySkeleton from '../../Components/Skeletons/Food Category Skeleton/FoodCategorySkeleton.jsx';
import RestaurantsNearYou from '../../Components/Ui/Restaurants Near You/RestaurantsNearYou.jsx';
import TopRatedFoodNearYou from '../../Components/Ui/Top Rated Food Near You/TopRatedFoodNearYou.jsx';
import { getNearbyRestaurants } from '../../features/restaurant dashboard/restaurant/restaurantThunk.js';
import PopularFoodNearYou from '../../Components/Ui/Popular Food Near You/PopularFoodNearYou.jsx';
import { getPopularFoodNearYou } from '../../features/restaurant dashboard/foodItems/foodItemThunk.js';
import { getMyOrders } from '../../features/order/orderThunk.js';
import ActiveOrderFloatingBar from '../../Components/Ui/Active Order Floating Bar/ActiveOrderFloatingBar.jsx';
import AddToCartBottomSheet from '../../Components/Ui/Add To Cart Bottom Sheet/AddToCartBottomSheet.jsx';
import useAddToCartHook from '../../hooks/Order Placing Hooks/useAddToCartHook.jsx';

const Home = () => {

  // initilize useDispatch
  const dispatch = useDispatch();

  /* ------------------------------------------------------ */

  // Get location state from Redux store
  const { isLocationErrorDialogOpen, locationError, isLocationLoading, userCurrentLocation } = useSelector((state) => state.location);
  const { banners, loading: bannerLoading } = useSelector((state) => state.promotionBanners);
  const { categories, loading: categoryLoading } = useSelector((state) => state.foodCategories);
  const { nearbyRestaurants } = useSelector((state) => state.restaurant);
  const { orders } = useSelector((state) => state.order);
  const [foodForCart, setFoodForCart] = useState(null);
  const shopForCart = foodForCart?.shop;
  const shopIdForCart = shopForCart && typeof shopForCart === 'object' ? shopForCart._id : shopForCart;
  const nearbyShopForCart = nearbyRestaurants.find((shop) => String(shop._id) === String(shopIdForCart));
  const cartRestaurant = shopForCart && typeof shopForCart === 'object' && shopIdForCart ? {
    ...(nearbyShopForCart || {}),
    ...shopForCart,
    _id: shopIdForCart,
    name: shopForCart.name || nearbyShopForCart?.name || 'Restaurant',
    image: shopForCart.image || nearbyShopForCart?.image || '',
    address: shopForCart.address || nearbyShopForCart?.address || {},
    deliveryTime: shopForCart.deliveryTime || nearbyShopForCart?.deliveryTime,
  } : nearbyShopForCart || (shopIdForCart ? {
    _id: shopIdForCart,
    name: typeof shopForCart === 'object' ? shopForCart.name : foodForCart?.shopName || 'Restaurant',
    image: typeof shopForCart === 'object' ? shopForCart.image || '' : '',
    address: typeof shopForCart === 'object' ? shopForCart.address || {} : {},
  } : null);
  const cartActions = useAddToCartHook(cartRestaurant);

  useEffect(() => {
    if (foodForCart) cartActions.openAddToCart(foodForCart);
    // The cart hook returns action functions that are recreated on render; only reopen when the selected food changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foodForCart]);

  const closeFoodCartSheet = () => {
    cartActions.closeAddToCart();
    setFoodForCart(null);
  };

  const addFoodToCart = (quantity) => {
    cartActions.handleAddToCart(quantity);
    if (!cartActions.showRestaurantAlert) setFoodForCart(null);
  };

  const clearCartAndAddFood = (quantity) => {
    cartActions.clearCartAndAdd(quantity);
    setFoodForCart(null);
  };

  /* FOOD PREFRENCE ↓ -------------------------------------- */

  // get element of useFoodPrefrence hook
  const {
    isFoodDialogOpen,       // food preference dialog state
    setIsFoodDialogOpen,    // update dialog state
    userFoodPreference,     // current food preference
    setUserFoodPreference   // update food preference
  } = useFoodPreference();

  /* FOOD CATEGORY ↓ ----------------------------------------- */

  // get elements of use food categoires hook
  const {
    showAllCategories,      // show/hide all categories
    setShowAllCategories,   // update show/hide all categories state
    allCategories,
    selectedCategory,       // selected category id
    hiddenCategoryItem,     // selected hidden category
    swiperRef,              // Swiper reference
    handleCategoryClick     // handle category selection
  } = useFoodCategories();
  const selectedCategoryName = selectedCategory === "all"
    ? ""
    : allCategories.find((category) => category.id === selectedCategory)?.name || "";

  const [isFoodPreferenceLoading, setIsFoodPreferenceLoading] = useState(false);
  const [foodPreferenceLoadingTarget, setFoodPreferenceLoadingTarget] = useState("all");
  const [foodPreferenceError, setFoodPreferenceError] = useState("");
  const restaurantRequestRef = useRef("");
  const popularFoodRequestRef = useRef("");

  const getLocationRequestData = useCallback(() => {
    const { city, latitude, longitude } = userCurrentLocation || {};
    if (!city || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return { city, latitude, longitude };
  }, [userCurrentLocation]);

  const loadPreferenceResults = useCallback((preference) => {
    const location = getLocationRequestData();
    if (!location) return Promise.reject(new Error("Your delivery location is not available yet."));

    const restaurantKey = `${location.city}|${location.latitude}|${location.longitude}|${preference}`;
    const foodKey = `${location.city}|${preference}|${selectedCategory}`;
    restaurantRequestRef.current = restaurantKey;
    popularFoodRequestRef.current = foodKey;

    return Promise.allSettled([
      dispatch(getNearbyRestaurants({ ...location, foodPreference: preference })).unwrap(),
      dispatch(getPopularFoodNearYou({
        city: location.city,
        foodPreference: preference,
        ...(selectedCategoryName ? { category: selectedCategoryName } : {}),
      })).unwrap(),
    ]).then((results) => {
      const failedRequest = results.find((result) => result.status === "rejected");
      if (failedRequest) throw failedRequest.reason;
      return results.map((result) => result.value);
    });
  }, [dispatch, getLocationRequestData, selectedCategory, selectedCategoryName]);

  const handleApplyFoodPreference = useCallback(async (preference) => {
    setFoodPreferenceError("");
    if (preference === userFoodPreference) {
      setIsFoodDialogOpen(false);
      return;
    }

    setFoodPreferenceLoadingTarget(preference);
    setIsFoodPreferenceLoading(true);
    try {
      await loadPreferenceResults(preference);
      setUserFoodPreference(preference);
      localStorage.setItem("userFoodPreference", JSON.stringify(preference));
      setIsFoodDialogOpen(false);
    } catch (error) {
      const message = typeof error === "string" ? error : error?.message;
      setFoodPreferenceError(message || "Could not load these restaurants. Please try again.");
      setIsFoodDialogOpen(true);
      // Restore both lists to the currently applied preference if either request failed.
      try {
        await loadPreferenceResults(userFoodPreference);
      } catch {
        // The dialog will keep the error visible so the user can retry.
      }
    } finally {
      setIsFoodPreferenceLoading(false);
    }
  }, [loadPreferenceResults, setIsFoodDialogOpen, setUserFoodPreference, userFoodPreference]);

  /* EFFECTS ↓ -------------------------------------------- */

  // effect to clear the temperory search data and query on location page leave
  useEffect(() => {

    // Clear temporary location search data
    sessionStorage.removeItem("locationSearchQuery");
    sessionStorage.removeItem("locationSearchResults");

  }, []);

  // useEffect to get user's location on component mount
  useEffect(() => {

    // Call the handleGetLocation function to get user's location and handle errors - dispatch to dispatch location actions
    handleGetLocation(dispatch);

  }, [dispatch]);

  // effect to get banner and food category
  useEffect(() => {

    if (banners.length === 0) {
      dispatch(getPromotionBanners());
    }

    if (categories.length === 0) {
      dispatch(getFoodCategories());
    }

  }, [dispatch, banners.length, categories.length]);

  // stop home scroll if 
  useEffect(() => {
    document.body.style.overflow = showAllCategories ? "hidden" : "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [showAllCategories]);

  // Get restaurants based on user's location
  useEffect(() => {

    const location = getLocationRequestData();
    if (!location) return;
    const key = `${location.city}|${location.latitude}|${location.longitude}|${userFoodPreference}`;
    if (restaurantRequestRef.current === key) return;
    restaurantRequestRef.current = key;
    dispatch(getNearbyRestaurants({ ...location, foodPreference: userFoodPreference }));
  }, [userCurrentLocation, userFoodPreference, dispatch, getLocationRequestData]);

  // get popular food based on your location 
  useEffect(() => {

    const city = userCurrentLocation?.city;
    if (!city) return;
    const key = `${city}|${userFoodPreference}|${selectedCategory}`;
    if (popularFoodRequestRef.current === key) return;
    popularFoodRequestRef.current = key;
    dispatch(getPopularFoodNearYou({
      city,
      foodPreference: userFoodPreference,
      ...(selectedCategoryName ? { category: selectedCategoryName } : {}),
    }));
  }, [userCurrentLocation, userFoodPreference, selectedCategory, selectedCategoryName, dispatch]);

  // dispatch get my orders
  useEffect(() => {
    if (orders.length === 0) {
      dispatch(getMyOrders());
    }
  }, [dispatch, orders.length]);

  // If the location is still loading, show the LocationLoadingSplash component
  if (isLocationLoading) {
    return <LocationLoadingSplash />;
  }

  return (

    <>

      {/* home page */}
      <div className="homePage">

        {/* location error modal */}
        <Modal

          isOpen={isLocationErrorDialogOpen} // location error dialog box open/close state
          onClose={() => dispatch(setIsLocationErrorDialogOpen(false))} // function to close current opened dialog box

        >

          {/* location error dialog box */}
          <LocationErrorDialog
            error={locationError} // to display the location error message
            onClose={() => dispatch(setIsLocationErrorDialogOpen(false))} // function to close current opened dialog box
            onRetry={() => handleGetLocation(dispatch)} // to retry getting user location
          />

        </Modal>

        {/* food prefrence modal */}
        <Modal
          isOpen={isFoodDialogOpen} // food prefrence dialog box open/close state 
          onClose={() => setIsFoodDialogOpen(false)} // function to close current opened dialog box
        >

          {/* food preference dialog box */}
          <FoodPreferenceDialog
            onClose={() => setIsFoodDialogOpen(false)} // function to close current opened dialog box
            onApplyPreference={handleApplyFoodPreference}
            errorMessage={foodPreferenceError}
            currentPreference={userFoodPreference}
          />

        </Modal>

        {/* navbar top */}
        <NavbarTop />

        {/* navbar bottom */}
        <NavbarBottom
          setIsFoodDialogOpen={setIsFoodDialogOpen} // to set food prefrence dialog box open/close state
          userFoodPreference={userFoodPreference} // user's current Food Preference
          onApplyFoodPreference={handleApplyFoodPreference}
        />

        {/* home promotional slides */}
        {bannerLoading ? <HomeBannerSkeleton /> : <HomePromotionSlider />}

        {/* food category slider */}
        {categoryLoading ? <FoodCategorySkeleton /> : <FoodCategorySlider
          onClick={() => setShowAllCategories(true)}
          handleCategoryClick={handleCategoryClick}
          selectedCategory={selectedCategory}
          hiddenCategoryItem={hiddenCategoryItem}
          swiperRef={swiperRef}
        />}

        {/* all food category */}
        {showAllCategories && (
          <AllCategoryPage
            onClose={() => setShowAllCategories(false)}
            handleCategoryClick={handleCategoryClick}
            selectedCategory={selectedCategory}
          />
        )}

        {/* pupular food near you */}
        <PopularFoodNearYou
          onAddFood={setFoodForCart}
          categoryName={selectedCategoryName}
          onClearCategory={() => handleCategoryClick("all")}
        />

        {cartActions.isAddToCartOpen && (
          <AddToCartBottomSheet
            food={cartActions.selectedFood}
            onClose={closeFoodCartSheet}
            onAddToCart={addFoodToCart}
            showRestaurantAlert={cartActions.showRestaurantAlert}
            onClearCartAndAdd={clearCartAndAddFood}
          />
        )}

        {/* restaurent near you  */}
        <RestaurantsNearYou />

        {/* top-rated food feed */}
        <TopRatedFoodNearYou
          city={userCurrentLocation?.city}
          foodPreference={userFoodPreference}
          categoryName={selectedCategoryName}
          onAddFood={setFoodForCart}
        />

        {/* active order floatins bar */}
        <ActiveOrderFloatingBar />

        {/* customer app navigation */}
        <CustomerBottomNavigation />

        {/* food prefrence */}
        {isFoodPreferenceLoading && (
          <div className="food-preference-transition-screen" role="status" aria-live="polite">
            {foodPreferenceLoadingTarget === "veg" ? (
              <img src="/vegImg.png" alt="Pure vegetarian" />
            ) : (
              <span className="food-preference-transition-spinner" aria-hidden="true" />
            )}
            <p>
              {foodPreferenceLoadingTarget === "veg"
                ? "Removing all non veg results for you..."
                : "Showing all restaurants..."}
            </p>
          </div>
        )}

      </div>

    </>
  )

}

export default Home;
