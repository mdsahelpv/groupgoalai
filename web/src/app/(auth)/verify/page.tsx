"use client";

import { Suspense, useState, useRef, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, getErrorMessage } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

export default function VerifyPage() {
  return <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading...</div>}><VerifyForm /></Suspense>;
}

function VerifyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const phone = searchParams.get("phone") || "";
  const setAuth = useAuthStore((s) => s.setAuth);

  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  function handleChange(i: number, val: string) {
    if (!/^\d*$/.test(val)) return;
    const newCode = [...code];
    newCode[i] = val.slice(-1);
    setCode(newCode);
    if (val && i < 5) inputRefs.current[i + 1]?.focus();
  }

  function handleKeyDown(i: number, e: KeyboardEvent) {
    if (e.key === "Backspace" && !code[i] && i > 0) inputRefs.current[i - 1]?.focus();
  }

  async function handleVerify() {
    const otp = code.join("");
    if (otp.length !== 6) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/auth/otp/verify", { phone, code: otp });
      setAuth(data.data.user, data.data.token, data.data.refresh_token);
      router.push(data.data.user.is_new_user ? "/dashboard/goals/new" : "/dashboard");
    } catch (err) {
      setError(getErrorMessage(err));
      setCode(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-secondary p-6">
      <div className="w-full max-w-sm">
        <div className="card">
          <div className="mb-6 text-center">
            <span className="text-3xl">📱</span>
            <h1 className="mt-2 text-xl font-bold">Verify your phone</h1>
            <p className="mt-1 text-sm text-text-secondary">
              Enter the 6-digit code sent to {phone}
            </p>
          </div>

          {error && <div className="mb-4 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</div>}

          <div className="flex justify-center gap-2 mb-6">
            {code.map((digit, i) => (
              <input
                key={i}
                ref={(el) => { inputRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                className="h-12 w-12 rounded-lg border border-border bg-surface text-center text-xl font-bold outline-none focus:border-primary"
              />
            ))}
          </div>

          <button
            onClick={handleVerify}
            disabled={loading || code.join("").length < 6}
            className="btn-primary w-full disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Verify"}
          </button>

          <button
            onClick={() => router.push("/login")}
            className="mt-4 w-full text-sm text-text-secondary hover:text-primary transition-colors"
          >
            Change phone number
          </button>
        </div>
      </div>
    </div>
  );
}
