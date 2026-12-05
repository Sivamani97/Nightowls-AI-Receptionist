import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from "lucide-react";
import { apiFetch } from "../lib/api";
import { BusinessForm } from "../components/businesses/BusinessForm";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorMessage } from "../components/ui/ErrorMessage";
import { Modal } from "../components/ui/Modal";

const STATUS_FILTERS = [
  { value: "", label: "All (excl. archived)" },
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "archived", label: "Archived" },
];

export function ClientsPage() {
  const navigate = useNavigate();

  const [businesses, setBusinesses] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("created_at_desc");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadBusinesses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sort,
      });
      if (search) params.set("search", search);
      if (status) params.set("status", status);

      const res = await apiFetch(`/api/businesses?${params.toString()}`);
      setBusinesses(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.message || "Failed to load client businesses.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, status, sort]);

  useEffect(() => {
    loadBusinesses();
  }, [loadBusinesses]);

  async function handleCreateBusiness(payload) {
    setCreating(true);
    try {
      const res = await apiFetch("/api/businesses", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setAddModalOpen(false);
      navigate(`/clients/${res.data.id}`);
    } finally {
      setCreating(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasFilters = Boolean(search || status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Clients
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage client businesses, AI receptionists, and business knowledge
          </p>
        </div>
        <Button variant="primary" onClick={() => setAddModalOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Add business</span>
        </Button>
      </div>

      <Card className="!p-4 sm:!p-5">
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, category, owner, or email…"
              aria-label="Search businesses"
              className="w-full rounded-lg border border-line bg-base py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-dim focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="w-full rounded-lg border border-line bg-base px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
            >
              {STATUS_FILTERS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort businesses"
              className="w-full rounded-lg border border-line bg-base px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
            >
              <option value="created_at_desc">Newest first</option>
              <option value="created_at_asc">Oldest first</option>
              <option value="name_asc">Name (A–Z)</option>
              <option value="name_desc">Name (Z–A)</option>
              <option value="updated_at_desc">Recently updated</option>
            </select>
          </div>
        </div>
      </Card>

      {error ? (
        <ErrorMessage
          title="Could not load businesses"
          message={error}
          onRetry={loadBusinesses}
        />
      ) : loading ? (
        <Card>
          <div className="space-y-3 animate-pulse">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 rounded-lg bg-surface-elevated"
              />
            ))}
          </div>
        </Card>
      ) : businesses.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={hasFilters ? "No matching businesses" : "No businesses yet"}
          description={
            hasFilters
              ? "Try adjusting your search or status filter."
              : "Add your first client business to configure its AI receptionist and knowledge base."
          }
          action={
            hasFilters ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setStatus("");
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setAddModalOpen(true)}
              >
                <Plus className="h-4 w-4" />
                <span>Add business</span>
              </Button>
            )
          }
        />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-elevated/60 text-xs font-medium uppercase tracking-wider text-ink-muted">
                  <th className="px-5 py-3">Business</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Languages</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {businesses.map((biz) => (
                  <tr
                    key={biz.id}
                    onClick={() => navigate(`/clients/${biz.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate(`/clients/${biz.id}`);
                      }
                    }}
                    tabIndex={0}
                    className="cursor-pointer transition-colors hover:bg-surface-elevated/70 focus:bg-surface-elevated/70 focus:outline-none"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">{biz.name}</p>
                      <p className="text-xs text-ink-muted">
                        {biz.category || "Uncategorised"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-ink">{biz.owner_name || "—"}</p>
                      <p className="text-xs text-ink-dim">
                        {biz.owner_mobile || "No mobile"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(biz.preferred_languages || []).map((lang) => (
                          <span
                            key={lang}
                            className="rounded border border-line bg-base px-1.5 py-0.5 text-[11px] text-ink-muted"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge status={biz.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-ink-muted">
                      {new Date(biz.updated_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-ink-muted">
            <span>
              Showing {(page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, total)} of {total}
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
        </Card>
      )}

      <Modal
        open={addModalOpen}
        onClose={() => !creating && setAddModalOpen(false)}
        title="Add client business"
        description="New businesses start in Draft status until owner details are ready for activation."
        maxWidthClass="max-w-2xl"
      >
        <BusinessForm
          onSubmit={handleCreateBusiness}
          onCancel={() => setAddModalOpen(false)}
          submitLabel="Create business"
          submitting={creating}
        />
      </Modal>
    </div>
  );
}
