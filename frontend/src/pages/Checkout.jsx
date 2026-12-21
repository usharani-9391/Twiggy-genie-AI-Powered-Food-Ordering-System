
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Phone, ShoppingBag, ArrowLeft } from "lucide-react";
import "./Auth.css";

function Checkout() {
  const navigate = useNavigate();

  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState("Cash on Delivery");

  const cart = JSON.parse(localStorage.getItem("cart") || "[]");

  const totalPrice = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const handleOrder = (event) => {
    event.preventDefault();

    if (cart.length === 0) {
      alert("Your cart is empty!");
      return;
    }

    const order = {
      orderId: "TG" + Date.now(),
      items: cart,
      address,
      phone,
      payment,
      total: totalPrice,
      status: "Order Placed",
      date: new Date().toLocaleString(),
    };

    const previousOrders = JSON.parse(
      localStorage.getItem("orders") || "[]"
    );

    localStorage.setItem(
      "orders",
      JSON.stringify([...previousOrders, order])
    );

    localStorage.removeItem("cart");

    alert("Your order has been placed successfully!");

    navigate("/orders");
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleOrder}>
        <h2>Checkout</h2>
        <p>Complete your delivery details.</p>

        <h3>
          <ShoppingBag size={20} /> Order Summary
        </h3>

        {cart.length === 0 ? (
          <p>Your cart is empty.</p>
        ) : (
          cart.map((item) => (
            <p key={item.id}>
              {item.name} × {item.quantity} — ₹
              {item.price * item.quantity}
            </p>
          ))
        )}

        <h3>Total: ₹{totalPrice}</h3>

        <label>Delivery Address</label>
        <textarea
          className="auth-input"
          placeholder="Enter your complete delivery address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          required
        />

        <label>Phone Number</label>
        <input
          className="auth-input"
          type="tel"
          placeholder="Enter your phone number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          pattern="[0-9]{10}"
          title="Enter a 10-digit phone number"
          required
        />

        <label>Payment Method</label>
        <select
          className="auth-input"
          value={payment}
          onChange={(e) => setPayment(e.target.value)}
        >
          <option>Cash on Delivery</option>
          <option>UPI (Demo)</option>
        </select>

        <button
          className="auth-submit"
          type="submit"
          disabled={cart.length === 0}
        >
          Confirm Order
        </button>

        <Link className="back-home" to="/">
          <ArrowLeft size={16} /> Back to Home
        </Link>
      </form>
    </div>
  );
}

export default Checkout;
