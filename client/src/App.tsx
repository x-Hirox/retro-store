import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Favorites from "./pages/Favorites";
import Login from "./pages/Login";
import Register from "./pages/Register";
import { useCart } from "./context/CartContext";
import { useEffect, useState } from "react";
import Checkout from "./pages/Checkout";
import ForgotPassword from "./pages/ForgotPassword";
import Admin from "./pages/Admin";
import AdminRoute from "./components/AdminRoute";
import PrivateRoute from "./components/PrivateRoute";
import Profile from "./pages/Profile";
import CategoryView from "./pages/CategoryView";
import CatalogList from "./pages/CatalogList";
import Header from "./components/Header";
import OrderSuccess from "./pages/OrderSuccess";
import { VerifyEmail } from "./pages/VerifyEmail";
import ResetPassword from "./pages/ResetPassword";
import CartDrawer from "./components/CartDrawer";
import SiteFooter from "./components/SiteFooter";
import AuthModal from "./components/AuthModal";
import { AuthModalProvider } from "./context/AuthModalContext";
import Arcade from "./pages/Arcade";
import Sell from "./pages/Sell";
import Gifts from "./pages/Gifts";
import Returns from "./pages/Returns";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import AnalyticsRouteTracker from "./components/AnalyticsRouteTracker";
import ScrollToTop from "./components/ScrollToTop";
import InstallPrompt from "./pwa/InstallPrompt";
import { FALLBACK_BRAND_NAV } from "./data/fallbackCategories";
import { notifyAuthChanged } from "./lib/authSession";

export default function App() {
  const { cart } = useCart();
  const totalItems = cart.reduce(
    (sum: number, item: { quantity: number }) => sum + item.quantity,
    0,
  );
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const storedToken = localStorage.getItem("token");
    setToken(storedToken);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    notifyAuthChanged();
    alert("თქვენ წარმატებით გამოხვედით სისტემიდან.");
    window.location.href = "/";
  };

  return (
    <Router>
      <ScrollToTop />
      <AnalyticsRouteTracker />
      <AuthModalProvider>
      <div
        className="site-shell"
        style={{
          minHeight: "100vh",
          color: "var(--text)",
          width: "100%",
          margin: 0,
          padding: 0,
          boxSizing: "border-box",
          /* overflow-x:hidden here breaks position:sticky/fixed chrome ancestry;
             clip horizontal bleed on #root/html instead */
          transition: "background-color 0.2s ease, color 0.2s ease",
        }}
      >
        <style>
          {`
            .neon-btn {
              transition: transform 0.28s ease, box-shadow 0.28s ease;
            }
            .neon-btn:hover {
              box-shadow: 0 0 12px #00f3ff88;
              transform: translateY(-1px);
            }
            @media (max-width: 768px) {
              .main-nav-bar {
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
              }
            }
          `}
        </style>

        <Header
          categoriesData={FALLBACK_BRAND_NAV}
          totalItems={totalItems}
          token={token}
          onLogout={handleLogout}
        />

        <div style={{ width: "100%", boxSizing: "border-box" }}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/play" element={<Arcade />} />
            <Route path="/sell" element={<Sell />} />
            <Route path="/gifts" element={<Gifts />} />
            <Route path="/bestsellers" element={<CatalogList />} />
            <Route path="/newest" element={<CatalogList />} />
            <Route path="/catalog/:kind" element={<CatalogList />} />
            <Route path="/product/:slugId" element={<ProductDetail />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route
              path="/profile"
              element={
                <PrivateRoute>
                  <Profile />
                </PrivateRoute>
              }
            />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/returns" element={<Returns />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <Admin />
                </AdminRoute>
              }
            />

            <Route path="/category/:platform/:sub?" element={<CategoryView />} />
            <Route path="/order-success/:id" element={<OrderSuccess />} />
          </Routes>
        </div>
        <SiteFooter />
        <CartDrawer />
        <AuthModal />
        <InstallPrompt />
      </div>
      </AuthModalProvider>
    </Router>
  );
}
