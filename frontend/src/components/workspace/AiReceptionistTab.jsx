import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  FileText,
  History,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { apiFetch } from "../../lib/api";
import {
  COMMON_TIMEZONES,
  LANGUAGE_OPTIONS,
  VOICE_OPTIONS,
} from "../../lib/constants";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { EmptyState } from "../ui/EmptyState";
import { ErrorMessage } from "../ui/ErrorMessage";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";

function buildDefaultConfig(business, agentName) {
  return {
    general: {
      agentName: agentName || `${business.name} Receptionist`,
      businessName: business.name || "",
      businessDescription: business.description || "",
      greeting: `Hello! Thank you for calling ${business.name}. How may I help you today?`,
      preferredLanguage:
        (business.preferred_languages && business.preferred_languages[0]) ||
        "ta-en",
      voice: "simran_en_customer",
      speakingStyle: "Warm, polite, and concise",
      timezone: business.timezone || "Asia/Kolkata",
    },
    conversation: {
      welcomeMessage: `Welcome to ${business.name}.`,
      selfIdentification: `I am the AI receptionist for ${business.name}.`,
      answerStyle: "Clear, polite, and direct.",
      unknownQuestionHandling:
        "Acknowledge politely and offer to pass the question to the business team for a callback.",
      complaintHandling:
        "Apologise sincerely, note all details, and escalate to the owner.",
      followUpQuestions: "Ask brief clarifying questions to capture the enquiry.",
      customerDetailCapture:
        "Ask for caller name, phone number, and what they are enquiring about.",
      closingStyle: "Thank the caller and confirm what happens next.",
    },
    knowledge: {
      bookingInstructions: "",
      policies: "",
      additionalInfo: "",
    },
    safety: {
      escalateUnresolved: true,
      escalateComplaints: true,
      extraRules: [],
    },
  };
}

function AccordionSection({ title, subtitle, open, onToggle, children }) {
  return (
    <div className="rounded-xl border border-line bg-surface overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-surface-elevated/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
      >
        <div>
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
          )}
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-ink-muted" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />
        )}
      </button>
      {open && <div className="border-t border-line p-5 space-y-4">{children}</div>}
    </div>
  );
}

function TextAreaField({ label, value, onChange, rows = 2, placeholder = "", disabled = false }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-ink">{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full rounded-lg border border-line bg-base px-3.5 py-2 text-sm text-ink placeholder:text-ink-dim focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70 disabled:opacity-50"
      />
    </div>
  );
}

export function AiReceptionistTab({ business }) {
  const [agents, setAgents] = useState([]);
  const [selectedAgentId, setSelectedAgentId] = useState(null);
  const [loadingAgents, setLoadingAgents] = useState(true);
  const [agentError, setAgentError] = useState(null);

  const [newAgentName, setNewAgentName] = useState(
    `${business.name} Receptionist`
  );
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [createAgentError, setCreateAgentError] = useState(null);

  const [editingAgentName, setEditingAgentName] = useState("");
  const [savingAgentName, setSavingAgentName] = useState(false);

  const [config, setConfig] = useState(null);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [activeVersion, setActiveVersion] = useState(null);
  const [coreSafetyRules, setCoreSafetyRules] = useState([]);
  const [versions, setVersions] = useState([]);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [configError, setConfigError] = useState(null);

  const [openSections, setOpenSections] = useState({
    general: true,
    conversation: false,
    knowledge: false,
    safety: false,
  });

  const [extraRuleInput, setExtraRuleInput] = useState("");
  const [changeNote, setChangeNote] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [saveError, setSaveError] = useState(null);

  const [viewVersionModal, setViewVersionModal] = useState({
    open: false,
    loading: false,
    data: null,
    error: null,
  });

  const [restoreConfirm, setRestoreConfirm] = useState({
    open: false,
    version: null,
    loading: false,
  });

  const [previewState, setPreviewState] = useState({
    open: false,
    loading: false,
    data: null,
    error: null,
    copied: false,
  });

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) || null,
    [agents, selectedAgentId]
  );

  const isDirty = useMemo(() => {
    if (!config || !savedSnapshot) return false;
    return JSON.stringify(config) !== savedSnapshot;
  }, [config, savedSnapshot]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const loadAgents = useCallback(async () => {
    setLoadingAgents(true);
    setAgentError(null);
    try {
      const res = await apiFetch(`/api/businesses/${business.id}/agents`);
      const list = res.data || [];
      setAgents(list);
      if (list.length > 0) {
        setSelectedAgentId((prev) =>
          prev && list.some((a) => a.id === prev) ? prev : list[0].id
        );
      } else {
        setSelectedAgentId(null);
      }
    } catch (err) {
      setAgentError(err.message || "Failed to load AI receptionist.");
    } finally {
      setLoadingAgents(false);
    }
  }, [business.id]);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  const loadAgentConfigAndVersions = useCallback(
    async (agentId, agentName) => {
      if (!agentId) return;
      setLoadingConfig(true);
      setConfigError(null);
      try {
        const [cfgRes, versionsRes] = await Promise.all([
          apiFetch(`/api/agents/${agentId}/config`),
          apiFetch(`/api/agents/${agentId}/config-versions`),
        ]);

        const activeRow = cfgRes.data?.activeConfig || null;
        setCoreSafetyRules(cfgRes.data?.coreSafetyRules || []);
        setVersions(versionsRes.data || []);

        const initialCfg = activeRow?.config
          ? activeRow.config
          : buildDefaultConfig(business, agentName);

        setConfig(initialCfg);
        setSavedSnapshot(JSON.stringify(initialCfg));
        setActiveVersion(activeRow?.version || null);
      } catch (err) {
        setConfigError(err.message || "Failed to load configuration.");
      } finally {
        setLoadingConfig(false);
      }
    },
    [business]
  );

  useEffect(() => {
    if (selectedAgent) {
      setEditingAgentName(selectedAgent.name);
      loadAgentConfigAndVersions(selectedAgent.id, selectedAgent.name);
    }
  }, [selectedAgent, loadAgentConfigAndVersions]);

  async function handleCreateAgent(e) {
    e.preventDefault();
    setCreateAgentError(null);
    if (!newAgentName.trim()) {
      setCreateAgentError("Agent name is required.");
      return;
    }

    setCreatingAgent(true);
    try {
      const res = await apiFetch(`/api/businesses/${business.id}/agents`, {
        method: "POST",
        body: JSON.stringify({ name: newAgentName.trim() }),
      });
      setAgents((prev) => [...prev, res.data]);
      setSelectedAgentId(res.data.id);
    } catch (err) {
      setCreateAgentError(err.message || "Failed to create AI receptionist.");
    } finally {
      setCreatingAgent(false);
    }
  }

  async function handleRenameAgent(e) {
    e.preventDefault();
    if (!selectedAgent || !editingAgentName.trim()) return;
    if (editingAgentName.trim() === selectedAgent.name) return;

    setSavingAgentName(true);
    try {
      const res = await apiFetch(`/api/agents/${selectedAgent.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editingAgentName.trim() }),
      });
      setAgents((prev) =>
        prev.map((item) => (item.id === res.data.id ? res.data : item))
      );
    } catch (err) {
      setSaveError(err.message || "Failed to rename agent.");
    } finally {
      setSavingAgentName(false);
    }
  }

  function updateSectionField(section, field, value) {
    setConfig((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
    setSaveMessage(null);
    setSaveError(null);
  }

  function handleAddExtraRule() {
    const trimmed = extraRuleInput.trim();
    if (!trimmed) return;
    setConfig((prev) => ({
      ...prev,
      safety: {
        ...prev.safety,
        extraRules: [...(prev.safety.extraRules || []), trimmed],
      },
    }));
    setExtraRuleInput("");
  }

  function handleRemoveExtraRule(index) {
    setConfig((prev) => ({
      ...prev,
      safety: {
        ...prev.safety,
        extraRules: (prev.safety.extraRules || []).filter((_, i) => i !== index),
      },
    }));
  }

  async function handleSaveVersion(e) {
    e.preventDefault();
    setSaveMessage(null);
    setSaveError(null);

    if (!changeNote.trim()) {
      setSaveError("A change note is required to save a new version.");
      return;
    }

    setSavingConfig(true);
    try {
      const res = await apiFetch(`/api/agents/${selectedAgent.id}/config`, {
        method: "PUT",
        body: JSON.stringify({
          config,
          change_note: changeNote.trim(),
        }),
      });
      const saved = res.data;
      setSavedSnapshot(JSON.stringify(saved.config));
      setConfig(saved.config);
      setActiveVersion(saved.version);
      setChangeNote("");
      setSaveMessage(`Saved configuration as version v${saved.version}.`);

      const versionsRes = await apiFetch(
        `/api/agents/${selectedAgent.id}/config-versions`
      );
      setVersions(versionsRes.data || []);
    } catch (err) {
      setSaveError(err.message || "Failed to save configuration version.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleViewVersion(versionNumber) {
    setViewVersionModal({ open: true, loading: true, data: null, error: null });
    try {
      const res = await apiFetch(
        `/api/agents/${selectedAgent.id}/config-versions/${versionNumber}`
      );
      setViewVersionModal({
        open: true,
        loading: false,
        data: res.data,
        error: null,
      });
    } catch (err) {
      setViewVersionModal({
        open: true,
        loading: false,
        data: null,
        error: err.message || "Failed to load configuration version.",
      });
    }
  }

  async function handleRestoreVersion() {
    if (!restoreConfirm.version) return;
    setRestoreConfirm((prev) => ({ ...prev, loading: true }));
    setSaveError(null);
    setSaveMessage(null);
    try {
      const res = await apiFetch(
        `/api/agents/${selectedAgent.id}/config-versions/${restoreConfirm.version}/restore`,
        { method: "POST" }
      );
      const restored = res.data;
      setConfig(restored.config);
      setSavedSnapshot(JSON.stringify(restored.config));
      setActiveVersion(restored.version);
      setSaveMessage(
        `Restored v${restoreConfirm.version} as new active version v${restored.version}.`
      );
      setRestoreConfirm({ open: false, version: null, loading: false });

      const versionsRes = await apiFetch(
        `/api/agents/${selectedAgent.id}/config-versions`
      );
      setVersions(versionsRes.data || []);
    } catch (err) {
      setSaveError(err.message || "Failed to restore version.");
      setRestoreConfirm({ open: false, version: null, loading: false });
    }
  }

  async function handlePreviewInstructions() {
    setPreviewState({
      open: true,
      loading: true,
      data: null,
      error: null,
      copied: false,
    });
    try {
      const res = await apiFetch(
        `/api/agents/${selectedAgent.id}/instructions/preview`
      );
      setPreviewState({
        open: true,
        loading: false,
        data: res.data,
        error: null,
        copied: false,
      });
    } catch (err) {
      setPreviewState({
        open: true,
        loading: false,
        data: null,
        error: err.message || "Failed to compile instructions preview.",
        copied: false,
      });
    }
  }

  async function handleCopyPreview() {
    if (!previewState.data?.instructions) return;
    try {
      await navigator.clipboard.writeText(previewState.data.instructions);
      setPreviewState((prev) => ({ ...prev, copied: true }));
      setTimeout(() => {
        setPreviewState((prev) => ({ ...prev, copied: false }));
      }, 2000);
    } catch {
      // Clipboard API may be unavailable in insecure contexts.
    }
  }

  if (loadingAgents) {
    return (
      <Card>
        <div className="space-y-3 animate-pulse">
          <div className="h-6 w-48 rounded bg-surface-elevated" />
          <div className="h-28 w-full rounded-lg bg-surface-elevated" />
        </div>
      </Card>
    );
  }

  if (agentError) {
    return <ErrorMessage message={agentError} onRetry={loadAgents} />;
  }

  if (!selectedAgent) {
    return (
      <EmptyState
        icon={Bot}
        title="No AI receptionist configured"
        description="Create the primary AI voice receptionist for this business to start versioning prompts and instructions."
        action={
          <form
            onSubmit={handleCreateAgent}
            className="mx-auto flex w-full max-w-sm flex-col gap-3 text-left"
          >
            {createAgentError && <ErrorMessage message={createAgentError} />}
            <Input
              label="Receptionist name"
              value={newAgentName}
              onChange={(e) => setNewAgentName(e.target.value)}
              placeholder="e.g. Meera Receptionist"
              disabled={creatingAgent}
              required
            />
            <Button
              type="submit"
              variant="primary"
              loading={creatingAgent}
              className="w-full"
            >
              <Plus className="h-4 w-4" />
              <span>Create AI receptionist</span>
            </Button>
          </form>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <form
            onSubmit={handleRenameAgent}
            className="flex flex-wrap items-end gap-2.5 min-w-0 flex-1"
          >
            <div className="w-full max-w-xs">
              <Input
                label="Primary AI receptionist"
                value={editingAgentName}
                onChange={(e) => setEditingAgentName(e.target.value)}
                disabled={savingAgentName}
              />
            </div>
            {editingAgentName.trim() !== selectedAgent.name && (
              <Button
                type="submit"
                variant="secondary"
                size="md"
                loading={savingAgentName}
              >
                Rename
              </Button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <Badge status={selectedAgent.status} />
            <span className="rounded-full border border-line bg-base px-2.5 py-0.5 text-xs text-ink-muted">
              {activeVersion ? `Active: v${activeVersion}` : "No saved version"}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={handlePreviewInstructions}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Preview compiled instructions</span>
            </Button>
          </div>
        </div>
      </Card>

      {isDirty && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            You have unsaved configuration changes. Save as a new version below
            before leaving this tab.
          </span>
        </div>
      )}

      {saveMessage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-brand/30 bg-brand-subtle px-4 py-3 text-xs text-ink">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" />
          <span>{saveMessage}</span>
        </div>
      )}

      {saveError && <ErrorMessage message={saveError} />}

      {configError ? (
        <ErrorMessage
          message={configError}
          onRetry={() =>
            loadAgentConfigAndVersions(selectedAgent.id, selectedAgent.name)
          }
        />
      ) : loadingConfig || !config ? (
        <Card>
          <div className="space-y-3 animate-pulse">
            <div className="h-10 rounded-lg bg-surface-elevated" />
            <div className="h-10 rounded-lg bg-surface-elevated" />
            <div className="h-10 rounded-lg bg-surface-elevated" />
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <AccordionSection
              title="1. General"
              subtitle="Identity, greeting, language, voice, and timezone"
              open={openSections.general}
              onToggle={() =>
                setOpenSections((p) => ({ ...p, general: !p.general }))
              }
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Agent display name *"
                  value={config.general.agentName}
                  onChange={(e) =>
                    updateSectionField("general", "agentName", e.target.value)
                  }
                />
                <Input
                  label="Business name *"
                  value={config.general.businessName}
                  onChange={(e) =>
                    updateSectionField(
                      "general",
                      "businessName",
                      e.target.value
                    )
                  }
                />
              </div>

              <TextAreaField
                label="Business description"
                rows={2}
                value={config.general.businessDescription}
                onChange={(val) =>
                  updateSectionField("general", "businessDescription", val)
                }
              />

              <TextAreaField
                label="Greeting *"
                rows={2}
                value={config.general.greeting}
                onChange={(val) =>
                  updateSectionField("general", "greeting", val)
                }
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Preferred language *
                  </label>
                  <select
                    value={config.general.preferredLanguage}
                    onChange={(e) =>
                      updateSectionField(
                        "general",
                        "preferredLanguage",
                        e.target.value
                      )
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

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Voice *
                  </label>
                  <select
                    value={config.general.voice}
                    onChange={(e) =>
                      updateSectionField("general", "voice", e.target.value)
                    }
                    className="w-full rounded-lg border border-line bg-base px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
                  >
                    {VOICE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Speaking style"
                  value={config.general.speakingStyle}
                  onChange={(e) =>
                    updateSectionField(
                      "general",
                      "speakingStyle",
                      e.target.value
                    )
                  }
                />
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Timezone *
                  </label>
                  <input
                    list="agent-timezones"
                    value={config.general.timezone}
                    onChange={(e) =>
                      updateSectionField("general", "timezone", e.target.value)
                    }
                    className="w-full rounded-lg border border-line bg-base px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
                  />
                  <datalist id="agent-timezones">
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz} />
                    ))}
                  </datalist>
                </div>
              </div>
            </AccordionSection>

            <AccordionSection
              title="2. Conversation"
              subtitle="Call flow, unknown question fallback, complaints, and detail capture"
              open={openSections.conversation}
              onToggle={() =>
                setOpenSections((p) => ({
                  ...p,
                  conversation: !p.conversation,
                }))
              }
            >
              <TextAreaField
                label="Welcome message"
                value={config.conversation.welcomeMessage}
                onChange={(val) =>
                  updateSectionField("conversation", "welcomeMessage", val)
                }
              />
              <TextAreaField
                label="Self identification"
                value={config.conversation.selfIdentification}
                onChange={(val) =>
                  updateSectionField("conversation", "selfIdentification", val)
                }
              />
              <TextAreaField
                label="Answer style"
                value={config.conversation.answerStyle}
                onChange={(val) =>
                  updateSectionField("conversation", "answerStyle", val)
                }
              />
              <TextAreaField
                label="Unknown question handling"
                value={config.conversation.unknownQuestionHandling}
                onChange={(val) =>
                  updateSectionField(
                    "conversation",
                    "unknownQuestionHandling",
                    val
                  )
                }
              />
              <TextAreaField
                label="Complaint handling"
                value={config.conversation.complaintHandling}
                onChange={(val) =>
                  updateSectionField("conversation", "complaintHandling", val)
                }
              />
              <TextAreaField
                label="Follow-up questions"
                value={config.conversation.followUpQuestions}
                onChange={(val) =>
                  updateSectionField("conversation", "followUpQuestions", val)
                }
              />
              <TextAreaField
                label="Customer detail capture"
                value={config.conversation.customerDetailCapture}
                onChange={(val) =>
                  updateSectionField(
                    "conversation",
                    "customerDetailCapture",
                    val
                  )
                }
              />
              <TextAreaField
                label="Closing style"
                value={config.conversation.closingStyle}
                onChange={(val) =>
                  updateSectionField("conversation", "closingStyle", val)
                }
              />
            </AccordionSection>

            <AccordionSection
              title="3. Business knowledge"
              subtitle="Booking instructions, policies, and additional notes (Services, FAQs & Hours live in Knowledge Base)"
              open={openSections.knowledge}
              onToggle={() =>
                setOpenSections((p) => ({ ...p, knowledge: !p.knowledge }))
              }
            >
              <TextAreaField
                label="Booking instructions"
                rows={3}
                value={config.knowledge.bookingInstructions}
                onChange={(val) =>
                  updateSectionField("knowledge", "bookingInstructions", val)
                }
              />
              <TextAreaField
                label="Policies"
                rows={3}
                value={config.knowledge.policies}
                onChange={(val) =>
                  updateSectionField("knowledge", "policies", val)
                }
              />
              <TextAreaField
                label="Additional information"
                rows={3}
                value={config.knowledge.additionalInfo}
                onChange={(val) =>
                  updateSectionField("knowledge", "additionalInfo", val)
                }
              />
            </AccordionSection>

            <AccordionSection
              title="4. Safety rules"
              subtitle="Locked non-removable rules plus escalation toggles and custom guardrails"
              open={openSections.safety}
              onToggle={() =>
                setOpenSections((p) => ({ ...p, safety: !p.safety }))
              }
            >
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  Core safety rules (locked)
                </p>
                <ul className="space-y-2">
                  {coreSafetyRules.map((rule, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-line bg-base px-3 py-2.5 text-xs text-ink-muted"
                    >
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 pt-2">
                <label className="flex items-center gap-2.5 rounded-lg border border-line bg-base p-3 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.safety.escalateUnresolved)}
                    onChange={(e) =>
                      updateSectionField(
                        "safety",
                        "escalateUnresolved",
                        e.target.checked
                      )
                    }
                    className="h-4 w-4 rounded border-line bg-surface text-brand focus:ring-brand"
                  />
                  <span>Escalate unresolved enquiries</span>
                </label>

                <label className="flex items-center gap-2.5 rounded-lg border border-line bg-base p-3 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.safety.escalateComplaints)}
                    onChange={(e) =>
                      updateSectionField(
                        "safety",
                        "escalateComplaints",
                        e.target.checked
                      )
                    }
                    className="h-4 w-4 rounded border-line bg-surface text-brand focus:ring-brand"
                  />
                  <span>Escalate complaints</span>
                </label>
              </div>

              <div className="space-y-2 pt-2">
                <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  Extra business rules
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={extraRuleInput}
                    onChange={(e) => setExtraRuleInput(e.target.value)}
                    placeholder="Add a custom guardrail rule…"
                    className="flex-1 rounded-lg border border-line bg-base px-3 py-2 text-sm text-ink placeholder:text-ink-dim focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70"
                  />
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={handleAddExtraRule}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </Button>
                </div>

                {(config.safety.extraRules || []).length > 0 && (
                  <ul className="space-y-2 pt-1">
                    {config.safety.extraRules.map((rule, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-lg border border-line bg-base px-3 py-2 text-xs text-ink"
                      >
                        <span className="break-words">{rule}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveExtraRule(idx)}
                          aria-label="Remove rule"
                          className="rounded p-1 text-ink-dim hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </AccordionSection>

            <Card
              title="Save as new version"
              description="Every save creates an immutable numbered configuration version and sets it active."
            >
              <form onSubmit={handleSaveVersion} className="space-y-3">
                <Input
                  label="Change note *"
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  placeholder="e.g. Updated Tamil-English greeting and complaint rule"
                  disabled={savingConfig}
                  required
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={savingConfig}
                  >
                    <Save className="h-4 w-4" />
                    <span>Save as new version</span>
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Card
              title="Version history"
              description="Inspect or restore prior immutable versions."
            >
              {versions.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center text-xs text-ink-muted">
                  <History className="mb-2 h-5 w-5 text-ink-dim" />
                  <p>No saved versions yet. Save your first version to begin.</p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {versions.map((ver) => (
                    <li
                      key={ver.id}
                      className="rounded-lg border border-line bg-base p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-ink">
                            v{ver.version}
                          </span>
                          {ver.is_active && <Badge status="active">Active</Badge>}
                        </div>
                        <span className="text-[11px] text-ink-dim">
                          {new Date(ver.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {ver.change_note && (
                        <p className="text-xs text-ink-muted break-words">
                          {ver.change_note}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewVersion(ver.version)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </Button>
                        {!ver.is_active && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setRestoreConfirm({
                                open: true,
                                version: ver.version,
                                loading: false,
                              })
                            }
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Restore</span>
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      <Modal
        open={viewVersionModal.open}
        onClose={() =>
          setViewVersionModal({ open: false, loading: false, data: null, error: null })
        }
        title={
          viewVersionModal.data
            ? `Configuration v${viewVersionModal.data.version} (Read-only)`
            : "Configuration version"
        }
        maxWidthClass="max-w-2xl"
      >
        {viewVersionModal.loading ? (
          <div className="h-40 animate-pulse rounded-lg bg-surface-elevated" />
        ) : viewVersionModal.error ? (
          <ErrorMessage message={viewVersionModal.error} />
        ) : viewVersionModal.data ? (
          <div className="space-y-3 text-xs">
            <p className="text-ink-muted">
              Note:{" "}
              <span className="text-ink">
                {viewVersionModal.data.change_note || "—"}
              </span>
            </p>
            <pre className="max-h-[60vh] overflow-auto rounded-lg border border-line bg-base p-4 text-xs text-ink">
              {JSON.stringify(viewVersionModal.data.config, null, 2)}
            </pre>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={previewState.open}
        onClose={() =>
          setPreviewState((p) => ({ ...p, open: false }))
        }
        title="Compiled system instructions preview"
        description={
          previewState.data
            ? `Compiled from active version v${previewState.data.version} + Knowledge Base`
            : "System prompt compiled from active config, services, FAQs, hours, and mandatory safety rules"
        }
        maxWidthClass="max-w-3xl"
      >
        {isDirty && (
          <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            Preview reflects the last saved active version, not unsaved edits.
          </div>
        )}
        {previewState.loading ? (
          <div className="h-56 animate-pulse rounded-lg bg-surface-elevated" />
        ) : previewState.error ? (
          <ErrorMessage message={previewState.error} />
        ) : previewState.data ? (
          <div className="space-y-3">
            <div className="flex justify-end">
              <Button variant="secondary" size="sm" onClick={handleCopyPreview}>
                <Copy className="h-3.5 w-3.5" />
                <span>{previewState.copied ? "Copied" : "Copy text"}</span>
              </Button>
            </div>
            <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-base p-4 text-xs leading-relaxed text-ink">
              {previewState.data.instructions}
            </pre>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={restoreConfirm.open}
        onClose={() =>
          setRestoreConfirm({ open: false, version: null, loading: false })
        }
        onConfirm={handleRestoreVersion}
        title="Restore configuration version"
        message={`Create a new active version copied from v${restoreConfirm.version}? Existing version history will remain untouched.`}
        confirmLabel="Restore as new version"
        confirmVariant="primary"
        loading={restoreConfirm.loading}
      />
    </div>
  );
}
