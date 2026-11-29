import { STUDENTS } from "../data/seedData";
import type { SessionNote } from "../types/bolpath";

export interface AbcRow {
  date: string;
  time: string;
  childName: string;
  age: number;
  focusArea: string;
  antecedent: string;
  behavior: string;
  consequence: string;
  supportProvided: string;
  outcomeWin: string;
}

function deriveAntecedent(context: string): string {
  const lower = context.toLowerCase();

  if (/fan/.test(lower) && /puzzle/.test(lower)) {
    return "Loud ceiling fan sound during table puzzle transition";
  }
  if (/ceiling fan/.test(lower)) {
    return "Loud ceiling fan noise during table matching task";
  }
  if (/hallway fan/.test(lower)) {
    return "Exposure to loud hallway fan noise";
  }
  if (/school bell/.test(lower) || /bell/.test(lower)) {
    return "Loud school bell sound immediately before snack transition";
  }
  if (/hand-dryer|dryer/.test(lower)) {
    return "Loud hand-dryer sound near washroom";
  }
  if (/word-pronunciation|pronunciation/.test(lower)) {
    return "Task demand during multi-syllable word-pronunciation drill";
  }
  if (/rhyming/.test(lower)) {
    return "Sustained rhyming word practice demand";
  }
  if (/speech sounds/.test(lower)) {
    return "Speech sound articulation task demand";
  }
  if (/wooden blocks/.test(lower) && /shar/.test(lower)) {
    return "Peer play demand to share wooden blocks at group table";
  }
  if (/tower tumbled|tower fell/.test(lower)) {
    return "Collapse of stacked wooden block tower during play";
  }

  // Fallback: clean immediate before-condition
  return context
    .replace(/^(got\s+bothered\s+by|bothered\s+by|startled\s+by|felt\s+frustrated\s+during)\s+/i, "")
    .trim() || "Session task or environmental change";
}

function deriveBehavior(context: string, win: string): string {
  const lower = context.toLowerCase();

  if (/covered ears/.test(lower)) {
    return "Covered both ears with hands and paused walking near sound source";
  }
  if (/(loud|fan|bell|noise|sound|dryer)/.test(lower)) {
    return "Stopped task engagement and exhibited observable sensory distress (tense posture/avoidance)";
  }
  if (/lost focus/.test(lower)) {
    return "Looked away from task materials and paused responding during drill";
  }
  if (/(frustrated|struggled)/.test(lower) && /(word|pronunciation|speech|drill)/.test(lower)) {
    return "Pushed materials back and stopped verbal attempts during speech drill";
  }
  if (/shar/.test(lower) && /block/.test(lower)) {
    return "Pulled wooden blocks closer and withheld items from peer";
  }
  if (/tower/.test(lower) && /(upset|tumbled|fell)/.test(lower)) {
    return "Stopped building and exhibited vocal protest after tower fell";
  }

  // Objective fallback describing observable response without subjective labels
  const winCue = win ? ` followed by ${win.toLowerCase()}` : "";
  return `Stopped current activity and showed observable avoidance or protest${winCue}`;
}

function deriveConsequence(support: string, win: string): string {
  const sup = support.trim();
  const w = win.trim();
  const supLower = sup.toLowerCase();

  let functionTag = "adult support provided";
  if (/(ear defender|headphone)/.test(supLower) && /star/.test(supLower)) {
    functionTag = "sensory input reduced (ear defenders) and positive reinforcement (reward star) delivered";
  } else if (/(ear defender|headphone)/.test(supLower)) {
    functionTag = "sensory input reduced via ear defenders and brief quiet break";
  } else if (/(picture card|sand timer|timer)/.test(supLower)) {
    functionTag = "visual pacing (picture cards and 5-minute sand timer) provided";
  } else if (/breath/.test(supLower)) {
    functionTag = "therapist-guided escape/co-regulation break (deep breathing) provided";
  } else if (sup) {
    functionTag = `${sup} provided immediately`;
  }

  if (w) {
    return `${functionTag.charAt(0).toUpperCase() + functionTag.slice(1)}; child then ${w.charAt(0).toLowerCase() + w.slice(1)}`;
  }
  return functionTag.charAt(0).toUpperCase() + functionTag.slice(1);
}

export function noteToAbcRow(note: SessionNote): AbcRow {
  const student = STUDENTS[note.childId];
  const created = new Date(note.createdAt);

  return {
    date: created.toISOString().slice(0, 10),
    time: created.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
    childName: note.childName,
    age: student?.age ?? 0,
    focusArea: student?.focusArea ?? "",
    antecedent: note.antecedent?.trim() || deriveAntecedent(note.context),
    behavior: note.behavior?.trim() || deriveBehavior(note.context, note.win),
    consequence: note.consequence?.trim() || deriveConsequence(note.support, note.win),
    supportProvided: note.support,
    outcomeWin: note.win,
  };
}

function escapeCsvCell(raw: string | number): string {
  let value = String(raw ?? "");
  // Prevent CSV formula injection when opened in Excel or Google Sheets
  if (/^[=+\-@\t\r]/.test(value)) {
    value = `'${value}`;
  }
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildAbcCsvContent(notes: SessionNote[]): string {
  const headers = [
    "Date",
    "Time",
    "Child Name",
    "Age",
    "Focus Area",
    "Antecedent (A)",
    "Behavior (B)",
    "Consequence (C)",
    "Support Provided",
    "Outcome / Win",
  ];

  const sorted = [...notes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const note of sorted) {
    const row = noteToAbcRow(note);
    lines.push(
      [
        row.date,
        row.time,
        row.childName,
        row.age,
        row.focusArea,
        row.antecedent,
        row.behavior,
        row.consequence,
        row.supportProvided,
        row.outcomeWin,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  // Prepend UTF-8 BOM for clean Excel import
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadSessionHistoryAbcCsv(notes: SessionNote[]): string {
  const csvContent = buildAbcCsvContent(notes);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const dateSlug = new Date().toISOString().slice(0, 10);
  const filename = `vaninote-session-history-abc-${dateSlug}.csv`;

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  return filename;
}
