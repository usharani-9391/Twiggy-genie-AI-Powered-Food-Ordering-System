import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  Beef,
  CakeSlice,
  Clock3,
  Leaf,
  MapPin,
  Pizza,
  Salad,
  Search,
  ShoppingBag,
  Soup,
  Star,
  UtensilsCrossed,
} from "lucide-react";
import { apiFetch } from "../api";

const categories = [
  { name: "Biryani", icon: Soup, tone: "saffron" },
  { name: "South Indian", icon: Leaf, tone: "green" },
  { name: "Pizza", icon: Pizza, tone: "rose" },
  { name: "Burgers", icon: Beef, tone: "gold" },
  { name: "Healthy", icon: Salad, tone: "mint" },
  { name: "Desserts", icon: CakeSlice, tone: "lilac" },
];

const restaurantPhotos = [
  "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1000&q=85",
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=85",
  "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1000&q=85",
  "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1000&q=85",
];

const heroPhoto =
  "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1400&q=90";

function getRestaurantImage(restaurant, index) {
  return (
    restaurant.image_url ||
    restaurant.image ||
    restaurant.photo_url ||
    restaurant.cover_image ||
    restaurantPhotos[index % restaurantPhotos.length]
  );
}

function getDeliveryEstimate(restaurant) {
  const estimate =
    restaurant.delivery_time ??
    restaurant.delivery_minutes ??
    restaurant.estimated_delivery_minutes ??
    restaurant.delivery_estimate;

  if (typeof estimate === "number" && Number.isFinite(estimate)) {
    return `${estimate} min`;
  }

  if (typeof estimate === "string" && estimate.trim()) {
    return estimate;
  }

  return "ETA unavailable";
}

function RestaurantCard({ restaurant, index }) {
  const rating = Number(restaurant.rating);
  const hasRating =
    restaurant.rating !== null &&
    restaurant.rating !== undefined &&
    Number.isFinite(rating);
  const image = getRestaurantImage(restaurant, index);
  const cuisine =
    typeof restaurant.cuisine === "string" && restaurant.cuisine.trim()
      ? restaurant.cuisine
      : "Cuisine not listed";
  const city =
    typeof restaurant.city === "string" && restaurant.city.trim()
      ? restaurant.city
      : "Location not listed";

  return (
    <Link
      className="restaurant-card"
      to={`/restaurants/${encodeURIComponent(String(restaurant.id))}`}
      state={{ restaurant }}
    >
      <div className="restaurant-photo">
        <img
          src={image}
          alt={`${restaurant.name || "Restaurant"} dining space`}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.visibility = "hidden";
          }}
        />
        {typeof restaurant.is_open === "boolean" && (
          <span
            className={`open-badge ${restaurant.is_open ? "is-open" : "is-closed"}`}
          >
            <span aria-hidden="true" />
            {restaurant.is_open ? "Open now" : "Closed"}
          </span>
        )}
        <span className="photo-arrow" aria-hidden="true">
          <ArrowRight size={17} />
        </span>
      </div>
      <div className="restaurant-card-body">
        <div className="restaurant-title-row">
          <h3>{restaurant.name || "Untitled restaurant"}</h3>
          <span className={`rating-pill ${hasRating ? "" : "rating-missing"}`}>
            <Star size={14} fill={hasRating ? "currentColor" : "none"} />
            {hasRating ? rating.toFixed(1) : "Not rated"}
          </span>
        </div>
        <p className="restaurant-cuisine">{cuisine}</p>
        <div className="restaurant-card-meta">
          <span>
            <MapPin size={15} />
            {city}
          </span>
          <span>
            <Clock3 size={15} />
            {getDeliveryEstimate(restaurant)}
          </span>
        </div>
      </div>
    </Link>
  );
}

function Home() {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [showAllRestaurants, setShowAllRestaurants] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadRestaurants() {
      setLoading(true);
      setLoadError("");

      const query = new URLSearchParams();
      if (selectedCity) {
        query.set("city", selectedCity);
      }

      try {
        const suffix = query.size ? `?${query.toString()}` : "";
        const response = await apiFetch(`/restaurants${suffix}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Restaurant request failed");
        }

        const payload = await response.json();
        const records = Array.isArray(payload)
          ? payload
          : payload.restaurants;

        if (!Array.isArray(records)) {
          throw new Error("Unexpected restaurant response");
        }

        setRestaurants(records);
      } catch (error) {
        if (error.name === "AbortError") {
          return;
        }
        setRestaurants([]);
        setLoadError(
          "We couldn’t load restaurants right now. Check your connection and try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadRestaurants();
    return () => controller.abort();
  }, [selectedCity, retryCount]);

  const filteredRestaurants = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) {
      return restaurants;
    }

    return restaurants.filter((restaurant) =>
      [
        restaurant.name,
        restaurant.cuisine,
        restaurant.description,
        restaurant.city,
      ]
        .filter((value) => typeof value === "string")
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [restaurants, searchTerm]);
  const visibleRestaurants = showAllRestaurants
    ? filteredRestaurants
    : filteredRestaurants.slice(0, 6);

  const submitLocation = (event) => {
    event.preventDefault();
    setSelectedCity(cityInput.trim());
  };

  const selectCategory = (category) => {
    setSearchTerm(category);
    document
      .getElementById("restaurant-list")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="home-page">
      <div className="announcement">
        <span className="announcement-mark" aria-hidden="true">
          ✳
        </span>
        A little more joy in every meal
        <span className="announcement-divider" aria-hidden="true" />
        Discover local favourites
      </div>

      <header className="site-header">
        <Link className="brand" to="/" aria-label="Twiggy Genie home">
          <span className="brand-mark">
            <UtensilsCrossed size={20} strokeWidth={2.4} />
          </span>
          <span className="brand-name">
            Twiggy <strong>Genie</strong>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#categories">Explore</a>
          <a href="#restaurant-list">Restaurants</a>
          <a href="#our-promise">Why Twiggy</a>
        </nav>

        <div className="header-actions">
          <Link className="login-link" to="/login">
            Log in
          </Link>
          <Link className="signup-button" to="/signup">
            Sign up
            <ArrowRight size={16} />
          </Link>
          <Link className="cart-button" to="/cart" aria-label="Open cart">
            <ShoppingBag size={19} />
            <span>Cart</span>
          </Link>
        </div>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-line" />
            YOUR NEXT GREAT BITE
          </p>
          <h1>
            Good food.
            <br />
            <span>Good mood.</span>
          </h1>
          <p className="hero-description">
            Find the flavours you love, from the neighbourhood spots worth
            knowing.
          </p>

          <div className="discovery-panel">
            <form className="location-field" onSubmit={submitLocation}>
              <MapPin size={19} aria-hidden="true" />
              <label className="sr-only" htmlFor="delivery-city">
                Delivery city
              </label>
              <input
                id="delivery-city"
                type="text"
                value={cityInput}
                onChange={(event) => setCityInput(event.target.value)}
                placeholder="Enter your city"
                maxLength={100}
              />
              <button type="submit" aria-label="Set delivery city">
                <ArrowDown size={17} />
              </button>
            </form>
            <span className="panel-divider" aria-hidden="true" />
            <div className="food-search">
              <Search size={20} aria-hidden="true" />
              <label className="sr-only" htmlFor="restaurant-search">
                Search restaurants or cuisines
              </label>
              <input
                id="restaurant-search"
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Restaurant, cuisine, dish..."
              />
              {searchTerm && (
                <button
                  className="clear-search"
                  type="button"
                  onClick={() => setSearchTerm("")}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <p className="location-hint">
            {selectedCity
              ? `Showing restaurants in ${selectedCity}`
              : "Choose a city to find restaurants near you"}
          </p>
        </div>

        <div className="hero-art" aria-label="A colourful meal, ready to enjoy">
          <div className="hero-art-orbit orbit-one" />
          <div className="hero-art-orbit orbit-two" />
          <div className="hero-photo-wrap">
            <img src={heroPhoto} alt="A fresh, colourful meal" />
          </div>
          <div className="hero-note">
            <span className="hero-note-icon">
              <Leaf size={18} />
            </span>
            <span>
              <strong>Find your flavour</strong>
              <small>Made for your kind of day</small>
            </span>
          </div>
          <span className="hero-sparkle sparkle-one" aria-hidden="true">
            ✳
          </span>
          <span className="hero-sparkle sparkle-two" aria-hidden="true">
            ✦
          </span>
        </div>
      </section>

      <section className="category-section content-width" id="categories">
        <div className="section-heading">
          <div>
            <p className="eyebrow">A GOOD PLACE TO START</p>
            <h2>What are you craving?</h2>
          </div>
          <button
            className="text-link"
            type="button"
            onClick={() => {
              setSearchTerm("");
              document
                .getElementById("restaurant-list")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            See all restaurants <ArrowRight size={17} />
          </button>
        </div>

        <div className="category-grid">
          {categories.map(({ name, icon: Icon, tone }) => (
            <button
              className={`category-card tone-${tone}`}
              key={name}
              type="button"
              onClick={() => selectCategory(name)}
            >
              <span className="category-icon">
                <Icon size={25} strokeWidth={1.8} />
              </span>
              <span className="category-name">{name}</span>
              <ArrowRight className="category-arrow" size={16} />
            </button>
          ))}
        </div>
      </section>

      <section className="restaurant-section content-width" id="restaurant-list">
        <div className="section-heading restaurant-heading">
          <div>
            <p className="eyebrow">GOOD THINGS NEARBY</p>
            <h2>{selectedCity ? `Around ${selectedCity}` : "Local favourites"}</h2>
            <p className="section-subtitle">
              Real restaurants, straight from your neighbourhood.
            </p>
          </div>
          <div className="restaurant-heading-actions">
            <span className="restaurant-count">
              {loading
                ? "Finding places..."
                : `${filteredRestaurants.length} ${
                    filteredRestaurants.length === 1 ? "place" : "places"
                  }`}
            </span>
            {!loading && filteredRestaurants.length > 6 && (
              <button
                className="text-link"
                type="button"
                onClick={() => setShowAllRestaurants((shown) => !shown)}
              >
                {showAllRestaurants ? "Show fewer" : "View all"}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="restaurant-grid" aria-label="Loading restaurants">
            {restaurantPhotos.slice(0, 3).map((photo) => (
              <div className="restaurant-skeleton" key={photo}>
                <div className="skeleton-photo" />
                <div className="skeleton-line skeleton-title" />
                <div className="skeleton-line" />
                <div className="skeleton-line skeleton-short" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="empty-state error-state" role="status">
            <div className="empty-state-icon">
              <UtensilsCrossed size={25} />
            </div>
            <h3>We’re having trouble finding the menu</h3>
            <p>{loadError}</p>
            <button
              className="primary-button"
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again <ArrowRight size={16} />
            </button>
          </div>
        ) : filteredRestaurants.length ? (
          <div className="restaurant-grid">
            {visibleRestaurants.map((restaurant, index) => (
              <RestaurantCard
                key={restaurant.id || `${restaurant.name}-${index}`}
                restaurant={restaurant}
                index={index}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Search size={24} />
            </div>
            <h3>
              {searchTerm ? "No matching restaurants" : "No restaurants found"}
            </h3>
            <p>
              {searchTerm
                ? "Try another restaurant name or cuisine."
                : "There are no restaurants to show for this location yet."}
            </p>
            {searchTerm && (
              <button
                className="text-link"
                type="button"
                onClick={() => setSearchTerm("")}
              >
                Clear search <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </section>

      <section className="promise-section content-width" id="our-promise">
        <div className="promise-copy">
          <p className="eyebrow">A TABLE FULL OF POSSIBILITIES</p>
          <h2>Good food has a way of bringing us together.</h2>
          <p>
            Explore the places around you, find a new favourite, and make
            tonight a little more delicious.
          </p>
          <a className="promise-link" href="#restaurant-list">
            Explore restaurants <ArrowRight size={17} />
          </a>
        </div>
        <div className="promise-visual">
          <img
            src="https://images.unsplash.com/photo-1515003197210-e0cd7184f8b5?auto=format&fit=crop&w=1100&q=85"
            alt="A table set with a colourful meal"
            loading="lazy"
          />
          <span className="promise-sticker">Made for<br />good days</span>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-inner content-width">
          <Link className="brand footer-brand" to="/">
            <span className="brand-mark">
              <UtensilsCrossed size={19} strokeWidth={2.4} />
            </span>
            <span className="brand-name">
              Twiggy <strong>Genie</strong>
            </span>
          </Link>
          <p>Find your next favourite, one good meal at a time.</p>
          <span className="footer-copyright">
            © {new Date().getFullYear()} Twiggy Genie
          </span>
        </div>
      </footer>
    </main>
  );
}

export default Home;
