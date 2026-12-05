const STATUS_STYLES = {
  active: "border-brand/30 bg-brand-subtle text-brand",
  ready: "border-brand/30 bg-brand-subtle text-brand",
  draft: "border-line-strong bg-surface-elevated text-ink-muted",
  suspended: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  paused: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  archived: "border-zinc-500/30 bg-zinc-500/10 text-zinc-400",
  inactive: "border-zinc-500/30 bg-zinc-500/10 text-zinc-400",
  failed: "border-red-500/30 bg-red-500/10 text-red-300",
};

export function Badge({ status, children, className = "" }) {
  const key = typeof status === "string" ? status.toLowerCase() : "draft";
  const style = STATUS_STYLES[key] || STATUS_STYLES.draft;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style} ${className}`}
    >
      {children ?? status}
    </span>
  );
}
