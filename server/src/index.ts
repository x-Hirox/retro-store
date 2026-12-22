import "./loadEnv.js";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";

import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import contentRoutes from "./routes/contentRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import deliveryRoutes from "./routes/deliveryRoutes.js";
import policyPageRoutes from "./routes/policyPageRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import shippingRoutes from "./routes/shippingRoutes.js";
import {
  bogCallback,
  initiatePayment,
  paymentReturn,
  tbcCallback,
} from "./controllers/paymentController.js";
import { bogMerchantConfigured, bogReady } from "./utils/payments.js";
import { requireAuth, orderCreateRateLimit } from "./lib/security/index.js";
import { seedContentIfEmpty } from "./utils/seedContent.js";
import { ensurePolicyPages } from "./utils/policyPageSeed.js";
import { securityHeaders } from "./utils/security.js";
import { seoCrawlerMiddleware } from "./middleware/seoCrawler.js";
import {
  googleMerchantXml,
  robotsTxt,
  sitemapXml,
} from "./controllers/seoController.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  "https://www.retrobit.ge,https://retrobit.ge,https://retro-store.vercel.app,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      try {
        if (new URL(origin).hostname.endsWith(".vercel.app")) {
          callback(null, true);
          return;
        }
      } catch {
        /* ignore */
      }
      callback(null, false);
    },
    credentials: true,
  }),
);
app.use(securityHeaders);
app.get("/sitemap.xml", (req, res) => {
  sitemapXml(req, res).catch((err) => {
    console.error("sitemap.xml:", err);
    if (!res.headersSent) {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res
        .status(200)
        .send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.retrobit.ge/</loc></url></urlset>`,
        );
    }
  });
});
app.get("/robots.txt", robotsTxt);
app.get("/google-merchant.xml", (req, res) => {
  googleMerchantXml(req, res).catch((err) => {
    console.error("google-merchant.xml:", err);
    if (!res.headersSent) {
      res.status(500).type("text/plain").send("feed error");
    }
  });
});
app.use(seoCrawlerMiddleware);
app.post(
  "/api/payments/bog/callback",
  express.raw({ type: "*/*", limit: "200kb" }),
  bogCallback,
);
app.use("/api/uploads", uploadRoutes);
app.use(express.json({ limit: "80kb" }));
app.post("/api/payments/tbc/callback", tbcCallback);
app.post(
  "/api/payments/bog/initiate/:orderId",
  requireAuth,
  orderCreateRateLimit,
  initiatePayment,
);
app.get("/api/payments/return/:orderId", paymentReturn);

app.use((req, _res, next) => {
  if (
    !req.url.startsWith("/api/") &&
    /^\/(products|content|auth|orders)(\/|\?|$)/.test(req.url)
  ) {
    req.url = `/api${req.url}`;
  }
  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/delivery", deliveryRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/policy-pages", policyPageRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/shipping", shippingRoutes);

app.get("/", (_req, res) => {
  res.status(200).send("Retro-Store API is running successfully!");
});

const PORT = process.env.PORT || 10000;
const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error("MONGO_URI აკლია. ჩაწერე server/.env ან Render Environment-ში.");
  process.exit(1);
}
console.log(
  "Cloudinary:",
  process.env.CLOUDINARY_URL || process.env.CLOUDINARY_API_KEY
    ? "env set"
    : "missing",
);
console.log("BOG:", bogReady() ? "env set" : "missing");
console.log("BOG merchant:", bogMerchantConfigured() ? "env set" : "missing");

mongoose.set("sanitizeFilter", true);

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log("MongoDB Atlas ბაზასთან კავშირი დამყარებულია!");
    try {
      await seedContentIfEmpty();
    } catch (err) {
      console.error("seedContentIfEmpty:", err);
    }
    try {
      await ensurePolicyPages();
    } catch (err) {
      console.error("ensurePolicyPages:", err);
    }
    app.listen(PORT, () => {
      console.log(`სერვერი გაეშვა პორტზე: ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("ბაზასთან დაკავშირების შეცდომა:", err);
    process.exit(1);
  });

process.on("uncaughtException", (err) => {
  console.error("uncaughtException:", err);
  process.exit(1);
});
process.on("unhandledRejection", (err) => {
  console.error("unhandledRejection:", err);
  process.exit(1);
});
