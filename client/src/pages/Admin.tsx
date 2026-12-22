import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  getProducts,
  createProduct,
  deleteProduct,
  updateProduct,
} from "../services/productService";
import type {
  ICategory,
  IPlatformCard,
  IProduct,
  IProductColor,
} from "../types";
import AdminContent from "./AdminContent";
import ImageUrlField, {
  GalleryImagesField,
  ProductColorsField,
} from "../components/ImageUrlField";
import AdminDashboard from "./admin/AdminDashboard";
import AdminOrders from "./admin/AdminOrders";
import AdminCustomers from "./admin/AdminCustomers";
import AdminPolicyPages from "./admin/AdminPolicyPages";
import AdminInvoices from "./admin/AdminInvoices";
import AdminSellValuation from "./admin/AdminSellValuation";
import AdminSellQuotes from "./admin/AdminSellQuotes";
import AdminShipping from "./admin/AdminShipping";
import { getPlatformCards } from "../services/contentService";
import { getCategories } from "../services/categoryService";
import { comparePlatformCards } from "../utils/platformCatalog";
import { isBannerProduct } from "../utils/pricing";
import PlatformMultiSelect from "../components/PlatformMultiSelect";
import { productPlatforms } from "../utils/productPlatforms";
import SeoHead from "../components/SeoHead";
import AdminSaveBanner from "../components/AdminSaveBanner";
import { saveErrorMessage, type AdminSaveStatus } from "../utils/adminSave";
import {
  parseTags,
  productSearchText,
  stripGiftTags,
  syncGiftTags,
} from "../utils/tags";
import {
  findCategoryByRoute,
  inferCategoryIds,
  isGiftCategory,
  platformsRequiredForProduct,
} from "../utils/categoryMatch";
import { brandKey, inferProductBrand } from "../utils/brandMatch";
import {
  CONDITION_OPTIONS,
  conditionLabel,
  parseCondition,
  productCondition,
  type ProductCondition,
} from "../utils/productCondition";
import {
  KIND_OPTIONS,
  kindLabel,
  parseKind,
  productKind,
  type ProductKind,
} from "../utils/productKind";
import {
  adminColorVariants,
  buildColorPayload,
  colorStock,
  totalStock,
} from "../utils/productColors";
import { toYoutubeEmbedUrl, toYoutubeWatchUrl } from "../utils/youtube";

type Tab =
  | "overview"
  | "orders"
  | "products"
  | "banners"
  | "content"
  | "sell"
  | "shipping"
  | "policies"
  | "invoices"
  | "customers";

export default function Admin() {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [orderFilter, setOrderFilter] = useState("all");
  const [products, setProducts] = useState<IProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [productQ, setProductQ] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "sold">("all");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("");
  const [stock, setStock] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [category, setCategory] = useState("PlayStation");
  const [platformCards, setPlatformCards] = useState<IPlatformCard[]>([]);
  const [catalogCategories, setCatalogCategories] = useState<ICategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const isBannerEditor = activeTab === "banners";
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [genre, setGenre] = useState("");
  const [tags, setTags] = useState("");
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [condition, setCondition] = useState<ProductCondition | "">("");
  const [kind, setKind] = useState<ProductKind | "">("");
  const [variantColors, setVariantColors] = useState<IProductColor[]>([]);
  const [saveStatus, setSaveStatus] = useState<AdminSaveStatus | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchProducts = async () => {
    try {
      const data = await getProducts();
      setProducts(data);
    } catch (err) {
      console.error("ვერ მოხერხდა პროდუქტების წამოღება", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    getPlatformCards()
      .then(setPlatformCards)
      .catch(() => setPlatformCards([]));
    getCategories()
      .then((list) =>
        setCatalogCategories(
          [...list].sort(
            (a, b) =>
              (a.order ?? 0) - (b.order ?? 0) ||
              String(a.name).localeCompare(String(b.name)),
          ),
        ),
      )
      .catch(() => setCatalogCategories([]));
  }, []);

  const selectedCatalogCategory = useMemo(
    () =>
      catalogCategories.find((cat) => String(cat._id) === selectedCategoryId) ||
      null,
    [catalogCategories, selectedCategoryId],
  );

  const giftsCategorySelected = selectedCatalogCategory
    ? isGiftCategory(selectedCatalogCategory)
    : false;

  const platformsRequired = platformsRequiredForProduct({
    category: selectedCatalogCategory,
    kind,
  });

  /** Brand-like catalog picks sync legacy `category` for platform filters. */
  const applyCatalogCategory = (id: string) => {
    setSelectedCategoryId(id);
    const cat = catalogCategories.find((item) => String(item._id) === id);
    if (!cat) return;
    const slug = brandKey(cat.slug);
    // Gifts/tech-style picks must not keep the form default "PlayStation"
    // (that leftover brand leaked gift products onto /category/PlayStation).
    if (isGiftCategory(cat)) {
      // Keep a non-empty legacy category — mongoose requires `category`.
      // Use Gifts label (not PlayStation default) so brand pages do not leak.
      setCategory(
        String(cat.nameEn || cat.slug || cat.name || "Gifts").trim() || "Gifts",
      );
      // Gifts default to "other" so save does not require console/game/accessory.
      setKind((prev) => prev || "other");
      return;
    }
    // დისკები / აქსესუარები: keep brand from platforms when known; do not leave
    // the form default PlayStation attached to an Xbox disc.
    if (slug === "games" || slug === "accessories") {
      const fromPlatforms = inferProductBrand({ platforms, platform: platforms[0] });
      if (fromPlatforms) setCategory(fromPlatforms);
      return;
    }
    setCategory(String(cat.nameEn || cat.slug || cat.name || "").trim() || category);
  };

  // If categories load after "edit", pick primary id from legacy fields.
  useEffect(() => {
    if (!editingId || !catalogCategories.length) return;
    if (selectedCategoryId) return;
    const product = products.find((p) => String(p._id) === String(editingId));
    if (!product || isBannerProduct(product)) return;
    const inferred = inferCategoryIds(product, catalogCategories);
    const primary = inferred[0] || "";
    if (!primary) return;
    setSelectedCategoryId(primary);
  }, [catalogCategories, editingId, products, selectedCategoryId]);

  // Disc/accessory catalog pick: keep legacy brand in sync with platforms.
  useEffect(() => {
    const slug = brandKey(selectedCatalogCategory?.slug);
    if (slug !== "games" && slug !== "accessories") return;
    const fromPlatforms = inferProductBrand({
      platforms,
      platform: platforms[0],
    });
    if (fromPlatforms) setCategory(fromPlatforms);
  }, [platforms, selectedCatalogCategory]);

  /** Product platform picker is driven by Admin → Platform Cards (not a hard-coded list). */
  const platformGroups = useMemo(() => {
    const byBrand = new Map<string, Array<{ name: string; order: number }>>();
    const add = (brand: string, name: string, order = 9999) => {
      const key = brand.toLowerCase();
      const list = byBrand.get(key) || [];
      if (!list.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
        list.push({ name, order });
        byBrand.set(key, list);
      }
    };
    for (const card of platformCards) {
      add(card.brand, card.name, card.order ?? 9999);
    }
    // Keep already-selected product platforms visible even if the card was deleted.
    for (const name of platforms) {
      const known = [...byBrand.values()].some((list) =>
        list.some((item) => item.name.toLowerCase() === name.toLowerCase()),
      );
      if (!known) add(category, name);
    }
    const current = category.toLowerCase();
    return [...byBrand.entries()]
      .map(([brand, items]) => ({
        brand,
        names: [...items]
          .sort(comparePlatformCards)
          .map((item) => item.name),
      }))
      .sort((a, b) => {
        if (a.brand === current) return -1;
        if (b.brand === current) return 1;
        return a.brand.localeCompare(b.brand, undefined, {
          sensitivity: "base",
        });
      });
  }, [platformCards, category, platforms]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = !title.trim()
      ? "სათაური აკლია."
      : !isBannerEditor && !description.trim()
        ? "აღწერა აკლია."
        : !imageUrl.trim()
          ? "მთავარი ფოტო აკლია — ატვირთე ფაილი ან ჩასვი Cloudinary ლინკი."
          : !isBannerEditor &&
              !(parseKind(kind) || (giftsCategorySelected ? "other" : ""))
            ? "აირჩიე ტიპი: კონსოლი, თამაში, აქსესუარი ან სხვა / ნივთი."
          : !isBannerEditor && !selectedCategoryId
            ? "აირჩიე კატეგორია."
          : !isBannerEditor &&
              platformsRequired &&
              platforms.length === 0
            ? "აირჩიე ერთი ან მეტი პლატფორმა."
          : !isBannerEditor && !parseCondition(condition)
            ? "აირჩიე მდგომარეობა: ახალი, მეორადი ან შეკეთებული."
          : !isBannerEditor && !price
            ? "ჩაწერე ფასი."
            : !isBannerEditor &&
                variantColors.filter((item) => item.name.trim()).length === 0 &&
                stock === ""
              ? "ჩაწერე მარაგი (ან დაამატე ფერის ვარიანტები)."
              : !isBannerEditor &&
                  variantColors.some(
                    (item) => item.name.trim() === "" && (item.stock || item.imageUrl),
                  )
                ? "ფერის ვარიანტს სახელი სჭირდება."
                : "";
    if (missing) {
      setSaveStatus({ kind: "err", text: missing });
      return;
    }
    const resolvedKind: ProductKind | "" = isBannerEditor
      ? ""
      : parseKind(kind) || (giftsCategorySelected ? "other" : "");
    setSaveStatus(null);
    setSaving(true);
    try {
      const colorPayload = isBannerEditor
        ? { colors: [] as IProductColor[], colorName: "", colorHex: "", stock: 1 }
        : buildColorPayload(
            variantColors,
            Math.max(0, Number(stock) || 0),
          );
      const bannerCategory = category.startsWith("banner")
        ? category
        : "banner-hero";
      // Never persist a console brand on gift-only products (admin default is PlayStation).
      // Mongoose requires non-empty `category` — use Gifts label, not "".
      const selectedSlug = brandKey(selectedCatalogCategory?.slug);
      const brandFromPlatforms = inferProductBrand({
        platforms,
        platform: platforms[0],
        category,
      });
      const legacyCategory = isBannerEditor
        ? bannerCategory
        : giftsCategorySelected
          ? String(
              selectedCatalogCategory?.nameEn ||
                selectedCatalogCategory?.slug ||
                selectedCatalogCategory?.name ||
                "Gifts",
            ).trim() || "Gifts"
          : selectedSlug === "games" || selectedSlug === "accessories"
            ? brandFromPlatforms || category
            : category;
      // Kind routes + brand: discs need both games and Xbox (etc.), like accessories.
      const nextCategoryIds = (() => {
        if (isBannerEditor) return [] as string[];
        const ids = new Set<string>();
        if (selectedCategoryId) ids.add(selectedCategoryId);
        if (resolvedKind === "game") {
          const games = findCategoryByRoute(catalogCategories, "games");
          if (games) ids.add(String(games._id));
        }
        if (resolvedKind === "accessory") {
          const accessories = findCategoryByRoute(
            catalogCategories,
            "accessories",
          );
          if (accessories) ids.add(String(accessories._id));
        }
        if (!giftsCategorySelected && brandFromPlatforms) {
          const brandCat = findCategoryByRoute(
            catalogCategories,
            brandFromPlatforms,
          );
          if (brandCat) ids.add(String(brandCat._id));
        }
        return [...ids];
      })();
      const productData = {
        title,
        description: isBannerEditor ? description.trim() || title : description,
        price: isBannerEditor ? 0 : Number(price),
        discount: isBannerEditor ? 0 : Number(discount) || 0,
        stock: isBannerEditor ? 1 : colorPayload.stock,
        imageUrl,
        images: isBannerEditor ? [] : images,
        youtubeUrl: isBannerEditor
          ? ""
          : toYoutubeWatchUrl(youtubeUrl) || "",
        colors: colorPayload.colors,
        colorName: isBannerEditor ? "" : colorPayload.colorName,
        colorHex: isBannerEditor ? "" : colorPayload.colorHex,
        category: legacyCategory,
        categoryIds: nextCategoryIds,
        isHeroBanner: isBannerEditor
          ? bannerCategory !== "banner-middle" &&
            bannerCategory !== "banner-bottom"
          : false,
        platform: isBannerEditor ? "" : platforms[0] || "",
        platforms: isBannerEditor ? [] : platforms,
        genre: isBannerEditor ? "" : genre,
        tags: isBannerEditor
          ? []
          : syncGiftTags(parseTags(tags), giftsCategorySelected),
        condition: isBannerEditor ? "" : parseCondition(condition),
        kind: resolvedKind,
        isBestSeller: isBannerEditor ? false : isBestSeller,
      };

      const wasEdit = Boolean(editingId);
      if (editingId) {
        await updateProduct(editingId, productData);
      } else {
        await createProduct(productData as Omit<IProduct, "_id">);
      }

      resetForm();
      fetchProducts();
      setSaveStatus({
        kind: "ok",
        text: wasEdit ? "ცვლილებები შენახულია" : "დამატებულია",
      });
    } catch (err: unknown) {
      console.error("ოპერაციის შეცდომა:", err);
      setSaveStatus({ kind: "err", text: saveErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (p: IProduct) => {
    setEditingId(String(p._id || ""));
    setTitle(p.title || "");
    setDescription(p.description || "");
    setPrice(p.price !== undefined && p.price !== null ? String(p.price) : "");
    setDiscount(
      p.discount !== undefined && p.discount !== null ? String(p.discount) : "",
    );
    setStock(p.stock !== undefined && p.stock !== null ? String(p.stock) : "");
    setImageUrl(p.imageUrl || "");
    setImages(p.images || []);
    setYoutubeUrl(isBannerProduct(p) ? "" : p.youtubeUrl || "");
    setCategory(p.category || "PlayStation");
    setPlatforms(productPlatforms(p));
    setGenre(p.genre || "");
    {
      const productTags = p.tags || [];
      const inferred = inferCategoryIds(p, catalogCategories);
      // Multi categoryIds → show primary/first in the single dropdown.
      setSelectedCategoryId(inferred[0] || "");
      setTags(stripGiftTags(productTags).join(", "));
    }
    setIsBestSeller(!!p.isBestSeller);
    setCondition(isBannerProduct(p) ? "" : productCondition(p));
    setKind(isBannerProduct(p) ? "" : productKind(p));
    {
      const variants = adminColorVariants(p);
      setVariantColors(variants);
      setStock(
        String(
          variants.length > 0
            ? variants.reduce((sum, item) => sum + colorStock(item), 0)
            : Math.max(0, Math.floor(Number(p.stock) || 0)),
        ),
      );
    }
    setSaveStatus(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setPrice("");
    setDiscount("");
    setStock("");
    setImageUrl("");
    setImages([]);
    setYoutubeUrl("");
    setCategory("PlayStation");
    setSelectedCategoryId("");
    setPlatforms([]);
    setGenre("");
    setTags("");
    setIsBestSeller(false);
    setCondition("");
    setKind("");
    setVariantColors([]);
    setSaveStatus(null);
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("ნამდვილად გსურთ წაშლა?")) return;
    try {
      await deleteProduct(id);
      setProducts(products.filter((p) => String(p._id) !== String(id)));
      setSaveStatus({ kind: "ok", text: "წაიშალა" });
    } catch (err: unknown) {
      setSaveStatus({ kind: "err", text: saveErrorMessage(err) });
    }
  };

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      const banner = isBannerProduct(p);
      if (isBannerEditor && !banner) return false;
      if (!isBannerEditor && banner) return false;
      const hay = productSearchText(p);
      if (productQ && !hay.includes(productQ.toLowerCase())) return false;
      if (isBannerEditor) return true;
      const left = totalStock(p);
      if (stockFilter === "sold" && left > 0) return false;
      if (stockFilter === "low" && (left > 3 || left <= 0)) return false;
      return true;
    });
  }, [products, productQ, stockFilter, isBannerEditor]);

  const tabs: [Tab, string][] = [
    ["overview", "მიმოხილვა"],
    ["orders", "შეკვეთები"],
    ["invoices", "ინვოისები"],
    ["products", "პროდუქტები"],
    ["banners", "ბანერები"],
    ["content", "კონტენტი"],
    ["sell", "Trade-in ფასები"],
    ["shipping", "მიწოდება"],
    ["policies", "პოლიტიკა / გვერდები"],
    ["customers", "მომხმარებლები"],
  ];

  return (
    <div className="admin-shell">
      <SeoHead title="ადმინი" description="RetroBit ადმინი." path="/admin" noindex />
      <header className="admin-head">
        <div>
          <h1>RetroBit ადმინი</h1>
          <p>შეკვეთები, პროდუქტები, Trade-in ფასები, ბანერები და კონტენტი — ერთი პანელი.</p>
        </div>
        <div className="admin-head-actions">
          <Link to="/profile" className="admin-btn ghost">
            პროფილი
          </Link>
          <Link to="/" className="admin-btn ghost">
            საიტზე დაბრუნება
          </Link>
        </div>
      </header>

      <nav className="admin-tabs">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={activeTab === id ? "on" : ""}
            onClick={() => {
              if (id === activeTab) return;
              setActiveTab(id);
              resetForm();
              if (id === "banners") setCategory("banner-hero");
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === "overview" && (
        <AdminDashboard
          onOpenOrders={(status) => {
            setOrderFilter(status || "all");
            setActiveTab("orders");
          }}
        />
      )}

      {activeTab === "orders" && <AdminOrders initialStatus={orderFilter} />}

      {activeTab === "invoices" && <AdminInvoices />}

      {activeTab === "customers" && <AdminCustomers />}

      {activeTab === "content" && <AdminContent />}

      {activeTab === "sell" && (
        <>
          <AdminSellValuation />
          <AdminSellQuotes />
        </>
      )}

      {activeTab === "shipping" && <AdminShipping />}

      {activeTab === "policies" && <AdminPolicyPages />}

      {(activeTab === "products" || activeTab === "banners") && (
        <>
          <div
            className="admin-form"
            style={{
              borderColor: editingId ? "#f59e0b" : "#e5e7eb",
            }}
          >
            <div className="admin-form-head">
              <h3 style={{ color: editingId ? "#f59e0b" : "#38bdf8" }}>
                {isBannerEditor
                  ? editingId
                    ? "ბანერის რედაქტირება"
                    : "ახალი ბანერი"
                  : editingId
                    ? "პროდუქტის რედაქტირება"
                    : "ახალი პროდუქტი"}
              </h3>
              {editingId && (
                <button type="button" className="admin-btn ghost" onClick={resetForm}>
                  გაუქმება
                </button>
              )}
            </div>
            <p className="admin-muted" style={{ margin: "0 0 12px" }}>
              {isBannerEditor
                ? "მთავარი, შუა და ქვედა ბანერები მხოლოდ აქ. პროდუქტის ფოტო პროდუქტების ტაბშია."
                : "კატალოგი: ფასი, მარაგი, ფასდაკლება %. კონსოლების ბარათები კონტენტშია, ბანერები — ცალკე ტაბში."}
            </p>

            <form onSubmit={handleSubmit} noValidate className="admin-form-grid">
              <input
                type="text"
                placeholder="სათაური"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                style={inputStyle}
              />
              {isBannerEditor ? (
                <select
                  value={
                    category.startsWith("banner") ? category : "banner-hero"
                  }
                  onChange={(e) => setCategory(e.target.value)}
                  style={inputStyle}
                >
                  <option value="banner-hero">მთავარი ბანერი (hero)</option>
                  <option value="banner-middle">შუა ბანერი</option>
                  <option value="banner-bottom">ქვედა ბანერი</option>
                </select>
              ) : (
                <>
                  <textarea
                    placeholder={"პირველი აბზაცი ტექსტი.\n• მეხსიერება: 64 GB\n• კომპლექტში: 2 ჯოისტიკი, HDMI"}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    rows={8}
                    style={{ ...inputStyle, resize: "vertical", minHeight: 140 }}
                  />
                  <p className="admin-hint">
                    სპეცები ცალკე ხაზზე წერდი, ზუსტად როგორც R36S-ზე: წერტილი, სახელი, ორწერტილი. მაგ:
                    მეხსიერება: 64 GB. უბრალო აბზაცი ცხრილში არ იშლება.
                  </p>
                </>
              )}

              {!isBannerEditor && (
                <div className="admin-grid-3">
                  <input
                    type="number"
                    placeholder="ფასი (₾)"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                    style={inputStyle}
                  />
                  <input
                    type="number"
                    placeholder="ფასდაკლება %"
                    min={0}
                    max={90}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    style={inputStyle}
                  />
                  <input
                    type="number"
                    placeholder="მარაგი"
                    value={
                      variantColors.some((item) => item.name.trim())
                        ? String(
                            variantColors
                              .filter((item) => item.name.trim())
                              .reduce(
                                (sum, item) =>
                                  sum + Math.max(0, Number(item.stock) || 0),
                                0,
                              ),
                          )
                        : stock
                    }
                    onChange={(e) => setStock(e.target.value)}
                    min={0}
                    disabled={variantColors.some((item) => item.name.trim())}
                    style={inputStyle}
                    title={
                      variantColors.some((item) => item.name.trim())
                        ? "ვარიანტების ჯამი — შეცვალე ქვემოთ ფერების ვარიანტებში"
                        : undefined
                    }
                  />
                </div>
              )}

              {!isBannerEditor &&
              variantColors.some((item) => item.name.trim()) ? (
                <p className="admin-muted" style={{ margin: 0 }}>
                  სულ მარაგი = ფერების ვარიანტების ჯამი (
                  {variantColors
                    .filter((item) => item.name.trim())
                    .reduce(
                      (sum, item) =>
                        sum + Math.max(0, Number(item.stock) || 0),
                      0,
                    )}{" "}
                  ცალი). ზედა ველი მხოლოდ წასაკითხია.
                </p>
              ) : null}

              <p className="admin-muted" style={{ margin: 0 }}>
                {isBannerEditor
                  ? "ბანერის სურათი Cloudinary-ზე ადის ამ ფორმიდან — აირჩიე ფაილი."
                  : "ზოგადი / მთავარი cover — კვადრატი 1:1 (მაგ. 1200×1200). ფერის ფოტოები ქვემოთ ვარიანტებშია."}
              </p>
              <ImageUrlField
                value={imageUrl}
                onChange={setImageUrl}
                hint={
                  isBannerEditor
                    ? "ბანერის ფოტო — ფართო JPG/WebP. ფაილი ადის Cloudinary-ზე."
                    : "ზოგადი cover (მთავარი ფოტო) — კვადრატი 1:1. ფაილი ადის Cloudinary-ზე."
                }
              />
              {!isBannerEditor && (
                <>
                  <GalleryImagesField images={images} onChange={setImages} />
                  <label className="admin-muted" style={{ display: "grid", gap: 6, margin: 0 }}>
                    YouTube ვიდეოს ლინკი (არასავალდებულო)
                    <input
                      type="url"
                      inputMode="url"
                      placeholder="https://www.youtube.com/watch?v=… ან shorts / youtu.be"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      style={inputStyle}
                    />
                  </label>
                  {toYoutubeEmbedUrl(youtubeUrl) ? (
                    <div className="admin-yt-preview" aria-label="YouTube preview">
                      <iframe
                        title="YouTube preview"
                        src={toYoutubeEmbedUrl(youtubeUrl) || undefined}
                        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        loading="lazy"
                      />
                    </div>
                  ) : null}
                  <ProductColorsField
                    colors={variantColors}
                    onChange={setVariantColors}
                  />
                </>
              )}

              {!isBannerEditor && (
                <>
                  <select
                    value={kind}
                    onChange={(e) => setKind(parseKind(e.target.value))}
                    required
                    style={inputStyle}
                  >
                    <option value="">ტიპი: კონსოლი, თამაში, აქსესუარი, სხვა</option>
                    {KIND_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <p className="admin-muted" style={{ margin: 0 }}>
                    ტიპი ცალკეა პლატფორმისგან. PS2 მეხსიერება = აქსესუარი +
                    PlayStation 2. საჩუქარი/ნივთი = სხვა / ნივთი (არა აქსესუარი).
                  </p>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => applyCatalogCategory(e.target.value)}
                    required
                    style={inputStyle}
                  >
                    <option value="">კატეგორია</option>
                    {catalogCategories.map((cat) => {
                      const id = String(cat._id);
                      const label =
                        cat.nameEn && cat.nameEn !== cat.name
                          ? `${cat.name} / ${cat.nameEn}`
                          : cat.name;
                      return (
                        <option key={id} value={id}>
                          {label}
                          {isGiftCategory(cat) ? " (/gifts)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  <p className="admin-muted" style={{ margin: 0 }}>
                    სია იტვირთება API-დან (კონტენტი → კატეგორიები). საჩუქრები
                    ავტომატურად ამატებს თეგს საჩუქარი და /gifts გვერდზე
                    გამოჩენას.
                  </p>
                  {platformsRequired ? (
                    <PlatformMultiSelect
                      groups={platformGroups}
                      activeBrand={category}
                      value={platforms}
                      onChange={setPlatforms}
                    />
                  ) : (
                    <details className="admin-optional-platforms">
                      <summary style={{ cursor: "pointer", color: "var(--admin-muted, var(--text))" }}>
                        პლატფორმები (არასავალდებულო)
                      </summary>
                      <p className="admin-muted" style={{ margin: "8px 0" }}>
                        არასავალდებულო: მიაბი კონსოლს, თუ კონკრეტულ კონსოლს
                        ეხება
                      </p>
                      <PlatformMultiSelect
                        groups={platformGroups}
                        activeBrand={category}
                        value={platforms}
                        onChange={setPlatforms}
                      />
                    </details>
                  )}
                  <input
                    type="text"
                    placeholder="ჟანრი (მაგ: ექშენი, რბოლა, RPG)"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="თეგები SEO/ძებნა: M15 Pro, Game Stick, ახალი"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    style={inputStyle}
                  />
                  <p className="admin-muted" style={{ margin: 0 }}>
                    თეგები მხოლოდ SEO და ძებნისთვის. საჩუქრებისთვის აირჩიე
                    კატეგორია საჩუქრები — საჩუქარი ხელით აღარ ჩაწერო.
                  </p>
                  <select
                    value={condition}
                    onChange={(e) =>
                      setCondition(parseCondition(e.target.value))
                    }
                    required
                    style={inputStyle}
                  >
                    <option value="">მდგომარეობა</option>
                    {CONDITION_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <p className="admin-muted" style={{ margin: 0 }}>
                    ახალი = ახალი, ყუთით. დალუქული საიტზე არ იწერება.
                  </p>
                  <label className="admin-check">
                    <input
                      type="checkbox"
                      checked={isBestSeller}
                      onChange={(e) => setIsBestSeller(e.target.checked)}
                    />
                    ყველაზე გაყიდვადებში გამოჩენა
                  </label>
                </>
              )}

              <AdminSaveBanner status={saveStatus} />
              <button type="submit" className="admin-btn primary" disabled={saving}>
                {saving
                  ? "ინახება..."
                  : editingId
                    ? "ცვლილებების შენახვა"
                    : "დამატება"}
              </button>
            </form>
          </div>

          <div className="admin-toolbar">
            <h3 style={{ margin: 0 }}>
              {isBannerEditor ? "ბანერები" : "პროდუქტები"} ({visibleProducts.length})
            </h3>
            <input
              className="admin-search"
              placeholder="ძებნა სათაურით / პლატფორმით"
              value={productQ}
              onChange={(e) => setProductQ(e.target.value)}
            />
            {!isBannerEditor && (
            <div className="admin-pills">
              {(
                [
                  ["all", "ყველა"],
                  ["low", "დაბალი მარაგი"],
                  ["sold", "SOLD"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={stockFilter === id ? "on" : ""}
                  onClick={() => setStockFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            )}
          </div>

          {loading ? (
            <p className="admin-muted">იტვირთება...</p>
          ) : (
            <div className="admin-product-list">
              {visibleProducts.map((p) => (
                <div key={String(p._id)} className="admin-product-row">
                  <div className="admin-product-info">
                    {p.imageUrl && <img src={p.imageUrl} alt="" />}
                    <div>
                      <h4>
                        {p.title} {isBannerProduct(p) && " [ბანერი]"}
                      </h4>
                      <p>
                        {isBannerProduct(p)
                          ? p.category === "banner-middle"
                            ? "შუა ბანერი"
                            : p.category === "banner-bottom"
                              ? "ქვედა ბანერი"
                              : "მთავარი ბანერი"
                          : `${p.price} ₾ ${p.discount ? `(−${p.discount}%)` : ""} · ${
                              totalStock(p) <= 0
                                ? "SOLD"
                                : `მარაგი ${totalStock(p)}`
                            }${productPlatforms(p).length ? ` · ${productPlatforms(p).join(", ")}` : ""} · ${kindLabel(productKind(p))} · ${conditionLabel(productCondition(p))}${
                              p.colors && p.colors.length > 0
                                ? ` · ${p.colors
                                    .map((c) => {
                                      const qty = Number(c.stock) || 0;
                                      const extra =
                                        c.price
                                          ? ` ${c.price}₾`
                                          : c.discount != null
                                            ? ` −${c.discount}%`
                                            : "";
                                      return `${c.name} ${qty}${extra}`;
                                    })
                                    .join(", ")}`
                                : p.colorName
                                  ? ` · ${p.colorName}`
                                  : ""
                            }`}
                      </p>
                    </div>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="admin-btn warn"
                      onClick={() => handleEditClick(p)}
                    >
                      რედაქტირება
                    </button>
                    <button
                      type="button"
                      className="admin-btn danger"
                      onClick={() => handleDelete(String(p._id))}
                    >
                      წაშლა
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const inputStyle: CSSProperties = {
  padding: "10px",
  borderRadius: "6px",
  border: "1px solid var(--admin-border-strong, var(--border-strong))",
  background: "var(--admin-input-bg, var(--surface))",
  color: "var(--admin-text, var(--text-h))",
  width: "100%",
  boxSizing: "border-box",
};
