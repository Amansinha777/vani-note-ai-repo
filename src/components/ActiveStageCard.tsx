import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  MessageCircle,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { STUDENT_LIST } from "../data/seedData";
import type {
  ActiveStageCard,
  ChildId,
  EditableNoteField,
} from "../types/bolpath";

interface ActiveStageCardProps {
  activeCard: ActiveStageCard;
  onEditDraftField: (field: EditableNoteField, value: string) => void;
  onConfirmDraft: () => void;
  onDiscardDraft: () => void;
  onDismissCard: () => void;
  onCopyParentMessage: (message: string) => void;
  onDownloadSummaryPdf: () => void;
}

export function ActiveStageCard({
  activeCard,
  onEditDraftField,
  onConfirmDraft,
  onDiscardDraft,
  onDismissCard,
  onCopyParentMessage,
  onDownloadSummaryPdf,
}: ActiveStageCardProps) {
  const [editingField, setEditingField] = useState<EditableNoteField | null>(
    null
  );
  const [editValue, setEditValue] = useState("");
  const [justCopied, setJustCopied] = useState(false);

  useEffect(() => {
    setEditingField(null);
    setEditValue("");
    setJustCopied(false);
  }, [activeCard]);

  if (!activeCard) return null;

  if (activeCard.kind === "draft") {
    const draft = activeCard.data;
    const isMissingChild = draft.missingFields.includes("childName");
    const isMissingSupport = draft.missingFields.includes("support");

    const startEditing = (field: EditableNoteField, currentVal: string) => {
      setEditingField(field);
      setEditValue(currentVal);
    };

    const commitEdit = () => {
      if (!editingField) return;
      onEditDraftField(editingField, editValue.trim());
      setEditingField(null);
      setEditValue("");
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitEdit();
      } else if (e.key === "Escape") {
        setEditingField(null);
        setEditValue("");
      }
    };

    return (
      <section
        aria-label="Active draft session note"
        className="bg-white rounded-2xl border border-[#0F766E] p-4 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-[17px] font-semibold text-slate-900 truncate">
              {draft.status === "saved" ? "Session Note Saved" : "Draft Session Note"}
            </h2>
          </div>

          {draft.status === "saved" ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#059669]/10 text-[#059669] whitespace-nowrap shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Saved
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 ${
                draft.missingFields.length > 0
                  ? "bg-[#D97706]/12 text-[#B45309]"
                  : "bg-[#0F766E]/10 text-[#0F766E]"
              }`}
            >
              {draft.missingFields.length > 0 ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  Needs Info
                </>
              ) : (
                "Draft Ready"
              )}
            </span>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {/* Child field */}
          <div className="py-2">
            {editingField === "childName" ? (
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-medium text-slate-500">
                  Select Child
                </span>
                <div className="flex items-center gap-2">
                  {STUDENT_LIST.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onEditDraftField("childName", s.name);
                        setEditingField(null);
                      }}
                      className={`flex-1 min-h-[48px] rounded-xl text-[15px] font-semibold border transition-colors ${
                        draft.childId === s.id
                          ? "bg-[#0F766E] text-white border-[#0F766E]"
                          : "bg-slate-50 text-slate-800 border-[#E5E7EB] hover:bg-slate-100"
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setEditingField(null)}
                    aria-label="Cancel child selection"
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-[#E5E7EB] text-slate-500 hover:text-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => startEditing("childName", draft.childName)}
                className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                  isMissingChild
                    ? "bg-[#FFFBEB] border border-[#D97706]/50"
                    : "hover:bg-slate-50"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-medium text-slate-500">
                    Child
                  </div>
                  <div
                    className={`text-[16px] font-semibold ${
                      isMissingChild ? "text-[#B45309]" : "text-slate-900"
                    }`}
                  >
                    {draft.childName || "Tap to choose Aarav, Diya, or Kabir"}
                  </div>
                </div>
                <Pencil
                  className="w-4 h-4 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          {/* Before / Context field */}
          <div className="py-2">
            {editingField === "context" ? (
              <div className="flex flex-col gap-2 py-1">
                <label className="text-[12px] font-medium text-slate-500">
                  Before
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="What happened before..."
                    className="flex-1 min-h-[48px] px-3 rounded-xl border border-[#0F766E] text-[16px] text-slate-900 bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={commitEdit}
                    aria-label="Save Before field"
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-[#0F766E] text-white"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => startEditing("context", draft.context)}
                className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                  draft.highlightedField === "context"
                    ? "bg-[#0F766E]/8"
                    : "hover:bg-slate-50"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-medium text-slate-500">
                    Before
                  </div>
                  <div className="text-[16px] text-slate-900 leading-snug">
                    {draft.context || "Tap to add what happened"}
                  </div>
                </div>
                <Pencil
                  className="w-4 h-4 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          {/* Support field */}
          <div className="py-2">
            {editingField === "support" ? (
              <div className="flex flex-col gap-2 py-1">
                <label className="text-[12px] font-medium text-slate-500">
                  Support
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="What helped..."
                    className="flex-1 min-h-[48px] px-3 rounded-xl border border-[#0F766E] text-[16px] text-slate-900 bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={commitEdit}
                    aria-label="Save Support field"
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-[#0F766E] text-white"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => startEditing("support", draft.support)}
                className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                  isMissingSupport
                    ? "bg-[#FFFBEB] border border-[#D97706]"
                    : draft.highlightedField === "support"
                    ? "bg-[#0F766E]/8"
                    : "hover:bg-slate-50"
                }`}
              >
                <div className="min-w-0">
                  <div
                    className={`text-[12px] font-medium ${
                      isMissingSupport ? "text-[#B45309]" : "text-slate-500"
                    }`}
                  >
                    Support
                  </div>
                  <div
                    className={`text-[16px] leading-snug ${
                      isMissingSupport
                        ? "text-[#B45309] font-medium"
                        : "text-slate-900"
                    }`}
                  >
                    {draft.support || "What helped? Tap to type or say it"}
                  </div>
                </div>
                <Pencil
                  className={`w-4 h-4 shrink-0 ${
                    isMissingSupport ? "text-[#D97706]" : "text-slate-400"
                  }`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          {/* Win field */}
          <div className="py-2">
            {editingField === "win" ? (
              <div className="flex flex-col gap-2 py-1">
                <label className="text-[12px] font-medium text-slate-500">
                  Win
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Positive response or win..."
                    className="flex-1 min-h-[48px] px-3 rounded-xl border border-[#0F766E] text-[16px] text-slate-900 bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={commitEdit}
                    aria-label="Save Win field"
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-[#0F766E] text-white"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => startEditing("win", draft.win)}
                className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                  draft.highlightedField === "win"
                    ? "bg-[#0F766E]/8"
                    : "hover:bg-slate-50"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-medium text-slate-500">
                    Win
                  </div>
                  <div className="text-[16px] text-slate-900 leading-snug">
                    {draft.win || "Tap to add a win (optional)"}
                  </div>
                </div>
                <Pencil
                  className="w-4 h-4 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        </div>

        {/* Silent action buttons */}
        {draft.status === "draft" && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onConfirmDraft}
              disabled={!draft.childId}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0F766E] text-white font-semibold text-[15px] hover:bg-[#0D655E] disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Save Note</span>
            </button>
            <button
              type="button"
              onClick={onDiscardDraft}
              aria-label="Discard draft"
              className="min-h-[48px] min-w-[48px] px-3 rounded-xl border border-[#E5E7EB] text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors inline-flex items-center justify-center"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>
    );
  }

  if (activeCard.kind === "summary") {
    const summary = activeCard.data;
    return (
      <section
        aria-label="Progress summary card"
        className="bg-white rounded-2xl border border-[#0F766E] p-4 shadow-xs"
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold text-slate-900">
              {summary.timeframeDays === 14
                ? `2-Week Progress · ${summary.childName}`
                : `${summary.timeframeDays}-Day Progress · ${summary.childName}`}
            </h2>
            <p className="text-[13px] text-slate-500 tabular-nums">
              Across {summary.totalNotes} saved{" "}
              {summary.totalNotes === 1 ? "session" : "sessions"}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismissCard}
            aria-label="Close progress summary"
            className="min-h-[44px] min-w-[44px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] p-3">
            <div className="text-[12px] font-medium text-slate-500 mb-1">
              Top Challenge
            </div>
            <div className="text-[15px] font-semibold text-slate-900 leading-snug">
              {summary.topChallenge}
            </div>
            <div className="mt-1.5 text-[13px] font-semibold text-[#B45309] tabular-nums">
              {summary.topChallengeCount}{" "}
              {summary.topChallengeCount === 1 ? "time" : "times"}
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] p-3">
            <div className="text-[12px] font-medium text-slate-500 mb-1">
              What Helped Best
            </div>
            <div className="text-[15px] font-semibold text-slate-900 leading-snug">
              {summary.whatHelpedBest}
            </div>
            <div className="mt-1.5 text-[13px] font-semibold text-[#059669] tabular-nums">
              {summary.whatHelpedCount}{" "}
              {summary.whatHelpedCount === 1 ? "time" : "times"}
            </div>
          </div>
        </div>

        {summary.highlights.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-100">
            <div className="text-[12px] font-medium text-slate-500 mb-1.5">
              Recent Wins
            </div>
            <ul className="space-y-1 text-[15px] text-slate-700">
              {summary.highlights.map((win, idx) => (
                <li key={idx} className="leading-snug">
                  · {win}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onDownloadSummaryPdf}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#0F766E] text-white font-semibold text-[15px] hover:bg-[#0D655E] transition-colors inline-flex items-center justify-center gap-2"
          >
            <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Download as PDF</span>
          </button>
        </div>
      </section>
    );
  }

  // Parent Update Card
  const update = activeCard.data;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(update.message)}`;

  const handleCopy = () => {
    onCopyParentMessage(update.message);
    setJustCopied(true);
    setTimeout(() => setJustCopied(false), 2000);
  };

  return (
    <section
      aria-label="Parent update message card"
      className="bg-white rounded-2xl border border-[#0F766E] p-4 shadow-xs"
    >
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-slate-900">
            Parent Update · {update.childName}
          </h2>
          <p className="text-[13px] text-slate-500">
            Warm, everyday English ready to share
          </p>
        </div>
        <button
          type="button"
          onClick={onDismissCard}
          aria-label="Close parent update"
          className="min-h-[44px] min-w-[44px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-50"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-[16px] leading-relaxed text-slate-800 bg-[#FAF9F6] rounded-xl p-3.5 border border-[#E5E7EB]">
        {update.message}
      </p>

      <div className="mt-3 flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0F766E] text-white font-semibold text-[15px] hover:bg-[#0D655E] transition-colors inline-flex items-center justify-center gap-2"
        >
          {justCopied ? (
            <>
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" aria-hidden="true" />
              <span>Copy Message</span>
            </>
          )}
        </button>

        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 min-h-[48px] px-4 rounded-xl border border-[#059669]/40 bg-[#059669]/8 text-[#047857] font-semibold text-[15px] hover:bg-[#059669]/15 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Share to WhatsApp</span>
        </a>
      </div>
    </section>
  );
}
