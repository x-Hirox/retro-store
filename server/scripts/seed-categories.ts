import "../src/loadEnv.js";
import mongoose from "mongoose";
import {
  ensureCategories,
  backfillProductCategoryIds,
} from "../src/utils/seedContent.js";
import Category from "../src/models/Category.js";
import Product from "../src/models/Product.js";

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGO_URI missing");
    process.exit(1);
  }
  await mongoose.connect(uri);
  await ensureCategories();
  await backfillProductCategoryIds();
  const cats = await Category.find().sort({ order: 1 }).lean();
  console.log(
    "categories:",
    cats.map((c) => `${c.order}:${c.slug}`).join(" | "),
  );
  const products = await Product.find().select("categoryIds").lean();
  let n = 0;
  for (const p of products) {
    if (Array.isArray(p.categoryIds) && p.categoryIds.length) n++;
  }
  console.log("products with categoryIds:", n, "/", products.length);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
