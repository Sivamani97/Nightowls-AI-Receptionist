import { LogOut, Menu } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";

export function Topbar({ onMenuClick }) {
  const { user, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-ink-muted hover:bg-surface-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="truncate text-sm font-medium text-ink">
          Admin Console
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {user?.email && (
          <span
            title={user.email}
            className="max-w-[140px] truncate rounded-lg border border-line bg-surface-elevated px-2.5 py-1 text-xs text-ink-muted sm:max-w-[240px]"
          >
            {user.email}
          </span>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={signOut}
          aria-label="Sign out"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </header>
  );
}
