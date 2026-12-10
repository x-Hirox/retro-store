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

// Light theme only. Dark mode is disabled; ignore saved preference and system scheme.
localStorage.setItem("theme", "light");
document.body.classList.remove("dark");
document.documentElement.style.colorScheme = "light";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <LanguageProvider>
    <CartProvider>
      <FavoritesProvider>
        <App />
      </FavoritesProvider>
    </CartProvider>
  </LanguageProvider>,
);
