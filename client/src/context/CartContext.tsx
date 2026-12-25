import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { IProduct } from "../types";
import { trackAddToCart } from "../lib/analytics";
import { getSalePrice } from "../utils/pricing";
import {
  availableStock,
  cartLineKey,
  totalStock,
} from "../utils/productColors";
import { getProducts, subscribeProducts } from "../services/productService";

export interface CartItem extends IProduct {
  quantity: number;
  selectedColor?: string;
  selectedColorHex?: string;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (
    product: IProduct & { selectedColor?: string; selectedColorHex?: string },
    qty?: number,
    opts?: { drawer?: boolean },
  ) => void;
  updateQuantity: (lineKey: string, quantity: number) => void;
  removeFromCart: (lineKey: string) => void;
  clearCart: () => void;
  drawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  popoverPulse: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function lineCap(
  product: IProduct & { selectedColor?: string },
) {
  if (product.selectedColor) {
    return availableStock(product, product.selectedColor);
  }
  return totalStock(product);
}

function applyLiveStock(
  cart: CartItem[],
  catalog: IProduct[],
): CartItem[] {
  const byId = new Map(catalog.map((product) => [String(product._id), product]));
  return cart.map((item) => {
    const live = byId.get(String(item._id));
    if (!live) return { ...item, stock: 0 };
    const stock = item.selectedColor
      ? availableStock(live, item.selectedColor)
      : totalStock(live);
    const quantity =
      stock > 0 ? Math.min(item.quantity, stock) : item.quantity;
    return {
      ...item,
      stock,
      quantity,
      colors: live.colors,
      colorName: live.colorName,
    };
  });
}

export function cartHasUnavailableItems(cart: CartItem[]): boolean {
  return cart.some((item) => lineCap(item) < item.quantity || lineCap(item) <= 0);
}

function prefersCartPopover() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [popoverPulse, setPopoverPulse] = useState(0);
  const [cart, setCart] = useState<CartItem[]>(() => {
    const savedCart = localStorage.getItem("cart");
    return savedCart ? JSON.parse(savedCart) : [];
  });

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const sync = (catalog: IProduct[]) => {
      setCart((prev) => {
        const next = applyLiveStock(prev, catalog);
        const same =
          next.length === prev.length &&
          next.every(
            (item, index) =>
              item.stock === prev[index]?.stock &&
              item.quantity === prev[index]?.quantity,
          );
        return same ? prev : next;
      });
    };
    void getProducts()
      .then(sync)
      .catch(() => undefined);
    return subscribeProducts(sync);
  }, []);

  const addToCart = useCallback((
    product: IProduct & { selectedColor?: string; selectedColorHex?: string },
    qty = 1,
    opts?: { drawer?: boolean },
  ) => {
    if (lineCap(product) <= 0) return;
    const addBy = Math.max(1, Math.floor(qty));
    const key = cartLineKey(product);
    let addedQty = 0;
    setCart((prevCart) => {
      const cap = lineCap(product);
      if (cap < 1) return prevCart;
      const existingIndex = prevCart.findIndex(
        (item) => cartLineKey(item) === key,
      );
      if (existingIndex > -1) {
        const current = prevCart[existingIndex];
        const nextQty = Math.min(cap, current.quantity + addBy);
        addedQty = nextQty - current.quantity;
        if (addedQty <= 0) return prevCart;
        return prevCart.map((item, index) =>
          index === existingIndex ? { ...item, quantity: nextQty } : item,
        );
      }
      addedQty = Math.min(cap, addBy);
      if (addedQty < 1) return prevCart;
      return [
        ...prevCart,
        {
          ...product,
          stock: cap,
          quantity: addedQty,
        },
      ];
    });
    if (addedQty > 0) {
      trackAddToCart({
        id: String(product._id),
        name: product.title,
        price: getSalePrice(product).final,
        quantity: addedQty,
        category: product.category,
      });
    }
    if (opts?.drawer === false) return;
    if (prefersCartPopover()) {
      setDrawerOpen(false);
      setPopoverPulse((n) => n + 1);
    } else {
      setDrawerOpen(true);
    }
  }, []);

  const updateQuantity = useCallback((lineKey: string, quantity: number) => {
    setCart((prevCart) => {
      const current = prevCart.find((item) => cartLineKey(item) === lineKey);
      if (!current) return prevCart;
      if (quantity <= 0) {
        return prevCart.filter((item) => cartLineKey(item) !== lineKey);
      }
      const cap = lineCap(current);
      if (cap <= 0) return prevCart;
      const nextQty = Math.min(quantity, cap);
      if (nextQty === current.quantity) return prevCart;
      return prevCart.map((item) =>
        cartLineKey(item) === lineKey ? { ...item, quantity: nextQty } : item,
      );
    });
  }, []);

  const removeFromCart = useCallback((lineKey: string) => {
    setCart((prevCart) =>
      prevCart.filter((item) => cartLineKey(item) !== lineKey),
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const openCartDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeCartDrawer = useCallback(() => setDrawerOpen(false), []);

  const value = useMemo(
    () => ({
      cart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      drawerOpen,
      openCartDrawer,
      closeCartDrawer,
      popoverPulse,
    }),
    [
      cart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      drawerOpen,
      openCartDrawer,
      closeCartDrawer,
      popoverPulse,
    ],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart უნდა გამოიყენონ CartProvider-ის შიგნით!");
  }
  return context;
}
