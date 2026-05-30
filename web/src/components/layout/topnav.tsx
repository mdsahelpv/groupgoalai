"use client";

import { useAuth } from "@/lib/auth";
import { Avatar } from "@/components/ui/avatar";
import { Menu } from "lucide-react";

interface TopnavProps {
  onMenuClick: () => void;
}

export function Topnav({ onMenuClick }: TopnavProps) {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border bg-surface/95 backdrop-blur px-6">
      <button onClick={onMenuClick} className="lg:hidden"><Menu className="h-5 w-5" /></button>
      <div className="flex-1" />
      {user && (
        <div className="flex items-center gap-3">
          <span className="text-sm text-text-secondary">{user.display_name || user.phone}</span>
          <Avatar name={user.display_name || user.phone} url={user.avatar_url} />
        </div>
      )}
    </header>
  );
}
