import { AlertCircle } from "lucide-react";
import { Button } from "./Button";

export function ErrorMessage({ title, message, onRetry, className = "" }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-200 ${className}`}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
      <div className="min-w-0 flex-1 space-y-1">
        {title && <p className="font-medium text-red-100">{title}</p>}
        <p className="break-words text-red-200/90">{message}</p>
        {onRetry && (
          <div className="pt-1">
            <Button variant="danger" size="sm" onClick={onRetry}>
              Retry
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
