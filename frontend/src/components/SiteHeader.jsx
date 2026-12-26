import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  LogOut,
  ShoppingBag,
  UtensilsCrossed,
  UserRound,
} from "lucide-react";
import { AUTH_CHANGE_EVENT, clearAuthState } from "../auth";

function readAccount() {
  let user;
  try {
    user = JSON.parse(localStorage.getItem("currentUser") || "null");
  } catch {
    user = null;
  }

  const userId = user?.id || user?.user_id;
  let profile = {};
  if (typeof userId === "string" && userId) {
    try {
      profile = JSON.parse(
        localStorage.getItem(`userProfile_${userId}`) || "{}",
      );
    } catch {
      profile = {};
    }
  }

  const email =
    typeof user?.email === "string" && user.email.trim()
      ? user.email.trim()
      : "";
  const name =
    [profile?.name, user?.name, user?.full_name].find(
      (value) => typeof value === "string" && value.trim(),
    )?.trim() ||
    (email ? email.split("@")[0] : "Your account");

  return {
    isAuthenticated: Boolean(localStorage.getItem("access_token")),
    name,
    email,
  };
}

function SiteHeader({ className = "" }) {
  const location = useLocation();
  const navigate = useNavigate();
  const profileMenuRef = useRef(null);
  const profileButtonRef = useRef(null);
  const [account, setAccount] = useState(readAccount);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState(null);

  useEffect(() => {
    const refreshAccount = () => setAccount(readAccount());
    window.addEventListener(AUTH_CHANGE_EVENT, refreshAccount);
    window.addEventListener("storage", refreshAccount);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, refreshAccount);
      window.removeEventListener("storage", refreshAccount);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }

    const closeOutside = (event) => {
      if (!profileMenuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        profileButtonRef.current?.focus();
      }
    };
    const updateDropdownPosition = () => {
      const button = profileButtonRef.current;
      if (!button) {
        return;
      }
      const bounds = button.getBoundingClientRect();
      setDropdownPosition({
        top: bounds.bottom + 8,
        right: 12,
      });
    };

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", updateDropdownPosition);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", updateDropdownPosition);
    };
  }, [menuOpen]);

  const logout = () => {
    clearAuthState();
    setMenuOpen(false);
    navigate("/login", { replace: true });
  };
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={`site-header ${className}`.trim()}>
      <Link
        className="brand"
        to="/"
        aria-label="Twiggy Genie home"
        onClick={closeMenu}
      >
        <span className="brand-mark">
          <UtensilsCrossed size={20} strokeWidth={2.4} />
        </span>
        <span className="brand-name">
          Twiggy <strong>Genie</strong>
        </span>
      </Link>

      <nav className="main-nav" aria-label="Main navigation">
        <Link to="/#categories" onClick={closeMenu}>Explore</Link>
        <Link to="/#restaurant-list" onClick={closeMenu}>Restaurants</Link>
        <Link to="/#our-promise" onClick={closeMenu}>Why Twiggy</Link>
      </nav>

      <div className="header-actions">
        {account.isAuthenticated ? (
          <div className="profile-menu" ref={profileMenuRef}>
            <button
              className="profile-trigger"
              type="button"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls="profile-dropdown"
              onClick={() => {
                if (!menuOpen) {
                  const bounds = profileButtonRef.current.getBoundingClientRect();
                  setDropdownPosition({
                    top: bounds.bottom + 8,
                    right: 12,
                  });
                }
                setMenuOpen((open) => !open);
              }}
              ref={profileButtonRef}
            >
              <UserRound size={18} aria-hidden="true" />
              <span className="profile-trigger-name">{account.name}</span>
              <ChevronDown size={15} aria-hidden="true" />
            </button>
            {menuOpen && (
              <div
                className="profile-dropdown"
                id="profile-dropdown"
                role="dialog"
                aria-label="Profile menu"
                style={{
                  "--profile-dropdown-top": `${dropdownPosition?.top || 0}px`,
                  "--profile-dropdown-right": `${dropdownPosition?.right || 0}px`,
                }}
              >
                <div className="profile-account-details">
                  <span>Account details</span>
                  <strong>{account.name}</strong>
                  <small>{account.email || "Email not available"}</small>
                </div>
                <Link to="/profile" onClick={() => setMenuOpen(false)}>
                  My Profile
                </Link>
                <Link to="/orders" onClick={() => setMenuOpen(false)}>
                  My Orders
                </Link>
                <button type="button" onClick={logout}>
                  <LogOut size={16} aria-hidden="true" />
                  Logout
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <Link className="login-link" to="/login">
              Log in
            </Link>
            <Link className="signup-button" to="/signup">
              Sign up
              <ArrowRight size={16} />
            </Link>
          </>
        )}
        <Link
          className="cart-button"
          to="/cart"
          aria-label="Open cart"
          aria-current={location.pathname === "/cart" ? "page" : undefined}
          onClick={closeMenu}
        >
          <ShoppingBag size={19} />
          <span>Cart</span>
        </Link>
      </div>
    </header>
  );
}

export default SiteHeader;
