import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { getTopRatedFoodNearYou } from "../../../features/restaurant dashboard/foodItems/foodItemThunk";
import FoodCard from "../Food Card/FoodCard";
import FoodCardSkeleton from "../../Skeletons/Food Card Skeleton/FoodCardSkeleton..jsx";
import "./TopRatedFoodNearYou.css";

const PAGE_SIZE = 6;

const TopRatedFoodNearYou = ({ city, foodPreference = "all", categoryName = "", onAddFood }) => {
    const dispatch = useDispatch();
    const [foodItems, setFoodItems] = useState([]);
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(Boolean(city));
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const sentinelRef = useRef(null);
    const requestIdRef = useRef(0);
    const isRequestingRef = useRef(false);

    const loadPage = useCallback(async (pageToLoad, replace = false) => {
        if (!city || isRequestingRef.current) return;

        isRequestingRef.current = true;
        const requestId = ++requestIdRef.current;
        setIsLoading(true);
        setError("");

        try {
            const result = await dispatch(getTopRatedFoodNearYou({
                city,
                foodPreference,
                ...(categoryName ? { category: categoryName } : {}),
                page: pageToLoad,
                limit: PAGE_SIZE
            })).unwrap();

            if (requestId !== requestIdRef.current) return;

            setFoodItems((currentItems) => {
                if (replace) return result.foodItems || [];
                const existingIds = new Set(currentItems.map((item) => String(item._id)));
                return [
                    ...currentItems,
                    ...(result.foodItems || []).filter((item) => !existingIds.has(String(item._id)))
                ];
            });
            setPage(result.page || pageToLoad);
            setHasMore(Boolean(result.hasMore));
        } catch (fetchError) {
            if (requestId === requestIdRef.current) {
                setError(typeof fetchError === "string" ? fetchError : "Could not load top-rated dishes.");
            }
        } finally {
            if (requestId === requestIdRef.current) {
                isRequestingRef.current = false;
                setIsLoading(false);
            }
        }
    }, [dispatch, city, foodPreference, categoryName]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFoodItems([]);
        setPage(0);
        setHasMore(Boolean(city));
        setError("");

        if (city) loadPage(1, true);

        return () => {
            requestIdRef.current += 1;
            isRequestingRef.current = false;
        };
    }, [city, loadPage]);

    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!sentinel || !city || !hasMore || isLoading) return undefined;

        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !isRequestingRef.current) {
                loadPage(page + 1);
            }
        }, { rootMargin: "0px 0px 120px 0px" });

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [city, hasMore, isLoading, page, loadPage]);

    const showInitialSkeletons = isLoading && foodItems.length === 0;

    return (
        <section className="topRatedFoodNearYou container" aria-labelledby="top-rated-food-title">
            <header className="topRatedFoodHeader">
                <div>
                    <h2 id="top-rated-food-title">Top Rated Near You</h2>
                    <p>Highly rated dishes from nearby restaurants</p>
                </div>
            </header>

            {!city ? (
                <p className="topRatedFoodMessage">Set your delivery location to see top-rated dishes.</p>
            ) : showInitialSkeletons ? (
                <div className="topRatedFoodList" aria-label="Loading top-rated dishes">
                    {Array.from({ length: 3 }, (_, index) => (
                        <div className="topRatedFoodCardSkeleton" key={index}><FoodCardSkeleton /></div>
                    ))}
                </div>
            ) : foodItems.length > 0 ? (
                <>
                    <div className="topRatedFoodList">
                        {foodItems.map((food) => (
                            <div className="topRatedFoodCard" key={food._id}>
                                <FoodCard food={food} onAdd={onAddFood} />
                            </div>
                        ))}
                    </div>

                    {error && (
                        <div className="topRatedFoodLoadMore" role="status">
                            <span>{error}</span>
                            {hasMore && <button type="button" onClick={() => loadPage(page + 1)}>Try again</button>}
                        </div>
                    )}

                    {isLoading && (
                        <div className="topRatedFoodLoadMore" role="status" aria-live="polite">
                            <span className="topRatedFoodSpinner" aria-hidden="true" />
                            <span>Loading more top-rated dishes…</span>
                        </div>
                    )}

                    {hasMore && <div className="topRatedFoodSentinel" ref={sentinelRef} aria-hidden="true" />}
                    {!hasMore && <p className="topRatedFoodEndMessage">You’re all caught up with the top-rated dishes.</p>}
                </>
            ) : error ? (
                <div className="topRatedFoodMessage" role="status">
                    <span>{error}</span>
                    <button type="button" onClick={() => loadPage(1, true)}>Try again</button>
                </div>
            ) : (
                <p className="topRatedFoodMessage">No top-rated dishes found near you yet.</p>
            )}
        </section>
    );
};

export default TopRatedFoodNearYou;
