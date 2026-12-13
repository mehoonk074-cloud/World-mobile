'use client';

import { useEffect, useState } from "react";
import { Crown, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { Partner } from "@/lib/finance";

interface Props {
  sessionNotice?: string;
  onAuthenticated: (token: string, partner: Partner) => void;
}

export function AuthGate({ sessionNotice, onAuthenticated }: Props) {
  const [loading, setLoading] = useState(true);
  const [claimed, setClaimed] = useState(true);
  const [storageMode, setStorageMode] = useState<"supabase" | "server-file">("server-file");
  const [partner, setPartner] = useState<Partner>("BILAL");
  const [passcode, setPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setClaimed(Boolean(data.claimed));
        if (data.storageMode === "supabase" || data.storageMode === "server-file") {
          setStorageMode(data.storageMode);
        }
      })
      .catch(() => {
        if (active) setError("Could not reach authentication server.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const trimmed = passcode.trim();
    if (!claimed && trimmed.length < 6) {
      setError("Shop passcode must be at least 6 characters.");
      return;
    }
    if (!claimed && trimmed !== confirmPasscode.trim()) {
      setError("Passcodes do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = claimed ? "/api/auth/login" : "/api/auth/setup";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ partner, passcode: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      onAuthenticated(data.token, data.partner);
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B1120] relative flex items-center justify-center p-6 overflow-hidden">
      {/* Subtle architectural radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(201,162,77,0.16),transparent_55%),radial-gradient(circle_at_80%_90%,rgba(13,122,95,0.12),transparent_45%)]"
      />

      <div className="relative w-full max-w-md rounded-2xl border border-[#C9A24D]/35 bg-[#FAF8F4] p-8 shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
        <div className="flex items-center gap-4 mb-6 pb-5 border-b border-[#E4DFD5]">
          <div className="w-12 h-12 rounded-xl bg-[#0B1120] border border-[#C9A24D]/70 text-[#E5C675] flex items-center justify-center shrink-0 shadow-sm">
            {claimed ? <Crown className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#161922] tracking-tight leading-none">
              World Mobile Exchange
            </h1>
            <p className="mt-1.5 text-xs text-[#57534E]">
              {claimed
                ? "Partner Vault Access · Bilal · Usama · Rana"
                : "First-Run Shop Security Setup"}
            </p>
          </div>
        </div>

        {sessionNotice && !error && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            {sessionNotice}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-[#57534E]">
            Verifying vault security status...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {!claimed && (
              <div className="rounded-lg border border-[#C9A24D]/50 bg-[#FDF9EE] p-3.5 text-xs text-[#6B5014] leading-relaxed">
                Set your Shop Master Passcode once to lock inventory, sales, and profit records. Passwords are hashed on the server with scrypt.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#3F3D38] mb-2">
                Select Partner Account
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["BILAL", "USAMA", "RANA"] as Partner[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPartner(p)}
                    className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      partner === p
                        ? "bg-[#0B1120] text-[#F5E7C4] border-[#C9A24D]"
                        : "bg-white text-[#3F3D38] border-[#E4DFD5] hover:border-[#C9A24D]/60 hover:bg-[#F7F5F0]"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3F3D38] mb-1.5">
                {claimed ? "Shop Passcode" : "Create Shop Passcode (min 6 chars)"}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8A857C] absolute left-3.5 top-3" />
                <input
                  type={showPass ? "text" : "password"}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter passcode"
                  autoComplete={claimed ? "current-password" : "new-password"}
                  className="w-full rounded-lg border border-[#D8D2C7] bg-white pl-10 pr-10 py-2.5 text-sm text-[#161922] focus:border-[#0B1120] focus:ring-2 focus:ring-[#C9A24D]/30 focus:outline-none"
                  required
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Hide passcode" : "Show passcode"}
                  className="absolute right-3 top-2.5 p-0.5 text-[#78736A] hover:text-[#161922]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!claimed && (
              <div>
                <label className="block text-xs font-semibold text-[#3F3D38] mb-1.5">
                  Confirm Passcode
                </label>
                <input
                  type={showPass ? "text" : "password"}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-[#D8D2C7] bg-white px-3.5 py-2.5 text-sm text-[#161922] focus:border-[#0B1120] focus:ring-2 focus:ring-[#C9A24D]/30 focus:outline-none"
                  required
                />
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0B1120] border border-[#C9A24D]/60 py-3 px-4 text-sm font-semibold text-[#F5E7C4] hover:bg-[#141E36] disabled:opacity-50 transition-colors shadow-sm"
            >
              <UserCheck className="w-4 h-4 text-[#E5C675]" />
              {submitting
                ? "Verifying..."
                : claimed
                ? `Unlock Ledger as ${partner}`
                : `Lock Shop & Enter as ${partner}`}
            </button>

            <div className="pt-3 border-t border-[#E4DFD5] flex items-center justify-between text-xs text-[#6E6A61]">
              <span>Protected API · Server Sessions</span>
              <span>
                Storage: {storageMode === "supabase" ? "Supabase Postgres" : "Server Vault"}
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
