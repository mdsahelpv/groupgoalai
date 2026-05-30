import { cn } from "@/lib/utils";

interface AvatarProps {
  name: string;
  url?: string | null;
  size?: "sm" | "default" | "lg";
  className?: string;
}

export function Avatar({ name, url, size = "default", className }: AvatarProps) {
  const initials = name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  const dims = size === "sm" ? "h-7 w-7 text-xs" : size === "lg" ? "h-12 w-12 text-lg" : "h-9 w-9 text-sm";

  if (url) {
    return <img src={url} alt={name} className={cn("rounded-full object-cover", dims, className)} />;
  }

  return (
    <div className={cn("flex items-center justify-center rounded-full bg-primary/10 font-medium text-primary", dims, className)}>
      {initials}
    </div>
  );
}
