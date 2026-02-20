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
