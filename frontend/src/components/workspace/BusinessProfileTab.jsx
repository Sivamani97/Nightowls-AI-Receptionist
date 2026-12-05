import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { BusinessForm } from "../businesses/BusinessForm";
import { Card } from "../ui/Card";

export function BusinessProfileTab({ business, onBusinessUpdated }) {
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  async function handleSave(payload) {
    setSaving(true);
    setSavedBanner(false);
    try {
      const res = await apiFetch(`/api/businesses/${business.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      onBusinessUpdated(res.data);
      setSavedBanner(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card
      title="Business profile"
      description="Update public contact info, owner details, timezone, and supported languages."
    >
      <div className="space-y-4">
        {savedBanner && (
          <div className="flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-subtle px-3.5 py-2.5 text-xs text-ink">
            <CheckCircle2 className="h-4 w-4 text-brand shrink-0" />
            <span>Business profile updated.</span>
          </div>
        )}
        <BusinessForm
          initialValues={business}
          onSubmit={handleSave}
          submitLabel="Save profile changes"
          submitting={saving}
        />
      </div>
    </Card>
  );
}
