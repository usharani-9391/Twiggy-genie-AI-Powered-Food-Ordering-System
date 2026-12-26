import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { apiFetch } from "../api";
import "./Auth.css";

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

function normalizeItems(items) {
  if (!Array.isArray(items)) {
    throw new Error("The order service returned invalid item data.");
  }

  return items.map((item) => {
    const price = Number(item?.price);
    const quantity = Number(item?.quantity);
    const subtotal = Number(item?.subtotal);

    if (
      !item ||
      typeof item !== "object" ||
      item.dish_id === null ||
      item.dish_id === undefined ||
      item.price === null ||
      item.price === undefined ||
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 100 ||
      !Number.isFinite(subtotal) ||
      subtotal < 0
    ) {
      throw new Error("The order service returned invalid item data.");
    }

    return {
      ...item,
      dish_id: String(item.dish_id),
      dish_name: item.dish_name || item.name || "Menu item",
      price,
      quantity,
      subtotal,
    };
  });
}

function formatPrice(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function Checkout() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [authRequired, setAuthRequired] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [completedOrder, setCompletedOrder] = useState(null);

  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState("Cash on Delivery");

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

        const cartItems = normalizeItems(payload?.items);
        const cartTotal = Number(payload?.total_amount);
        if (!Number.isFinite(cartTotal) || cartTotal < 0) {
          throw new Error("The cart service returned an invalid total.");
        }

        setItems(cartItems);
        setTotal(cartTotal);
        setPreview(null);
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

  const handleOrder = async (event) => {
    event.preventDefault();
    setActionError("");
    setSubmitting(true);

    const userId = getCurrentUserId();
    if (!userId || !localStorage.getItem("access_token")) {
      localStorage.removeItem("access_token");
      localStorage.removeItem("currentUser");
      setAuthRequired(true);
      setSubmitting(false);
      return;
    }

    try {
      if (!preview) {
        const response = await apiFetch(
          `/orders/preview/${encodeURIComponent(userId)}`,
          { method: "POST" },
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
              : "We couldn’t preview your order. Please try again.",
          );
        }

        const previewItems = normalizeItems(payload?.cart_items);
        const previewTotal = Number(payload?.total_amount);
        if (
          !payload?.confirmation_id ||
          !Number.isFinite(previewTotal) ||
          previewTotal < 0
        ) {
          throw new Error("The order service returned an invalid preview.");
        }

        setItems(previewItems);
        setTotal(previewTotal);
        setPreview({
          confirmationId: payload.confirmation_id,
        });
        return;
      }

      const response = await apiFetch("/orders/place", {
        method: "POST",
        body: JSON.stringify({
          user_id: userId,
          confirmation_id: preview.confirmationId,
        }),
      });

      if (response.status === 401) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("currentUser");
        setAuthRequired(true);
        return;
      }

      const payload = await readPayload(response);
      if (!response.ok) {
        if ([400, 404, 409].includes(response.status)) {
          setPreview(null);
          setRetryCount((count) => count + 1);
        }
        throw new Error(
          typeof payload?.detail === "string"
            ? payload.detail
            : "We couldn’t place your order. Please try again.",
        );
      }

      if (
        typeof payload?.order_id !== "string" ||
        typeof payload?.order_status !== "string"
      ) {
        throw new Error("The order service returned an invalid confirmation.");
      }

      setCompletedOrder({
        orderId: payload.order_id,
        status: payload.order_status,
      });
      setItems([]);
      setTotal(0);
      setPreview(null);
    } catch (error) {
      setActionError(
        error.message || "Unable to reach the order service. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formatItem = (item) => (
    <p key={item.dish_id}>
      {item.dish_name} × {item.quantity} — {formatPrice(item.subtotal)}
    </p>
  );

  return (
    <div className="auth-page">
      {completedOrder ? (
        <section className="auth-card" aria-live="polite">
          <h2>Order placed successfully</h2>
          <p role="status">
            Your order was placed. Order ID: <strong>{completedOrder.orderId}</strong>
          </p>
          <p>Order status: {completedOrder.status}</p>
          <Link className="back-home" to="/">
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </section>
      ) : (
        <form className="auth-card" onSubmit={handleOrder}>
          <h2>Checkout</h2>
          <p>Complete your delivery details.</p>

          <h3>
            <ShoppingBag size={20} /> Order Summary
          </h3>

          {loading ? (
            <p role="status">Loading your cart...</p>
          ) : authRequired ? (
            <div role="alert">
              <p>Sign in to view your cart and place an order.</p>
              <Link to="/login" state={{ from: "/checkout" }}>
                Sign in
              </Link>
            </div>
          ) : loadError ? (
            <div role="alert">
              <p>{loadError}</p>
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Try again
              </button>
            </div>
          ) : items.length === 0 ? (
            <p>Your cart is empty.</p>
          ) : (
            <>
              {items.map(formatItem)}
              <h3>Total: {formatPrice(total)}</h3>
            </>
          )}

          {actionError && (
            <p role="alert" className="auth-error">
              {actionError}
            </p>
          )}

          {!loading && !authRequired && !loadError && items.length > 0 && (
            <>
              {preview && <p role="status">Order preview ready. Confirm to place your order.</p>}

              <p>
                The order service currently records your account and items, but
                does not save delivery or payment details.
              </p>

              <label>Delivery Address</label>
              <textarea
                className="auth-input"
                placeholder="Enter your complete delivery address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                required
              />

              <label>Phone Number</label>
              <input
                className="auth-input"
                type="tel"
                placeholder="Enter your phone number"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                pattern="[0-9]{10}"
                title="Enter a 10-digit phone number"
                required
              />

              <label>Payment Method</label>
              <select
                className="auth-input"
                value={payment}
                onChange={(event) => setPayment(event.target.value)}
              >
                <option>Cash on Delivery</option>
                <option>UPI (Demo)</option>
              </select>

              <button
                className="auth-submit"
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? preview
                    ? "Placing order..."
                    : "Preparing order..."
                  : preview
                    ? "Place Order"
                    : "Review Order"}
              </button>
            </>
          )}

          <Link className="back-home" to="/">
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </form>
      )}
    </div>
  );
}

export default Checkout;
