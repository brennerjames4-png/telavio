/**
 * Client-side analytics tracker.
 * Sends events to /api/analytics/track — fire-and-forget, never blocks UI.
 */

type DeviceType = "mobile" | "desktop" | "tablet";

function getDeviceType(): DeviceType {
  if (typeof window === "undefined") return "desktop";
  const width = window.innerWidth;
  if (width < 768) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

function getSource(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get("utm_source");
  if (utmSource) return utmSource;
  // Fall back to referrer domain
  if (document.referrer) {
    try {
      return new URL(document.referrer).hostname;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function send(payload: Record<string, unknown>) {
  try {
    // Use sendBeacon for reliability (survives page unload)
    const blob = new Blob([JSON.stringify(payload)], {
      type: "application/json",
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics/track", blob);
    } else {
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Never fail — analytics should be invisible
  }
}

export function trackPageView(
  agentId: string,
  pageType: "agent_map" | "listing_detail",
  listingId?: string
) {
  send({
    event: "page_view",
    agentId,
    listingId,
    pageType,
    source: getSource(),
    deviceType: getDeviceType(),
  });
}

export function trackInteraction(
  agentId: string,
  type:
    | "whatsapp_click"
    | "phone_click"
    | "share"
    | "favorite"
    | "listing_click",
  listingId?: string
) {
  send({
    event: "interaction",
    agentId,
    listingId,
    type,
  });
}
