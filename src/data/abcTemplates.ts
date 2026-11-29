export interface AbcTemplate {
  id: string;
  title: string;
  category: string;
  context: string;
  support: string;
  win: string;
  antecedent: string;
  behavior: string;
  consequence: string;
}

export const QUICK_ABC_TEMPLATES: AbcTemplate[] = [
  {
    id: "tpl-loud-sound",
    title: "Loud indoor sound",
    category: "Sensory",
    context: "Bothered by loud fan or bell noise during table activity",
    support: "Ear defenders and quiet countdown",
    win: "Settled calmly and returned to task",
    antecedent: "Sudden loud fan or bell sound during table activity",
    behavior: "Covered ears with hands and paused task engagement",
    consequence:
      "Ear defenders provided (sensory reduction) and quiet countdown; child settled and returned to task",
  },
  {
    id: "tpl-task-transition",
    title: "Task transition",
    category: "Routine",
    context: "Difficulty switching from favorite play to table worksheet",
    support: "5-minute sand timer and gentle warning",
    win: "Walked to table calmly on first prompt",
    antecedent: "Transition demand from preferred play to seated worksheet",
    behavior: "Paused play and showed vocal protest at transition cue",
    consequence:
      "5-minute sand timer and countdown provided; child transitioned to table calmly",
  },
  {
    id: "tpl-sharing-play",
    title: "Sharing blocks",
    category: "Social Play",
    context: "Trouble sharing wooden blocks during group play",
    support: "Deep-breathing break and turn-taking cue",
    win: "Handed two blocks to peer calmly",
    antecedent: "Peer request to share wooden blocks during group play",
    behavior: "Pulled blocks closer and withheld items from peer",
    consequence:
      "Therapist-guided deep-breathing break and turn cue provided; child shared two blocks calmly",
  },
  {
    id: "tpl-speech-drill",
    title: "Word practice",
    category: "Speech",
    context: "Felt frustrated during tricky word-pronunciation drill",
    support: "Picture cards and 5-minute sand timer",
    win: "Repeated five target words clearly",
    antecedent: "Multi-syllable word-pronunciation drill demand",
    behavior: "Pushed worksheet aside and paused verbal attempts",
    consequence:
      "Picture cards and visual pacing timer provided; child repeated five target words clearly",
  },
  {
    id: "tpl-movement-break",
    title: "Restless focus",
    category: "Movement",
    context: "Got restless halfway through seated matching activity",
    support: "Short stretch break and reward star",
    win: "Returned to seat and finished matching set",
    antecedent: "Extended seated matching task without movement",
    behavior: "Left chair repeatedly and looked away from materials",
    consequence:
      "Short movement stretch break and reward star provided; child returned and finished task",
  },
];
