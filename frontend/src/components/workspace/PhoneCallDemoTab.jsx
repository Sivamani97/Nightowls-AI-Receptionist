import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Mic,
  PhoneCall,
  PhoneOff,
  Send,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { apiFetch, apiStreamFetch } from "../../lib/api";
import { DEMO_LANGUAGE_OPTIONS, VOICE_OPTIONS } from "../../lib/constants";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { EmptyState } from "../ui/EmptyState";
import { ErrorMessage } from "../ui/ErrorMessage";

function formatDuration(seconds) {
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function PhoneCallDemoTab({ business, onNavigateTab }) {
  const [agents, setAgents] = useState([]);
  const [selectedAgentId, setSelectedAgentId] = useState(null);
  const [loadingAgent, setLoadingAgent] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [languageCode, setLanguageCode] = useState("ta-en");
  const [speaker, setSpeaker] = useState("simran_en_customer");
  const [autoSilence, setAutoSilence] = useState(true);

  const [callState, setCallState] = useState("idle"); // idle | connecting | active | listening | processing | speaking | ended
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMeta, setCallMeta] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [textInput, setTextInput] = useState("");
  const [callError, setCallError] = useState(null);

  const audioRef = useRef(null);
  const audioQueueRef = useRef([]);
  const isPlayingQueueRef = useRef(false);
  const streamDoneRef = useRef(true);

  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);
  const vadTimerRef = useRef(null);
  const audioContextRef = useRef(null);
  const transcriptEndRef = useRef(null);

  const loadAgents = useCallback(async () => {
    setLoadingAgent(true);
    setLoadError(null);
    try {
      const res = await apiFetch(`/api/businesses/${business.id}/agents`);
      const list = res.data || [];
      setAgents(list);
      if (list.length > 0) {
        setSelectedAgentId((prev) =>
          prev && list.some((a) => a.id === prev) ? prev : list[0].id
        );
      }
    } catch (err) {
      setLoadError(err.message || "Failed to load AI receptionist.");
    } finally {
      setLoadingAgent(false);
    }
  }, [business.id]);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  useEffect(() => {
    const isOngoing =
      callState === "active" ||
      callState === "listening" ||
      callState === "processing" ||
      callState === "speaking";
    if (!isOngoing) return undefined;

    const timer = setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callState]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const stopPlayback = useCallback(() => {
    audioQueueRef.current = [];
    isPlayingQueueRef.current = false;
    streamDoneRef.current = true;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  }, []);

  const stopVadMonitor = useCallback(() => {
    if (vadTimerRef.current) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
  }, []);

  const cleanupMic = useCallback(() => {
    stopVadMonitor();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors on cleanup
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }, [stopVadMonitor]);

  useEffect(() => {
    return () => {
      stopPlayback();
      cleanupMic();
    };
  }, [stopPlayback, cleanupMic]);

  const playNextInQueue = useCallback(() => {
    if (isPlayingQueueRef.current) return;
    const next = audioQueueRef.current.shift();
    if (!next) {
      if (streamDoneRef.current) {
        setCallState((prev) =>
          prev === "ended" || prev === "idle" || prev === "listening"
            ? prev
            : "active"
        );
      }
      return;
    }

    isPlayingQueueRef.current = true;
    setCallState("speaking");

    const audio = new Audio(`data:${next.mimeType};base64,${next.base64}`);
    audioRef.current = audio;

    const finishItem = () => {
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
      isPlayingQueueRef.current = false;
      playNextInQueue();
    };

    audio.onended = finishItem;
    audio.onerror = finishItem;
    audio.play().catch(finishItem);
  }, []);

  const enqueueAudio = useCallback(
    (base64, mimeType = "audio/mpeg") => {
      if (!base64) return;
      audioQueueRef.current.push({ base64, mimeType });
      playNextInQueue();
    },
    [playNextInQueue]
  );

  async function handleStartCall() {
    if (!selectedAgentId) return;
    stopPlayback();
    setCallError(null);
    setCallState("connecting");
    setCallSeconds(0);
    setTranscript([]);

    try {
      const res = await apiFetch(`/api/agents/${selectedAgentId}/demo/start`, {
        method: "POST",
        body: JSON.stringify({ languageCode, speaker }),
      });
      const data = res.data;
      setCallMeta(data);
      setTranscript([
        {
          id: `greet-${Date.now()}`,
          role: "assistant",
          text: data.greetingText,
          lang: data.preferredLanguage,
        },
      ]);
      streamDoneRef.current = true;
      enqueueAudio(data.audioBase64, data.audioMimeType);
    } catch (err) {
      setCallError(err.message || "Unable to start voice demo.");
      setCallState("idle");
    }
  }

  function handleEndCall() {
    stopPlayback();
    cleanupMic();
    setCallState("ended");
  }

  function buildHistoryPayload() {
    return transcript
      .filter((item) => item.text && (item.role === "user" || item.role === "assistant"))
      .slice(-10)
      .map((item) => ({
        role: item.role,
        content: item.text,
      }));
  }

  async function streamTurnRequest(fetchOptions, skipCallerAppend = false) {
    if (!selectedAgentId) return;
    stopPlayback();
    streamDoneRef.current = false;
    setCallState("processing");
    setCallError(null);

    const assistantMsgId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    try {
      const response = await apiStreamFetch(
        `/api/agents/${selectedAgentId}/demo/turn-stream`,
        fetchOptions
      );

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let lineBuffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        lineBuffer += decoder.decode(value, { stream: true });

        let newlineIdx = lineBuffer.indexOf("\n");
        while (newlineIdx !== -1) {
          const line = lineBuffer.slice(0, newlineIdx).trim();
          lineBuffer = lineBuffer.slice(newlineIdx + 1);
          if (line) {
            const event = JSON.parse(line);
            if (event.type === "error") {
              throw new Error(event.message || "Voice turn failed.");
            }
            if (event.type === "transcript" && !skipCallerAppend && event.callerText) {
              setTranscript((prev) => [
                ...prev,
                {
                  id: `u-${Date.now()}`,
                  role: "user",
                  text: event.callerText,
                  lang: event.detectedLanguage,
                },
              ]);
            }
            if (event.type === "audio") {
              setTranscript((prev) => {
                const exists = prev.some((m) => m.id === assistantMsgId);
                if (!exists) {
                  return [
                    ...prev,
                    {
                      id: assistantMsgId,
                      role: "assistant",
                      text: event.text,
                    },
                  ];
                }
                return prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, text: `${m.text} ${event.text}`.trim() }
                    : m
                );
              });
              enqueueAudio(event.audioBase64, event.audioMimeType);
            }
            if (event.type === "done") {
              streamDoneRef.current = true;
              setTranscript((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        text: event.replyText || m.text,
                        lang: event.replyLanguage,
                        timingsMs: event.timingsMs,
                      }
                    : m
                )
              );
              if (!isPlayingQueueRef.current && audioQueueRef.current.length === 0) {
                setCallState("active");
              }
            }
          }
          newlineIdx = lineBuffer.indexOf("\n");
        }
      }

      streamDoneRef.current = true;
    } catch (err) {
      streamDoneRef.current = true;
      setCallError(err.message || "Failed to process voice turn.");
      setCallState("active");
    }
  }

  async function sendAudioTurn(audioBlob) {
    const formData = new FormData();
    const ext = audioBlob.type.includes("mp4") ? "m4a" : "webm";
    formData.append("audio", audioBlob, `caller.${ext}`);
    formData.append("languageCode", languageCode);
    formData.append("speaker", speaker);
    formData.append("history", JSON.stringify(buildHistoryPayload()));

    await streamTurnRequest({
      method: "POST",
      body: formData,
    });
  }

  function startSilenceDetector(stream, recorder) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.fftSize);
      let hasSpoken = false;
      let silenceMs = 0;
      const startedAt = Date.now();

      vadTimerRef.current = setInterval(() => {
        if (recorder.state !== "recording") {
          stopVadMonitor();
          return;
        }
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const centered = (dataArray[i] - 128) / 128;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);

        if (rms > 0.025) {
          hasSpoken = true;
          silenceMs = 0;
        } else if (hasSpoken) {
          silenceMs += 100;
          if (silenceMs >= 1100) {
            stopVadMonitor();
            recorder.stop();
          }
        } else if (Date.now() - startedAt > 12000) {
          stopVadMonitor();
          recorder.stop();
        }
      }, 100);
    } catch {
      // Fallback safely to manual Stop button if Web Audio fails
    }
  }

  async function handleStartMic() {
    setCallError(null);
    stopPlayback();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCallError(
        "Microphone recording is not supported in this browser. Use text input below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopVadMonitor();
        const blobType = recorder.mimeType || "audio/webm";
        const recordedBlob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];
        for (const track of stream.getTracks()) {
          track.stop();
        }
        mediaStreamRef.current = null;
        if (recordedBlob.size > 0 && mediaRecorderRef.current !== null) {
          mediaRecorderRef.current = null;
          sendAudioTurn(recordedBlob);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setCallState("listening");

      if (autoSilence) {
        startSilenceDetector(stream, recorder);
      }
    } catch (err) {
      setCallError(
        err.message ||
          "Microphone access denied. Allow mic permission or type below."
      );
      setCallState("active");
    }
  }

  function handleStopAndSendMic() {
    stopVadMonitor();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }

  function handleCancelMic() {
    stopVadMonitor();
    const rec = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    chunksRef.current = [];
    setCallState("active");
  }

  async function handleSendText(e) {
    e.preventDefault();
    const message = textInput.trim();
    if (!message || !selectedAgentId) return;

    setTextInput("");
    setTranscript((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: message, lang: languageCode },
    ]);

    await streamTurnRequest(
      {
        method: "POST",
        body: JSON.stringify({
          text: message,
          languageCode,
          speaker,
          history: buildHistoryPayload(),
        }),
      },
      true
    );
  }

  if (loadingAgent) {
    return (
      <Card>
        <div className="h-40 animate-pulse rounded-lg bg-surface-elevated" />
      </Card>
    );
  }

  if (loadError) {
    return <ErrorMessage message={loadError} onRetry={loadAgents} />;
  }

  if (agents.length === 0) {
    return (
      <EmptyState
        icon={Bot}
        title="No AI receptionist configured yet"
        description="Import a client document in the Knowledge Base tab or create an AI receptionist first before starting the phone call demo."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => onNavigateTab("knowledge")}
            >
              Import Client File
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigateTab("agent")}
            >
              Configure AI Receptionist
            </Button>
          </div>
        }
      />
    );
  }

  const isLive =
    callState === "active" ||
    callState === "listening" ||
    callState === "processing" ||
    callState === "speaking";

  return (
    <div className="space-y-6">
      <Card
        title="Live Phone Call Demo (Sarvam Voice Pipeline)"
        description="Speak in Tamil, English, or Tanglish. Uses Bulbul v4 Flash + streaming sentence-by-sentence voice output for low latency."
      >
        <div className="space-y-4">
          {callError && <ErrorMessage message={callError} />}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">
                Caller Language Mode
              </label>
              <select
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value)}
                disabled={isLive}
                className="w-full rounded-lg border border-line bg-base px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none disabled:opacity-60"
              >
                {DEMO_LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">
                Receptionist Voice
              </label>
              <select
                value={speaker}
                onChange={(e) => setSpeaker(e.target.value)}
                disabled={isLive}
                className="w-full rounded-lg border border-line bg-base px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none disabled:opacity-60"
              >
                {VOICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end gap-2">
              {!isLive ? (
                <Button
                  variant="primary"
                  size="md"
                  loading={callState === "connecting"}
                  onClick={handleStartCall}
                  className="w-full"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>
                    {callState === "connecting"
                      ? "Dialing…"
                      : callState === "ended"
                      ? "Start New Demo Call"
                      : "Start Demo Call"}
                  </span>
                </Button>
              ) : (
                <Button
                  variant="danger"
                  size="md"
                  onClick={handleEndCall}
                  className="w-full"
                >
                  <PhoneOff className="h-4 w-4" />
                  <span>End Call ({formatDuration(callSeconds)})</span>
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSilence}
                onChange={(e) => setAutoSilence(e.target.checked)}
                className="h-4 w-4 rounded border-line bg-base text-brand focus:ring-brand"
              />
              <span>Auto-send when I pause speaking (hands-free)</span>
            </label>
          </div>

          {callMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-base px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2">
                <Badge status={isLive ? "active" : "draft"}>
                  {callState}
                </Badge>
                <span className="font-medium text-ink">
                  {callMeta.agentName}
                </span>
                <span className="text-ink-dim">
                  · v{callMeta.configVersion} · {callMeta.ttsModel}
                </span>
              </div>
              <span className="text-ink-muted">
                Loaded: {callMeta.knowledgeStats?.servicesCount || 0} services ·{" "}
                {callMeta.knowledgeStats?.faqsCount || 0} FAQs ·{" "}
                {callMeta.knowledgeStats?.hoursCount || 0} days hours
              </span>
            </div>
          )}

          <div className="h-72 overflow-y-auto rounded-xl border border-line bg-base p-4 space-y-3">
            {transcript.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-ink-muted">
                <Volume2 className="mb-2 h-6 w-6 text-ink-dim" />
                <p>
                  Click <strong>Start Demo Call</strong> to hear the receptionist
                  greeting and start speaking.
                </p>
              </div>
            ) : (
              transcript.map((item) => (
                <div
                  key={item.id}
                  className={`flex flex-col ${
                    item.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm ${
                      item.role === "user"
                        ? "bg-brand text-base font-medium"
                        : "border border-line bg-surface text-ink"
                    }`}
                  >
                    <p>{item.text}</p>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-ink-dim">
                    <span>{item.role === "user" ? "Caller" : "Receptionist"}</span>
                    {item.lang && <span>· {item.lang}</span>}
                    {item.timingsMs && (
                      <span>
                        · First audio {item.timingsMs.firstAudioMs ?? item.timingsMs.total}ms
                        {" "}(STT {item.timingsMs.stt}ms / LLM {item.timingsMs.llm}ms / TTS{" "}
                        {item.timingsMs.tts}ms)
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </div>

          {isLive && (
            <div className="space-y-3 border-t border-line pt-3">
              <div className="flex flex-wrap items-center justify-center gap-3">
                {callState === "listening" ? (
                  <>
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={handleStopAndSendMic}
                    >
                      <Square className="h-4 w-4 fill-current" />
                      <span>
                        {autoSilence
                          ? "Listening… (or click to send now)"
                          : "Stop & Send Voice"}
                      </span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={handleCancelMic}
                    >
                      <X className="h-4 w-4" />
                      <span>Cancel</span>
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={callState === "processing"}
                    loading={callState === "processing"}
                    onClick={handleStartMic}
                  >
                    <Mic className="h-4 w-4" />
                    <span>
                      {callState === "processing"
                        ? "Thinking & Streaming Voice…"
                        : callState === "speaking"
                        ? "Interrupt & Speak"
                        : "Speak into Mic"}
                    </span>
                  </Button>
                )}
              </div>

              <form onSubmit={handleSendText} className="flex gap-2">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  disabled={callState === "processing" || callState === "listening"}
                  placeholder="Or type a caller question (Tamil, English, or Tanglish)…"
                  className="flex-1 rounded-lg border border-line bg-base px-3.5 py-2 text-sm text-ink placeholder:text-ink-dim focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/70 disabled:opacity-50"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  disabled={
                    !textInput.trim() ||
                    callState === "processing" ||
                    callState === "listening"
                  }
                >
                  <Send className="h-4 w-4" />
                  <span>Send</span>
                </Button>
              </form>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
