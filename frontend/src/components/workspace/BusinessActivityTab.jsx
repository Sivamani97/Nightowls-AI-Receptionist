import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, History } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { EmptyState } from "../ui/EmptyState";
import { ErrorMessage } from "../ui/ErrorMessage";

function summarizeChanges(before, after) {
  if (!before && after) {
    return "Initial creation";
  }
  if (before && !after) {
    return "Deleted";
  }
  if (before && after && typeof before === "object" && typeof after === "object") {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    const changed = [];
    for (const key of keys) {
      if (key === "updated_at") continue;
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
        changed.push(key);
      }
    }
    return changed.length > 0
      ? `Changed: ${changed.join(", ")}`
      : "No field diffs recorded";
  }
  return "Recorded event";
}

export function BusinessActivityTab({ businessId }) {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(
        `/api/businesses/${businessId}/activity?page=${page}&pageSize=${pageSize}`
      );
      setLogs(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.message || "Failed to load activity log.");
    } finally {
      setLoading(false);
    }
  }, [businessId, page]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <Card
      title="Activity & audit log"
      description="Append-only history of changes made to this business and its configuration."
    >
      {error ? (
        <ErrorMessage message={error} onRetry={loadActivity} />
      ) : loading ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-14 rounded-lg bg-surface-elevated" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No activity recorded yet"
          description="Audit events will appear here when profile, agent, or knowledge changes occur."
        />
      ) : (
        <div className="space-y-3">
          <div className="divide-y divide-line rounded-lg border border-line bg-base">
            {logs.map((entry) => {
              const isExpanded = expandedId === entry.id;
              return (
                <div key={entry.id} className="p-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium text-ink">{entry.action}</p>
                      <p className="text-xs text-ink-muted">
                        By{" "}
                        <span className="text-ink">
                          {entry.actor_email || "System"}
                        </span>{" "}
                        · {entry.entity_type} ·{" "}
                        {summarizeChanges(entry.before, entry.after)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-ink-dim">
                        {new Date(entry.created_at).toLocaleString()}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : entry.id)
                        }
                      >
                        {isExpanded ? "Hide" : "Details"}
                      </Button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 border-t border-line pt-3 text-xs">
                      <div>
                        <p className="mb-1 font-medium text-ink-muted">Before</p>
                        <pre className="max-h-48 overflow-auto rounded-lg border border-line bg-surface p-2.5 text-[11px] text-ink-muted">
                          {entry.before
                            ? JSON.stringify(entry.before, null, 2)
                            : "null"}
                        </pre>
                      </div>
                      <div>
                        <p className="mb-1 font-medium text-ink-muted">After</p>
                        <pre className="max-h-48 overflow-auto rounded-lg border border-line bg-surface p-2.5 text-[11px] text-ink-muted">
                          {entry.after
                            ? JSON.stringify(entry.after, null, 2)
                            : "null"}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-ink-muted">
            <span>
              {total} event{total === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </Button>
              <span>
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
