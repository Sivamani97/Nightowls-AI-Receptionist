import { forwardRef, useId } from "react";

export const Input = forwardRef(function Input(
  { label, id, error, helperText, className = "", ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-ink"
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`w-full rounded-lg border bg-base px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-dim transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-brand/70 focus:border-brand disabled:opacity-50 ${
          error ? "border-red-500/70 focus:ring-red-400/60" : "border-line"
        } ${className}`}
        {...props}
      />
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-red-400" role="alert">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p className="text-xs text-ink-muted">{helperText}</p>
      )}
    </div>
  );
});
