import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/" className="text-sm text-primary hover:underline">&larr; Back to home</Link>
      <h1 className="mt-6 text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-text-secondary">Last updated: June 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-text-secondary">
        <section><h2 className="text-lg font-semibold text-text mb-2">1. Information We Collect</h2>
        <p>We collect phone numbers for authentication, group chat metadata (group ID, name, member list) to deliver our service, and goal/task content you provide through group chats. We do not collect the full content of group conversations outside of goal-related messages.</p></section>

        <section><h2 className="text-lg font-semibold text-text mb-2">2. How We Use Your Information</h2>
        <p>Your information is used solely to operate and improve GroupGoalAI: process goals and tasks, send nudges and reminders, generate progress reports, and provide customer support. We never sell your data to third parties.</p></section>

        <section><h2 className="text-lg font-semibold text-text mb-2">3. Data Storage & Security</h2>
        <p>Data is encrypted at rest and in transit. We use industry-standard security practices including AES-256 encryption and TLS 1.3. You can request deletion of your data at any time.</p></section>

        <section><h2 className="text-lg font-semibold text-text mb-2">4. Contact</h2>
        <p>For privacy inquiries, contact privacy@groupgoalai.com.</p></section>
      </div>
    </div>
  );
}
