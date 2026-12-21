
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ShoppingBag,
  Package,
  MapPin,
  Phone,
  CreditCard,
  XCircle,
} from "lucide-react";
import "./Auth.css";

function Orders() {
  const [orders, setOrders] = useState(() => {
    return JSON.parse(localStorage.getItem("orders") || "[]");
  });

  const cancelOrder = (orderId) => {
    const confirmCancel = window.confirm(
      "Are you sure you want to cancel this order?"
    );

    if (!confirmCancel) {
      return;
    }

    const updatedOrders = orders.map((order) =>
      order.orderId === orderId
        ? { ...order, status: "Cancelled" }
        : order
    );

    localStorage.setItem("orders", JSON.stringify(updatedOrders));
    setOrders(updatedOrders);

    alert("Your order has been cancelled!");
  };

  return (
    <div className="auth-page">
      <div className="auth-card orders-card">
        <div className="auth-logo">
          <ShoppingBag size={28} />
          <h2>Twiggy Genie</h2>
        </div>

        <h1>My Orders</h1>
        <p>Track and manage your food orders</p>

        {orders.length === 0 ? (
          <div className="empty-orders">
            <Package size={50} />
            <h3>No orders yet</h3>
            <p>Order your favorite food and it will appear here.</p>

            <Link to="/" className="auth-submit order-link">
              Explore Food
            </Link>
          </div>
        ) : (
          <div className="orders-list">
            {[...orders].reverse().map((order) => (
              <div className="order-item" key={order.orderId}>
                <div className="order-header">
                  <h3>
                    <Package size={20} />
                    {order.orderId}
                  </h3>

                  <span
                    className={`order-status ${
                      order.status === "Cancelled"
                        ? "cancelled-status"
                        : ""
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                <p>
                  <strong>Order Date:</strong> {order.date}
                </p>

                <div className="order-foods">
                  {order.items.map((item) => (
                    <p key={item.id}>
                      {item.name} × {item.quantity} — ₹
                      {item.price * item.quantity}
                    </p>
                  ))}
                </div>

                <p>
                  <MapPin size={16} /> {order.address}
                </p>

                <p>
                  <Phone size={16} /> {order.phone}
                </p>

                <p>
                  <CreditCard size={16} /> {order.payment}
                </p>

                <div className="order-total">
                  Total: ₹{order.total}
                </div>

                {order.status !== "Cancelled" &&
                  order.status !== "Delivered" && (
                    <button
                      className="cancel-order-btn"
                      onClick={() => cancelOrder(order.orderId)}
                    >
                      <XCircle size={18} />
                      Cancel Order
                    </button>
                  )}
              </div>
            ))}
          </div>
        )}

        <Link to="/" className="back-home">
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}

export default Orders;

