import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  PauseCircle,
  RotateCcw,
} from "lucide-react";
import { apiFetch } from "../lib/api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { ErrorMessage } from "../components/ui/ErrorMessage";
import { ClientOverviewTab } from "../components/workspace/ClientOverviewTab";
import { BusinessProfileTab } from "../components/workspace/BusinessProfileTab";
import { AiReceptionistTab } from "../components/workspace/AiReceptionistTab";
import { KnowledgeBaseTab } from "../components/workspace/KnowledgeBaseTab";
import { BusinessActivityTab } from "../components/workspace/BusinessActivityTab";
import { PhoneCallDemoTab } from "../components/workspace/PhoneCallDemoTab";

const TABS = [
  { id: "overview", label: "Overview", enabled: true },
  { id: "profile", label: "Business Profile", enabled: true },
  { id: "agent", label: "AI Receptionist", enabled: true },
  { id: "knowledge", label: "Knowledge Base", enabled: true },
  { id: "demo", label: "Phone Call Demo", enabled: true },
  { id: "activity", label: "Activity", enabled: true },
  { id: "phone_numbers", label: "Phone Numbers", enabled: false },
  { id: "transfer", label: "Transfer Settings", enabled: false },
  { id: "whatsapp", label: "WhatsApp", enabled: false },
  { id: "calls", label: "Calls", enabled: false },
  { id: "leads", label: "Leads", enabled: false },
  { id: "usage", label: "Usage", enabled: false },
];

const ACTION_COPY = {
  activate: {
    title: "Activate business",
    message:
      "Mark this business as Active? Name, owner name, and owner mobile must be present.",
    confirmLabel: "Activate",
    confirmVariant: "primary",
  },
  suspend: {
    title: "Suspend business",
    message:
      "Suspend this business? It can be reactivated later without losing configuration.",
    confirmLabel: "Suspend",
    confirmVariant: "danger",
  },
  archive: {
    title: "Archive business",
    message:
      "Archive this business? It will be hidden from the default Clients list and can be restored at any time.",
    confirmLabel: "Archive",
    confirmVariant: "danger",
  },
  restore: {
    title: "Restore business",
    message:
      "Restore this archived business back to Draft status?",
    confirmLabel: "Restore",
    confirmVariant: "primary",
  },
};

export function ClientWorkspacePage() {
  const { businessId } = useParams();

  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");

  const [actionError, setActionError] = useState(null);
  const [confirmAction, setConfirmAction] = useState({
    open: false,
    action: null,
    loading: false,
  });

  const loadBusiness = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/businesses/${businessId}`);
      setBusiness(res.data);
    } catch (err) {
      setError(err.message || "Failed to load business workspace.");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadBusiness();
  }, [loadBusiness]);

  async function handleConfirmStatusAction() {
    if (!confirmAction.action || !business) return;
    setConfirmAction((p) => ({ ...p, loading: true }));
    setActionError(null);
    try {
      const res = await apiFetch(
        `/api/businesses/${business.id}/${confirmAction.action}`,
        { method: "POST" }
      );
      setBusiness(res.data);
      setConfirmAction({ open: false, action: null, loading: false });
    } catch (err) {
      setActionError(err.message || "Status update failed.");
      setConfirmAction({ open: false, action: null, loading: false });
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-56 rounded bg-surface-elevated" />
        <div className="h-12 w-full rounded-xl bg-surface" />
        <div className="h-64 w-full rounded-xl bg-surface" />
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="space-y-4">
        <Link
          to="/clients"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Clients</span>
        </Link>
        <ErrorMessage
          title="Could not open workspace"
          message={error || "Business not found."}
          onRetry={loadBusiness}
        />
      </div>
    );
  }

  const copy = ACTION_COPY[confirmAction.action] || {};

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          to="/clients"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Clients</span>
        </Link>

        <Card className="!p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="truncate text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                  {business.name}
                </h1>
                <Badge status={business.status} />
              </div>
              <p className="text-xs text-ink-muted">
                {business.category || "Uncategorised"} · {business.timezone}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(business.status === "draft" ||
                business.status === "suspended") && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    setConfirmAction({
                      open: true,
                      action: "activate",
                      loading: false,
                    })
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Activate</span>
                </Button>
              )}

              {business.status === "active" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setConfirmAction({
                      open: true,
                      action: "suspend",
                      loading: false,
                    })
                  }
                >
                  <PauseCircle className="h-3.5 w-3.5" />
                  <span>Suspend</span>
                </Button>
              )}

              {business.status !== "archived" ? (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setConfirmAction({
                      open: true,
                      action: "archive",
                      loading: false,
                    })
                  }
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>Archive</span>
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    setConfirmAction({
                      open: true,
                      action: "restore",
                      loading: false,
                    })
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </Button>
              )}
            </div>
          </div>

          {actionError && (
            <div className="mt-4">
              <ErrorMessage message={actionError} />
            </div>
          )}
        </Card>
      </div>

      {/* Tab navigation */}
      <div
        role="tablist"
        aria-label="Client workspace sections"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-line pb-2"
      >
        {TABS.map((tab) => {
          if (!tab.enabled) {
            return (
              <div key={tab.id} className="group relative shrink-0">
                <button
                  type="button"
                  aria-disabled="true"
                  title="Coming soon"
                  onClick={(e) => e.preventDefault()}
                  className="cursor-not-allowed whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-ink-dim opacity-55"
                >
                  {tab.label}
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-1/2 top-full z-20 mt-1 -translate-x-1/2 whitespace-nowrap rounded border border-line-strong bg-surface-elevated px-2 py-0.5 text-[10px] text-ink opacity-0 shadow transition-opacity group-hover:opacity-100"
                >
                  Coming soon
                </span>
              </div>
            );
          }

          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                isSelected
                  ? "bg-brand-subtle text-brand border border-brand/25"
                  : "text-ink-muted hover:bg-surface-elevated hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active tab body */}
      {activeTab === "overview" && (
        <ClientOverviewTab
          business={business}
          onNavigateTab={(tabId) => setActiveTab(tabId)}
        />
      )}
      {activeTab === "profile" && (
        <BusinessProfileTab
          business={business}
          onBusinessUpdated={(updated) => setBusiness(updated)}
        />
      )}
      {activeTab === "agent" && <AiReceptionistTab business={business} />}
      {activeTab === "knowledge" && (
        <KnowledgeBaseTab
          businessId={business.id}
          onBusinessUpdated={(updated) => setBusiness(updated)}
          onOpenPhoneDemo={() => setActiveTab("demo")}
        />
      )}
      {activeTab === "demo" && (
        <PhoneCallDemoTab
          business={business}
          onNavigateTab={(tabId) => setActiveTab(tabId)}
        />
      )}
      {activeTab === "activity" && (
        <BusinessActivityTab businessId={business.id} />
      )}

      <ConfirmDialog
        open={confirmAction.open}
        onClose={() =>
          setConfirmAction({ open: false, action: null, loading: false })
        }
        onConfirm={handleConfirmStatusAction}
        title={copy.title}
        message={copy.message}
        confirmLabel={copy.confirmLabel}
        confirmVariant={copy.confirmVariant}
        loading={confirmAction.loading}
      />
    </div>
  );
}
