import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Subtle grid background */}
      <div className="fixed inset-0 pointer-events-none" style={{
        backgroundImage: "radial-gradient(circle at 1px 1px, #e5e7eb 1px, transparent 0)",
        backgroundSize: "40px 40px",
        opacity: 0.3,
      }} />

      {/* Nav */}
      <nav className="relative flex items-center justify-between px-6 py-5 max-w-5xl mx-auto w-full">
        <h1 className="text-xl font-bold text-gray-900" style={{ letterSpacing: "-0.04em" }}>
          TelAvio
        </h1>
        <div className="flex items-center gap-3">
          <Link href="/login" className="text-[13px] font-medium text-gray-500 hover:text-gray-900 transition px-3 py-2">
            Sign In
          </Link>
          <Link href="/signup" className="text-[13px] font-semibold text-white bg-gray-900 hover:bg-gray-800 px-4 py-2 rounded-lg transition">
            Get Started
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <div className="relative flex-1 flex items-center justify-center px-6">
        <div className="max-w-2xl text-center animate-slide-up">
          {/* Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-50 border border-gray-200 mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-widest">Built for Israeli Agents</span>
          </div>

          <h2 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-5" style={{ letterSpacing: "-0.03em", lineHeight: 1.1 }}>
            Your listings on an
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-violet-500">
              interactive map
            </span>
          </h2>

          <p className="text-lg text-gray-400 mb-10 max-w-md mx-auto" style={{ lineHeight: 1.6 }}>
            Share a beautiful, mobile-friendly property map with your clients. No more PDFs or endless WhatsApp photos.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-2 bg-gray-900 text-white px-7 py-3 rounded-xl text-sm font-semibold hover:bg-gray-800 transition shadow-sm"
              style={{ letterSpacing: "-0.01em" }}
            >
              Create Your Map
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center px-7 py-3 rounded-xl text-sm font-semibold text-gray-600 border border-gray-200 hover:bg-gray-50 transition"
            >
              Sign In
            </Link>
          </div>

          {/* Feature grid */}
          <div className="grid grid-cols-3 gap-4 mt-16 max-w-lg mx-auto">
            {[
              { icon: "M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7", label: "Interactive Map" },
              { icon: "M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z", label: "Mobile Friendly" },
              { icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z", label: "Gov. Verified" },
            ].map((f) => (
              <div key={f.label} className="text-center p-4 rounded-2xl bg-gray-50 border border-gray-100">
                <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center mx-auto mb-3">
                  <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={f.icon} />
                  </svg>
                </div>
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-widest">{f.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative text-center py-8 text-[11px] text-gray-300 uppercase tracking-widest">
        TelAvio &middot; Tel Aviv Real Estate
      </footer>
    </div>
  );
}
