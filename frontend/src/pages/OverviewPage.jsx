import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Bot,
  Building2,
  MessageSquare,
  Phone,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ErrorMessage } from "../components/ui/ErrorMessage";

function SummarySkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-line bg-surface p-5 space-y-3"
          >
            <div className="h-3.5 w-24 rounded bg-surface-elevated" />
            <div className="h-7 w-14 rounded bg-surface-elevated" />
            <div className="h-3 w-32 rounded bg-surface-elevated" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-line bg-surface p-6 space-y-3">
        <div className="h-4 w-40 rounded bg-surface-elevated" />
        <div className="h-16 w-full rounded bg-surface-elevated" />
      </div>
    </div>
  );
}

export function OverviewPage() {
  const [summary, setSummary] = useState(null);
  const [health, setHealth] = useState(null);
  const [authInfo, setAuthInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, healthData, meData] = await Promise.all([
        apiFetch("/api/overview/summary"),
        apiFetch("/api/health"),
        apiFetch("/api/auth/me"),
      ]);
      setSummary(summaryRes.data);
      setHealth(healthData);
      setAuthInfo(meData);
    } catch (err) {
      setError(err.message || "Failed to load overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Overview
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live summary across Nightowls client businesses and platform health
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={loadOverview}
            loading={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </Button>
          <Link
            to="/clients"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-base hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Manage Clients</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <SummarySkeleton />
      ) : error ? (
        <ErrorMessage
          title="Unable to load overview"
          message={error}
          onRetry={loadOverview}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="!p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  Businesses
                </span>
                <Building2 className="h-4 w-4 text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-ink">
                {summary?.totalBusinesses ?? 0}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {summary?.activeBusinesses ?? 0} active ·{" "}
                {summary?.suspendedBusinesses ?? 0} suspended ·{" "}
                {summary?.archivedBusinesses ?? 0} archived
              </p>
            </Card>

            <Card className="!p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  AI Receptionists
                </span>
                <Bot className="h-4 w-4 text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-ink">
                {summary?.totalAgents ?? 0}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {summary?.activeAgents ?? 0} active
              </p>
            </Card>

            <Card className="!p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  Phone Numbers
                </span>
                <Phone className="h-4 w-4 text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-ink">
                {summary?.phoneNumbers ?? 0}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Connected lines (Phase 5+)
              </p>
            </Card>

            <Card className="!p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  Voice & Messaging
                </span>
                <PhoneCall className="h-4 w-4 text-brand" aria-hidden="true" />
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-2xl font-semibold text-ink">
                  {summary?.totalCalls ?? 0}
                </span>
                <span className="text-xs text-ink-muted">calls</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3 w-3" />
                  {summary?.totalLeads ?? 0} leads
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" />
                  {summary?.whatsappMessages ?? 0} WhatsApp
                </span>
              </div>
            </Card>
          </div>

          <Card
            title="Connection status"
            description="Live verification of backend API availability and administrator session."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-line bg-base p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Backend health
                  </span>
                  <Activity
                    className="h-4 w-4 text-brand"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="inline-flex h-2 w-2 rounded-full bg-brand" />
                  <span className="text-sm font-semibold text-ink">
                    {health?.status === "ok" ? "Operational" : health?.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-muted break-words">
                  Service: <span className="text-ink">{health?.service}</span>
                </p>
                {health?.time && (
                  <p className="mt-0.5 text-xs text-ink-dim">
                    Checked: {new Date(health.time).toLocaleString()}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-line bg-base p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Authenticated admin
                  </span>
                  <ShieldCheck
                    className="h-4 w-4 text-brand"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 break-all text-sm font-semibold text-ink">
                  {authInfo?.user?.email}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Role:{" "}
                  <span className="font-medium text-brand">
                    {authInfo?.role}
                  </span>
                </p>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
