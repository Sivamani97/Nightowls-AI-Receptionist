import { useState } from "react";
import {
  CheckCircle2,
  FileText,
  PhoneCall,
  Sparkles,
  Upload,
} from "lucide-react";
import { apiFetch } from "../../lib/api";
import { DAY_NAMES } from "../../lib/constants";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ErrorMessage } from "../ui/ErrorMessage";

export function KnowledgeImportPanel({
  businessId,
  onImported,
  onOpenPhoneDemo,
}) {
  const [mode, setMode] = useState("file"); // 'file' | 'text'
  const [selectedFile, setSelectedFile] = useState(null);
  const [rawText, setRawText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState(null);

  const [extractionResult, setExtractionResult] = useState(null);
  const [applyOptions, setApplyOptions] = useState({
    applyProfile: true,
    replaceServices: false,
    replaceFaqs: false,
    applyHours: true,
    applyHolidays: true,
    applyAgentConfig: true,
  });
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState(null);
  const [applySuccess, setApplySuccess] = useState(null);

  async function handleExtract(e) {
    e.preventDefault();
    setExtractError(null);
    setApplyError(null);
    setApplySuccess(null);

    if (mode === "file" && !selectedFile) {
      setExtractError("Choose a file (.pdf, .docx, .txt, .csv, .json, or .md) first.");
      return;
    }
    if (mode === "text" && !rawText.trim()) {
      setExtractError("Paste the client's business details first.");
      return;
    }

    setExtracting(true);
    try {
      let res;
      if (mode === "file") {
        const formData = new FormData();
        formData.append("file", selectedFile);
        res = await apiFetch(`/api/businesses/${businessId}/import/extract`, {
          method: "POST",
          body: formData,
        });
      } else {
        res = await apiFetch(`/api/businesses/${businessId}/import/extract`, {
          method: "POST",
          body: JSON.stringify({ rawText: rawText.trim() }),
        });
      }
      setExtractionResult(res.data);
    } catch (err) {
      setExtractError(err.message || "Failed to extract client details.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleApply() {
    if (!extractionResult?.preview) return;
    setApplyError(null);
    setApplySuccess(null);
    setApplying(true);
    try {
      const res = await apiFetch(`/api/businesses/${businessId}/import/apply`, {
        method: "POST",
        body: JSON.stringify({
          ...applyOptions,
          change_note: `Imported from ${extractionResult.sourceName}`,
          data: extractionResult.preview,
        }),
      });
      setApplySuccess(res.data);
      setExtractionResult(null);
      setSelectedFile(null);
      setRawText("");
      if (onImported) {
        onImported(res.data);
      }
    } catch (err) {
      setApplyError(err.message || "Failed to apply imported knowledge.");
    } finally {
      setApplying(false);
    }
  }

  const preview = extractionResult?.preview;

  return (
    <Card
      title="Import complete client details (any file format)"
      description="Upload a client's brochure, price list, FAQ doc, or onboarding sheet (.pdf, .docx, .txt, .csv, .json, .md). Sarvam AI extracts profile, services, FAQs, hours, and receptionist instructions automatically."
      headerAction={
        <div className="flex rounded-lg border border-line bg-base p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("file")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === "file"
                ? "bg-brand-subtle text-brand"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Upload file
          </button>
          <button
            type="button"
            onClick={() => setMode("text")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === "text"
                ? "bg-brand-subtle text-brand"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Paste text
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {extractError && <ErrorMessage message={extractError} />}
        {applyError && <ErrorMessage message={applyError} />}

        {applySuccess && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand-subtle px-4 py-3 text-xs text-ink">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <p className="font-semibold">
                  Client details applied! AI Receptionist config v
                  {applySuccess.configVersion || 1} is now active.
                </p>
                <p className="mt-0.5 text-ink-muted">
                  Added {applySuccess.counts?.servicesAdded || 0} service(s),{" "}
                  {applySuccess.counts?.faqsAdded || 0} FAQ(s),{" "}
                  {applySuccess.counts?.hoursUpdated || 0} day schedule(s),{" "}
                  {applySuccess.counts?.holidaysAdded || 0} holiday(s).
                </p>
              </div>
            </div>
            {onOpenPhoneDemo && (
              <Button
                variant="primary"
                size="sm"
                onClick={onOpenPhoneDemo}
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>Test in Phone Demo</span>
              </Button>
            )}
          </div>
        )}

        <form onSubmit={handleExtract} className="space-y-3">
          {mode === "file" ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-base px-4 py-6 text-center transition-colors hover:border-brand/60">
              <Upload className="mb-2 h-6 w-6 text-brand" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">
                {selectedFile
                  ? selectedFile.name
                  : "Click to choose a client file"}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Supports PDF, DOCX, TXT, CSV, JSON, Markdown (max 5 MB)
              </p>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.csv,.json,.md,.markdown"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] || null);
                  setExtractError(null);
                }}
                className="sr-only"
              />
            </label>
          ) : (
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste everything from the client here (business name, services & prices, timings, FAQs, booking rules, owner phone)..."
              className="w-full rounded-lg border border-line bg-base px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-dim focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-ink-dim">
              Nothing is saved until you review and click Apply.
            </span>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={extracting}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {extracting
                  ? "Extracting with Sarvam AI…"
                  : "Extract details with Sarvam AI"}
              </span>
            </Button>
          </div>
        </form>

        {preview && (
          <div className="space-y-4 rounded-xl border border-line-strong bg-base p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand" />
                <h3 className="text-sm font-semibold text-ink">
                  Extracted preview ({extractionResult.sourceName})
                </h3>
              </div>
              {extractionResult.truncated && (
                <span className="text-[11px] text-amber-300">
                  Large document truncated to 60,000 characters
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div className="rounded-lg border border-line bg-surface p-3">
                <p className="text-ink-muted">Profile fields</p>
                <p className="mt-1 font-semibold text-ink">
                  {preview.businessProfile?.name || "Keep existing"}
                </p>
                <p className="mt-0.5 text-ink-dim">
                  {preview.businessProfile?.owner_mobile || "No owner mobile"}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-surface p-3">
                <p className="text-ink-muted">Services extracted</p>
                <p className="mt-1 text-base font-semibold text-ink">
                  {preview.services?.length || 0}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-surface p-3">
                <p className="text-ink-muted">FAQs extracted</p>
                <p className="mt-1 text-base font-semibold text-ink">
                  {preview.faqs?.length || 0}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-surface p-3">
                <p className="text-ink-muted">Hours & holidays</p>
                <p className="mt-1 text-base font-semibold text-ink">
                  {preview.hours?.length || 0} days ·{" "}
                  {preview.holidays?.length || 0} holidays
                </p>
              </div>
            </div>

            {preview.services?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-ink-muted">
                  Sample services
                </p>
                <ul className="max-h-36 overflow-y-auto space-y-1 text-xs">
                  {preview.services.map((svc, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded border border-line bg-surface px-3 py-1.5"
                    >
                      <span className="truncate text-ink">{svc.name}</span>
                      <span className="shrink-0 text-ink-muted">
                        {svc.price !== null && svc.price !== undefined
                          ? `${svc.currency} ${svc.price}`
                          : "Confirm price"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {preview.faqs?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-ink-muted">
                  Sample FAQs
                </p>
                <ul className="max-h-36 overflow-y-auto space-y-1 text-xs">
                  {preview.faqs.map((faq, idx) => (
                    <li
                      key={idx}
                      className="rounded border border-line bg-surface px-3 py-1.5"
                    >
                      <p className="font-medium text-ink">{faq.question}</p>
                      <p className="text-ink-muted">{faq.answer}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {preview.hours?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {preview.hours.map((h) => (
                  <span
                    key={h.day_of_week}
                    className="rounded border border-line bg-surface px-2 py-1 text-ink-muted"
                  >
                    {DAY_NAMES[h.day_of_week]?.slice(0, 3)}:{" "}
                    {h.is_closed ? "Closed" : `${h.opens_at}–${h.closes_at}`}
                  </span>
                ))}
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pt-2 border-t border-line text-xs text-ink">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyOptions.applyProfile}
                  onChange={(e) =>
                    setApplyOptions((p) => ({
                      ...p,
                      applyProfile: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-line bg-surface text-brand"
                />
                <span>Update Business Profile</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyOptions.replaceServices}
                  onChange={(e) =>
                    setApplyOptions((p) => ({
                      ...p,
                      replaceServices: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-line bg-surface text-brand"
                />
                <span>Replace existing Services</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyOptions.replaceFaqs}
                  onChange={(e) =>
                    setApplyOptions((p) => ({
                      ...p,
                      replaceFaqs: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-line bg-surface text-brand"
                />
                <span>Replace existing FAQs</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyOptions.applyHours}
                  onChange={(e) =>
                    setApplyOptions((p) => ({
                      ...p,
                      applyHours: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-line bg-surface text-brand"
                />
                <span>Apply Opening Hours</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyOptions.applyAgentConfig}
                  onChange={(e) =>
                    setApplyOptions((p) => ({
                      ...p,
                      applyAgentConfig: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-line bg-surface text-brand"
                />
                <span>Save new AI Config version</span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setExtractionResult(null)}
                disabled={applying}
              >
                Discard
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleApply}
                loading={applying}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Apply to Client Workspace</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
