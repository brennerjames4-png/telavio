"use client";

import { useState, useEffect } from "react";
import { isFavorite, toggleFavorite } from "@/lib/favorites";
import { trackInteraction } from "@/lib/analytics";

export default function FavoriteButton({
  listingId,
  agentId,
  size = "md",
  className = "",
}: {
  listingId: string;
  agentId?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(isFavorite(listingId));
  }, [listingId]);

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation(); // don't trigger card click
    const nowSaved = toggleFavorite(listingId);
    setSaved(nowSaved);
    if (nowSaved && agentId) {
      trackInteraction(agentId, "favorite", listingId);
    }
  }

  const dim = size === "sm" ? "w-7 h-7" : "w-8 h-8";
  const iconDim = size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";

  return (
    <button
      onClick={handleClick}
      aria-label={saved ? "Remove from saved" : "Save listing"}
      className={`${dim} rounded-full flex items-center justify-center transition-all ${
        saved
          ? "bg-red-50 text-red-500 hover:bg-red-100"
          : "bg-black/20 backdrop-blur-sm text-white/80 hover:bg-black/30 hover:text-white"
      } ${className}`}
    >
      <svg
        className={`${iconDim} transition-transform ${saved ? "scale-110" : ""}`}
        fill={saved ? "currentColor" : "none"}
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={saved ? 0 : 2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
        />
      </svg>
    </button>
  );
}
