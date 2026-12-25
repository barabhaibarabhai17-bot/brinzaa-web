"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

interface WishlistContextValue {
  productIds: string[];
  isHydrated: boolean;
  count: number;
  hasItem: (productId: string) => boolean;
  toggleItem: (productId: string) => void;
  clearWishlist: () => void;
}

const STORAGE_KEY = "brinzaa_wishlist_v1";
const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [productIds, setProductIds] = useState<string[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setProductIds(parsed.filter((id) => typeof id === "string"));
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
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(productIds));
    } catch {
      // Ignore storage errors
    }
  }, [productIds, isHydrated]);

  const hasItem = useCallback(
    (productId: string) => productIds.includes(productId),
    [productIds]
  );

  const toggleItem = useCallback((productId: string) => {
    setProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [productId, ...prev]
    );
  }, []);

  const clearWishlist = useCallback(() => setProductIds([]), []);

  const value = useMemo<WishlistContextValue>(
    () => ({
      productIds,
      isHydrated,
      count: productIds.length,
      hasItem,
      toggleItem,
      clearWishlist,
    }),
    [productIds, isHydrated, hasItem, toggleItem, clearWishlist]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return ctx;
}
