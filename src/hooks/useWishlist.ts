import { useEffect, useState, useCallback } from "react";

const STORAGE_KEY = "av_wishlist";
const EVENT = "av-wishlist-changed";

export interface WishlistItem {
  id: number;
  slug?: string | null;
  name: string;
  city?: string | null;
  state?: string | null;
  image_url?: string | null;
  rating?: number | null;
  addedAt: number;
}

function read(): WishlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as WishlistItem[]) : [];
  } catch {
    return [];
  }
}

function write(items: WishlistItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(EVENT));
}

export function useWishlist() {
  const [items, setItems] = useState<WishlistItem[]>(() => read());

  useEffect(() => {
    const sync = () => setItems(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isSaved = useCallback((id: number) => items.some((i) => i.id === id), [items]);

  const add = useCallback((item: Omit<WishlistItem, "addedAt">) => {
    const current = read();
    if (current.some((i) => i.id === item.id)) return;
    write([{ ...item, addedAt: Date.now() }, ...current]);
  }, []);

  const remove = useCallback((id: number) => {
    write(read().filter((i) => i.id !== id));
  }, []);

  const toggle = useCallback((item: Omit<WishlistItem, "addedAt">) => {
    const current = read();
    if (current.some((i) => i.id === item.id)) {
      write(current.filter((i) => i.id !== item.id));
      return false;
    }
    write([{ ...item, addedAt: Date.now() }, ...current]);
    return true;
  }, []);

  const clear = useCallback(() => write([]), []);

  return { items, count: items.length, isSaved, add, remove, toggle, clear };
}