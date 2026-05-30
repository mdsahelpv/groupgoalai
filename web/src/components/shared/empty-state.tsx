import Link from "next/link";

interface EmptyStateProps {
  icon: string;
  title: string;
  description?: string;
  action?: { href: string; label: string };
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="card py-16 text-center">
      <div className="text-5xl">{icon}</div>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      {description && <p className="mt-1 text-sm text-text-secondary">{description}</p>}
      {action && (
        <Link href={action.href} className="btn-primary mt-4 inline-block">
          {action.label}
        </Link>
      )}
    </div>
  );
}
