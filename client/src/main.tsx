import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { CartProvider } from "./context/CartContext";
import { FavoritesProvider } from "./context/FavoritesContext";
import { LanguageProvider } from "./i18n/LanguageContext";
import { registerServiceWorker } from "./pwa/registerSW";

// 🟢 გლობალურად ვთიშავთ ბრაუზერის სტანდარტულ alert-ფანჯრებს
window.alert = (message?: string) => {
  console.log("Alert suppressed:", message);
};

registerServiceWorker();

// Theme bootstrap: first visit is always light; ignore system color scheme.
const savedTheme = localStorage.getItem("theme");
const bootTheme = savedTheme === "dark" ? "dark" : "light";
if (!savedTheme) localStorage.setItem("theme", "light");
document.body.classList.toggle("dark", bootTheme === "dark");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <LanguageProvider>
    <CartProvider>
      <FavoritesProvider>
        <App />
      </FavoritesProvider>
    </CartProvider>
  </LanguageProvider>,
);
