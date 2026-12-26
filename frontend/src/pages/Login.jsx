
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Utensils, Mail, Lock } from "lucide-react";
import { apiFetch } from "../api";
import { notifyAuthChange } from "../auth";
import "./Auth.css";

function getUserIdFromToken(token) {
  try {
    const encodedPayload = token.split(".")[1];
    if (!encodedPayload) {
      return null;
    }

    const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded));
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const successMessage = location.state?.message;

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const response = await apiFetch("/auth/login", {
        method: "POST",
        authenticated: false,
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setError(
          response.status === 401
            ? "Invalid email or password."
            : response.status === 422
              ? "Please check your email and password."
              : "Unable to log in right now. Please try again.",
        );
        return;
      }

      const userId = getUserIdFromToken(payload.access_token);
      if (!userId) {
        setError("The sign-in response was invalid. Please try again.");
        return;
      }

      localStorage.setItem("access_token", payload.access_token);
      localStorage.setItem(
        "currentUser",
        JSON.stringify({
          id: userId,
          user_id: userId,
          email: email.trim(),
        }),
      );
      notifyAuthChange();

      const returnTo = location.state?.from;
      navigate(
        typeof returnTo === "string" &&
          returnTo.startsWith("/") &&
          !returnTo.startsWith("//")
          ? returnTo
          : "/",
      );
    } catch {
      setError("Unable to connect to Twiggy Genie. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">

        <h2 className="auth-logo">
          <Utensils size={25} /> Twiggy Genie
        </h2>

        <h1>Welcome Back!</h1>

        <p>Login to discover your favourite food.</p>
        {successMessage && (
          <p role="status" className="auth-success">
            {successMessage}
          </p>
        )}

        <form onSubmit={handleLogin}>
          <label>Email Address</label>

          <div className="auth-input">
            <Mail size={18} />

            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={150}
              required
            />
          </div>

          <label>Password</label>

          <div className="auth-input">
            <Lock size={18} />

            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={128}
              required
            />
          </div>

          {error && (
            <p role="alert" style={{ color: "red", marginTop: "10px" }}>
              {error}
            </p>
          )}

          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? "Signing in..." : "Login"}
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account?{" "}
          <Link to="/signup">Sign Up</Link>
        </p>

        <Link to="/" className="back-home">
          ← Back to Home
        </Link>

      </div>
    </div>
  );
}

export default Login;
