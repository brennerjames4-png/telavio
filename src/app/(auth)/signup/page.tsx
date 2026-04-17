"use client";

import { useState, useCallback } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface LicenseStatus {
  checking: boolean;
  valid: boolean | null;
  name?: string;
  city?: string;
}

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>({
    checking: false,
    valid: null,
  });

  const verifyLicense = useCallback(async (license: string) => {
    const cleaned = license.replace(/\D/g, "");
    if (!cleaned || cleaned.length < 5) {
      setLicenseStatus({ checking: false, valid: null });
      return;
    }

    setLicenseStatus({ checking: true, valid: null });

    try {
      const res = await fetch(
        `/api/verify-license?license=${encodeURIComponent(cleaned)}`
      );
      const data = await res.json();

      setLicenseStatus({
        checking: false,
        valid: data.valid,
        name: data.name,
        city: data.city,
      });
    } catch {
      setLicenseStatus({ checking: false, valid: false });
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, licenseNumber }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong");
        setLoading(false);
        return;
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Account created but sign-in failed. Please log in.");
        setLoading(false);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Something went wrong");
      setLoading(false);
    }
  }

  const inputClass = "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition";

  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-4 py-12">
      {/* Subtle grid background */}
      <div className="fixed inset-0 pointer-events-none" style={{
        backgroundImage: "radial-gradient(circle at 1px 1px, #e5e7eb 1px, transparent 0)",
        backgroundSize: "40px 40px",
        opacity: 0.4,
      }} />

      <div className="relative w-full max-w-[400px] animate-slide-up">
        {/* Logo */}
        <div className="text-center mb-10">
          <Link href="/" className="inline-block">
            <h1 className="text-2xl font-bold text-gray-900" style={{ letterSpacing: "-0.04em" }}>
              TelAvio
            </h1>
          </Link>
          <p className="text-[13px] text-gray-400 mt-2 tracking-wide">Create your agent account</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-8 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          {error && (
            <div className="flex items-center gap-2 bg-red-50 text-red-600 text-[13px] p-3 rounded-xl mb-5 border border-red-100">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* License Number */}
            <div>
              <label htmlFor="licenseNumber" className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
                License Number <span className="normal-case text-gray-300">(מספר רישיון)</span>
              </label>
              <div className="relative">
                <input
                  id="licenseNumber"
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  onBlur={() => verifyLicense(licenseNumber)}
                  required
                  className={`${inputClass} pr-10 ${
                    licenseStatus.valid === true
                      ? "!border-emerald-300 focus:!ring-emerald-500/20 focus:!border-emerald-400"
                      : licenseStatus.valid === false
                      ? "!border-red-300 focus:!ring-red-500/20 focus:!border-red-400"
                      : ""
                  }`}
                  placeholder="e.g. 30412567"
                />
                {/* Status icons */}
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {licenseStatus.checking && (
                    <svg className="animate-spin h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  )}
                  {!licenseStatus.checking && licenseStatus.valid === true && (
                    <svg className="h-4 w-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  )}
                  {!licenseStatus.checking && licenseStatus.valid === false && (
                    <svg className="h-4 w-4 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
              </div>

              {/* License feedback */}
              {licenseStatus.valid === true && licenseStatus.name && (
                <div className="mt-2.5 p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-widest">Licensed Broker</span>
                  </div>
                  <p className="text-sm text-emerald-800 font-medium" dir="rtl">
                    {licenseStatus.name}
                    {licenseStatus.city && ` \u2014 ${licenseStatus.city}`}
                  </p>
                  <p className="text-[11px] text-emerald-600 mt-1.5">
                    Your name below must match the registered name
                  </p>
                </div>
              )}
              {licenseStatus.valid === false && (
                <p className="text-[11px] text-red-500 mt-1.5 flex items-center gap-1">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Not found in the Ministry of Justice registry
                </p>
              )}
            </div>

            {/* Name */}
            <div>
              <label htmlFor="name" className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
                Full Name <span className="normal-case text-gray-300">(must match license)</span>
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className={inputClass}
                placeholder="Your full name as registered"
              />
            </div>

            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className={inputClass}
                placeholder="you@example.com"
              />
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className={inputClass}
                placeholder="At least 6 characters"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gray-900 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-800 transition disabled:opacity-50 disabled:cursor-not-allowed mt-2"
              style={{ letterSpacing: "-0.01em" }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Creating account...
                </span>
              ) : "Create Account"}
            </button>
          </form>
        </div>

        <p className="text-center text-[13px] text-gray-400 mt-6">
          Already have an account?{" "}
          <Link href="/login" className="text-gray-900 font-semibold hover:text-indigo-600 transition">
            Sign in
          </Link>
        </p>

        <p className="text-center text-[11px] text-gray-300 mt-3">
          License verified against the{" "}
          <a
            href="https://data.gov.il/he/datasets/ministry_of_justice/metavhim"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-gray-500 transition"
          >
            Israeli Ministry of Justice
          </a>{" "}
          broker registry
        </p>
      </div>
    </div>
  );
}
