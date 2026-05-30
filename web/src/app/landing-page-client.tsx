"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

function Fade({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setShow(true); obs.disconnect(); } },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={show ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, ease: [0.25, 0.1, 0, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function ChatFrame() {
  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="overflow-hidden rounded-2xl border border-[#d2d2d7] bg-white shadow-sm">
        <div className="flex items-center gap-1.5 border-b border-[#d2d2d7] px-4 py-3">
          <div className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <div className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <div className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-2 text-xs font-medium text-[#86868b]">GroupGoalAI</span>
        </div>
        <div className="space-y-3 p-4">
          {[
            { u: true, t: "Plan a team trip to Tokyo in June" },
            { u: false, t: "I'll break this into tasks and find flight deals." },
            { u: false, t: "✅ Trip created with 8 tasks\n✈️ Flights from $880", h: true },
          ].map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1 + i * 0.3, duration: 0.4 }}
              className={`flex ${m.u ? "justify-end" : "justify-start"}`}
            >
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                m.u
                  ? "bg-[#0071e3] text-white"
                  : m.h
                    ? "border border-[#d2d2d7] bg-white text-[#1d1d1f]"
                    : "bg-[#f5f5f7] text-[#1d1d1f]"
              }`}>
                {m.t.split("\n").map((l, j) => (
                  <span key={j}>{j > 0 && <br />}{l}</span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LandingPageClient() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <div className="bg-white text-[#1d1d1f] font-['SF_Pro_Display','Inter',system-ui,-apple-system,sans-serif]">
      <header
        className={`fixed top-0 right-0 left-0 z-50 transition-all duration-300 ${
          scrolled ? "border-b border-[#d2d2d7]/60 bg-white/80 backdrop-blur-xl" : ""
        }`}
      >
        <nav className="mx-auto flex h-11 max-w-[980px] items-center justify-between px-5 text-xs">
          <Link href="/" className="flex items-center gap-1 font-medium tracking-tight text-[#1d1d1f]">
            <span>🎯</span>
            <span>GroupGoal<span className="text-[#86868b]">AI</span></span>
          </Link>
          <div className="flex items-center gap-6">
            <Link href="#features" className="hidden text-[#86868b] transition-colors hover:text-[#1d1d1f] sm:block">Features</Link>
            <Link href="#pricing" className="hidden text-[#86868b] transition-colors hover:text-[#1d1d1f] sm:block">Pricing</Link>
            <Link href="/login" className="text-[#0071e3] transition-colors hover:underline">Log in</Link>
            <Link
              href="/login"
              className="rounded-full bg-[#0071e3] px-4 py-1.5 text-white transition-all hover:brightness-110"
            >
              Get Started
            </Link>
          </div>
        </nav>
      </header>

      <section className="pt-28 pb-16 sm:pt-36 sm:pb-24">
        <div className="mx-auto max-w-[980px] px-5 text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-3.5 py-1 text-xs text-[#86868b]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#86868b]" />
            50,000+ teams trust GroupGoalAI
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl"
          >
            Your AI Teammate.<br />
            <span className="text-[#86868b]">Never Drops the Ball.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-[#86868b]"
          >
            GroupGoalAI lives in your group chat — WhatsApp, Telegram, or Slack.
            It tracks goals, sends reminders, and celebrates wins. No apps. No setup.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-8 flex items-center justify-center gap-3"
          >
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-full bg-[#0071e3] px-6 py-2.5 text-sm font-medium text-white transition-all hover:brightness-110"
            >
              Get Started Free
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </Link>
            <Link
              href="#how-it-works"
              className="text-sm font-medium text-[#0071e3] transition-colors hover:underline"
            >
              Learn more &gt;
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            className="mt-12"
          >
            <ChatFrame />
          </motion.div>
        </div>
      </section>

      <section id="how-it-works" className="border-t border-[#d2d2d7]/60 py-20 sm:py-28">
        <div className="mx-auto max-w-[980px] px-5">
          <Fade className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How It Works</h2>
            <p className="mx-auto mt-2 max-w-md text-[#86868b]">Three steps. No learning curve.</p>
          </Fade>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              { n: "01", t: "Add to Group", d: "Invite GroupGoalAI to your WhatsApp, Telegram, or Slack group. Takes 10 seconds.", i: "💬" },
              { n: "02", t: "Set Your Goal", d: "Type \"Plan a trip to Cancun\" — the AI understands and breaks it into tasks.", i: "🎯" },
              { n: "03", t: "Get Results", d: "The AI tracks progress, nudges the team, and celebrates every win. All in your chat.", i: "🚀" },
            ].map((s) => (
              <Fade key={s.n}>
                <div className="rounded-xl border border-[#d2d2d7] bg-white p-6 transition-colors hover:border-[#86868b]">
                  <span className="text-5xl font-black text-[#f5f5f7]">{s.n}</span>
                  <div className="-mt-3 mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[#f5f5f7] text-base">{s.i}</div>
                  <h3 className="text-base font-semibold">{s.t}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#86868b]">{s.d}</p>
                </div>
              </Fade>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="border-t border-[#d2d2d7]/60 py-20 sm:py-28">
        <div className="mx-auto max-w-[980px] px-5">
          <Fade className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Everything You Need</h2>
            <p className="mx-auto mt-2 max-w-md text-[#86868b]">AI-powered tools for unstoppable teams.</p>
          </Fade>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { i: "🧠", t: "AI Decomposition", d: "Say your goal and the AI creates a detailed task plan with deadlines." },
              { i: "🔔", t: "Smart Reminders", d: "Personalized nudges at the right time. Never miss a deadline." },
              { i: "📊", t: "Progress Tracking", d: "See how each goal is progressing across all your groups." },
              { i: "🔗", t: "Multi-Platform", d: "Works on WhatsApp, Telegram, and Slack. Same AI, same experience." },
              { i: "🎉", t: "Celebrations", d: "When goals complete, the AI generates personalized celebrations." },
              { i: "🌍", t: "95+ Languages", d: "Understands and responds in any language your group speaks." },
            ].map((f) => (
              <Fade key={f.t}>
                <div className="rounded-xl border border-[#d2d2d7] bg-white p-5 transition-colors hover:border-[#86868b]">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f5f5f7] text-sm">{f.i}</span>
                  <h3 className="mt-2 text-sm font-semibold">{f.t}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-[#86868b]">{f.d}</p>
                </div>
              </Fade>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-[#d2d2d7]/60 bg-[#f5f5f7] py-20 sm:py-28">
        <div className="mx-auto max-w-[980px] px-5 text-center">
          <Fade>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Works Where You Do</h2>
            <p className="mx-auto mt-2 max-w-md text-[#86868b]">Available on every major platform.</p>
          </Fade>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { n: "WhatsApp", i: "💬" },
              { n: "Telegram", i: "✈️" },
              { n: "Slack", i: "🔷" },
            ].map((p) => (
              <Fade key={p.n}>
                <div className="rounded-xl border border-[#d2d2d7] bg-white px-6 py-10">
                  <span className="text-3xl">{p.i}</span>
                  <h3 className="mt-3 text-sm font-semibold">{p.n}</h3>
                </div>
              </Fade>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="py-20 sm:py-28">
        <div className="mx-auto max-w-[980px] px-5">
          <Fade className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Simple Pricing</h2>
            <p className="mx-auto mt-2 max-w-md text-[#86868b]">Start free. Upgrade when you need more.</p>
          </Fade>
          <div className="mt-12 grid gap-5 md:grid-cols-3 mx-auto max-w-4xl">
            {[
              { n: "Free", p: "$0", d: "For casual groups", f: ["3 active goals", "5 nudges/day", "1 platform", "Basic dashboard"] },
              { n: "Pro", p: "$9", d: "For active teams", f: ["Unlimited goals", "Unlimited nudges", "All platforms", "Priority support", "Advanced analytics"], pop: true },
              { n: "Enterprise", p: "$29", d: "For organizations", f: ["Everything in Pro", "Custom integrations", "99.9% SLA", "Dedicated manager", "Custom AI training"] },
            ].map((pl) => (
              <Fade key={pl.n}>
                <div className={`relative flex flex-col rounded-xl border p-6 ${
                  pl.pop ? "border-[#0071e3] bg-white shadow-sm" : "border-[#d2d2d7] bg-white"
                }`}>
                  {pl.pop && (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-[#0071e3] px-3 py-0.5 text-xs font-medium text-white">
                      Most Popular
                    </span>
                  )}
                  <h3 className="text-sm font-semibold">{pl.n}</h3>
                  <div className="mt-2">
                    <span className="text-3xl font-bold">{pl.p}</span>
                    <span className="ml-1 text-sm text-[#86868b]">/month</span>
                  </div>
                  <p className="mt-0.5 text-sm text-[#86868b]">{pl.d}</p>
                  <ul className="mt-5 flex-1 space-y-2.5">
                    {pl.f.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-sm">
                        <svg className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#0071e3]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                        {feat}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/login"
                    className={`mt-6 block rounded-full py-2.5 text-center text-sm font-medium transition-all ${
                      pl.pop
                        ? "bg-[#0071e3] text-white hover:brightness-110"
                        : "border border-[#d2d2d7] text-[#0071e3] hover:bg-[#f5f5f7]"
                    }`}
                  >
                    {pl.n === "Free" ? "Get Started" : "Subscribe"}
                  </Link>
                </div>
              </Fade>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <div className="mx-auto max-w-[980px] px-5 text-center">
          <Fade>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to Transform Your Team?
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-[#86868b]">
              Join 50,000+ teams. Free to start, no credit card required.
            </p>
            <div className="mt-8 flex items-center justify-center gap-3">
              <Link
                href="/login"
                className="flex items-center gap-1.5 rounded-full bg-[#0071e3] px-6 py-2.5 text-sm font-medium text-white transition-all hover:brightness-110"
              >
                Get Started Free
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
              <Link href="#features" className="text-sm font-medium text-[#0071e3] transition-colors hover:underline">
                Learn more &gt;
              </Link>
            </div>
          </Fade>
        </div>
      </section>

      <footer className="border-t border-[#d2d2d7]/60 bg-[#f5f5f7] py-8 text-xs text-[#86868b]">
        <div className="mx-auto max-w-[980px] px-5 text-center sm:flex sm:items-center sm:justify-between sm:text-left">
          <p>&copy; {new Date().getFullYear()} GroupGoalAI. All rights reserved.</p>
          <div className="mt-2 flex justify-center gap-4 sm:mt-0">
            {["Privacy", "Terms", "Contact"].map((l) => (
              <Link key={l} href="#" className="transition-colors hover:text-[#1d1d1f]">{l}</Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
