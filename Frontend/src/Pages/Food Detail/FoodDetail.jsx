import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { IoArrowBack, IoLocationOutline, IoStar } from "react-icons/io5";
import { getFoodItemById } from "../../features/restaurant dashboard/foodItems/foodItemThunk";
import { getShopById } from "../../features/restaurant dashboard/restaurant/restaurantThunk";
import useAddToCartHook from "../../hooks/Order Placing Hooks/useAddToCartHook";
import AddToCartBottomSheet from "../../Components/Ui/Add To Cart Bottom Sheet/AddToCartBottomSheet";
import CartBottomBar from "../../Components/Ui/Cart Bottom Bar/CartBottomBar";
import "./FoodDetail.css";

const FoodDetail = () => {
  const { foodId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { selectedFoodItem: food, selectedFoodLoading, errorMessage } = useSelector((state) => state.foodItem);
  const { selectedRestaurant, selectedRestaurantLoading, selectedRestaurantError } = useSelector((state) => state.restaurant);
  const { items: cartItems } = useSelector((state) => state.cart);
  const requestedShopId = useRef("");
  const shopId = food?.shop?._id || food?.shop;
  const restaurant = selectedRestaurant?._id && String(selectedRestaurant._id) === String(shopId) ? selectedRestaurant : null;
  const cart = useAddToCartHook(restaurant);

  useEffect(() => { dispatch(getFoodItemById(foodId)); }, [dispatch, foodId]);
  useEffect(() => {
    const normalizedShopId = shopId ? String(shopId) : "";
    if (normalizedShopId && String(selectedRestaurant?._id) !== normalizedShopId && !selectedRestaurantLoading && requestedShopId.current !== normalizedShopId) {
      requestedShopId.current = normalizedShopId;
      dispatch(getShopById(shopId));
    }
  }, [dispatch, shopId, selectedRestaurant?._id, selectedRestaurantLoading]);
  if (selectedFoodLoading || !food || food._id !== foodId) return <main className="food-detail-state">{errorMessage || "Loading dish..."}</main>;

  const restaurantSummary = restaurant || { _id: shopId, name: food.shop?.name || "Restaurant", image: "", address: {} };
  return <main className="food-detail-page">
    {cart.isAddToCartOpen && <AddToCartBottomSheet food={cart.selectedFood} onClose={cart.closeAddToCart} onAddToCart={cart.handleAddToCart} showRestaurantAlert={cart.showRestaurantAlert} onClearCartAndAdd={cart.clearCartAndAdd} />}
    <div className="food-detail-image-wrap">
      <img className="food-detail-hero" src={food.image} alt={food.name} />
      <button className="food-detail-back" onClick={() => navigate(-1)} aria-label="Go back"><IoArrowBack /></button>
      <span className={`food-detail-type ${food.isVeg ? "veg" : "nonveg"}`}>{food.isVeg ? "VEG" : "NON-VEG"}</span>
    </div>
    <section className="food-detail-content">
      <div className="food-detail-title-row"><div><h1>{food.name}</h1><div className="food-detail-rating"><IoStar /> {Number(food.rating || 0).toFixed(1)} <span>({food.totalReviews || 0} ratings)</span></div></div><b className="food-detail-price">₹{food.price}</b></div>
      <p className="food-detail-description">{food.description || "Freshly prepared with care and quality ingredients."}</p>
      <div className="food-detail-divider" />
      <h2 className="food-detail-section-title">Restaurant</h2>
      <button className="food-detail-restaurant" onClick={() => shopId && navigate(`/restaurant/${shopId}`)}>
        {restaurantSummary.image && <img src={restaurantSummary.image} alt="" />}
        <span><strong>{restaurantSummary.name}</strong><small><IoLocationOutline /> {restaurantSummary.address?.city || "View restaurant details"}</small></span>
        <span className="food-detail-restaurant-link">View</span>
      </button>
    </section>
    {selectedRestaurantError && !restaurant && <p className="food-detail-restaurant-error" role="alert">Restaurant details could not load. Please try again.</p>}
    <div className={`food-detail-actions ${cartItems?.length ? "has-cart-bar" : ""}`}>
      <button type="button" onClick={() => cart.openAddToCart(food)} disabled={!restaurant}>
        {restaurant ? `Add to Cart · ₹${food.price}` : selectedRestaurantLoading ? "Loading restaurant…" : "Restaurant unavailable"}
      </button>
    </div>
    <CartBottomBar onViewCart={() => navigate("/cart")} />
  </main>;
};

export default FoodDetail;
