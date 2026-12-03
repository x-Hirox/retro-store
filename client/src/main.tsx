import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { CartProvider } from "./context/CartContext";
import { LanguageProvider } from "./i18n/LanguageContext";
import { registerServiceWorker } from "./pwa/registerSW";

// 🟢 გლობალურად ვთიშავთ ბრაუზერის სტანდარტულ alert-ფანჯრებს
window.alert = (message?: string) => {
  console.log("Alert suppressed:", message);
};

registerServiceWorker();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <LanguageProvider>
    <CartProvider>
      <App />
    </CartProvider>
  </LanguageProvider>,
);
