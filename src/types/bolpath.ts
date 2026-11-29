export type ChildId = "aarav" | "diya" | "kabir";

export interface ChildProfile {
  id: ChildId;
  name: string;
  age: number;
  focusArea: string;
  pronounSubject: "he" | "she";
  pronounObject: "him" | "her";
  pronounPossessive: "his" | "her";
  aliases: string[];
}

export interface SessionNote {
  id: string;
  childId: ChildId;
  childName: string;
  context: string;
  support: string;
  win: string;
  antecedent?: string;
  behavior?: string;
  consequence?: string;
  createdAt: string;
  status: "draft" | "saved";
}

export type EditableNoteField = "childName" | "context" | "support" | "win";
export type EditableAbcField = "antecedent" | "behavior" | "consequence";

export interface DraftNoteState {
  id: string;
  childId: ChildId | null;
  childName: string;
  context: string;
  support: string;
  win: string;
  antecedent?: string;
  behavior?: string;
  consequence?: string;
  status: "draft" | "saved";
  missingFields: Array<"childName" | "support">;
  highlightedField?: EditableNoteField;
  editingExistingId?: string;
}

export interface ProgressSummaryCardData {
  childId: ChildId;
  childName: string;
  timeframeDays: number;
  topChallenge: string;
  topChallengeCount: number;
  whatHelpedBest: string;
  whatHelpedCount: number;
  totalNotes: number;
  highlights: string[];
}

export interface ParentUpdateCardData {
  childId: ChildId;
  childName: string;
  message: string;
  generatedAt: string;
}

export type ActiveStageCard =
  | { kind: "draft"; data: DraftNoteState }
  | { kind: "summary"; data: ProgressSummaryCardData }
  | { kind: "parent_update"; data: ParentUpdateCardData }
  | null;

export type VoiceStatus =
  | "idle"
  | "listening"
  | "thinking"
  | "confirming"
  | "needs_clarification"
  | "noise_alert";

export type AppMode = "live" | "offline";

export interface DraftSessionNoteArgs {
  childName: string;
  context: string;
  support: string;
  win: string;
}

export interface ConfirmOrEditNoteArgs {
  action: "CONFIRM" | "EDIT" | "UNDO";
  field?: EditableNoteField;
  newValue?: string;
}

export interface ShowProgressSummaryArgs {
  childName: string;
  timeframeDays: number;
}

export interface CreateParentUpdateArgs {
  childName: string;
}
