import { Loader2 } from "lucide-react";

const SIZE_MAP = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-9 w-9",
};

export function Spinner({ size = "md", className = "" }) {
  const sizeClass = SIZE_MAP[size] || SIZE_MAP.md;
  return (
    <Loader2
      className={`animate-spin text-brand ${sizeClass} ${className}`}
      aria-label="Loading"
      role="status"
    />
  );
}
