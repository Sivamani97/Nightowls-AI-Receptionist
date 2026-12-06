import { Globe, Mail, MapPin, Phone, User } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";

export function ClientOverviewTab({ business, onNavigateTab }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Business details">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Status</dt>
              <dd>
                <Badge status={business.status} />
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Category</dt>
              <dd className="text-right text-ink">
                {business.category || "Not set"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Timezone</dt>
              <dd className="text-right text-ink">{business.timezone}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Languages</dt>
              <dd className="text-right text-ink">
                {(business.preferred_languages || []).join(", ") || "—"}
              </dd>
            </div>
          </dl>
          {business.description && (
            <p className="mt-4 border-t border-line pt-3 text-xs text-ink-muted leading-relaxed">
              {business.description}
            </p>
          )}
        </Card>

        <Card title="Owner & contact">
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-2.5">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0">
                <p className="font-medium text-ink">
                  {business.owner_name || "Owner name not set"}
                </p>
                <p className="text-xs text-ink-muted">
                  Owner mobile: {business.owner_mobile || "Not set"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-ink-muted" />
              <span className="text-ink">
                {business.contact_number || "Public contact not set"}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-ink-muted" />
              <span className="break-all text-ink">
                {business.email || "Email not set"}
              </span>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
              <span className="text-ink">
                {business.address || "Address not set"}
              </span>
            </div>

            {business.website && (
              <div className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 shrink-0 text-ink-muted" />
                <a
                  href={business.website}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-brand hover:underline"
                >
                  {business.website}
                </a>
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card
        title="Workspace setup"
        description="Configure this client's profile, AI receptionist prompt, and knowledge base."
      >
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigateTab("profile")}
          >
            Edit Business Profile
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigateTab("agent")}
          >
            Configure AI Receptionist
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigateTab("knowledge")}
          >
            Import / Manage Knowledge
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onNavigateTab("demo")}
          >
            Launch Phone Call Demo
          </Button>
        </div>
      </Card>
    </div>
  );
}
