import { Zap } from "lucide-react";
import { QUICK_ABC_TEMPLATES, type AbcTemplate } from "../data/abcTemplates";

interface QuickTemplatesProps {
  onSelectTemplate: (template: AbcTemplate) => void;
}

export function QuickTemplates({ onSelectTemplate }: QuickTemplatesProps) {
  return (
    <section
      aria-label="Quick ABC Templates"
      className="bg-white rounded-2xl border border-[#E5E7EB] p-3"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-[14px] font-semibold text-slate-900">
            Quick Templates
          </h2>
        </div>
        <span className="text-[12px] text-slate-500">
          One-tap ABC draft
        </span>
      </div>

      <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {QUICK_ABC_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onSelectTemplate(tpl)}
            className="min-h-[48px] px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] hover:border-[#0F766E] hover:bg-[#0F766E]/5 text-left transition-colors shrink-0 max-w-[175px] focus-visible:outline-2 focus-visible:outline-[#0F766E]"
          >
            <span className="text-[13px] font-semibold text-slate-900 block leading-tight truncate">
              {tpl.title}
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5 truncate">
              {tpl.category} · {tpl.support.split(" and ")[0]}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
