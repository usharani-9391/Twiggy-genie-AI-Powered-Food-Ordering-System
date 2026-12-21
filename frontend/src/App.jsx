
import { useState, useEffect } from "react";
import { Link, Routes, Route, useNavigate } from "react-router-dom";

import {
  Utensils,
  ShoppingCart,
  Bot,
  Send,
  MapPin,
  Sparkles,
  Plus,
  Minus,
  Trash2,
  Search,
} from "lucide-react";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Profile from "./pages/Profile";
import Orders from "./pages/Orders";
import Checkout from "./pages/Checkout";
import ProtectedRoute from "./ProtectedRoute";

import "./App.css";

// Sample Food Dataset
const foodItems = [
  {
    id: 1,
    name: "Chicken Biryani",
    description: "Aromatic basmati rice with spicy chicken",
    price: 249,
    type: "Non-Veg",
    restaurant: "Urban Spice",
    image:
      "https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&auto=format&fit=crop&q=80",
  },
  {
    id: 2,
    name: "Paneer Butter Masala",
    description: "Creamy paneer curry with rich tomato gravy",
    price: 199,
    type: "Veg",
    restaurant: "Green Bowl",
    image:
      "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=600&auto=format&fit=crop&q=80",
  },
  {
    id: 3,
    name: "Masala Dosa",
    description: "Crispy dosa served with potato masala",
    price: 99,
    type: "Veg",
    restaurant: "Spice Garden",
    image:
      "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=600&auto=format&fit=crop&q=80",
  },
  {
    id: 4,
    name: "Veg Pizza",
    description: "Delicious pizza topped with fresh vegetables",
    price: 229,
    type: "Veg",
    restaurant: "Urban Spice",
    image:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80",
  },
];

// Homepage
function Home() {
  const navigate = useNavigate();

  const [message, setMessage] = useState("");

  const [chatMessages, setChatMessages] = useState([
    {
      sender: "genie",
      text: "Hello! I'm Twiggy Genie. I can help you find food, explore restaurants, and order your favorite meals. What are you craving today?",
    },
  ]);

  const [currentUser, setCurrentUser] = useState(() => {
    return JSON.parse(localStorage.getItem("currentUser") || "null");
  });

  const cartKey = currentUser
    ? `cart_${currentUser.id}`
    : "cart_guest";

  const [cart, setCart] = useState(() => {
    return JSON.parse(localStorage.getItem(cartKey) || "[]");
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [foodFilter, setFoodFilter] = useState("All");
  const [restaurantFilter, setRestaurantFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("default");

  // Save cart whenever cart changes
  useEffect(() => {
    localStorage.setItem(cartKey, JSON.stringify(cart));
  }, [cart, cartKey]);

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("currentUser");
    setCurrentUser(null);
    setCart([]);
    alert("You have been logged out!");
  };

  // Add food to cart
  const addToCart = (food) => {
    setCart((previousCart) => {
      const existingItem = previousCart.find(
        (item) => item.id === food.id
      );

      if (existingItem) {
        return previousCart.map((item) =>
          item.id === food.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previousCart, { ...food, quantity: 1 }];
    });
  };

  // Increase quantity
  const increaseQuantity = (id) => {
    setCart((previousCart) =>
      previousCart.map((item) =>
        item.id === id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  };

  // Decrease quantity
  const decreaseQuantity = (id) => {
    setCart((previousCart) =>
      previousCart
        .map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  // Remove item
  const removeFromCart = (id) => {
    setCart((previousCart) =>
      previousCart.filter((item) => item.id !== id)
    );
  };

  // Cart totals
  const totalItems = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const totalPrice = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  // Search, filter and sort food
  const filteredFood = foodItems
    .filter((food) =>
      `${food.name} ${food.description} ${food.restaurant}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
    )
    .filter((food) =>
      foodFilter === "All" ? true : food.type === foodFilter
    )
    .filter((food) =>
      restaurantFilter === "All"
        ? true
        : food.restaurant === restaurantFilter
    )
    .sort((a, b) => {
      if (sortOrder === "low") {
        return a.price - b.price;
      }

      if (sortOrder === "high") {
        return b.price - a.price;
      }

      return a.id - b.id;
    });

  // Checkout
  const handleCheckout = () => {
    if (cart.length === 0) {
      alert("Your cart is empty!");
      return;
    }

    if (!currentUser) {
      alert("Please login before checkout!");
      navigate("/login");
      return;
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    navigate("/checkout");
  };

  // Genie Chat
  const handleSendMessage = () => {
    if (!message.trim()) return;

    const userMessage = message.trim();

    setChatMessages((previousMessages) => [
      ...previousMessages,
      {
        sender: "user",
        text: userMessage,
      },
      {
        sender: "genie",
        text: "Thanks for your message! I'm getting smarter. Soon I'll help you search restaurants, recommend dishes, and place orders using AI.",
      },
    ]);

    setMessage("");
  };

  return (
    <div className="app-container">

      {/* Navbar */}
      <nav className="navbar">
        <Link to="/" className="logo">
          <Utensils size={28} />
          <span>Twiggy Genie</span>
        </Link>

        <div className="nav-links">
          <Link to="/">Home</Link>
          <a href="#restaurants">Restaurants</a>
          <a href="#menu">Food Menu</a>
          <a href="#cart">My Cart ({totalItems})</a>

          {currentUser ? (
            <>
              <Link to="/orders">My Orders</Link>
              <Link to="/profile">My Profile</Link>

              <span className="welcome-user">
                Welcome, {currentUser.name}
              </span>

              <button
                className="logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/signup">Sign Up</Link>
            </>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <span className="hero-tag">
            <Sparkles size={18} />
            AI-Powered Food Ordering
          </span>

          <h1>
            Delicious Food,
            <br />
            <span>Delivered To You</span>
          </h1>

          <p>
            Discover your favorite food, order easily, and enjoy
            delicious meals with Twiggy Genie.
          </p>

          <a href="#menu" className="hero-btn">
            Explore Food
          </a>
        </div>

        <div className="hero-image">
          <img
            src="https://images.unsplash.com/photo-1547592180-85f173990554?w=800&auto=format&fit=crop&q=80"
            alt="Delicious food"
          />
        </div>
      </section>

      {/* Restaurants */}
      <section className="restaurants-section" id="restaurants">
        <div className="section-heading">
          <h2>Popular Restaurants</h2>
          <p>Explore delicious food from popular restaurants</p>
        </div>

        <div className="restaurant-grid">
          <div className="restaurant-card">
            <img
              src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&auto=format&fit=crop&q=80"
              alt="Urban Spice"
            />
            <h3>Urban Spice</h3>
            <p>Indian • Biryani • Fast Food</p>
            <span>
              <MapPin size={16} /> Vijayawada
            </span>
          </div>

          <div className="restaurant-card">
            <img
              src="https://images.unsplash.com/photo-1552566626-52f8b828add9?w=600&auto=format&fit=crop&q=80"
              alt="Green Bowl"
            />
            <h3>Green Bowl</h3>
            <p>Healthy • Vegetarian • Salads</p>
            <span>
              <MapPin size={16} /> Vijayawada
            </span>
          </div>

          <div className="restaurant-card">
            <img
              src="https://images.unsplash.com/photo-1559339352-11d035aa65de?w=600&auto=format&fit=crop&q=80"
              alt="Spice Garden"
            />
            <h3>Spice Garden</h3>
            <p>South Indian • Chinese • Meals</p>
            <span>
              <MapPin size={16} /> Vijayawada
            </span>
          </div>
        </div>
      </section>

      {/* Food Menu */}
      <section className="menu-section" id="menu">
        <div className="section-heading">
          <h2>Our Food Menu</h2>
          <p>Choose your favorite food and add it to your cart</p>
        </div>

        {/* Search and Filters */}
        <div className="food-controls">
          <div className="search-box">
            <Search size={20} />

            <input
              type="text"
              placeholder="Search food..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className="food-filter-select"
            value={foodFilter}
            onChange={(e) => setFoodFilter(e.target.value)}
            aria-label="Filter by food type"
          >
            <option value="All">All Foods</option>
            <option value="Veg">Vegetarian</option>
            <option value="Non-Veg">Non-Vegetarian</option>
          </select>

          <select
            className="food-filter-select"
            value={restaurantFilter}
            onChange={(e) => setRestaurantFilter(e.target.value)}
            aria-label="Filter by restaurant"
          >
            <option value="All">All Restaurants</option>
            <option value="Urban Spice">Urban Spice</option>
            <option value="Green Bowl">Green Bowl</option>
            <option value="Spice Garden">Spice Garden</option>
          </select>

          <select
            className="food-filter-select"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            aria-label="Sort food by price"
          >
            <option value="default">Default Sorting</option>
            <option value="low">Price: Low to High</option>
            <option value="high">Price: High to Low</option>
          </select>
        </div>

        {/* Food Cards */}
        <div className="food-grid">
          {filteredFood.length > 0 ? (
            filteredFood.map((food) => (
              <div className="food-card" key={food.id}>
                <img src={food.image} alt={food.name} />

                <div className="food-card-content">
                  <span className="food-type">{food.type}</span>

                  <h3>{food.name}</h3>

                  <p className="food-restaurant">
                    {food.restaurant}
                  </p>

                  <p>{food.description}</p>

                  <div className="food-card-footer">
                    <span className="food-price">
                      ₹{food.price}
                    </span>

                    <button
                      className="add-cart-btn"
                      onClick={() => addToCart(food)}
                    >
                      <Plus size={18} />
                      Add
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="no-food-message">
              No food items found. Try another search.
            </p>
          )}
        </div>
      </section>

      {/* Shopping Cart */}
      <section className="cart-section" id="cart">
        <div className="section-heading">
          <h2>
            <ShoppingCart size={26} />
            My Cart
          </h2>
          <p>Review your selected food items</p>
        </div>

        {cart.length === 0 ? (
          <div className="empty-cart">
            <ShoppingCart size={45} />
            <h3>Your cart is empty</h3>
            <p>Add delicious food items to get started!</p>
          </div>
        ) : (
          <div className="cart-content">
            {cart.map((item) => (
              <div className="cart-item" key={item.id}>
                <div className="cart-item-info">
                  <h3>{item.name}</h3>
                  <p>₹{item.price} per item</p>
                  <p className="food-restaurant">
                    {item.restaurant}
                  </p>
                </div>

                <div className="quantity-controls">
                  <button
                    onClick={() => decreaseQuantity(item.id)}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>

                  <span>{item.quantity}</span>

                  <button
                    onClick={() => increaseQuantity(item.id)}
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                <span className="cart-item-price">
                  ₹{item.price * item.quantity}
                </span>

                <button
                  className="remove-cart-btn"
                  onClick={() => removeFromCart(item.id)}
                  aria-label="Remove item"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}

            <div className="cart-summary">
              <h3>Total Items: {totalItems}</h3>
              <h2>Total: ₹{totalPrice}</h2>

              <button
                className="checkout-btn"
                onClick={handleCheckout}
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        )}
      </section>

      {/* AI Genie Chat */}
      <section className="genie-section">
        <div className="section-heading">
          <h2>
            <Bot size={28} />
            Meet Twiggy Genie
          </h2>
          <p>Your smart food ordering assistant</p>
        </div>

        <div className="genie-chat">
          <div className="chat-messages">
            {chatMessages.map((chat, index) => (
              <div
                key={index}
                className={`chat-message ${chat.sender}`}
              >
                {chat.sender === "genie" && <Bot size={22} />}

                <div className="chat-bubble">
                  {chat.text}
                </div>

                {chat.sender === "user" && (
                  <span className="user-avatar">You</span>
                )}
              </div>
            ))}
          </div>

          <div className="chat-input">
            <input
              type="text"
              placeholder="Ask Genie about food..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleSendMessage();
                }
              }}
            />

            <button
              onClick={handleSendMessage}
              aria-label="Send message"
            >
              <Send size={20} />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <h3>Twiggy Genie</h3>
        <p>AI-Powered Food Ordering Agent</p>
        <p>Delicious food, delivered with intelligence.</p>
        <span>© 2026 Twiggy Genie. All rights reserved.</span>
      </footer>
    </div>
  );
}

// App Routes
function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />

      <Route
        path="/orders"
        element={
          <ProtectedRoute>
            <Orders />
          </ProtectedRoute>
        }
      />

      <Route
        path="/checkout"
        element={
          <ProtectedRoute>
            <Checkout />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default App;
