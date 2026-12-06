import { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  Clock,
  Edit2,
  Plus,
  Save,
  Trash2,
  Wrench,
} from "lucide-react";
import { apiFetch } from "../../lib/api";
import { DAY_NAMES, LANGUAGE_OPTIONS } from "../../lib/constants";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { EmptyState } from "../ui/EmptyState";
import { ErrorMessage } from "../ui/ErrorMessage";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { KnowledgeImportPanel } from "./KnowledgeImportPanel";

function buildDefaultHours(rows) {
  const byDay = new Map((rows || []).map((r) => [r.day_of_week, r]));
  return DAY_NAMES.map((_, day) => {
    const found = byDay.get(day);
    if (found) {
      return {
        day_of_week: day,
        opens_at: found.opens_at ? String(found.opens_at).slice(0, 5) : "09:30",
        closes_at: found.closes_at ? String(found.closes_at).slice(0, 5) : "19:30",
        is_closed: Boolean(found.is_closed),
      };
    }
    return {
      day_of_week: day,
      opens_at: "09:30",
      closes_at: "19:30",
      is_closed: day === 0,
    };
  });
}

export function KnowledgeBaseTab({
  businessId,
  onBusinessUpdated,
  onOpenPhoneDemo,
}) {
  const [services, setServices] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [hours, setHours] = useState(() => buildDefaultHours([]));
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Service modal state
  const [serviceModal, setServiceModal] = useState({
    open: false,
    editing: null,
    submitting: false,
    error: null,
  });
  const [svcForm, setSvcForm] = useState({
    name: "",
    category: "",
    description: "",
    price: "",
    price_note: "",
    currency: "INR",
    is_active: true,
  });

  // FAQ modal state
  const [faqModal, setFaqModal] = useState({
    open: false,
    editing: null,
    submitting: false,
    error: null,
  });
  const [faqForm, setFaqForm] = useState({
    question: "",
    answer: "",
    language: "en",
    is_active: true,
  });

  // Hours & holiday state
  const [savingHours, setSavingHours] = useState(false);
  const [hoursMessage, setHoursMessage] = useState(null);
  const [hoursError, setHoursError] = useState(null);

  const [holidayForm, setHolidayForm] = useState({ date: "", label: "" });
  const [addingHoliday, setAddingHoliday] = useState(false);
  const [holidayError, setHolidayError] = useState(null);

  // Delete confirmation dialog
  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    type: null,
    item: null,
    loading: false,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [svcRes, faqRes, hrsRes, holRes] = await Promise.all([
        apiFetch(`/api/businesses/${businessId}/services`),
        apiFetch(`/api/businesses/${businessId}/faqs`),
        apiFetch(`/api/businesses/${businessId}/hours`),
        apiFetch(`/api/businesses/${businessId}/holidays`),
      ]);
      setServices(svcRes.data || []);
      setFaqs(faqRes.data || []);
      setHours(buildDefaultHours(hrsRes.data || []));
      setHolidays(holRes.data || []);
    } catch (err) {
      setError(err.message || "Failed to load knowledge base.");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // --- Services ---
  function openCreateService() {
    setSvcForm({
      name: "",
      category: "",
      description: "",
      price: "",
      price_note: "",
      currency: "INR",
      is_active: true,
    });
    setServiceModal({ open: true, editing: null, submitting: false, error: null });
  }

  function openEditService(svc) {
    setSvcForm({
      name: svc.name || "",
      category: svc.category || "",
      description: svc.description || "",
      price: svc.price !== null && svc.price !== undefined ? String(svc.price) : "",
      price_note: svc.price_note || "",
      currency: svc.currency || "INR",
      is_active: svc.is_active !== false,
    });
    setServiceModal({ open: true, editing: svc, submitting: false, error: null });
  }

  async function handleSubmitService(e) {
    e.preventDefault();
    if (!svcForm.name.trim()) {
      setServiceModal((p) => ({ ...p, error: "Service name is required." }));
      return;
    }

    setServiceModal((p) => ({ ...p, submitting: true, error: null }));
    try {
      const payload = {
        name: svcForm.name.trim(),
        category: svcForm.category.trim() || null,
        description: svcForm.description.trim() || null,
        price: svcForm.price.trim() === "" ? null : Number(svcForm.price),
        price_note: svcForm.price_note.trim() || null,
        currency: svcForm.currency.trim() || "INR",
        is_active: svcForm.is_active,
        sort_order: serviceModal.editing
          ? serviceModal.editing.sort_order
          : services.length + 1,
      };

      if (serviceModal.editing) {
        const res = await apiFetch(
          `/api/businesses/${businessId}/services/${serviceModal.editing.id}`,
          { method: "PATCH", body: JSON.stringify(payload) }
        );
        setServices((prev) =>
          prev.map((item) => (item.id === res.data.id ? res.data : item))
        );
      } else {
        const res = await apiFetch(`/api/businesses/${businessId}/services`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setServices((prev) => [...prev, res.data]);
      }

      setServiceModal({ open: false, editing: null, submitting: false, error: null });
    } catch (err) {
      setServiceModal((p) => ({
        ...p,
        submitting: false,
        error: err.message || "Failed to save service.",
      }));
    }
  }

  async function toggleServiceActive(svc) {
    try {
      const res = await apiFetch(
        `/api/businesses/${businessId}/services/${svc.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ is_active: !svc.is_active }),
        }
      );
      setServices((prev) =>
        prev.map((item) => (item.id === res.data.id ? res.data : item))
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function moveService(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= services.length) return;
    const reordered = [...services];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const updated = reordered.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));
    setServices(updated);

    try {
      await Promise.all([
        apiFetch(`/api/businesses/${businessId}/services/${updated[index].id}`, {
          method: "PATCH",
          body: JSON.stringify({ sort_order: updated[index].sort_order }),
        }),
        apiFetch(
          `/api/businesses/${businessId}/services/${updated[targetIdx].id}`,
          {
            method: "PATCH",
            body: JSON.stringify({ sort_order: updated[targetIdx].sort_order }),
          }
        ),
      ]);
    } catch (err) {
      setError(err.message);
      loadAll();
    }
  }

  // --- FAQs ---
  function openCreateFaq() {
    setFaqForm({ question: "", answer: "", language: "en", is_active: true });
    setFaqModal({ open: true, editing: null, submitting: false, error: null });
  }

  function openEditFaq(faq) {
    setFaqForm({
      question: faq.question || "",
      answer: faq.answer || "",
      language: faq.language || "en",
      is_active: faq.is_active !== false,
    });
    setFaqModal({ open: true, editing: faq, submitting: false, error: null });
  }

  async function handleSubmitFaq(e) {
    e.preventDefault();
    if (!faqForm.question.trim() || !faqForm.answer.trim()) {
      setFaqModal((p) => ({
        ...p,
        error: "Question and answer are both required.",
      }));
      return;
    }

    setFaqModal((p) => ({ ...p, submitting: true, error: null }));
    try {
      const payload = {
        question: faqForm.question.trim(),
        answer: faqForm.answer.trim(),
        language: faqForm.language,
        is_active: faqForm.is_active,
        sort_order: faqModal.editing ? faqModal.editing.sort_order : faqs.length + 1,
      };

      if (faqModal.editing) {
        const res = await apiFetch(
          `/api/businesses/${businessId}/faqs/${faqModal.editing.id}`,
          { method: "PATCH", body: JSON.stringify(payload) }
        );
        setFaqs((prev) =>
          prev.map((item) => (item.id === res.data.id ? res.data : item))
        );
      } else {
        const res = await apiFetch(`/api/businesses/${businessId}/faqs`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setFaqs((prev) => [...prev, res.data]);
      }

      setFaqModal({ open: false, editing: null, submitting: false, error: null });
    } catch (err) {
      setFaqModal((p) => ({
        ...p,
        submitting: false,
        error: err.message || "Failed to save FAQ.",
      }));
    }
  }

  async function toggleFaqActive(faq) {
    try {
      const res = await apiFetch(`/api/businesses/${businessId}/faqs/${faq.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !faq.is_active }),
      });
      setFaqs((prev) =>
        prev.map((item) => (item.id === res.data.id ? res.data : item))
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function moveFaq(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= faqs.length) return;
    const reordered = [...faqs];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const updated = reordered.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));
    setFaqs(updated);

    try {
      await Promise.all([
        apiFetch(`/api/businesses/${businessId}/faqs/${updated[index].id}`, {
          method: "PATCH",
          body: JSON.stringify({ sort_order: updated[index].sort_order }),
        }),
        apiFetch(`/api/businesses/${businessId}/faqs/${updated[targetIdx].id}`, {
          method: "PATCH",
          body: JSON.stringify({ sort_order: updated[targetIdx].sort_order }),
        }),
      ]);
    } catch (err) {
      setError(err.message);
      loadAll();
    }
  }

  // --- Hours & Holidays ---
  function updateDayRow(dayOfWeek, patch) {
    setHours((prev) =>
      prev.map((row) =>
        row.day_of_week === dayOfWeek ? { ...row, ...patch } : row
      )
    );
    setHoursMessage(null);
    setHoursError(null);
  }

  async function handleSaveHours() {
    setSavingHours(true);
    setHoursMessage(null);
    setHoursError(null);
    try {
      const res = await apiFetch(`/api/businesses/${businessId}/hours`, {
        method: "PUT",
        body: JSON.stringify({ hours }),
      });
      setHours(buildDefaultHours(res.data || []));
      setHoursMessage("Opening hours schedule saved.");
    } catch (err) {
      setHoursError(err.message || "Failed to save opening hours.");
    } finally {
      setSavingHours(false);
    }
  }

  async function handleAddHoliday(e) {
    e.preventDefault();
    setHolidayError(null);
    if (!holidayForm.date || !holidayForm.label.trim()) {
      setHolidayError("Date and holiday label are required.");
      return;
    }

    setAddingHoliday(true);
    try {
      const res = await apiFetch(`/api/businesses/${businessId}/holidays`, {
        method: "POST",
        body: JSON.stringify({
          date: holidayForm.date,
          label: holidayForm.label.trim(),
        }),
      });
      setHolidays((prev) =>
        [...prev, res.data].sort((a, b) => a.date.localeCompare(b.date))
      );
      setHolidayForm({ date: "", label: "" });
    } catch (err) {
      setHolidayError(err.message || "Failed to add holiday.");
    } finally {
      setAddingHoliday(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteDialog.item) return;
    setDeleteDialog((p) => ({ ...p, loading: true }));
    try {
      const { type, item } = deleteDialog;
      if (type === "service") {
        await apiFetch(`/api/businesses/${businessId}/services/${item.id}`, {
          method: "DELETE",
        });
        setServices((prev) => prev.filter((s) => s.id !== item.id));
      } else if (type === "faq") {
        await apiFetch(`/api/businesses/${businessId}/faqs/${item.id}`, {
          method: "DELETE",
        });
        setFaqs((prev) => prev.filter((f) => f.id !== item.id));
      } else if (type === "holiday") {
        await apiFetch(`/api/businesses/${businessId}/holidays/${item.id}`, {
          method: "DELETE",
        });
        setHolidays((prev) => prev.filter((h) => h.id !== item.id));
      }
      setDeleteDialog({ open: false, type: null, item: null, loading: false });
    } catch (err) {
      setError(err.message || "Delete failed.");
      setDeleteDialog({ open: false, type: null, item: null, loading: false });
    }
  }

  if (loading) {
    return (
      <Card>
        <div className="space-y-3 animate-pulse">
          <div className="h-6 w-48 rounded bg-surface-elevated" />
          <div className="h-32 w-full rounded-lg bg-surface-elevated" />
        </div>
      </Card>
    );
  }

  if (error) {
    return <ErrorMessage message={error} onRetry={loadAll} />;
  }

  return (
    <div className="space-y-6">
      <KnowledgeImportPanel
        businessId={businessId}
        onImported={(data) => {
          loadAll();
          if (data?.business && onBusinessUpdated) {
            onBusinessUpdated(data.business);
          }
        }}
        onOpenPhoneDemo={onOpenPhoneDemo}
      />

      {/* 1. Services */}
      <Card
        title="Services & pricing"
        description="Services offered by this business. Leave price blank when custom quoting is required."
        headerAction={
          <Button variant="primary" size="sm" onClick={openCreateService}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add service</span>
          </Button>
        }
      >
        {services.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title="No services added yet"
            description="Add services and prices so the AI receptionist only states verified offerings."
            action={
              <Button variant="secondary" size="sm" onClick={openCreateService}>
                <Plus className="h-3.5 w-3.5" />
                <span>Add first service</span>
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-medium uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 pr-3">Service</th>
                  <th className="py-2.5 px-3">Price</th>
                  <th className="py-2.5 px-3">Active</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {services.map((svc, idx) => (
                  <tr key={svc.id}>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-ink">{svc.name}</p>
                      <p className="text-xs text-ink-muted">
                        {svc.category ? `${svc.category} · ` : ""}
                        {svc.description || "No description"}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-ink">
                      {svc.price !== null && svc.price !== undefined ? (
                        <span>
                          {svc.currency || "INR"} {svc.price}
                        </span>
                      ) : (
                        <span className="text-xs text-ink-muted">
                          Confirm with business
                        </span>
                      )}
                      {svc.price_note && (
                        <p className="text-xs text-ink-dim">{svc.price_note}</p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={svc.is_active !== false}
                        onChange={() => toggleServiceActive(svc)}
                        aria-label={`Toggle ${svc.name} active`}
                        className="h-4 w-4 rounded border-line bg-base text-brand focus:ring-brand cursor-pointer"
                      />
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={idx === 0}
                          onClick={() => moveService(idx, -1)}
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={idx === services.length - 1}
                          onClick={() => moveService(idx, 1)}
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditService(svc)}
                          aria-label="Edit service"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDeleteDialog({
                              open: true,
                              type: "service",
                              item: svc,
                              loading: false,
                            })
                          }
                          aria-label="Delete service"
                          className="text-red-300 hover:bg-red-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* 2. FAQs */}
      <Card
        title="Frequently asked questions"
        description="Verified Q&A entries included in the compiled AI receptionist prompt."
        headerAction={
          <Button variant="primary" size="sm" onClick={openCreateFaq}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add FAQ</span>
          </Button>
        }
      >
        {faqs.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No FAQs added yet"
            description="Add common caller questions and verified answers."
            action={
              <Button variant="secondary" size="sm" onClick={openCreateFaq}>
                <Plus className="h-3.5 w-3.5" />
                <span>Add first FAQ</span>
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-line rounded-lg border border-line bg-base">
            {faqs.map((faq, idx) => (
              <div
                key={faq.id}
                className="flex flex-wrap items-start justify-between gap-3 p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-line bg-surface px-1.5 py-0.5 text-[11px] text-ink-muted">
                      {faq.language}
                    </span>
                    <p className="text-sm font-medium text-ink">
                      {faq.question}
                    </p>
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {faq.answer}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="checkbox"
                    checked={faq.is_active !== false}
                    onChange={() => toggleFaqActive(faq)}
                    aria-label={`Toggle FAQ ${faq.question} active`}
                    className="mr-1 h-4 w-4 rounded border-line bg-surface text-brand focus:ring-brand cursor-pointer"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={idx === 0}
                    onClick={() => moveFaq(idx, -1)}
                    aria-label="Move FAQ up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={idx === faqs.length - 1}
                    onClick={() => moveFaq(idx, 1)}
                    aria-label="Move FAQ down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditFaq(faq)}
                    aria-label="Edit FAQ"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDeleteDialog({
                        open: true,
                        type: "faq",
                        item: faq,
                        loading: false,
                      })
                    }
                    aria-label="Delete FAQ"
                    className="text-red-300 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 3. Business hours & holidays */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card
            title="Business hours"
            description="Weekly opening hours used in compiled instructions."
            headerAction={
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveHours}
                loading={savingHours}
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save schedule</span>
              </Button>
            }
          >
            <div className="space-y-3">
              {hoursError && <ErrorMessage message={hoursError} />}
              {hoursMessage && (
                <div className="rounded-lg border border-brand/30 bg-brand-subtle px-3 py-2 text-xs text-ink">
                  {hoursMessage}
                </div>
              )}

              <div className="space-y-2">
                {hours.map((row) => (
                  <div
                    key={row.day_of_week}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-base px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-[120px]">
                      <Clock className="h-3.5 w-3.5 text-ink-dim" />
                      <span className="font-medium text-ink">
                        {DAY_NAMES[row.day_of_week]}
                      </span>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row.is_closed}
                        onChange={(e) =>
                          updateDayRow(row.day_of_week, {
                            is_closed: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-line bg-surface text-brand focus:ring-brand"
                      />
                      <span>Closed</span>
                    </label>

                    {!row.is_closed ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          value={row.opens_at || ""}
                          onChange={(e) =>
                            updateDayRow(row.day_of_week, {
                              opens_at: e.target.value,
                            })
                          }
                          aria-label={`${DAY_NAMES[row.day_of_week]} opens at`}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink focus:border-brand focus:outline-none"
                        />
                        <span className="text-xs text-ink-dim">to</span>
                        <input
                          type="time"
                          value={row.closes_at || ""}
                          onChange={(e) =>
                            updateDayRow(row.day_of_week, {
                              closes_at: e.target.value,
                            })
                          }
                          aria-label={`${DAY_NAMES[row.day_of_week]} closes at`}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink focus:border-brand focus:outline-none"
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-ink-dim">Closed all day</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card
            title="Holidays"
            description="Special closed dates announced by the receptionist."
          >
            <div className="space-y-4">
              {holidayError && <ErrorMessage message={holidayError} />}
              <form onSubmit={handleAddHoliday} className="space-y-3">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Input
                    label="Date"
                    type="date"
                    value={holidayForm.date}
                    onChange={(e) =>
                      setHolidayForm((p) => ({ ...p, date: e.target.value }))
                    }
                    disabled={addingHoliday}
                    required
                  />
                  <Input
                    label="Label"
                    value={holidayForm.label}
                    onChange={(e) =>
                      setHolidayForm((p) => ({ ...p, label: e.target.value }))
                    }
                    placeholder="e.g. Pongal"
                    disabled={addingHoliday}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  loading={addingHoliday}
                  className="w-full"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add holiday</span>
                </Button>
              </form>

              {holidays.length === 0 ? (
                <div className="flex flex-col items-center rounded-lg border border-dashed border-line py-6 text-center text-xs text-ink-muted">
                  <Calendar className="mb-1.5 h-4 w-4 text-ink-dim" />
                  <p>No holidays configured.</p>
                </div>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line bg-base">
                  {holidays.map((hol) => (
                    <li
                      key={hol.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-medium text-ink">{hol.label}</p>
                        <p className="text-ink-dim">{hol.date}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setDeleteDialog({
                            open: true,
                            type: "holiday",
                            item: hol,
                            loading: false,
                          })
                        }
                        aria-label={`Delete holiday ${hol.label}`}
                        className="text-red-300 hover:bg-red-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Add/Edit Service Modal */}
      <Modal
        open={serviceModal.open}
        onClose={() =>
          !serviceModal.submitting &&
          setServiceModal({ open: false, editing: null, submitting: false, error: null })
        }
        title={serviceModal.editing ? "Edit service" : "Add service"}
      >
        <form onSubmit={handleSubmitService} className="space-y-4">
          {serviceModal.error && <ErrorMessage message={serviceModal.error} />}
          <Input
            label="Service name *"
            value={svcForm.name}
            onChange={(e) => setSvcForm((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Category"
              value={svcForm.category}
              onChange={(e) =>
                setSvcForm((p) => ({ ...p, category: e.target.value }))
              }
            />
            <Input
              label="Currency"
              value={svcForm.currency}
              onChange={(e) =>
                setSvcForm((p) => ({ ...p, currency: e.target.value }))
              }
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Price (optional)"
              type="number"
              min="0"
              step="0.01"
              value={svcForm.price}
              onChange={(e) =>
                setSvcForm((p) => ({ ...p, price: e.target.value }))
              }
              helperText="Leave blank if quoted on enquiry"
            />
            <Input
              label="Price note"
              value={svcForm.price_note}
              onChange={(e) =>
                setSvcForm((p) => ({ ...p, price_note: e.target.value }))
              }
              placeholder="e.g. Starting price"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-ink">
              Description
            </label>
            <textarea
              rows={2}
              value={svcForm.description}
              onChange={(e) =>
                setSvcForm((p) => ({ ...p, description: e.target.value }))
              }
              className="w-full rounded-lg border border-line bg-base px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={svcForm.is_active}
              onChange={(e) =>
                setSvcForm((p) => ({ ...p, is_active: e.target.checked }))
              }
              className="h-4 w-4 rounded border-line bg-base text-brand focus:ring-brand"
            />
            <span>Active (include in AI receptionist instructions)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() =>
                setServiceModal({
                  open: false,
                  editing: null,
                  submitting: false,
                  error: null,
                })
              }
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={serviceModal.submitting}
            >
              {serviceModal.editing ? "Save service" : "Create service"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add/Edit FAQ Modal */}
      <Modal
        open={faqModal.open}
        onClose={() =>
          !faqModal.submitting &&
          setFaqModal({ open: false, editing: null, submitting: false, error: null })
        }
        title={faqModal.editing ? "Edit FAQ" : "Add FAQ"}
      >
        <form onSubmit={handleSubmitFaq} className="space-y-4">
          {faqModal.error && <ErrorMessage message={faqModal.error} />}
          <Input
            label="Question *"
            value={faqForm.question}
            onChange={(e) =>
              setFaqForm((p) => ({ ...p, question: e.target.value }))
            }
            required
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-ink">
              Answer *
            </label>
            <textarea
              rows={3}
              value={faqForm.answer}
              onChange={(e) =>
                setFaqForm((p) => ({ ...p, answer: e.target.value }))
              }
              required
              className="w-full rounded-lg border border-line bg-base px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-ink">
              Language
            </label>
            <select
              value={faqForm.language}
              onChange={(e) =>
                setFaqForm((p) => ({ ...p, language: e.target.value }))
              }
              className="w-full rounded-lg border border-line bg-base px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={faqForm.is_active}
              onChange={(e) =>
                setFaqForm((p) => ({ ...p, is_active: e.target.checked }))
              }
              className="h-4 w-4 rounded border-line bg-base text-brand focus:ring-brand"
            />
            <span>Active</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() =>
                setFaqModal({
                  open: false,
                  editing: null,
                  submitting: false,
                  error: null,
                })
              }
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={faqModal.submitting}
            >
              {faqModal.editing ? "Save FAQ" : "Create FAQ"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteDialog.open}
        onClose={() =>
          setDeleteDialog({ open: false, type: null, item: null, loading: false })
        }
        onConfirm={handleConfirmDelete}
        title={`Delete ${deleteDialog.type || "item"}`}
        message="Are you sure you want to delete this item? This action will be recorded in the business audit log."
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={deleteDialog.loading}
      />
    </div>
  );
}
