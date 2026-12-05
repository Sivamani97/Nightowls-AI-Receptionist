import { Spinner } from "./Spinner";

const VARIANTS = {
  primary:
    "bg-brand text-base font-semibold hover:bg-brand-hover focus-visible:ring-brand disabled:opacity-60",
  secondary:
    "bg-surface-elevated text-ink border border-line hover:bg-surface-hover hover:border-line-strong focus-visible:ring-brand disabled:opacity-60",
  ghost:
    "bg-transparent text-ink-muted hover:text-ink hover:bg-surface-elevated focus-visible:ring-brand disabled:opacity-50",
  danger:
    "bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 focus-visible:ring-red-400 disabled:opacity-60",
};

const SIZES = {
  sm: "px-3 py-1.5 text-xs rounded-lg gap-1.5",
  md: "px-4 py-2.5 text-sm rounded-lg gap-2",
  lg: "px-5 py-3 text-sm rounded-xl gap-2",
};

export function Button({
  children,
  type = "button",
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  ...props
}) {
  const variantClass = VARIANTS[variant] || VARIANTS.primary;
  const sizeClass = SIZES[size] || SIZES.md;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-base disabled:cursor-not-allowed ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {loading && (
        <Spinner
          size="sm"
          className={variant === "primary" ? "!text-base" : ""}
        />
      )}
      {children}
    </button>
  );
}
