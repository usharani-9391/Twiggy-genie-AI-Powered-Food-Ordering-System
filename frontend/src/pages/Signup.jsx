
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Utensils, User, Mail, Lock } from "lucide-react";
import "./Auth.css";

function Signup() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  const handleSignup = (event) => {
    event.preventDefault();
    setError("");

    // Check password length
    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    // Check password confirmation
    if (password !== confirmPassword) {
      setError("Passwords do not match!");
      return;
    }

    // Get existing users
    const users = JSON.parse(
      localStorage.getItem("users") || "[]"
    );

    // Check duplicate email
    const existingUser = users.find(
      (user) =>
        user.email.toLowerCase() === email.trim().toLowerCase()
    );

    if (existingUser) {
      setError("This email is already registered. Please login.");
      return;
    }

    // Create new user
    const newUser = {
      id: Date.now(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: password,
    };

    // Save user
    localStorage.setItem(
      "users",
      JSON.stringify([...users, newUser])
    );

    alert("Account created successfully! Please login.");

    navigate("/login");
  };

  return (
    <div className="auth-page">
      <div className="auth-card">

        <h2 className="auth-logo">
          <Utensils size={25} /> Twiggy Genie
        </h2>

        <h1>Create Account</h1>

        <p>Join Twiggy Genie and discover delicious food.</p>

        <form onSubmit={handleSignup}>
          <label>Full Name</label>

          <div className="auth-input">
            <User size={18} />

            <input
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <label>Email Address</label>

          <div className="auth-input">
            <Mail size={18} />

            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <label>Password</label>

          <div className="auth-input">
            <Lock size={18} />

            <input
              type="password"
              placeholder="Create a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <label>Confirm Password</label>

          <div className="auth-input">
            <Lock size={18} />

            <input
              type="password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) =>
                setConfirmPassword(e.target.value)
              }
              required
            />
          </div>

          {error && (
            <p style={{ color: "red", marginTop: "10px" }}>
              {error}
            </p>
          )}

          <button type="submit" className="auth-submit">
            Create Account
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?{" "}
          <Link to="/login">Login</Link>
        </p>

        <Link to="/" className="back-home">
          ← Back to Home
        </Link>

      </div>
    </div>
  );
}

export default Signup;
