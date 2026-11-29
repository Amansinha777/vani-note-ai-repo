import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActiveStageCard } from "./components/ActiveStageCard";
import { NoteFeed } from "./components/NoteFeed";
import { ProgressTrendsChart } from "./components/ProgressTrendsChart";
import { QuickTemplates } from "./components/QuickTemplates";
import { TopBar } from "./components/TopBar";
import { VoiceDock, type SampleChip } from "./components/VoiceDock";
import type { AbcTemplate } from "./data/abcTemplates";
import {
  STUDENTS,
  loadDemoNotes,
  resetDemoNotes,
  saveDemoNotes,
} from "./data/seedData";
import type {
  ActiveStageCard as ActiveStageCardType,
  AppMode,
  ChildId,
  ConfirmOrEditNoteArgs,
  DraftNoteState,
  DraftSessionNoteArgs,
  EditableAbcField,
  EditableNoteField,
  SessionNote,
  VoiceStatus,
} from "./types/bolpath";
import {
  Pcm24kPlayer,
  calculateRms,
  float32ToPcm16Base64,
  speakOfflineText,
} from "./utils/audioLiveClient";
import {
  cleanNotePhrase,
  computeProgressSummary,
  generateParentUpdate,
  normalizeChildName,
  parseOfflineUtterance,
} from "./utils/matchingAndParser";
import { downloadProgressReportPdf } from "./utils/pdfReport";
import { downloadSessionHistoryAbcCsv } from "./utils/csvExport";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getSpeechRecognitionConstructor():
  | (new () => SpeechRecognitionLike)
  | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function buildNotesSnapshot(notes: SessionNote[]): string {
  return notes
    .slice(0, 12)
    .map(
      (n) =>
        `- ${n.childName} (${n.createdAt.slice(0, 10)}): Before="${n.context}", Support="${n.support}", Win="${n.win}"`
    )
    .join("\n");
}

export default function App() {
  const [mode, setMode] = useState<AppMode>("offline");
  const [notes, setNotes] = useState<SessionNote[]>(() => loadDemoNotes());
  const [activeFilter, setActiveFilter] = useState<ChildId | "all">("all");
  const [activeCard, setActiveCard] = useState<ActiveStageCardType>(null);
  const [simulateNoise, setSimulateNoise] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [userTranscript, setUserTranscript] = useState("");
  const [assistantCaption, setAssistantCaption] = useState("");
  const [highlightStudentPills, setHighlightStudentPills] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Refs to prevent stale closures inside audio/WebSocket/Speech callbacks
  const modeRef = useRef(mode);
  const notesRef = useRef(notes);
  const activeFilterRef = useRef(activeFilter);
  const activeCardRef = useRef(activeCard);
  const simulateNoiseRef = useRef(simulateNoise);
  const voiceStatusRef = useRef(voiceStatus);

  modeRef.current = mode;
  notesRef.current = notes;
  activeFilterRef.current = activeFilter;
  activeCardRef.current = activeCard;
  simulateNoiseRef.current = simulateNoise;
  voiceStatusRef.current = voiceStatus;

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const playerRef = useRef<Pcm24kPlayer | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const listenStartRef = useRef<number>(0);
  const offlinePulseRef = useRef<number | null>(null);
  const savedClearTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  // Persist notes to localStorage
  useEffect(() => {
    saveDemoNotes(notes);
  }, [notes]);

  // Detect Live API availability on server
  useEffect(() => {
    let cancelled = false;
    fetch("/api/status")
      .then((r) => r.json())
      .then((data: { liveAvailable?: boolean }) => {
        if (!cancelled && data.liveAvailable) {
          setMode("live");
        }
      })
      .catch(() => {
        if (!cancelled) setMode("offline");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stopAudioCapture = useCallback(() => {
    if (offlinePulseRef.current) {
      window.clearInterval(offlinePulseRef.current);
      offlinePulseRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (inputCtxRef.current && inputCtxRef.current.state !== "closed") {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const closeLiveSession = useCallback(() => {
    stopAudioCapture();
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore close errors
      }
      wsRef.current = null;
    }
    if (playerRef.current) {
      playerRef.current.dispose();
      playerRef.current = null;
    }
  }, [stopAudioCapture]);

  useEffect(() => {
    return () => {
      closeLiveSession();
      if (speechRecRef.current) {
        try {
          speechRecRef.current.abort();
        } catch {
          // Ignore
        }
      }
    };
  }, [closeLiveSession]);

  const triggerNoiseRecovery = useCallback((speakAloud: boolean) => {
    const reply = "I couldn't catch that over the noise. Please say it again.";
    setVoiceStatus("noise_alert");
    setUserTranscript("");
    setAssistantCaption(reply);
    if (speakAloud) {
      speakOfflineText(reply);
    }
  }, []);

  const executeToolCall = useCallback(
    (
      name: string,
      rawArgs: Record<string, unknown>
    ): { result: Record<string, unknown>; offlineReply: string } => {
      if (savedClearTimerRef.current) {
        window.clearTimeout(savedClearTimerRef.current);
        savedClearTimerRef.current = null;
      }

      if (name === "draft_session_note") {
        const args = rawArgs as unknown as DraftSessionNoteArgs;
        const matchedChild = normalizeChildName(args.childName);
        const contextText = cleanNotePhrase(
          args.context ?? "",
          matchedChild?.name
        );
        const supportText = cleanNotePhrase(args.support ?? "");
        const winText = cleanNotePhrase(args.win ?? "");

        const missingFields: Array<"childName" | "support"> = [];
        if (!matchedChild) missingFields.push("childName");
        if (!supportText) missingFields.push("support");

        const draft: DraftNoteState = {
          id: `draft-${Date.now()}`,
          childId: matchedChild?.id ?? null,
          childName: matchedChild?.name ?? "",
          context: contextText,
          support: supportText,
          win: winText,
          status: "draft",
          missingFields,
        };

        setActiveCard({ kind: "draft", data: draft });

        if (!matchedChild) {
          setHighlightStudentPills(true);
          setVoiceStatus("needs_clarification");
          const reply = "Which child is this for—Aarav, Diya, or Kabir?";
          return {
            result: { status: "needs_child", missing: "childName" },
            offlineReply: reply,
          };
        }

        setHighlightStudentPills(false);

        if (!supportText) {
          setVoiceStatus("needs_clarification");
          const reply = `What helped ${matchedChild.pronounObject}?`;
          return {
            result: {
              status: "needs_support",
              childName: matchedChild.name,
              missing: "support",
            },
            offlineReply: reply,
          };
        }

        setVoiceStatus("confirming");

        // Warm concise spoken summary (<18 words)
        const shortCtx =
          /fan/i.test(contextText) && /puzzle/i.test(contextText)
            ? "fan noise"
            : contextText.split(/\s+/).slice(0, 4).join(" ").toLowerCase();
        const shortSup = supportText
          .replace(/\s+and\s+a\s+reward\s+star/i, "")
          .split(/\s+/)
          .slice(0, 3)
          .join(" ")
          .toLowerCase();
        const shortWin = winText
          ? `, ${winText.split(/\s+/).slice(0, 6).join(" ").toLowerCase()}`
          : "";
        const reply = `Saved for ${matchedChild.name}: ${shortCtx}, ${shortSup}${shortWin}. Anything else?`;

        return {
          result: {
            status: "draft_ready",
            childName: matchedChild.name,
            context: contextText,
            support: supportText,
            win: winText,
          },
          offlineReply: reply,
        };
      }

      if (name === "confirm_or_edit_note") {
        const args = rawArgs as unknown as ConfirmOrEditNoteArgs;
        const action = (args.action ?? "").toUpperCase();

        if (action === "CONFIRM") {
          const current = activeCardRef.current;
          if (current?.kind !== "draft") {
            setVoiceStatus("idle");
            return {
              result: { status: "no_active_draft" },
              offlineReply: "Ready for your next note.",
            };
          }

          if (!current.data.childId) {
            setHighlightStudentPills(true);
            setVoiceStatus("needs_clarification");
            return {
              result: { status: "needs_child" },
              offlineReply: "Which child is this for—Aarav, Diya, or Kabir?",
            };
          }

          const newNote: SessionNote = {
            id: `note-${Date.now()}`,
            childId: current.data.childId,
            childName: current.data.childName,
            context: current.data.context || "Session check-in",
            support: current.data.support || "Calm therapist support",
            win: current.data.win || "Completed activity calmly",
            ...(current.data.antecedent
              ? { antecedent: current.data.antecedent }
              : {}),
            ...(current.data.behavior
              ? { behavior: current.data.behavior }
              : {}),
            ...(current.data.consequence
              ? { consequence: current.data.consequence }
              : {}),
            createdAt: new Date().toISOString(),
            status: "saved",
          };

          setNotes((prev) => [newNote, ...prev]);
          setHighlightStudentPills(false);
          setActiveCard({
            kind: "draft",
            data: { ...current.data, status: "saved", missingFields: [] },
          });
          setVoiceStatus("idle");

          savedClearTimerRef.current = window.setTimeout(() => {
            setActiveCard((prev) =>
              prev?.kind === "draft" && prev.data.status === "saved"
                ? null
                : prev
            );
          }, 2400);

          return {
            result: { status: "saved", childName: newNote.childName },
            offlineReply: "Done. Ready for next note.",
          };
        }

        if (action === "EDIT") {
          const field: EditableNoteField = args.field ?? "support";
          const rawNewVal = String(args.newValue ?? "").trim();
          const current = activeCardRef.current;

          if (current?.kind === "draft") {
            let nextDraft = { ...current.data, highlightedField: field };
            if (field === "childName") {
              const matched = normalizeChildName(rawNewVal);
              if (matched) {
                nextDraft.childId = matched.id;
                nextDraft.childName = matched.name;
                nextDraft.missingFields = nextDraft.missingFields.filter(
                  (f) => f !== "childName"
                );
                setHighlightStudentPills(false);
              }
            } else {
              const cleaned = cleanNotePhrase(rawNewVal);
              nextDraft[field] = cleaned;
              if (field === "support" && cleaned) {
                nextDraft.missingFields = nextDraft.missingFields.filter(
                  (f) => f !== "support"
                );
              }
            }

            setActiveCard({ kind: "draft", data: nextDraft });
            setVoiceStatus(
              nextDraft.missingFields.length > 0
                ? "needs_clarification"
                : "confirming"
            );

            const label =
              field === "context"
                ? "before"
                : field === "childName"
                ? "child"
                : field;
            const spokenVal =
              field === "childName"
                ? nextDraft.childName
                : nextDraft[field].toLowerCase();

            return {
              result: { status: "edited", field, value: nextDraft[field] },
              offlineReply: `Updated ${label} to ${spokenVal}. Anything else?`,
            };
          }

          // No draft open -> edit the most recent saved note
          const targetNotes = notesRef.current;
          if (targetNotes.length > 0) {
            const latest = targetNotes[0];
            const cleaned =
              field === "childName"
                ? normalizeChildName(rawNewVal)?.name ?? latest.childName
                : cleanNotePhrase(rawNewVal);
            setNotes((prev) =>
              prev.map((n, idx) =>
                idx === 0
                  ? {
                      ...n,
                      [field]: cleaned,
                      ...(field === "childName"
                        ? {
                            childId:
                              normalizeChildName(rawNewVal)?.id ?? n.childId,
                          }
                        : {}),
                    }
                  : n
              )
            );
            setVoiceStatus("idle");
            const label =
              field === "context"
                ? "before"
                : field === "childName"
                ? "child"
                : field;
            return {
              result: { status: "edited_saved", field, value: cleaned },
              offlineReply: `Updated ${label} to ${cleaned.toLowerCase()}. Anything else?`,
            };
          }
        }

        if (action === "UNDO") {
          const current = activeCardRef.current;
          if (current?.kind === "draft") {
            setActiveCard(null);
            setHighlightStudentPills(false);
            setVoiceStatus("idle");
            return {
              result: { status: "draft_discarded" },
              offlineReply: "Discarded draft note. Anything else?",
            };
          }

          if (notesRef.current.length > 0) {
            const removed = notesRef.current[0];
            setNotes((prev) => prev.slice(1));
            setVoiceStatus("idle");
            return {
              result: {
                status: "undone",
                removedChild: removed.childName,
              },
              offlineReply: `Removed last note for ${removed.childName}. Anything else?`,
            };
          }

          setVoiceStatus("idle");
          return {
            result: { status: "nothing_to_undo" },
            offlineReply: "No notes left to undo.",
          };
        }
      }

      if (name === "show_progress_summary") {
        const matched = normalizeChildName(String(rawArgs.childName ?? ""));
        const fallbackChild =
          activeFilterRef.current !== "all"
            ? STUDENTS[activeFilterRef.current]
            : STUDENTS.aarav;
        const targetChild = matched ?? fallbackChild;
        const timeframeDays =
          typeof rawArgs.timeframeDays === "number" && rawArgs.timeframeDays > 0
            ? rawArgs.timeframeDays
            : 14;

        const summary = computeProgressSummary(
          notesRef.current,
          targetChild,
          timeframeDays
        );
        setActiveCard({ kind: "summary", data: summary });
        setHighlightStudentPills(false);
        setVoiceStatus("idle");

        const timeLabel =
          timeframeDays === 14 ? "past two weeks" : `past ${timeframeDays} days`;
        const reply = `In the ${timeLabel}, ${summary.topChallenge.toLowerCase()} bothered ${targetChild.name} ${summary.topChallengeCount} ${
          summary.topChallengeCount === 1 ? "time" : "times"
        }. ${summary.whatHelpedBest} helped best.`;

        return {
          result: {
            childName: targetChild.name,
            topChallenge: summary.topChallenge,
            topChallengeCount: summary.topChallengeCount,
            whatHelpedBest: summary.whatHelpedBest,
            whatHelpedCount: summary.whatHelpedCount,
          },
          offlineReply: reply,
        };
      }

      if (name === "create_parent_update") {
        const matched = normalizeChildName(String(rawArgs.childName ?? ""));
        const fallbackChild =
          activeFilterRef.current !== "all"
            ? STUDENTS[activeFilterRef.current]
            : STUDENTS.aarav;
        const targetChild = matched ?? fallbackChild;

        const update = generateParentUpdate(notesRef.current, targetChild);
        setActiveCard({ kind: "parent_update", data: update });
        setHighlightStudentPills(false);
        setVoiceStatus("idle");

        const firstTwo = update.message
          .replace(/^Hello!\s*/i, "")
          .split(".")
          .slice(0, 1)
          .join(".")
          .trim();
        const reply = `Parent update ready: ${firstTwo}.`;

        return {
          result: {
            childName: targetChild.name,
            message: update.message,
          },
          offlineReply: reply,
        };
      }

      return {
        result: { status: "ignored" },
        offlineReply: "Ready for next note.",
      };
    },
    []
  );

  const handleOfflineTranscript = useCallback(
    (transcript: string, confidence: number, durationMs: number, speakAloud: boolean) => {
      if (
        simulateNoiseRef.current ||
        durationMs < 1200 ||
        (confidence > 0 && confidence < 0.65)
      ) {
        triggerNoiseRecovery(speakAloud);
        return;
      }

      setUserTranscript(transcript);
      const currentDraft =
        activeCardRef.current?.kind === "draft"
          ? activeCardRef.current.data
          : null;

      const parsed = parseOfflineUtterance(
        transcript,
        currentDraft,
        activeFilterRef.current
      );

      if (parsed.type === "clarify_child") {
        setHighlightStudentPills(true);
        setVoiceStatus("needs_clarification");
        setAssistantCaption(parsed.spokenReply);
        if (speakAloud) speakOfflineText(parsed.spokenReply);
        return;
      }

      const { offlineReply } = executeToolCall(parsed.toolName, { ...parsed.args });
      const replyText = parsed.spokenReply || offlineReply;
      setAssistantCaption(replyText);
      if (speakAloud && replyText) {
        speakOfflineText(replyText);
      }
    },
    [executeToolCall, triggerNoiseRecovery]
  );

  const startLiveMic = useCallback(async () => {
    try {
      setVoiceStatus("listening");
      setUserTranscript("");
      setAssistantCaption("");
      listenStartRef.current = Date.now();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;
      if (inputCtx.state === "suspended") {
        await inputCtx.resume();
      }

      if (!playerRef.current) {
        playerRef.current = new Pcm24kPlayer();
      }

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
      wsRef.current = ws;

      let wsReady = false;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "init",
            notesContext: buildNotesSnapshot(notesRef.current),
          })
        );
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as {
          type?: string;
          text?: string;
          data?: string;
          id?: string;
          name?: string;
          args?: Record<string, unknown>;
          code?: string;
          message?: string;
        };

        if (msg.type === "ready") {
          wsReady = true;
          return;
        }
        if (msg.type === "input_transcript" && msg.text) {
          setUserTranscript((prev) =>
            prev ? `${prev} ${msg.text}`.trim() : msg.text ?? ""
          );
          return;
        }
        if (msg.type === "output_transcript" && msg.text) {
          setAssistantCaption((prev) =>
            prev ? `${prev} ${msg.text}`.trim() : msg.text ?? ""
          );
          return;
        }
        if (msg.type === "audio" && msg.data) {
          playerRef.current?.enqueueBase64Pcm(msg.data);
          return;
        }
        if (msg.type === "interrupted") {
          playerRef.current?.interrupt();
          return;
        }
        if (msg.type === "turn_complete") {
          if (voiceStatusRef.current === "thinking") {
            setVoiceStatus("idle");
          }
          return;
        }
        if (msg.type === "tool_call" && msg.id && msg.name) {
          const { result } = executeToolCall(msg.name, msg.args ?? {});
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: "tool_result",
                id: msg.id,
                name: msg.name,
                result,
              })
            );
          }
          return;
        }
        if (msg.type === "error") {
          if (msg.code === "NO_API_KEY") {
            setMode("offline");
          }
          setAssistantCaption(
            msg.message ?? "Switched to Offline Demo Mode."
          );
          closeLiveSession();
          setVoiceStatus("idle");
        }
      };

      ws.onerror = () => {
        closeLiveSession();
        setVoiceStatus("idle");
        setAssistantCaption("Live audio unavailable right now. Switched to Offline Demo Mode.");
        setMode("offline");
      };

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        const channel = e.inputBuffer.getChannelData(0);
        const rms = calculateRms(channel);
        setAudioLevel(rms);
        if (
          wsReady &&
          ws.readyState === WebSocket.OPEN &&
          !simulateNoiseRef.current
        ) {
          const base64 = float32ToPcm16Base64(channel);
          ws.send(JSON.stringify({ type: "audio", data: base64 }));
        }
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    } catch {
      stopAudioCapture();
      setVoiceStatus("idle");
      setAssistantCaption(
        "Microphone access needed. Tap a sample chip below or tap any card field."
      );
    }
  }, [closeLiveSession, executeToolCall, stopAudioCapture]);

  const stopLiveMic = useCallback(() => {
    const durationMs = Date.now() - listenStartRef.current;
    stopAudioCapture();

    if (simulateNoiseRef.current || durationMs < 1200) {
      closeLiveSession();
      triggerNoiseRecovery(true);
      return;
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "audio_end" }));
      setVoiceStatus("thinking");
    } else {
      setVoiceStatus("idle");
    }
  }, [closeLiveSession, stopAudioCapture, triggerNoiseRecovery]);

  const startOfflineMic = useCallback(() => {
    const Recognition = getSpeechRecognitionConstructor();
    if (!Recognition) {
      setVoiceStatus("idle");
      setAssistantCaption(
        "Speech recognition unavailable in this browser. Use a sample voice chip or tap any card field."
      );
      return;
    }

    try {
      const rec = new Recognition();
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      listenStartRef.current = Date.now();
      setVoiceStatus("listening");
      setUserTranscript("");
      setAssistantCaption("");

      // Gentle waveform pulse while Web Speech API listens
      offlinePulseRef.current = window.setInterval(() => {
        setAudioLevel(0.12 + Math.random() * 0.16);
      }, 140);

      let finalTranscript = "";
      let finalConfidence = 1;
      let handled = false;

      rec.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const alt = res[0];
          if (res.isFinal) {
            finalTranscript += ` ${alt.transcript}`;
            finalConfidence = alt.confidence ?? 1;
          } else {
            interim += ` ${alt.transcript}`;
          }
        }
        setUserTranscript((finalTranscript || interim).trim());

        if (finalTranscript.trim() && !handled) {
          handled = true;
          const durationMs = Date.now() - listenStartRef.current;
          stopAudioCapture();
          handleOfflineTranscript(
            finalTranscript.trim(),
            finalConfidence,
            durationMs,
            true
          );
        }
      };

      rec.onerror = (ev) => {
        stopAudioCapture();
        if (ev.error === "no-speech" || ev.error === "audio-capture") {
          triggerNoiseRecovery(true);
        } else {
          setVoiceStatus("idle");
          setAssistantCaption(
            "Could not access microphone. Try a sample voice chip below."
          );
        }
      };

      rec.onend = () => {
        stopAudioCapture();
        if (!handled) {
          const durationMs = Date.now() - listenStartRef.current;
          if (finalTranscript.trim()) {
            handleOfflineTranscript(
              finalTranscript.trim(),
              finalConfidence,
              durationMs,
              true
            );
          } else if (simulateNoiseRef.current || durationMs < 1200) {
            triggerNoiseRecovery(true);
          } else {
            setVoiceStatus("idle");
          }
        }
      };

      speechRecRef.current = rec;
      rec.start();
    } catch {
      stopAudioCapture();
      setVoiceStatus("idle");
      setAssistantCaption(
        "Microphone unavailable. Tap a sample voice chip below to test."
      );
    }
  }, [handleOfflineTranscript, stopAudioCapture, triggerNoiseRecovery]);

  const stopOfflineMic = useCallback(() => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore stop error
      }
    }
    stopAudioCapture();
  }, [stopAudioCapture]);

  const handleMicToggle = useCallback(() => {
    if (voiceStatus === "listening") {
      if (modeRef.current === "live") {
        stopLiveMic();
      } else {
        stopOfflineMic();
      }
      return;
    }

    if (modeRef.current === "live") {
      void startLiveMic();
    } else {
      startOfflineMic();
    }
  }, [startLiveMic, startOfflineMic, stopLiveMic, stopOfflineMic, voiceStatus]);

  // Sample voice chips update transcript & active card silently (no spoken audio)
  const handleSampleChipClick = useCallback(
    (chip: SampleChip) => {
      if (voiceStatus === "listening") {
        if (modeRef.current === "live") stopLiveMic();
        else stopOfflineMic();
      }
      handleOfflineTranscript(chip.utterance, 0.98, 2500, false);
    },
    [handleOfflineTranscript, stopLiveMic, stopOfflineMic, voiceStatus]
  );

  const handleSelectFilter = useCallback(
    (filter: ChildId | "all") => {
      setActiveFilter(filter);
      // If awaiting child clarification on an open draft, tapping a student pill assigns them
      if (
        highlightStudentPills &&
        filter !== "all" &&
        activeCardRef.current?.kind === "draft"
      ) {
        const student = STUDENTS[filter];
        const { offlineReply } = executeToolCall("confirm_or_edit_note", {
          action: "EDIT",
          field: "childName",
          newValue: student.name,
        });
        setAssistantCaption(offlineReply);
      }
    },
    [executeToolCall, highlightStudentPills]
  );

  const handleEditDraftField = useCallback(
    (field: EditableNoteField, value: string) => {
      const { offlineReply } = executeToolCall("confirm_or_edit_note", {
        action: "EDIT",
        field,
        newValue: value,
      });
      setAssistantCaption(offlineReply);
    },
    [executeToolCall]
  );

  const handleConfirmDraft = useCallback(() => {
    const { offlineReply } = executeToolCall("confirm_or_edit_note", {
      action: "CONFIRM",
    });
    setAssistantCaption(offlineReply);
  }, [executeToolCall]);

  const handleDiscardDraft = useCallback(() => {
    setActiveCard(null);
    setHighlightStudentPills(false);
    setVoiceStatus("idle");
    setAssistantCaption("Draft discarded.");
  }, []);

  const handleEditSavedNote = useCallback(
    (noteId: string, field: EditableAbcField, value: string) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, [field]: value } : n))
      );
      showToast("ABC note updated");
    },
    [showToast]
  );

  const handleCopyParentMessage = useCallback(
    async (message: string) => {
      try {
        await navigator.clipboard.writeText(message);
      } catch {
        // Fallback if clipboard API blocked in iframe
      }
      showToast("Copied");
    },
    [showToast]
  );

  const handleDownloadSummaryPdf = useCallback(() => {
    const current = activeCardRef.current;
    if (current?.kind !== "summary") return;
    downloadProgressReportPdf(current.data, notesRef.current);
    showToast("PDF downloaded");
  }, [showToast]);

  const handleExportCsv = useCallback(() => {
    if (notesRef.current.length === 0) {
      showToast("No notes to export");
      return;
    }
    downloadSessionHistoryAbcCsv(notesRef.current);
    showToast("ABC CSV exported");
  }, [showToast]);

  const handleApplyTemplate = useCallback((template: AbcTemplate) => {
    if (savedClearTimerRef.current) {
      window.clearTimeout(savedClearTimerRef.current);
      savedClearTimerRef.current = null;
    }
    const targetChild =
      activeFilterRef.current !== "all"
        ? STUDENTS[activeFilterRef.current]
        : null;

    const draft: DraftNoteState = {
      id: `draft-${Date.now()}`,
      childId: targetChild?.id ?? null,
      childName: targetChild?.name ?? "",
      context: template.context,
      support: template.support,
      win: template.win,
      antecedent: template.antecedent,
      behavior: template.behavior,
      consequence: template.consequence,
      status: "draft",
      missingFields: targetChild ? [] : ["childName"],
    };

    setActiveCard({ kind: "draft", data: draft });
    setUserTranscript(`Template: ${template.title}`);

    if (!targetChild) {
      setHighlightStudentPills(true);
      setVoiceStatus("needs_clarification");
      setAssistantCaption(
        `Template "${template.title}" loaded. Which child is this for—Aarav, Diya, or Kabir?`
      );
    } else {
      setHighlightStudentPills(false);
      setVoiceStatus("confirming");
      setAssistantCaption(
        `Draft ready for ${targetChild.name} (${template.title}). Tap Save Note or say "That's all".`
      );
    }
  }, []);

  const handleResetDemo = useCallback(() => {
    closeLiveSession();
    const fresh = resetDemoNotes();
    setNotes(fresh);
    setActiveFilter("all");
    setActiveCard(null);
    setSimulateNoise(false);
    setHighlightStudentPills(false);
    setVoiceStatus("idle");
    setUserTranscript("");
    setAssistantCaption("");
    showToast("Demo reset");
  }, [closeLiveSession, showToast]);

  const filteredNotes = useMemo(() => {
    if (activeFilter === "all") return notes;
    return notes.filter((n) => n.childId === activeFilter);
  }, [activeFilter, notes]);

  return (
    <div className="min-h-dvh bg-[#FAF9F6] flex justify-center">
      <div className="w-full max-w-[480px] min-h-dvh flex flex-col bg-[#FAF9F6] sm:border-x sm:border-[#E5E7EB]/80 relative">
        <TopBar
          mode={mode}
          activeFilter={activeFilter}
          onSelectFilter={handleSelectFilter}
          simulateNoise={simulateNoise}
          onToggleNoise={() => setSimulateNoise((prev) => !prev)}
          onResetDemo={handleResetDemo}
          highlightStudentPills={highlightStudentPills}
        />

        {/* Scrollable Main Stage */}
        <main className="flex-1 overflow-y-auto px-3.5 py-4 space-y-4">
          <QuickTemplates onSelectTemplate={handleApplyTemplate} />

          {activeCard && (
            <ActiveStageCard
              activeCard={activeCard}
              onEditDraftField={handleEditDraftField}
              onConfirmDraft={handleConfirmDraft}
              onDiscardDraft={handleDiscardDraft}
              onDismissCard={() => setActiveCard(null)}
              onCopyParentMessage={handleCopyParentMessage}
              onDownloadSummaryPdf={handleDownloadSummaryPdf}
            />
          )}

          <NoteFeed
            notes={filteredNotes}
            totalNotesCount={notes.length}
            onExportCsv={handleExportCsv}
            onEditSavedNote={handleEditSavedNote}
          />

          <ProgressTrendsChart
            notes={filteredNotes}
            activeFilter={activeFilter}
          />
        </main>

        {/* Floating Confirmation Toast */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-[152px] left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-slate-900 text-white text-[14px] font-medium shadow-lg pointer-events-none"
          >
            {toastMessage}
          </div>
        )}

        <VoiceDock
          voiceStatus={voiceStatus}
          audioLevel={audioLevel}
          userTranscript={userTranscript}
          assistantCaption={assistantCaption}
          onMicToggle={handleMicToggle}
          onSampleChipClick={handleSampleChipClick}
        />
      </div>
    </div>
  );
}
