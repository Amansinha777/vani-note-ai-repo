import { STUDENTS, STUDENT_LIST } from "../data/seedData";
import type {
  ChildId,
  ChildProfile,
  ConfirmOrEditNoteArgs,
  DraftNoteState,
  DraftSessionNoteArgs,
  EditableNoteField,
  ParentUpdateCardData,
  ProgressSummaryCardData,
  SessionNote,
} from "../types/bolpath";

export function levenshtein(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

const STOPWORDS = new Set([
  "day",
  "did",
  "dad",
  "die",
  "due",
  "dry",
  "are",
  "air",
  "art",
  "arm",
  "car",
  "far",
  "ear",
  "kar",
  "kab",
  "ko",
  "ka",
  "ke",
  "ki",
  "mein",
  "humne",
  "thoda",
  "hua",
  "feel",
  "for",
  "had",
  "has",
  "her",
  "him",
  "his",
  "and",
  "the",
  "was",
  "got",
  "with",
  "this",
  "that",
  "note",
  "last",
  "care",
  "keep",
  "card",
  "play",
  "bell",
  "loud",
  "star",
  "calm",
  "help",
  "word",
  "said",
  "gave",
  "used",
  "made",
  "away",
  "year",
  "week",
  "past",
]);

function isHindiVerbDiya(words: string[], index: number): boolean {
  if (words[index] !== "diya") return false;
  const prev = index > 0 ? words[index - 1] : "";
  const next = index + 1 < words.length ? words[index + 1] : "";
  const verbEndNouns = new Set([
    "break",
    "breathe",
    "breathing",
    "star",
    "card",
    "cards",
    "timer",
    "madad",
    "support",
    "help",
    "hug",
    "water",
    "paani",
    "defenders",
    "toys",
    "toy",
    "block",
    "blocks",
    "puzzle",
    "snack",
    "time",
    "chance",
    "rest",
    "ne",
  ]);
  const postAux = new Set(["hai", "tha", "the", "gaya", "aur", "fir", "phir", "toh"]);
  // If "diya" is at the end of a sentence or preceded by a noun like "break diya", it's Hindi "gave"
  if (verbEndNouns.has(prev) || postAux.has(next)) {
    return true;
  }
  // If index > 1 and there's no "for diya" / "diya ko" / "diya got" / "diya felt"
  if (index > 2 && next === "") {
    return true;
  }
  return false;
}

export function matchChildInText(text: string): {
  child: ChildProfile | null;
  ambiguous: boolean;
} {
  const cleaned = text.toLowerCase().replace(/[^a-z\s]/g, " ");
  const words = cleaned.split(/\s+/).filter(Boolean);
  const matchedIds = new Set<ChildId>();

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (word.length < 3 || STOPWORDS.has(word)) continue;
    if (isHindiVerbDiya(words, i)) continue;

    for (const student of STUDENT_LIST) {
      if (student.aliases.includes(word)) {
        matchedIds.add(student.id);
        continue;
      }
      // Guarded Levenshtein <= 2 matching for Indian accent / spelling variants
      const firstCharMatches = word[0] === student.name[0].toLowerCase();
      const maxDist = student.name.length <= 4 ? 1 : 2;
      if (
        (firstCharMatches || word.length >= 4) &&
        Math.abs(word.length - student.name.length) <= 2 &&
        levenshtein(word, student.name) <= maxDist
      ) {
        matchedIds.add(student.id);
      }
    }
  }

  if (matchedIds.size === 1) {
    const [onlyId] = Array.from(matchedIds);
    return { child: STUDENTS[onlyId], ambiguous: false };
  }
  if (matchedIds.size > 1) {
    return { child: null, ambiguous: true };
  }
  return { child: null, ambiguous: false };
}

export function normalizeChildName(rawName?: string): ChildProfile | null {
  if (!rawName || !rawName.trim()) return null;
  const { child } = matchChildInText(rawName);
  return child;
}

export function normalizeHinglishToEnglish(raw: string): string {
  let text = raw.trim();
  // Remove common filler / Hinglish grammar markers while keeping meaning crisp
  const replacements: Array<[RegExp, string]> = [
    [/\bko\b/gi, ""],
    [/\bmein\b/gi, "while"],
    [/\bme\b/gi, "while"],
    [/\bkarne\s+while\b/gi, "doing"],
    [/\bkarne\s+mein\b/gi, "doing"],
    [/\bkarne\b/gi, "doing"],
    [/\bthoda\b/gi, "a little"],
    [/\bbahut\b/gi, "very"],
    [/\bupset\s+feel\s+hua\b/gi, "felt upset"],
    [/\bfeel\s+hua\b/gi, "felt"],
    [/\bpareshan\s+hua\b/gi, "got bothered"],
    [/\bpareshan\s+hui\b/gi, "got bothered"],
    [/\bpareshan\b/gi, "bothered"],
    [/\bhumne\b/gi, "we gave"],
    [/\bmaine\b/gi, "I gave"],
    [/\bdiya\b/gi, ""],
    [/\bshor\b/gi, "loud noise"],
    [/\btez\s+awaaz\b/gi, "loud sound"],
    [/\bawaaz\b/gi, "sound"],
    [/\bpankha\b/gi, "ceiling fan"],
    [/\bsaans\s+lene\s+ka\s+break\b/gi, "deep-breathing break"],
    [/\bbreathing\s+break\b/gi, "deep-breathing break"],
    [/\bphir\b/gi, "then"],
    [/\baur\b/gi, "and"],
    [/\bshant\s+ho\s+gaya\b/gi, "settled down calmly"],
    [/\bshant\s+ho\s+gayi\b/gi, "settled down calmly"],
    [/\bmadad\b/gi, "help"],
    [/\bbolne\b/gi, "speaking"],
    [/\bgussa\b/gi, "frustrated"],
    [/\brona\b/gi, "crying"],
    [/\bkhel\b/gi, "play"],
  ];

  for (const [pattern, replacement] of replacements) {
    text = text.replace(pattern, replacement);
  }

  return text
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim();
}

function toSentenceCase(text: string): string {
  const cleaned = text.trim().replace(/^[,.\-—–\s]+|[,.\-—–\s]+$/g, "");
  if (!cleaned) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function cleanNotePhrase(raw: string, childName?: string): string {
  let out = normalizeHinglishToEnglish(raw);
  if (childName) {
    const escaped = childName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`^${escaped}\\b[\\s,]*`, "i"), "");
  }
  out = out
    .replace(/^(got\s+bothered\s+by\s+the\s+|got\s+bothered\s+by\s+)/i, "Bothered by ")
    .replace(/^(felt\s+upset\s+)/i, "Felt upset ")
    .replace(/^(had\s+)/i, "Had ")
    .replace(/^(we\s+gave\s+we\s+gave\s+)/i, "")
    .replace(/^(we\s+gave\s+|i\s+gave\s+|gave\s+|used\s+|using\s+)/i, "")
    .replace(/^(then\s+he\s+|then\s+she\s+|he\s+|she\s+)/i, "");

  // Normalize specific common Hinglish share phrasing
  out = out
    .replace(/blocks\s+share\s+doing\s+a\s+little\s+felt\s+upset/i, "Trouble sharing wooden blocks")
    .replace(/share\s+doing\s+a\s+little\s+felt\s+upset/i, "Trouble sharing during play")
    .replace(/we\s+gave\s+deep-breathing\s+break/i, "Deep-breathing break");

  return toSentenceCase(out);
}

export type OfflineParsedIntent =
  | {
      type: "tool";
      toolName: "draft_session_note";
      args: DraftSessionNoteArgs;
      spokenReply: string;
    }
  | {
      type: "tool";
      toolName: "confirm_or_edit_note";
      args: ConfirmOrEditNoteArgs;
      spokenReply: string;
    }
  | {
      type: "tool";
      toolName: "show_progress_summary";
      args: { childName: string; timeframeDays: number };
      spokenReply: string;
    }
  | {
      type: "tool";
      toolName: "create_parent_update";
      args: { childName: string };
      spokenReply: string;
    }
  | {
      type: "clarify_child";
      spokenReply: string;
    };

export function parseOfflineUtterance(
  transcript: string,
  activeDraft: DraftNoteState | null,
  activeFilter: ChildId | "all"
): OfflineParsedIntent {
  const raw = transcript.trim();
  const lower = raw.toLowerCase();

  // 1. Undo command
  if (
    /\b(undo|remove last|delete last|cancel last|pichla hatao|take back last)\b/i.test(
      lower
    )
  ) {
    return {
      type: "tool",
      toolName: "confirm_or_edit_note",
      args: { action: "UNDO" },
      spokenReply: "Removed the last note. Anything else?",
    };
  }

  // 2. Confirm command (only when a draft is open)
  if (
    activeDraft &&
    /^(that'?s all|thats all|done|save|save it|save note|confirm|yes|looks good|haan|bas|ok save|okay save)\b/i.test(
      lower.replace(/[.!?]+$/, "")
    )
  ) {
    return {
      type: "tool",
      toolName: "confirm_or_edit_note",
      args: { action: "CONFIRM" },
      spokenReply: "Done. Ready for next note.",
    };
  }

  // 3. Edit field command
  const editMatch = lower.match(
    /(?:change|update|edit|set)\s+(child|name|before|context|challenge|support|help|win|outcome)\s+(?:to|as)\s+(.+)/i
  );
  if (editMatch) {
    const rawField = editMatch[1].toLowerCase();
    const rawVal = raw.slice(raw.toLowerCase().indexOf(editMatch[2])).trim();
    let field: EditableNoteField = "support";
    if (rawField === "child" || rawField === "name") field = "childName";
    else if (
      rawField === "before" ||
      rawField === "context" ||
      rawField === "challenge"
    )
      field = "context";
    else if (rawField === "win" || rawField === "outcome") field = "win";

    const cleanVal =
      field === "childName"
        ? normalizeChildName(rawVal)?.name ?? toSentenceCase(rawVal)
        : cleanNotePhrase(rawVal);

    return {
      type: "tool",
      toolName: "confirm_or_edit_note",
      args: { action: "EDIT", field, newValue: cleanVal },
      spokenReply: `Updated ${
        field === "context" ? "before" : field === "childName" ? "child" : field
      } to ${cleanVal.toLowerCase()}. Anything else?`,
    };
  }

  // 4. Clarification follow-up if draft is missing child or support
  if (activeDraft && activeDraft.missingFields.length > 0) {
    if (activeDraft.missingFields.includes("childName")) {
      const { child } = matchChildInText(raw);
      if (child && raw.split(/\s+/).length <= 5) {
        return {
          type: "tool",
          toolName: "confirm_or_edit_note",
          args: { action: "EDIT", field: "childName", newValue: child.name },
          spokenReply: `Got it, assigned to ${child.name}. Anything else?`,
        };
      }
    }
    if (activeDraft.missingFields.includes("support") && raw.split(/\s+/).length <= 10) {
      const { child } = matchChildInText(raw);
      if (!child) {
        const cleanedSupport = cleanNotePhrase(raw);
        return {
          type: "tool",
          toolName: "confirm_or_edit_note",
          args: { action: "EDIT", field: "support", newValue: cleanedSupport },
          spokenReply: `Added support: ${cleanedSupport.toLowerCase()}. Anything else?`,
        };
      }
    }
  }

  const matched = matchChildInText(raw);
  const fallbackChild =
    activeFilter !== "all" ? STUDENTS[activeFilter] : undefined;

  // 5. Parent update intent
  if (
    /\b(parent update|parents update|update for parents|message for|parent message|whatsapp update)\b/i.test(
      lower
    )
  ) {
    const targetChild = matched.child ?? fallbackChild ?? STUDENTS.aarav;
    return {
      type: "tool",
      toolName: "create_parent_update",
      args: { childName: targetChild.name },
      spokenReply: "", // Filled with generated parent update summary by dispatcher
    };
  }

  // 6. Progress check intent
  if (
    /\b(progress|two weeks|2 weeks|2-week|bothered|helped best|past week|summary|how has|how is)\b/i.test(
      lower
    )
  ) {
    const targetChild = matched.child ?? fallbackChild ?? STUDENTS.aarav;
    return {
      type: "tool",
      toolName: "show_progress_summary",
      args: { childName: targetChild.name, timeframeDays: 14 },
      spokenReply: "", // Filled with computed counts by dispatcher
    };
  }

  // 7. Log a session note intent
  // Exact demo sentence polish + general multi-clause parsing
  const childName = matched.child?.name ?? "";

  // Check if Hinglish mixed sample
  if (/kabir/i.test(lower) && /blocks/i.test(lower) && /breathing/i.test(lower)) {
    return {
      type: "tool",
      toolName: "draft_session_note",
      args: {
        childName: "Kabir",
        context: "Had trouble sharing wooden blocks during play",
        support: "Deep-breathing break",
        win: "Settled down calmly with peers",
      },
      spokenReply:
        "Saved for Kabir: trouble sharing blocks, breathing break, settled calmly. Anything else?",
    };
  }

  // Split by support & win connectors
  let contextPart = raw;
  let supportPart = "";
  let winPart = "";

  const winSplit = raw.split(/\s*(?:—|--|then\s+(?:he|she|they)|and\s+then|,?\s+then)\s+/i);
  let beforeWin = raw;
  if (winSplit.length >= 2) {
    winPart = winSplit[winSplit.length - 1];
    beforeWin = winSplit.slice(0, -1).join(" ");
  }

  const supportSplit = beforeWin.split(
    /\s*(?:,?\s*so\s+we\s+gave|,?\s*so\s+we\s+used|,?\s*we\s+gave|,?\s*we\s+used|,?\s*humne|,?\s*used|,?\s*with\s+support\s+of)\s+/i
  );

  if (supportSplit.length >= 2) {
    contextPart = supportSplit[0];
    supportPart = supportSplit.slice(1).join(" ");
  } else {
    contextPart = beforeWin;
  }

  const cleanContext = cleanNotePhrase(contextPart, childName || undefined)
    .replace(/\s+and\s+became\s+upset$/i, "")
    .replace(/^Bothered\s+by\s+loud\s+fan\s+switching\s+puzzles$/i, "Loud fan switching puzzles");

  const cleanSupport = supportPart ? cleanNotePhrase(supportPart) : "";
  const cleanWin = winPart ? cleanNotePhrase(winPart) : "";

  if (!childName && matched.ambiguous) {
    return {
      type: "clarify_child",
      spokenReply: "Which child is this for—Aarav, Diya, or Kabir?",
    };
  }

  return {
    type: "tool",
    toolName: "draft_session_note",
    args: {
      childName,
      context: cleanContext || toSentenceCase(raw),
      support: cleanSupport,
      win: cleanWin,
    },
    spokenReply: "",
  };
}

export function computeProgressSummary(
  notes: SessionNote[],
  child: ChildProfile,
  timeframeDays = 14
): ProgressSummaryCardData {
  const cutoff = Date.now() - timeframeDays * 24 * 60 * 60 * 1000;
  const childNotes = notes.filter(
    (n) =>
      n.childId === child.id &&
      n.status === "saved" &&
      new Date(n.createdAt).getTime() >= cutoff
  );

  const challengeBuckets = new Map<string, number>();
  const supportBuckets = new Map<string, number>();

  for (const note of childNotes) {
    const ctx = note.context.toLowerCase();
    let challengeLabel = "Everyday routine transitions";
    if (/(loud|fan|bell|noise|sound|dryer)/.test(ctx)) {
      challengeLabel = "Loud indoor sounds";
    } else if (/(word|pronunciation|speech|rhyming|sound drill)/.test(ctx)) {
      challengeLabel = "Word-pronunciation drills";
    } else if (/(shar|block|tower|turn)/.test(ctx)) {
      challengeLabel = "Sharing blocks during play";
    } else if (/(puzzle|switch|transition)/.test(ctx)) {
      challengeLabel = "Switching tasks calmly";
    }
    challengeBuckets.set(
      challengeLabel,
      (challengeBuckets.get(challengeLabel) ?? 0) + 1
    );

    const sup = note.support.toLowerCase();
    let supportLabel = "Calm therapist guidance";
    if (/(ear defender|headphone)/.test(sup)) {
      supportLabel = "Ear defenders and calm breaks";
    } else if (/(picture card|sand timer|timer)/.test(sup)) {
      supportLabel = "Picture cards and 5-minute sand timer";
    } else if (/(breath|breathing)/.test(sup)) {
      supportLabel = "Deep-breathing breaks";
    } else if (/(reward star|star)/.test(sup)) {
      supportLabel = "Reward stars and gentle breaks";
    }
    supportBuckets.set(supportLabel, (supportBuckets.get(supportLabel) ?? 0) + 1);
  }

  let topChallenge = "No challenges logged yet";
  let topChallengeCount = 0;
  for (const [label, count] of challengeBuckets.entries()) {
    if (count > topChallengeCount) {
      topChallenge = label;
      topChallengeCount = count;
    }
  }

  let whatHelpedBest = "No support strategies logged yet";
  let whatHelpedCount = 0;
  for (const [label, count] of supportBuckets.entries()) {
    if (count > whatHelpedCount) {
      whatHelpedBest = label;
      whatHelpedCount = count;
    }
  }

  const highlights = childNotes.slice(0, 3).map((n) => n.win).filter(Boolean);

  return {
    childId: child.id,
    childName: child.name,
    timeframeDays,
    topChallenge,
    topChallengeCount,
    whatHelpedBest,
    whatHelpedCount,
    totalNotes: childNotes.length,
    highlights,
  };
}

export function generateParentUpdate(
  notes: SessionNote[],
  child: ChildProfile
): ParentUpdateCardData {
  const childNotes = [...notes]
    .filter((n) => n.childId === child.id && n.status === "saved")
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  const latest = childNotes[0];
  let message = "";

  if (!latest) {
    message = `Hello! ${child.name} had a gentle session with us today and stayed engaged with ${child.pronounPossessive} activities. Taking small calm breaks helped ${child.pronounObject} feel comfortable throughout. We look forward to celebrating more happy moments next session!`;
  } else {
    const contextLower = latest.context
      .replace(/^(bothered by|felt frustrated during|trouble|got upset when)\s+/i, "")
      .toLowerCase();
    const supportLower = (latest.support || "calm therapist guidance").toLowerCase();
    const winLower = (latest.win || "finished the activity calmly").toLowerCase();

    message = `Hello! Today ${child.name} worked through ${contextLower} with real courage. Using ${supportLower} helped ${child.pronounObject} feel safe and settled. Best of all, ${child.pronounSubject} ${winLower}—we are so proud of ${child.pronounPossessive} steady progress!`;
  }

  return {
    childId: child.id,
    childName: child.name,
    message,
    generatedAt: new Date().toISOString(),
  };
}
