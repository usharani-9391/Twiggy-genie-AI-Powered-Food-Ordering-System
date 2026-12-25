import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Flame,
  MapPin,
  Plus,
  ShoppingBag,
  Star,
  UtensilsCrossed,
} from "lucide-react";
import { apiFetch } from "../api";
import "./Menu.css";

const menuHeroFallback =
  "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1400&q=85";

function restaurantImage(restaurant) {
  return (
    restaurant?.image_url ||
    restaurant?.image ||
    restaurant?.photo_url ||
    restaurant?.cover_image ||
    menuHeroFallback
  );
}

function formatPrice(value) {
  const price = Number(value);
  if (value === null || value === undefined || !Number.isFinite(price)) {
    return "Price unavailable";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(price);
}

function getAllergens(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === "string" && item.trim());
  }

  if (typeof value !== "string" || !value.trim()) {
    return [];
  }

  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => typeof item === "string" && item.trim());
    }
    return typeof parsed === "string" && parsed.trim() ? [parsed] : [];
  } catch {
    return [value];
  }
}

function MenuPage() {
  const { restaurantId } = useParams();
  const location = useLocation();
  const [restaurant, setRestaurant] = useState(
    () => location.state?.restaurant || null,
  );
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [detailsUnavailable, setDetailsUnavailable] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [quantities, setQuantities] = useState({});
  const [addingDishId, setAddingDishId] = useState("");
  const [cartFeedback, setCartFeedback] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const stateRestaurant = location.state?.restaurant;
    const hasMatchingRestaurant =
      stateRestaurant &&
      String(stateRestaurant.id) === String(restaurantId);

    async function loadMenu() {
      setLoading(true);
      setNotFound(false);
      setLoadError("");
      setDetailsUnavailable(false);

      try {
        const response = await apiFetch(
          `/restaurants/${encodeURIComponent(restaurantId)}/menu`,
          { signal: controller.signal },
        );

        if (response.status === 404) {
          setNotFound(true);
          return;
        }
        if (!response.ok) {
          throw new Error("Menu request failed");
        }

        const payload = await response.json();
        if (
          !Array.isArray(payload.menu) ||
          String(payload.restaurant_id) !== String(restaurantId)
        ) {
          throw new Error("Unexpected menu response");
        }

        let details = hasMatchingRestaurant ? stateRestaurant : null;
        if (!details?.cuisine) {
          try {
            const restaurantResponse = await apiFetch("/restaurants", {
              signal: controller.signal,
            });
            if (!restaurantResponse.ok) {
              throw new Error("Restaurant details request failed");
            }

            const restaurantPayload = await restaurantResponse.json();
            const records = Array.isArray(restaurantPayload)
              ? restaurantPayload
              : restaurantPayload.restaurants;

            if (!Array.isArray(records)) {
              throw new Error("Unexpected restaurant response");
            }

            details =
              records.find(
                (record) => String(record.id) === String(payload.restaurant_id),
              ) || details;
          } catch (error) {
            if (error.name === "AbortError") {
              return;
            }
            setDetailsUnavailable(true);
          }
        }
        if (!details?.cuisine) {
          setDetailsUnavailable(true);
        }

        setRestaurant({
          ...details,
          id: payload.restaurant_id,
          name: payload.restaurant_name || details?.name || "Restaurant",
        });
        setMenuItems(payload.menu);
      } catch (error) {
        if (error.name === "AbortError") {
          return;
        }
        setLoadError(
          "We couldn’t load this menu. Check your connection and try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadMenu();
    return () => controller.abort();
  }, [location.state, restaurantId, retryCount]);

  const handleAddToCart = async (dish) => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setCartFeedback({
        type: "auth",
        message: "Sign in to add dishes to your cart.",
      });
      return;
    }

    const quantity = Number(quantities[dish.id] || 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      setCartFeedback({
        type: "error",
        message: "Choose a quantity between 1 and 100.",
      });
      return;
    }

    setAddingDishId(String(dish.id));
    setCartFeedback(null);

    try {
      const response = await apiFetch("/cart/add", {
        method: "POST",
        body: JSON.stringify({
          restaurant_id: restaurantId,
          dish_id: String(dish.id),
          quantity,
        }),
      });

      if (response.status === 401) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("currentUser");
        setCartFeedback({
          type: "auth",
          message: "Your session expired. Sign in to add this dish.",
        });
        return;
      }

      const payload = await response.json();
      if (!response.ok) {
        setCartFeedback({
          type: "error",
          message:
            typeof payload.detail === "string"
              ? payload.detail
              : "Unable to add this dish. Please try again.",
        });
        return;
      }

      setCartFeedback({
        type: "success",
        message: `${payload.dish_name} added to your cart.`,
      });
    } catch {
      setCartFeedback({
        type: "error",
        message: "Unable to reach the cart service. Please try again.",
      });
    } finally {
      setAddingDishId("");
    }
  };

  const isOpen =
    restaurant?.is_open === true ||
    restaurant?.is_open === 1 ||
    restaurant?.is_open === "1";
  const hasOpenStatus =
    restaurant?.is_open === true ||
    restaurant?.is_open === false ||
    restaurant?.is_open === 0 ||
    restaurant?.is_open === 1 ||
    restaurant?.is_open === "0" ||
    restaurant?.is_open === "1";
  const rating = Number(restaurant?.rating);
  const hasRating =
    restaurant?.rating !== null &&
    restaurant?.rating !== undefined &&
    Number.isFinite(rating);

  return (
    <main className="menu-page">
      <header className="site-header menu-site-header">
        <Link className="brand" to="/" aria-label="Twiggy Genie home">
          <span className="brand-mark">
            <UtensilsCrossed size={20} strokeWidth={2.4} />
          </span>
          <span className="brand-name">
            Twiggy <strong>Genie</strong>
          </span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link to="/#categories">Explore</Link>
          <Link to="/#restaurant-list">Restaurants</Link>
          <Link to="/#our-promise">Why Twiggy</Link>
        </nav>
        <div className="header-actions">
          <Link className="login-link" to="/login">
            Log in
          </Link>
          <Link className="signup-button" to="/signup">
            Sign up <ArrowRight size={16} />
          </Link>
          <Link className="cart-button" to="/cart" aria-label="Open cart">
            <ShoppingBag size={19} />
            <span>Cart</span>
          </Link>
        </div>
      </header>

      <div className="menu-content">
        <Link className="menu-back-link" to="/">
          <ArrowLeft size={16} />
          Back to restaurants
        </Link>

        {loading ? (
          <section className="menu-loading" aria-label="Loading restaurant menu">
            <div className="menu-hero-skeleton" />
            <div className="menu-skeleton-grid">
              <div className="menu-card-skeleton" />
              <div className="menu-card-skeleton" />
            </div>
          </section>
        ) : notFound ? (
          <section className="menu-state" role="status">
            <div className="menu-state-icon">
              <UtensilsCrossed size={25} />
            </div>
            <h1>Restaurant not found</h1>
            <p>This restaurant is not available. Return to the listings.</p>
            <Link className="menu-primary-link" to="/">
              Browse restaurants <ArrowRight size={16} />
            </Link>
          </section>
        ) : loadError ? (
          <section className="menu-state" role="alert">
            <div className="menu-state-icon">
              <UtensilsCrossed size={25} />
            </div>
            <h1>Menu unavailable</h1>
            <p>{loadError}</p>
            <button
              className="menu-primary-link"
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again <ArrowRight size={16} />
            </button>
          </section>
        ) : (
          <>
            <section className="menu-restaurant-hero">
              <div className="menu-restaurant-photo">
                <img
                  src={restaurantImage(restaurant)}
                  alt={`${restaurant?.name || "Restaurant"} dining space`}
                  onError={(event) => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                />
              </div>
              <div className="menu-restaurant-info">
                <p className="menu-eyebrow">A LOCAL FAVOURITE</p>
                <h1>{restaurant?.name || "Restaurant menu"}</h1>
                <p className="menu-cuisine">
                  {restaurant?.cuisine || "Cuisine details unavailable"}
                </p>
                {restaurant?.description && (
                  <p className="restaurant-description">
                    {restaurant.description}
                  </p>
                )}
                <div className="menu-restaurant-meta">
                  {hasRating && (
                    <span>
                      <Star size={16} fill="currentColor" />
                      {rating.toFixed(1)} rating
                    </span>
                  )}
                  {restaurant?.city && (
                    <span>
                      <MapPin size={16} />
                      {restaurant.city}
                    </span>
                  )}
                  {hasOpenStatus && (
                    <span className={isOpen ? "restaurant-open" : "restaurant-closed"}>
                      <span className="status-dot" />
                      {isOpen ? "Open now" : "Currently closed"}
                    </span>
                  )}
                  {restaurant?.open_hours && (
                    <span>
                      <Clock3 size={16} />
                      {restaurant.open_hours}
                    </span>
                  )}
                </div>
                {detailsUnavailable && (
                  <p className="metadata-note">
                    Some restaurant details are unavailable right now.
                  </p>
                )}
              </div>
            </section>

            <section className="menu-listing">
              <div className="menu-section-heading">
                <div>
                  <p className="menu-eyebrow">MADE WITH CARE</p>
                  <h2>Explore the menu</h2>
                </div>
                <span className="menu-item-count">
                  {menuItems.length} {menuItems.length === 1 ? "dish" : "dishes"}
                </span>
              </div>

              {cartFeedback && (
                <div
                  className={`cart-feedback feedback-${cartFeedback.type}`}
                  role="status"
                >
                  {cartFeedback.type === "success" ? (
                    <Check size={17} />
                  ) : (
                    <ShoppingBag size={17} />
                  )}
                  <span>{cartFeedback.message}</span>
                  {cartFeedback.type === "auth" && (
                    <Link
                      to="/login"
                      state={{ from: location.pathname }}
                      className="feedback-sign-in"
                    >
                      Sign in
                    </Link>
                  )}
                </div>
              )}

              {menuItems.length === 0 ? (
                <div className="menu-state menu-empty-state">
                  <div className="menu-state-icon">
                    <ShoppingBag size={24} />
                  </div>
                  <h3>No dishes listed yet</h3>
                  <p>This restaurant hasn’t added menu items yet.</p>
                </div>
              ) : (
                <div className="menu-dish-grid">
                  {menuItems.map((dish) => {
                    const allergens = getAllergens(dish.allergens);
                    const dishId = String(dish.id);
                    const quantity = quantities[dish.id] ?? "1";
                    const priceAvailable =
                      dish.price !== null &&
                      dish.price !== undefined &&
                      Number.isFinite(Number(dish.price)) &&
                      Number(dish.price) >= 0;

                    return (
                      <article className="menu-dish-card" key={dish.id}>
                        <div className="dish-card-top">
                          <div className="dish-title-area">
                            <span
                              className={`dish-type-mark ${
                                String(dish.veg_type || "")
                                  .toLowerCase()
                                  .includes("non")
                                  ? "dish-non-veg"
                                  : "dish-veg"
                              }`}
                              aria-label={dish.veg_type || "Food type unavailable"}
                              title={dish.veg_type || "Food type unavailable"}
                            >
                              <span />
                            </span>
                            <div>
                              <h3>{dish.name || "Untitled dish"}</h3>
                              <p className="dish-description">
                                {dish.description ||
                                  "Description not provided by the current menu service."}
                              </p>
                            </div>
                          </div>
                          {dish.rating !== null &&
                            dish.rating !== undefined &&
                            Number.isFinite(Number(dish.rating)) && (
                              <span className="dish-rating">
                                <Star size={13} fill="currentColor" />
                                {Number(dish.rating).toFixed(1)}
                              </span>
                            )}
                        </div>

                        <div className="dish-details">
                          {dish.veg_type && <span>{dish.veg_type}</span>}
                          {dish.jain_friendly && <span>Jain friendly</span>}
                          {dish.spice_level !== null &&
                            dish.spice_level !== undefined && (
                              <span>
                                <Flame size={13} />
                                Spice {dish.spice_level}
                              </span>
                            )}
                          {Number.isFinite(Number(dish.prep_minutes)) &&
                            dish.prep_minutes !== null &&
                            dish.prep_minutes !== undefined && (
                              <span>
                                <Clock3 size={13} />
                                {dish.prep_minutes} min prep
                              </span>
                            )}
                          {allergens.length > 0 && (
                            <span>Allergens: {allergens.join(", ")}</span>
                          )}
                        </div>

                        <div className="dish-card-footer">
                          <strong className="dish-price">
                            {formatPrice(dish.price)}
                          </strong>
                          <div className="dish-order-controls">
                            <label
                              className="sr-only"
                              htmlFor={`quantity-${dishId}`}
                            >
                              Quantity for {dish.name || "dish"}
                            </label>
                            <input
                              id={`quantity-${dishId}`}
                              className="dish-quantity"
                              type="number"
                              min="1"
                              max="100"
                              step="1"
                              value={quantity}
                              onChange={(event) =>
                                setQuantities((current) => ({
                                  ...current,
                                  [dish.id]: event.target.value,
                                }))
                              }
                            />
                            <button
                              className="add-dish-button"
                              type="button"
                              disabled={
                                !priceAvailable ||
                                addingDishId === dishId
                              }
                              onClick={() => handleAddToCart(dish)}
                            >
                              <Plus size={16} />
                              {addingDishId === dishId
                                ? "Adding..."
                                : "Add to cart"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

export default MenuPage;
