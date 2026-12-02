import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { clearCart, addToCart } from "../../features/cart/cartSlice";

const useAddToCartHook = (restaurant) => {

    const dispatch = useDispatch();

    // getting cart data
    const { restaurant: cartRestaurant } = useSelector((state) => state.cart);

    // selected food for add to cart
    const [selectedFood, setSelectedFood] = useState(null);

    // bottom sheet open / close
    const [isAddToCartOpen, setIsAddToCartOpen] = useState(false);

    // different restaurant alert
    const [showRestaurantAlert, setShowRestaurantAlert] = useState(false);

    // Popular food items may contain only the populated shop reference, so resolve a safe fallback here too.
    const foodShop = selectedFood?.shop;
    const foodShopId = foodShop && typeof foodShop === "object"
        ? foodShop._id || foodShop.id
        : foodShop || selectedFood?.shopId;
    const targetRestaurant = restaurant || (foodShopId ? {
        _id: foodShopId,
        name: typeof foodShop === "object" ? foodShop.name || "Restaurant" : selectedFood?.shopName || "Restaurant",
        image: typeof foodShop === "object" ? foodShop.image || "" : "",
        address: typeof foodShop === "object" ? foodShop.address || {} : {},
    } : null);

    // open bottom sheet
    const openAddToCart = (food) => {
        setSelectedFood(food);
        setShowRestaurantAlert(false);
        setIsAddToCartOpen(true);
    };

    // actual add to cart
    const handleAddToCart = (quantity) => {

        if (!selectedFood || !targetRestaurant?._id) return;

        // different restaurant
        if (cartRestaurant?.id && String(cartRestaurant.id) !== String(targetRestaurant._id)) {
            setShowRestaurantAlert(true);
            return;
        }

        // add food to cart
        dispatch(
            addToCart({

                foodId: selectedFood._id,

                name: selectedFood.name,
                image: selectedFood.image,
                price: selectedFood.price,

                quantity: quantity,

                isVeg: selectedFood.isVeg,

                restaurant: {
                    id: targetRestaurant._id,
                    name: targetRestaurant.name,
                    image: targetRestaurant.image,
                    address: targetRestaurant.address,
                    distance: targetRestaurant.distance,
                    deliveryTime: targetRestaurant.deliveryTime
                }

            })
        );

        // close bottom sheet
        setIsAddToCartOpen(false);
        setSelectedFood(null);
    };

    // clear old cart and add new food
    const clearCartAndAdd = (quantity) => {

        if (!selectedFood || !targetRestaurant?._id) return;

        dispatch(clearCart());

        dispatch(
            addToCart({

                foodId: selectedFood._id,

                name: selectedFood.name,
                image: selectedFood.image,
                price: selectedFood.price,

                quantity: quantity,

                isVeg: selectedFood.isVeg,

                restaurant: {
                    id: targetRestaurant._id,
                    name: targetRestaurant.name,
                    image: targetRestaurant.image,
                    address: targetRestaurant.address,
                    distance: targetRestaurant.distance,
                    deliveryTime: targetRestaurant.deliveryTime
                }

            })
        );

        // close bottom sheet
        setIsAddToCartOpen(false);
        setSelectedFood(null);
        setShowRestaurantAlert(false);
    };

    // close bottom sheet
    const closeAddToCart = () => {
        setIsAddToCartOpen(false);
        setSelectedFood(null);
        setShowRestaurantAlert(false);
    };


    return {
        selectedFood,
        isAddToCartOpen,

        showRestaurantAlert,

        openAddToCart,
        handleAddToCart,
        clearCartAndAdd,
        closeAddToCart
    };
};


export default useAddToCartHook;
