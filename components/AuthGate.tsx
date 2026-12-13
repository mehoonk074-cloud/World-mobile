'use client';

import { useEffect, useState } from "react";
import { ShieldCheck, Lock, UserCheck } from "lucide-react";
import { Partner } from "@/lib/finance";

interface Props {
  onAuthenticated: (token: string, partner: Partner) => void;
}

export function AuthGate({ onAuthenticated }: Props) {
  const [loading, setLoading] = useState(true);
  const [claimed, setClaimed] = useState(true);
  const [storageMode, setStorageMode] = useState<"supabase" | "server-file">("server-file");
  const [partner, setPartner] = useState<Partner>("BILAL");
  const [passcode, setPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/status")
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

    if (!claimed && passcode.trim().length < 6) {
      setError("Shop passcode must be at least 6 characters.");
      return;
    }
    if (!claimed && passcode !== confirmPasscode) {
      setError("Passcodes do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = claimed ? "/api/auth/login" : "/api/auth/setup";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partner, passcode }),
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
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            {claimed ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              World Mobile Exchange
            </h1>
            <p className="text-xs text-slate-500">
              {claimed
                ? "Partner Sign In · Bilal / Usama / Rana"
                : "First-Run Shop Security Setup"}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Checking shop security status...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {!claimed && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 leading-relaxed">
                Set your Shop Master Passcode once to lock inventory, sales, and profit records. Passwords are hashed on the server with scrypt.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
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
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {claimed ? "Shop Passcode" : "Create Shop Passcode (min 6 chars)"}
              </label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                required
                autoFocus
              />
            </div>

            {!claimed && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Passcode
                </label>
                <input
                  type="password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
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
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-900 py-2.5 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              {submitting
                ? "Verifying..."
                : claimed
                ? `Sign In as ${partner}`
                : `Lock Shop & Enter as ${partner}`}
            </button>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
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
