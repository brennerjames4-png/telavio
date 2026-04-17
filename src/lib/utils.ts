export function formatPrice(price: number, type: "rent" | "sale"): string {
  if (type === "sale") {
    if (price >= 1_000_000) {
      const millions = price / 1_000_000;
      return `₪${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)}M`;
    }
    return `₪${price.toLocaleString()}`;
  }
  return `₪${price.toLocaleString()}/mo`;
}

/**
 * Format rooms count — removes trailing .0 for whole numbers
 * "3.0" → "3", "3.5" → "3.5", "1.5" → "1.5"
 */
export function formatRooms(rooms: string | null): string | null {
  if (!rooms) return null;
  const num = parseFloat(rooms);
  if (isNaN(num)) return rooms;
  return num % 1 === 0 ? num.toFixed(0) : num.toString();
}

/**
 * Format floor display — "0" becomes "Ground", otherwise "3/4"
 */
export function formatFloor(
  floor: number | null,
  totalFloors: number | null
): string | null {
  if (floor === null) return null;
  const floorStr = floor === 0 ? "Ground" : String(floor);
  if (totalFloors !== null) {
    return `${floorStr}/${totalFloors}`;
  }
  return floorStr;
}
