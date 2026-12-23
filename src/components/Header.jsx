
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import "../styles/Header.css";

const svgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

const LoginIcon = () => (
  <svg {...svgProps}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
  </svg>
);
const SignupIcon = () => (
  <svg {...svgProps}>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
    <path d="M19 8v6" />
    <path d="M16 11h6" />
  </svg>
);

const NAV_LINKS = [
  { label: "About", target: "why-choose-us" },
  { label: "Shop by Vehicle", target: "vehicle-finder" },
  { label: "Services", target: "services" },
  { label: "Products", target: "products" },
];

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const scrollTo = (target) => {
    setMenuOpen(false);
    document.getElementById(target)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <header className="site-header">
      <div className="header-main">
        {/* LOGO */}
        <Link to="/" className="header-brand" aria-label="Home">
          <img src={logo} alt="Pedders Logo" className="brand-logo" />
        </Link>

        {/* SEARCH BAR */}
        <input
          className="header-search"
          type="search"
          placeholder="What are you looking for?"
          aria-label="Search products"
        />

        {/* PAGE LINKS (inside the menu on small screens) */}
        <nav
          id="header-nav"
          className={`header-nav ${menuOpen ? "is-open" : ""}`}
          aria-label="Main navigation"
        >
          {NAV_LINKS.map(({ label, target }) => (
            <button
              type="button"
              key={label}
              className="header-link"
              onClick={() => target && scrollTo(target)}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* ACCOUNT BUTTONS */}
        <div className="header-auth">
          <button
            type="button"
            className="header-btn header-btn--outline"
            onClick={() => navigate("/login")}
          >
            <LoginIcon />
            <span>Login</span>
          </button>
          <button
            type="button"
            className="header-btn header-btn--solid"
            onClick={() => navigate("/register")}
          >
            <SignupIcon />
            <span>Sign up</span>
          </button>
        </div>

        {/* MOBILE MENU BUTTON */}
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="header-nav"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </div>
    </header>
  );
}

export default Header;
