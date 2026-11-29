import { useState } from "react";
import { Check, CheckCircle2, Download, Pencil } from "lucide-react";
import { STUDENTS } from "../data/seedData";
import type { EditableAbcField, SessionNote } from "../types/bolpath";
import { noteToAbcRow } from "../utils/csvExport";

interface NoteFeedProps {
  notes: SessionNote[];
  totalNotesCount: number;
  onExportCsv: () => void;
  onEditSavedNote: (
    noteId: string,
    field: EditableAbcField,
    value: string
  ) => void;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatNoteTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (isSameDay(date, now)) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

interface SavedAbcCardProps {
  note: SessionNote;
  onEditSavedNote: (
    noteId: string,
    field: EditableAbcField,
    value: string
  ) => void;
}

const ABC_BADGE_STYLES: Record<
  EditableAbcField,
  { letter: string; label: string; badgeClass: string }
> = {
  antecedent: {
    letter: "A",
    label: "Antecedent",
    badgeClass: "bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/25",
  },
  behavior: {
    letter: "B",
    label: "Behavior",
    badgeClass: "bg-[#D97706]/12 text-[#B45309] border-[#D97706]/30",
  },
  consequence: {
    letter: "C",
    label: "Consequence",
    badgeClass: "bg-[#059669]/10 text-[#059669] border-[#059669]/25",
  },
};

function SavedAbcCard({ note, onEditSavedNote }: SavedAbcCardProps) {
  const [editingField, setEditingField] = useState<EditableAbcField | null>(
    null
  );
  const [draftVal, setDraftVal] = useState("");
  const student = STUDENTS[note.childId];
  const abc = noteToAbcRow(note);

  const startEdit = (field: EditableAbcField, currentValue: string) => {
    setEditingField(field);
    setDraftVal(currentValue);
  };

  const commit = () => {
    if (!editingField) return;
    const trimmed = draftVal.trim();
    if (trimmed) {
      onEditSavedNote(note.id, editingField, trimmed);
    }
    setEditingField(null);
    setDraftVal("");
  };

  const renderAbcRow = (field: EditableAbcField, value: string) => {
    const meta = ABC_BADGE_STYLES[field];

    if (editingField === field) {
      return (
        <div key={field} className="py-2 flex items-center gap-2">
          <span
            className={`w-7 h-7 rounded-lg border text-[13px] font-bold flex items-center justify-center shrink-0 ${meta.badgeClass}`}
          >
            {meta.letter}
          </span>
          <input
            type="text"
            autoFocus
            value={draftVal}
            onChange={(e) => setDraftVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              } else if (e.key === "Escape") {
                setEditingField(null);
              }
            }}
            aria-label={`Edit ${meta.label}`}
            className="flex-1 min-h-[48px] px-3 rounded-xl border border-[#0F766E] text-[15px] text-slate-900 bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={commit}
            aria-label={`Save ${meta.label}`}
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-[#0F766E] text-white"
          >
            <Check className="w-4 h-4" />
          </button>
        </div>
      );
    }

    return (
      <button
        key={field}
        type="button"
        onClick={() => startEdit(field, value)}
        className="w-full min-h-[48px] flex items-start justify-between gap-2.5 py-2 px-2 -mx-2 rounded-xl text-left hover:bg-[#FAF9F6] transition-colors group"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className={`w-7 h-7 mt-0.5 rounded-lg border text-[13px] font-bold flex items-center justify-center shrink-0 ${meta.badgeClass}`}
          >
            {meta.letter}
          </span>
          <div className="min-w-0">
            <span className="text-[12px] font-semibold text-slate-500 block leading-tight">
              {meta.label}
            </span>
            <span className="text-[15px] text-slate-800 leading-snug block mt-0.5">
              {value}
            </span>
          </div>
        </div>
        <Pencil
          className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 mt-1.5 shrink-0"
          aria-hidden="true"
        />
      </button>
    );
  };

  return (
    <article className="bg-white rounded-2xl border border-[#E5E7EB] p-4">
      <div className="flex items-center justify-between gap-2 pb-2.5 mb-1 border-b border-slate-100">
        <div className="flex items-center gap-1.5 text-[14px] text-slate-600 min-w-0 truncate">
          <span className="font-display font-semibold text-[16px] text-slate-900">
            {note.childName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{student.focusArea}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums text-[13px] text-slate-500 shrink-0">
            {formatNoteTime(note.createdAt)}
          </span>
        </div>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-medium bg-[#059669]/10 text-[#059669] whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
          Saved
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {renderAbcRow("antecedent", abc.antecedent)}
        {renderAbcRow("behavior", abc.behavior)}
        {renderAbcRow("consequence", abc.consequence)}
      </div>
    </article>
  );
}

export function NoteFeed({
  notes,
  totalNotesCount,
  onExportCsv,
  onEditSavedNote,
}: NoteFeedProps) {
  const now = new Date();
  const sorted = [...notes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const todayNotes = sorted.filter((n) => isSameDay(new Date(n.createdAt), now));
  const earlierNotes = sorted.filter(
    (n) => !isSameDay(new Date(n.createdAt), now)
  );

  if (sorted.length === 0) {
    return (
      <div className="space-y-3">
        {totalNotesCount > 0 && (
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="font-display text-[14px] font-semibold text-slate-700 tabular-nums">
              ABC Session Log · {totalNotesCount} total
            </span>
            <button
              type="button"
              onClick={onExportCsv}
              className="min-h-[44px] px-3 rounded-xl bg-white border border-[#E5E7EB] text-[13px] font-medium text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Export ABC CSV</span>
            </button>
          </div>
        )}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 text-center">
          <p className="text-[16px] font-medium text-slate-700">
            No session notes yet
          </p>
          <p className="text-[14px] text-slate-500 mt-1">
            Tap the microphone below or try a sample voice chip to log a moment.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="font-display text-[14px] font-semibold text-slate-700 tabular-nums">
          ABC Session Log · {totalNotesCount} saved
        </span>
        <button
          type="button"
          onClick={onExportCsv}
          className="min-h-[44px] px-3 rounded-xl bg-white border border-[#E5E7EB] text-[13px] font-medium text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0F766E]"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Export ABC CSV</span>
        </button>
      </div>

      {todayNotes.length > 0 && (
        <section aria-label="Today's session notes">
          <h2 className="font-display text-[13px] font-semibold text-slate-500 tracking-wide mb-2.5 px-1">
            Today
          </h2>
          <div className="space-y-3">
            {todayNotes.map((note) => (
              <SavedAbcCard
                key={note.id}
                note={note}
                onEditSavedNote={onEditSavedNote}
              />
            ))}
          </div>
        </section>
      )}

      {earlierNotes.length > 0 && (
        <section aria-label="Earlier this week's session notes">
          <h2 className="font-display text-[13px] font-semibold text-slate-500 tracking-wide mb-2.5 px-1">
            Earlier This Week
          </h2>
          <div className="space-y-3">
            {earlierNotes.map((note) => (
              <SavedAbcCard
                key={note.id}
                note={note}
                onEditSavedNote={onEditSavedNote}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
