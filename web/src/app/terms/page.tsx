import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/" className="text-sm text-primary hover:underline">&larr; Back to home</Link>
      <h1 className="mt-6 text-3xl font-bold">Terms of Service</h1>
      <p className="mt-2 text-sm text-text-secondary">Last updated: June 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-text-secondary">
        <section><h2 className="text-lg font-semibold text-text mb-2">1. Acceptance of Terms</h2>
        <p>By using GroupGoalAI, you agree to these terms. If you do not agree, do not use the service.</p></section>

        <section><h2 className="text-lg font-semibold text-text mb-2">2. Service Description</h2>
        <p>GroupGoalAI is an AI-powered assistant that integrates with group messaging platforms to help users set, track, and accomplish shared goals. The AI processes natural language messages to create tasks, send reminders, and provide progress updates.</p></section>

        <section><h2 className="text-lg font-semibold text-text mb-2">3. User Responsibilities</h2>
        <p>You are responsible for maintaining the confidentiality of your account and for all activities under your account. You agree not to use the service for any unlawful purpose or in violation of any applicable laws.</p></section>

        <section><h2 className="text-lg font-semibold text-text mb-2">4. Limitation of Liability</h2>
        <p>GroupGoalAI is provided &quot;as is&quot; without warranty of any kind. We are not liable for any damages arising from the use of this service.</p></section>
      </div>
    </div>
  );
}
