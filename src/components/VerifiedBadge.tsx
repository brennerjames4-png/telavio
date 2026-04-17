"use client";

export default function VerifiedBadge({
  licenseNumber,
  size = "sm",
}: {
  licenseNumber: string | null;
  size?: "sm" | "md";
}) {
  if (!licenseNumber) return null;

  const govUrl = "https://data.gov.il/he/datasets/ministry_of_justice/metavhim";

  if (size === "sm") {
    return (
      <a
        href={govUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition"
        title={`License #${licenseNumber} — Verified by Israeli Ministry of Justice`}
      >
        <svg
          className="w-3 h-3"
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
            clipRule="evenodd"
          />
        </svg>
        <span className="text-[9px] font-semibold uppercase tracking-wider">
          Verified
        </span>
      </a>
    );
  }

  return (
    <a
      href={govUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition"
      title={`License #${licenseNumber} — Verified by Israeli Ministry of Justice`}
    >
      <svg
        className="w-4 h-4"
        fill="currentColor"
        viewBox="0 0 20 20"
      >
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
          clipRule="evenodd"
        />
      </svg>
      <div className="flex flex-col">
        <span className="text-[10px] font-semibold uppercase tracking-wider leading-tight">
          Licensed Broker
        </span>
        <span className="text-[9px] text-emerald-600 leading-tight">
          License #{licenseNumber} &middot; Ministry of Justice
        </span>
      </div>
    </a>
  );
}
