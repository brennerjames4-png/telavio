/**
 * localStorage-based favorites system.
 * Will be migrated to DB when tenant accounts are added (Phase 2).
 */

const STORAGE_KEY = "telavio_favorites";

function getFavorites(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveFavorites(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // quota exceeded or private browsing — silently fail
  }
}

export function isFavorite(listingId: string): boolean {
  return getFavorites().includes(listingId);
}

export function toggleFavorite(listingId: string): boolean {
  const favs = getFavorites();
  const idx = favs.indexOf(listingId);
  if (idx >= 0) {
    favs.splice(idx, 1);
    saveFavorites(favs);
    return false; // removed
  } else {
    favs.push(listingId);
    saveFavorites(favs);
    return true; // added
  }
}

export function getFavoriteIds(): string[] {
  return getFavorites();
}
