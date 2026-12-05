import { useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
  Bot,
  Building2,
  CreditCard,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Phone,
  PhoneCall,
  Settings,
  UserCheck,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "Overview", to: "/", end: true, icon: LayoutDashboard, active: true },
  { label: "Clients", to: "/clients", end: false, icon: Building2, active: true },
  { label: "Phone Numbers", icon: Phone, active: false },
  { label: "AI Agents", icon: Bot, active: false },
  { label: "Calls", icon: PhoneCall, active: false },
  { label: "Leads", icon: UserCheck, active: false },
  { label: "WhatsApp", icon: MessageSquare, active: false },
  { label: "Usage & Billing", icon: CreditCard, active: false },
  { label: "Settings", icon: Settings, active: false },
];

function SidebarContent({ onClose }) {
  return (
    <div className="flex h-full flex-col bg-surface border-r border-line">
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-subtle border border-brand/30 text-brand">
            <Moon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-ink">
              Nightowls
            </p>
            <p className="truncate text-[11px] text-ink-muted">
              AI Receptionist
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav
        aria-label="Dashboard navigation"
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          if (item.active) {
            return (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                    isActive
                      ? "bg-brand-subtle text-brand border border-brand/25"
                      : "text-ink-muted hover:bg-surface-elevated hover:text-ink"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          }

          return (
            <div key={item.label} className="group relative">
              <button
                type="button"
                aria-disabled="true"
                title="Coming soon"
                onClick={(e) => e.preventDefault()}
                className="flex w-full cursor-not-allowed items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-dim opacity-60 transition-colors hover:bg-surface-elevated/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-strong"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="shrink-0 rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-ink-dim border border-line">
                  Soon
                </span>
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-md border border-line-strong bg-surface-elevated px-2 py-1 text-[11px] font-medium text-ink opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
              >
                Coming soon
              </span>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-line px-4 py-3">
        <p className="text-[11px] text-ink-dim">Nightowls Admin</p>
      </div>
    </div>
  );
}

export function Sidebar({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {isOpen && (
        <div
          className="fixed inset-0 z-40 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-50 w-64 max-w-[80vw] h-full">
            <SidebarContent onClose={onClose} />
          </div>
        </div>
      )}
    </>
  );
}
