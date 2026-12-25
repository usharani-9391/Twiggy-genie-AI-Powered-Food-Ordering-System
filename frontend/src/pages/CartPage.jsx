import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { apiFetch } from "../api";
import "./Cart.css";

function getCurrentUserId() {
  try {
    const currentUser = JSON.parse(
      localStorage.getItem("currentUser") || "null",
    );
    const id = currentUser?.id || currentUser?.user_id;
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}

async function readPayload(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function formatPrice(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function CartPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [authRequired, setAuthRequired] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [busyDishId, setBusyDishId] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const userId = getCurrentUserId();
    const token = localStorage.getItem("access_token");

    async function loadCart() {
      setLoading(true);
      setLoadError("");
      setAuthRequired(false);

      if (!userId || !token) {
        setAuthRequired(true);
        setLoading(false);
        return;
      }

      try {
        const response = await apiFetch(
          `/cart/${encodeURIComponent(userId)}`,
          { signal: controller.signal },
        );

        if (response.status === 401) {
          localStorage.removeItem("access_token");
          localStorage.removeItem("currentUser");
          setAuthRequired(true);
          return;
        }

        const payload = await readPayload(response);
        if (!response.ok) {
          throw new Error(
            typeof payload?.detail === "string"
              ? payload.detail
              : "We couldn’t load your cart. Please try again.",
          );
        }

        if (
          !Array.isArray(payload?.items) ||
          payload.items.some((item) => {
            if (!item || typeof item !== "object") {
              return true;
            }
            const price = Number(item.price);
            const quantity = Number(item.quantity);
            return (
              !item.dish_id ||
              item.price === null ||
              item.price === undefined ||
              !Number.isFinite(price) ||
              price < 0 ||
              !Number.isInteger(quantity) ||
              quantity < 1 ||
              quantity > 100
            );
          })
        ) {
          throw new Error("The cart service returned invalid item data.");
        }

        setItems(
          payload.items.map((item) => ({
            ...item,
            dish_id: String(item.dish_id),
            price: Number(item.price),
            quantity: Number(item.quantity),
          })),
        );
      } catch (error) {
        if (error.name === "AbortError") {
          return;
        }
        setLoadError(
          error.message || "We couldn’t load your cart. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCart();
    return () => controller.abort();
  }, [retryCount]);

  const runCartAction = async (item, path, method, body, onSuccess) => {
    setBusyDishId(item.dish_id);
    setActionError("");

    try {
      const response = await apiFetch(path, {
        method,
        body: JSON.stringify(body),
      });
      const payload = await readPayload(response);

      if (response.status === 401) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("currentUser");
        setAuthRequired(true);
        return;
      }

      if (!response.ok) {
        setActionError(
          typeof payload?.detail === "string"
            ? payload.detail
            : "That cart change didn’t go through. Please try again.",
        );
        return;
      }

      onSuccess();
    } catch {
      setActionError("Unable to reach the cart service. Please try again.");
    } finally {
      setBusyDishId("");
    }
  };

  const updateQuantity = (item, quantity) => {
    if (quantity < 1 || quantity > 100 || quantity === item.quantity) {
      return;
    }

    runCartAction(
      item,
      "/cart/update",
      "PUT",
      { dish_id: item.dish_id, quantity },
      () => {
        setItems((currentItems) =>
          currentItems.map((currentItem) =>
            currentItem.dish_id === item.dish_id
              ? { ...currentItem, quantity }
              : currentItem,
          ),
        );
      },
    );
  };

  const removeItem = (item) => {
    runCartAction(
      item,
      "/cart/remove",
      "DELETE",
      { dish_id: item.dish_id },
      () => {
        setItems((currentItems) =>
          currentItems.filter(
            (currentItem) => currentItem.dish_id !== item.dish_id,
          ),
        );
      },
    );
  };

  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  return (
    <main className="cart-page">
      <header className="site-header cart-site-header">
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
          <Link className="login-link" to="/profile">
            Account
          </Link>
          <Link className="cart-button" to="/cart" aria-current="page">
            <ShoppingBag size={19} />
            <span>Cart</span>
          </Link>
        </div>
      </header>

      <div className="cart-content">
        <Link className="cart-back-link" to="/">
          <ArrowLeft size={16} />
          Continue shopping
        </Link>

        <div className="cart-heading">
          <div>
            <p className="cart-eyebrow">A GOOD MEAL IS CLOSE</p>
            <h1>Your cart</h1>
          </div>
          {!loading && !loadError && !authRequired && (
            <span className="cart-count">
              {items.length} {items.length === 1 ? "item" : "items"}
            </span>
          )}
        </div>

        {loading ? (
          <section className="cart-state" aria-label="Loading your cart">
            <div className="cart-state-icon">
              <ShoppingBag size={25} />
            </div>
            <h2>Loading your cart...</h2>
          </section>
        ) : authRequired ? (
          <section className="cart-state" role="alert">
            <div className="cart-state-icon">
              <ShoppingBag size={25} />
            </div>
            <h2>Sign in to view your cart</h2>
            <p>Your cart is available after you sign in to your account.</p>
            <Link
              className="cart-primary-link"
              to="/login"
              state={{ from: "/cart" }}
            >
              Sign in <ArrowRight size={16} />
            </Link>
          </section>
        ) : loadError ? (
          <section className="cart-state" role="alert">
            <div className="cart-state-icon">
              <ShoppingBag size={25} />
            </div>
            <h2>Cart unavailable</h2>
            <p>{loadError}</p>
            <button
              className="cart-primary-link"
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again <ArrowRight size={16} />
            </button>
          </section>
        ) : items.length === 0 ? (
          <section className="cart-state">
            <div className="cart-state-icon">
              <ShoppingBag size={25} />
            </div>
            <h2>Your cart is empty</h2>
            <p>Find a restaurant and add something delicious to get started.</p>
            <Link className="cart-primary-link" to="/#restaurant-list">
              Browse restaurants <ArrowRight size={16} />
            </Link>
          </section>
        ) : (
          <div className="cart-layout">
            <section className="cart-items-panel" aria-label="Cart items">
              {actionError && (
                <div className="cart-action-error" role="alert">
                  <span>{actionError}</span>
                  <button
                    type="button"
                    onClick={() => setRetryCount((count) => count + 1)}
                  >
                    Refresh cart
                  </button>
                </div>
              )}
              {items.map((item) => {
                const busy = Boolean(busyDishId);
                const subtotal = item.price * item.quantity;

                return (
                  <article className="cart-item" key={item.dish_id}>
                    <div className="cart-item-info">
                      <span className="cart-item-restaurant">
                        {item.restaurant_name || "Restaurant"}
                      </span>
                      <h2>{item.dish_name || "Menu item"}</h2>
                      <span className="cart-item-unit">
                        {formatPrice(item.price)} each
                      </span>
                    </div>

                    <div className="cart-item-controls">
                      <div className="cart-quantity-control">
                        <button
                          type="button"
                          aria-label={`Decrease ${item.dish_name || "item"} quantity`}
                          disabled={busy || item.quantity <= 1}
                          onClick={() => updateQuantity(item, item.quantity - 1)}
                        >
                          <Minus size={15} />
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase ${item.dish_name || "item"} quantity`}
                          disabled={busy || item.quantity >= 100}
                          onClick={() => updateQuantity(item, item.quantity + 1)}
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                      <strong className="cart-item-subtotal">
                        {formatPrice(subtotal)}
                      </strong>
                      <button
                        className="cart-remove-button"
                        type="button"
                        aria-label={`Remove ${item.dish_name || "item"} from cart`}
                        disabled={busy}
                        onClick={() => removeItem(item)}
                      >
                        <Trash2 size={17} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>

            <aside className="cart-summary">
              <p className="cart-summary-eyebrow">ORDER SUMMARY</p>
              <div className="cart-summary-row">
                <span>Items ({items.length})</span>
                <span>{formatPrice(total)}</span>
              </div>
              <div className="cart-summary-row cart-total-row">
                <strong>Total</strong>
                <strong>{formatPrice(total)}</strong>
              </div>
              <p className="cart-summary-note">
                Delivery fees, if applicable, are shown at checkout.
              </p>
              <button
                className="cart-checkout-button"
                type="button"
                disabled={Boolean(busyDishId)}
                onClick={() => navigate("/checkout")}
              >
                Proceed to checkout <ArrowRight size={17} />
              </button>
              <Link className="cart-summary-back" to="/#restaurant-list">
                <ArrowLeft size={15} />
                Add more items
              </Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

export default CartPage;
