import { RotateCcw, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
import { STUDENT_LIST } from "../data/seedData";
import type { AppMode, ChildId } from "../types/bolpath";

interface TopBarProps {
  mode: AppMode;
  activeFilter: ChildId | "all";
  onSelectFilter: (filter: ChildId | "all") => void;
  simulateNoise: boolean;
  onToggleNoise: () => void;
  onResetDemo: () => void;
  highlightStudentPills: boolean;
}

export function TopBar({
  mode,
  activeFilter,
  onSelectFilter,
  simulateNoise,
  onToggleNoise,
  onResetDemo,
  highlightStudentPills,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E5E7EB]">
      <div className="px-3 pt-2 pb-2 flex flex-col gap-1.5">
        {/* Top utility row (~32px) */}
        <div className="flex items-center justify-between gap-2 min-h-[32px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-[19px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              VaniNote
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 ${
                mode === "live"
                  ? "bg-[#0F766E]/10 text-[#0F766E]"
                  : "bg-slate-200/75 text-slate-700"
              }`}
            >
              {mode === "live" ? (
                <Wifi className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              {mode === "live" ? "Live API Active" : "Offline Demo Mode"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={simulateNoise}
              aria-label="Simulate Noise"
              onClick={onToggleNoise}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                simulateNoise
                  ? "bg-[#D97706]/15 text-[#B45309] border border-[#D97706]/40"
                  : "bg-white text-slate-600 border border-[#E5E7EB] hover:text-slate-900"
              }`}
            >
              {simulateNoise ? (
                <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>Simulate Noise</span>
            </button>

            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[12px] font-medium bg-white text-slate-600 border border-[#E5E7EB] hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              title="Reset Demo"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>

        {/* Student filter pills row */}
        <div
          className={`flex items-center gap-1.5 p-0.5 rounded-xl transition-colors ${
            highlightStudentPills
              ? "bg-[#D97706]/12 ring-1 ring-[#D97706]"
              : "bg-slate-200/55"
          }`}
          role="tablist"
          aria-label="Filter by student"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeFilter === "all"}
            onClick={() => onSelectFilter("all")}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[13px] font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0F766E] ${
              activeFilter === "all"
                ? "bg-white text-[#0F766E] shadow-xs font-semibold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            All
          </button>
          {STUDENT_LIST.map((student) => {
            const isSelected = activeFilter === student.id;
            return (
              <button
                key={student.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectFilter(student.id)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[13px] font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0F766E] ${
                  highlightStudentPills
                    ? "bg-white text-[#B45309] border border-[#D97706]/50 font-semibold hover:bg-[#FFFBEB]"
                    : isSelected
                    ? "bg-white text-[#0F766E] shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {student.name}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
