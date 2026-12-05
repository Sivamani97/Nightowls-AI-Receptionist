import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { Card } from "../components/ui/Card";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-4 py-10">
      <div className="w-full max-w-md">
        <Card>
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-surface-elevated text-brand">
              <Compass className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-semibold text-ink">Page not found</h1>
              <p className="text-sm text-ink-muted">
                The page you are looking for does not exist in this workspace.
              </p>
            </div>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-base transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-base"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Overview</span>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
