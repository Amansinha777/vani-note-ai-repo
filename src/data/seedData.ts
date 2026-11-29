import type { ChildId, ChildProfile, SessionNote } from "../types/bolpath";

export const STORAGE_KEY = "bolpath_demo_v1";

export const STUDENTS: Record<ChildId, ChildProfile> = {
  aarav: {
    id: "aarav",
    name: "Aarav",
    age: 6,
    focusArea: "Behavior & Sensory",
    pronounSubject: "he",
    pronounObject: "him",
    pronounPossessive: "his",
    aliases: ["aarav", "arav", "aarab", "aurav", "aruv", "aaraf"],
  },
  diya: {
    id: "diya",
    name: "Diya",
    age: 8,
    focusArea: "Speech & Focus",
    pronounSubject: "she",
    pronounObject: "her",
    pronounPossessive: "her",
    aliases: ["diya", "dia", "deeya", "diyah", "dhiya"],
  },
  kabir: {
    id: "kabir",
    name: "Kabir",
    age: 5,
    focusArea: "Play & Motor",
    pronounSubject: "he",
    pronounObject: "him",
    pronounPossessive: "his",
    aliases: ["kabir", "kabeer", "cabir", "kabheer", "kavir"],
  },
};

export const STUDENT_LIST: ChildProfile[] = [
  STUDENTS.aarav,
  STUDENTS.diya,
  STUDENTS.kabir,
];

function daysAgoIso(daysAgo: number, hour: number, minute: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export function createSeedNotes(): SessionNote[] {
  return [
    {
      id: "seed-aarav-1",
      childId: "aarav",
      childName: "Aarav",
      context: "Bothered by loud ceiling fan sound during table puzzle",
      support: "Ear defenders and a reward star",
      win: "Settled quickly and matched all six puzzle pieces",
      createdAt: daysAgoIso(1, 10, 30),
      status: "saved",
    },
    {
      id: "seed-kabir-1",
      childId: "kabir",
      childName: "Kabir",
      context: "Trouble sharing wooden blocks during group table play",
      support: "Deep-breathing break with therapist",
      win: "Shared two blue blocks with his playmate",
      createdAt: daysAgoIso(1, 14, 15),
      status: "saved",
    },
    {
      id: "seed-diya-1",
      childId: "diya",
      childName: "Diya",
      context: "Felt frustrated during tricky word-pronunciation drills",
      support: "Picture cards and a 5-minute sand timer",
      win: "Spoke five target words clearly with a smile",
      createdAt: daysAgoIso(2, 11, 20),
      status: "saved",
    },
    {
      id: "seed-aarav-2",
      childId: "aarav",
      childName: "Aarav",
      context: "Startled by loud school bell before snack transition",
      support: "Ear defenders and a short quiet break",
      win: "Walked calmly to snack table holding teacher's hand",
      createdAt: daysAgoIso(3, 12, 5),
      status: "saved",
    },
    {
      id: "seed-kabir-2",
      childId: "kabir",
      childName: "Kabir",
      context: "Got upset when tall wooden block tower tumbled down",
      support: "Deep-breathing break and gentle countdown",
      win: "Rebuilt the tower calmly taking turns",
      createdAt: daysAgoIso(4, 15, 40),
      status: "saved",
    },
    {
      id: "seed-diya-2",
      childId: "diya",
      childName: "Diya",
      context: "Lost focus halfway through word-pronunciation drills",
      support: "Picture cards and a 5-minute sand timer",
      win: "Finished the full picture word set without rushing",
      createdAt: daysAgoIso(5, 10, 45),
      status: "saved",
    },
    {
      id: "seed-aarav-3",
      childId: "aarav",
      childName: "Aarav",
      context: "Covered ears near loud hallway fan noise",
      support: "Ear defenders and a reward star",
      win: "Used calm gesture to ask for his headphones",
      createdAt: daysAgoIso(6, 11, 10),
      status: "saved",
    },
  ];
}

export function loadDemoNotes(): SessionNote[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedNotes();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seeded = createSeedNotes();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed as SessionNote[];
  } catch {
    return createSeedNotes();
  }
}

export function saveDemoNotes(notes: SessionNote[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDemoNotes(): SessionNote[] {
  const seeded = createSeedNotes();
  saveDemoNotes(seeded);
  return seeded;
}
