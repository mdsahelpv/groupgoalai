import { cn } from "@/lib/utils";

const platformConfig: Record<string, { color: string; icon: string }> = {
  whatsapp: { color: "bg-[#25D366]/10 text-[#25D366]", icon: "💬" },
  telegram: { color: "bg-[#0088CC]/10 text-[#0088CC]", icon: "✈️" },
  slack: { color: "bg-[#4A154B]/10 text-[#4A154B]", icon: "🔣" },
  discord: { color: "bg-[#5865F2]/10 text-[#5865F2]", icon: "🎮" },
};

export function PlatformBadge({ platform }: { platform: string }) {
  const cfg = platformConfig[platform];
  if (!cfg) return <span className="text-xs text-text-secondary">{platform}</span>;

  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", cfg.color)}>
      <span>{cfg.icon}</span>
      {platform.charAt(0).toUpperCase() + platform.slice(1)}
    </span>
  );
}
