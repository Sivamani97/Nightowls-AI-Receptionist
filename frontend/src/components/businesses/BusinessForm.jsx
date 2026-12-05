import { useEffect, useState } from "react";
import { COMMON_TIMEZONES, LANGUAGE_OPTIONS } from "../../lib/constants";
import { Button } from "../ui/Button";
import { ErrorMessage } from "../ui/ErrorMessage";
import { Input } from "../ui/Input";

function buildInitialState(initialValues) {
  return {
    name: initialValues?.name || "",
    category: initialValues?.category || "",
    description: initialValues?.description || "",
    owner_name: initialValues?.owner_name || "",
    owner_mobile: initialValues?.owner_mobile || "",
    contact_number: initialValues?.contact_number || "",
    email: initialValues?.email || "",
    address: initialValues?.address || "",
    website: initialValues?.website || "",
    google_maps_url: initialValues?.google_maps_url || "",
    timezone: initialValues?.timezone || "Asia/Kolkata",
    preferred_languages:
      Array.isArray(initialValues?.preferred_languages) &&
      initialValues.preferred_languages.length > 0
        ? initialValues.preferred_languages
        : ["ta", "en"],
  };
}

export function BusinessForm({
  initialValues = null,
  onSubmit,
  onCancel,
  submitLabel = "Save business",
  submitting = false,
}) {
  const [form, setForm] = useState(() => buildInitialState(initialValues));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);

  useEffect(() => {
    setForm(buildInitialState(initialValues));
    setFieldErrors({});
    setSubmitError(null);
  }, [initialValues]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function toggleLanguage(lang) {
    setForm((prev) => {
      const exists = prev.preferred_languages.includes(lang);
      const next = exists
        ? prev.preferred_languages.filter((item) => item !== lang)
        : [...prev.preferred_languages, lang];
      return { ...prev, preferred_languages: next };
    });
    if (fieldErrors.preferred_languages) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.preferred_languages;
        return next;
      });
    }
  }

  function validateClient() {
    const errors = {};
    if (!form.name.trim()) {
      errors.name = "Business name is required.";
    }
    if (!form.timezone.trim()) {
      errors.timezone = "Timezone is required.";
    }
    if (form.preferred_languages.length === 0) {
      errors.preferred_languages = "Select at least one preferred language.";
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError(null);

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    try {
      await onSubmit({
        name: form.name.trim(),
        category: form.category.trim() || null,
        description: form.description.trim() || null,
        owner_name: form.owner_name.trim() || null,
        owner_mobile: form.owner_mobile.trim() || null,
        contact_number: form.contact_number.trim() || null,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        website: form.website.trim() || null,
        google_maps_url: form.google_maps_url.trim() || null,
        timezone: form.timezone.trim(),
        preferred_languages: form.preferred_languages,
      });
    } catch (err) {
      if (Array.isArray(err.details) && err.details.length > 0) {
        const mapped = {};
        for (const item of err.details) {
          if (item.field) {
            mapped[item.field] = item.message;
          }
        }
        setFieldErrors(mapped);
      }
      setSubmitError(err.message || "Failed to save business.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {submitError && <ErrorMessage message={submitError} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Business name *"
          value={form.name}
          onChange={(e) => updateField("name", e.target.value)}
          error={fieldErrors.name}
          placeholder="e.g. Kaveri Teak Furniture"
          disabled={submitting}
          required
        />
        <Input
          label="Category"
          value={form.category}
          onChange={(e) => updateField("category", e.target.value)}
          error={fieldErrors.category}
          placeholder="e.g. Furniture Store"
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="biz-description"
          className="block text-sm font-medium text-ink"
        >
          Description
        </label>
        <textarea
          id="biz-description"
          rows={3}
          value={form.description}
          onChange={(e) => updateField("description", e.target.value)}
          disabled={submitting}
          placeholder="Brief overview of what the business offers…"
          className="w-full rounded-lg border border-line bg-base px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-dim focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70 disabled:opacity-50"
        />
        {fieldErrors.description && (
          <p className="text-xs text-red-400" role="alert">
            {fieldErrors.description}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Owner name"
          value={form.owner_name}
          onChange={(e) => updateField("owner_name", e.target.value)}
          error={fieldErrors.owner_name}
          placeholder="Required before activation"
          disabled={submitting}
        />
        <Input
          label="Owner mobile"
          value={form.owner_mobile}
          onChange={(e) => updateField("owner_mobile", e.target.value)}
          error={fieldErrors.owner_mobile}
          helperText="10-digit IN or E.164 (e.g. +919876543210)"
          placeholder="+919876543210"
          disabled={submitting}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Business contact number"
          value={form.contact_number}
          onChange={(e) => updateField("contact_number", e.target.value)}
          error={fieldErrors.contact_number}
          placeholder="+919876543210"
          disabled={submitting}
        />
        <Input
          label="Business email"
          type="email"
          value={form.email}
          onChange={(e) => updateField("email", e.target.value)}
          error={fieldErrors.email}
          placeholder="hello@business.com"
          disabled={submitting}
        />
      </div>

      <Input
        label="Address"
        value={form.address}
        onChange={(e) => updateField("address", e.target.value)}
        error={fieldErrors.address}
        placeholder="Street, City, State"
        disabled={submitting}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Website"
          type="url"
          value={form.website}
          onChange={(e) => updateField("website", e.target.value)}
          error={fieldErrors.website}
          placeholder="https://example.com"
          disabled={submitting}
        />
        <Input
          label="Google Maps URL"
          type="url"
          value={form.google_maps_url}
          onChange={(e) => updateField("google_maps_url", e.target.value)}
          error={fieldErrors.google_maps_url}
          placeholder="https://maps.google.com/..."
          disabled={submitting}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="biz-timezone"
            className="block text-sm font-medium text-ink"
          >
            Timezone *
          </label>
          <input
            id="biz-timezone"
            list="iana-timezones"
            value={form.timezone}
            onChange={(e) => updateField("timezone", e.target.value)}
            disabled={submitting}
            className={`w-full rounded-lg border bg-base px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70 ${
              fieldErrors.timezone ? "border-red-500/70" : "border-line"
            }`}
          />
          <datalist id="iana-timezones">
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz} />
            ))}
          </datalist>
          {fieldErrors.timezone && (
            <p className="text-xs text-red-400" role="alert">
              {fieldErrors.timezone}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-ink">
            Preferred languages *
          </span>
          <div className="flex flex-wrap gap-2 pt-1">
            {LANGUAGE_OPTIONS.map((lang) => {
              const selected = form.preferred_languages.includes(lang.value);
              return (
                <button
                  key={lang.value}
                  type="button"
                  onClick={() => toggleLanguage(lang.value)}
                  disabled={submitting}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                    selected
                      ? "border-brand bg-brand-subtle text-brand"
                      : "border-line bg-base text-ink-muted hover:border-line-strong hover:text-ink"
                  }`}
                >
                  {lang.value}
                </button>
              );
            })}
          </div>
          {fieldErrors.preferred_languages && (
            <p className="text-xs text-red-400" role="alert">
              {fieldErrors.preferred_languages}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-line">
        {onCancel && (
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
