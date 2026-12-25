"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CartItem } from "@/types";

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  isHydrated: boolean;
  itemCount: number;
  subtotalPkr: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: CartItem, openDrawer?: boolean) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "brinzaa_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items, isHydrated]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((incoming: CartItem, openDrawer = true) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.variantId === incoming.variantId);
      if (idx !== -1) {
        const next = [...prev];
        const existing = next[idx];
        const mergedQty = Math.min(
          existing.maxStock > 0 ? existing.maxStock : 99,
          existing.quantity + incoming.quantity
        );
        next[idx] = { ...existing, ...incoming, quantity: mergedQty };
        return next;
      }
      const cappedQty = Math.min(
        incoming.maxStock > 0 ? incoming.maxStock : 99,
        Math.max(1, incoming.quantity)
      );
      return [...prev, { ...incoming, quantity: cappedQty }];
    });
    if (openDrawer) setIsOpen(true);
  }, []);

  const removeItem = useCallback((variantId: string) => {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }, []);

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => i.variantId !== variantId);
      }
      return prev.map((item) => {
        if (item.variantId !== variantId) return item;
        const max = item.maxStock > 0 ? item.maxStock : 99;
        return { ...item, quantity: Math.min(max, quantity) };
      });
    });
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotalPkr = useMemo(
    () => items.reduce((sum, item) => sum + item.pricePkr * item.quantity, 0),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      isOpen,
      isHydrated,
      itemCount,
      subtotalPkr,
      openCart,
      closeCart,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    }),
    [
      items,
      isOpen,
      isHydrated,
      itemCount,
      subtotalPkr,
      openCart,
      closeCart,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
