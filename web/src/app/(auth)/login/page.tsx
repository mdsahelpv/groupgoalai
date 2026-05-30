"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, getErrorMessage } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";

const COUNTRY_CODES = [
  { value: "us:+1", label: "🇺🇸 US +1" },
  { value: "ca:+1", label: "🇨🇦 CA +1" },
  { value: "gb:+44", label: "🇬🇧 GB +44" },
  { value: "au:+61", label: "🇦🇺 AU +61" },
  { value: "in:+91", label: "🇮🇳 IN +91" },
  { value: "de:+49", label: "🇩🇪 DE +49" },
  { value: "fr:+33", label: "🇫🇷 FR +33" },
  { value: "it:+39", label: "🇮🇹 IT +39" },
  { value: "es:+34", label: "🇪🇸 ES +34" },
  { value: "br:+55", label: "🇧🇷 BR +55" },
  { value: "mx:+52", label: "🇲🇽 MX +52" },
  { value: "jp:+81", label: "🇯🇵 JP +81" },
  { value: "cn:+86", label: "🇨🇳 CN +86" },
  { value: "kr:+82", label: "🇰🇷 KR +82" },
  { value: "sg:+65", label: "🇸🇬 SG +65" },
  { value: "nl:+31", label: "🇳🇱 NL +31" },
  { value: "se:+46", label: "🇸🇪 SE +46" },
  { value: "no:+47", label: "🇳🇴 NO +47" },
  { value: "dk:+45", label: "🇩🇰 DK +45" },
  { value: "fi:+358", label: "🇫🇮 FI +358" },
  { value: "pl:+48", label: "🇵🇱 PL +48" },
  { value: "ru:+7", label: "🇷🇺 RU +7" },
  { value: "za:+27", label: "🇿🇦 ZA +27" },
  { value: "ae:+971", label: "🇦🇪 AE +971" },
  { value: "sa:+966", label: "🇸🇦 SA +966" },
  { value: "il:+972", label: "🇮🇱 IL +972" },
  { value: "tr:+90", label: "🇹🇷 TR +90" },
  { value: "ph:+63", label: "🇵🇭 PH +63" },
  { value: "id:+62", label: "🇮🇩 ID +62" },
  { value: "vn:+84", label: "🇻🇳 VN +84" },
  { value: "th:+66", label: "🇹🇭 TH +66" },
  { value: "pk:+92", label: "🇵🇰 PK +92" },
  { value: "bd:+880", label: "🇧🇩 BD +880" },
  { value: "ng:+234", label: "🇳🇬 NG +234" },
  { value: "ke:+254", label: "🇰🇪 KE +254" },
  { value: "gh:+233", label: "🇬🇭 GH +233" },
  { value: "eg:+20", label: "🇪🇬 EG +20" },
  { value: "ma:+212", label: "🇲🇦 MA +212" },
  { value: "pt:+351", label: "🇵🇹 PT +351" },
  { value: "ie:+353", label: "🇮🇪 IE +353" },
  { value: "ch:+41", label: "🇨🇭 CH +41" },
  { value: "at:+43", label: "🇦🇹 AT +43" },
  { value: "be:+32", label: "🇧🇪 BE +32" },
  { value: "nz:+64", label: "🇳🇿 NZ +64" },
  { value: "my:+60", label: "🇲🇾 MY +60" },
  { value: "pr:+1", label: "🇵🇷 PR +1" },
  { value: "cl:+56", label: "🇨🇱 CL +56" },
  { value: "co:+57", label: "🇨🇴 CO +57" },
  { value: "ar:+54", label: "🇦🇷 AR +54" },
  { value: "pe:+51", label: "🇵🇪 PE +51" },
];

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [countryCode, setCountryCode] = useState("us:+1");
  const [localNumber, setLocalNumber] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const code = countryCode.split(":")[1];
  const phone = `${code}${localNumber.replace(/\s+/g, "")}`;

  async function sendOtp() {
    setLoading(true);
    setError("");
    try {
      await api.post("/auth/otp/send", { phone, channel: "sms" });
      setStep("otp");
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }

  async function verifyOtp() {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/auth/otp/verify", { phone, code: otpCode });
      setAuth(data.data.user, data.data.token, data.data.refresh_token);
      router.push(data.data.user.is_new_user ? "/dashboard/goals/new" : "/dashboard");
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-secondary p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="text-3xl">🎯</span>
            <span className="text-xl font-bold text-primary">GroupGoalAI</span>
          </Link>
        </div>

        <Card>
          <h1 className="text-xl font-bold text-center mb-1">
            {step === "phone" ? "Welcome back" : "Verify your phone"}
          </h1>
          <p className="text-sm text-text-secondary text-center mb-6">
            {step === "phone" ? "Enter your phone to sign in or create an account" : `Enter the 6-digit code sent to ${phone}`}
          </p>

          {error && <div className="mb-4 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</div>}

          {step === "phone" ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                <div className="w-36 shrink-0">
                  <Select options={COUNTRY_CODES} value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)} />
                </div>
                <div className="flex-1">
                  <Input id="phone" type="tel" placeholder="555 123 4567" value={localNumber}
                    onChange={(e) => setLocalNumber(e.target.value.replace(/[^0-9\s-]/g, ""))} />
                </div>
              </div>
              <Button onClick={sendOtp} disabled={loading || phone.length < 8} className="w-full">
                {loading ? "Sending..." : "Send Code"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <Input id="code" type="text" placeholder="000000" maxLength={6} value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="text-center text-2xl tracking-widest" />
              <Button onClick={verifyOtp} disabled={loading || otpCode.length < 6} className="w-full">
                {loading ? "Verifying..." : "Verify"}
              </Button>
              <button onClick={() => setStep("phone")}
                className="w-full text-sm text-text-secondary hover:text-primary transition-colors">
                Change phone number
              </button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
