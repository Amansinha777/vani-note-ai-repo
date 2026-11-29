import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { STUDENTS } from "../data/seedData";
import type { ChildId, SessionNote } from "../types/bolpath";

interface ProgressTrendsChartProps {
  notes: SessionNote[];
  activeFilter: ChildId | "all";
}

interface DayPoint {
  dateKey: string;
  label: string;
  fullDate: string;
  count: number;
  contexts: string[];
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DayPoint }>;
}

function TrendsTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl px-3 py-2 shadow-sm max-w-[220px]">
      <div className="text-[12px] font-semibold text-slate-900">
        {point.fullDate}
      </div>
      <div className="text-[13px] font-semibold text-[#0F766E] tabular-nums mt-0.5">
        {point.count} {point.count === 1 ? "incident" : "incidents"} logged
      </div>
      {point.contexts.length > 0 && (
        <p className="text-[12px] text-slate-600 mt-1 line-clamp-2 leading-snug">
          {point.contexts[0]}
        </p>
      )}
    </div>
  );
}

export function ProgressTrendsChart({
  notes,
  activeFilter,
}: ProgressTrendsChartProps) {
  const [collapsed, setCollapsed] = useState(false);

  const selectedLabel =
    activeFilter === "all" ? "All Children" : STUDENTS[activeFilter].name;

  const { data, totalIn30Days, activeDaysCount } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const byDay = new Map<string, { count: number; contexts: string[] }>();
    for (const note of notes) {
      if (note.status !== "saved") continue;
      const d = new Date(note.createdAt);
      const key = toLocalDateKey(d);
      const entry = byDay.get(key) ?? { count: 0, contexts: [] };
      entry.count += 1;
      entry.contexts.push(note.context);
      byDay.set(key, entry);
    }

    const points: DayPoint[] = [];
    let total = 0;
    let activeDays = 0;

    for (let offset = 29; offset >= 0; offset--) {
      const day = new Date(today);
      day.setDate(today.getDate() - offset);
      const key = toLocalDateKey(day);
      const bucket = byDay.get(key);
      const count = bucket?.count ?? 0;

      total += count;
      if (count > 0) activeDays += 1;

      const label =
        offset === 0
          ? "Today"
          : day.toLocaleDateString([], { day: "numeric", month: "short" });

      points.push({
        dateKey: key,
        label,
        fullDate: day.toLocaleDateString([], {
          weekday: "short",
          day: "numeric",
          month: "short",
        }),
        count,
        contexts: bucket?.contexts ?? [],
      });
    }

    return {
      data: points,
      totalIn30Days: total,
      activeDaysCount: activeDays,
    };
  }, [notes]);

  return (
    <section
      aria-label="Progress Trends over the last 30 days"
      className="bg-white rounded-2xl border border-[#E5E7EB] p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-[16px] font-semibold text-slate-900 truncate">
              Progress Trends
            </h2>
            <span className="text-[13px] font-medium text-[#0F766E] truncate">
              · {selectedLabel}
            </span>
          </div>
          <p className="text-[12px] text-slate-500 tabular-nums mt-0.5">
            {totalIn30Days} {totalIn30Days === 1 ? "incident" : "incidents"}{" "}
            across {activeDaysCount} {activeDaysCount === 1 ? "day" : "days"} ·
            Last 30 days
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          aria-label={
            collapsed ? "Expand Progress Trends" : "Collapse Progress Trends"
          }
          className="min-h-[44px] min-w-[44px] -mr-1.5 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
        >
          {collapsed ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronUp className="w-4 h-4" />
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-3 h-[142px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 6, right: 4, left: -10, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#F1F5F9"
              />
              <XAxis
                dataKey="label"
                ticks={[
                  data[0]?.label ?? "",
                  data[14]?.label ?? "",
                  data[22]?.label ?? "",
                  data[29]?.label ?? "Today",
                ]}
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={{ stroke: "#E5E7EB" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                width={26}
                domain={[0, (dataMax: number) => Math.max(2, dataMax + 1)]}
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<TrendsTooltip />}
                cursor={{ fill: "#FAF9F6" }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={12}>
                {data.map((entry) => (
                  <Cell
                    key={entry.dateKey}
                    fill={
                      entry.count >= 2
                        ? "#D97706"
                        : entry.count === 1
                        ? "#0F766E"
                        : "transparent"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
