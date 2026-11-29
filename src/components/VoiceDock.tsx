import { AlertTriangle, Mic, Square } from "lucide-react";
import type { VoiceStatus } from "../types/bolpath";

export interface SampleChip {
  id: string;
  label: string;
  utterance: string;
}

export const SAMPLE_VOICE_CHIPS: SampleChip[] = [
  {
    id: "chip-log",
    label: "Log Aarav puzzle note",
    utterance:
      "Aarav got bothered by the loud fan switching puzzles and became upset, so we gave ear defenders and a reward star—then he asked for help in two words.",
  },
  {
    id: "chip-progress",
    label: "2-week progress check",
    utterance:
      "What bothered Aarav most and what helped best over the past two weeks?",
  },
  {
    id: "chip-parent",
    label: "Create parent update",
    utterance: "Create today's parent update for Aarav",
  },
];

interface VoiceDockProps {
  voiceStatus: VoiceStatus;
  audioLevel: number;
  userTranscript: string;
  assistantCaption: string;
  onMicToggle: () => void;
  onSampleChipClick: (chip: SampleChip) => void;
}

function getStatusLabel(status: VoiceStatus): string {
  switch (status) {
    case "listening":
      return "Listening...";
    case "thinking":
      return "Thinking...";
    case "confirming":
      return "Confirming...";
    case "needs_clarification":
      return "Needs Clarification";
    case "noise_alert":
      return "Room noise detected — please speak closer";
    default:
      return "Tap to Speak";
  }
}

export function VoiceDock({
  voiceStatus,
  audioLevel,
  userTranscript,
  assistantCaption,
  onMicToggle,
  onSampleChipClick,
}: VoiceDockProps) {
  const isListening = voiceStatus === "listening";
  const isNoiseAlert = voiceStatus === "noise_alert";
  const isAmber = isNoiseAlert || voiceStatus === "needs_clarification";
  const dynamicScale = isListening ? 1 + Math.min(0.32, audioLevel * 1.4) : 1;

  return (
    <footer className="sticky bottom-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] px-3 pt-2 pb-3 min-h-[136px]">
      {/* Sample voice chips row */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2">
        {SAMPLE_VOICE_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => onSampleChipClick(chip)}
            className="px-3 py-1.5 rounded-full text-[13px] font-medium bg-[#FAF9F6] border border-[#E5E7EB] text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0F766E]"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Bottom Mic + Captions row */}
      <div className="flex items-center gap-3.5">
        {/* 72px circular microphone button with animated audio waveform ring */}
        <div className="relative flex items-center justify-center w-[72px] h-[72px] shrink-0">
          {isListening && (
            <>
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[#0F766E]/25 animate-wave-ripple"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[#0F766E]/18 animate-wave-ripple-delayed"
              />
            </>
          )}

          {isAmber && (
            <span
              aria-hidden="true"
              className="absolute -inset-1 rounded-full border-2 border-[#D97706] opacity-85"
            />
          )}

          <button
            type="button"
            onClick={onMicToggle}
            aria-label={isListening ? "Stop listening" : "Start speaking"}
            style={{
              transform: `scale(${dynamicScale})`,
            }}
            className={`relative z-10 w-[72px] h-[72px] rounded-full flex items-center justify-center text-white shadow-md transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              isAmber
                ? "bg-[#D97706] hover:bg-[#B45309]"
                : isListening
                ? "bg-[#0D655E]"
                : "bg-[#0F766E] hover:bg-[#0D655E]"
            }`}
          >
            {isListening ? (
              <Square className="w-6 h-6 fill-current" aria-hidden="true" />
            ) : isNoiseAlert ? (
              <AlertTriangle className="w-7 h-7" aria-hidden="true" />
            ) : (
              <Mic className="w-7 h-7" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Status label & live caption strip */}
        <div className="flex-1 min-w-0">
          <div
            className={`text-[13px] font-semibold leading-tight ${
              isAmber
                ? "text-[#B45309]"
                : isListening
                ? "text-[#0F766E]"
                : "text-slate-700"
            }`}
          >
            {getStatusLabel(voiceStatus)}
          </div>

          <div className="mt-1 space-y-0.5 text-[14px] leading-snug">
            {userTranscript ? (
              <p className="text-slate-600 truncate">
                <span className="font-medium text-slate-800">You: </span>
                {userTranscript}
              </p>
            ) : null}

            {assistantCaption ? (
              <p
                className={`line-clamp-2 ${
                  isAmber ? "text-[#B45309] font-medium" : "text-slate-800"
                }`}
              >
                <span className="font-semibold text-[#0F766E]">VaniNote: </span>
                {assistantCaption}
              </p>
            ) : !userTranscript ? (
              <p className="text-slate-500 text-[14px]">
                Tap mic to log a note, edit, or check 2-week progress.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
