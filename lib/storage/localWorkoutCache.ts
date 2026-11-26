import type { Exercise, LocalGymCache } from "@/lib/types";

const STORAGE_KEY = "gym-tracker-cache-v1";

export const DEFAULT_EXERCISES: Exercise[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Press de banca",
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Sentadillas",
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Peso muerto",
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "Dominadas",
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    name: "Press militar",
    created_at: "2026-01-01T00:00:00.000Z",
  },
];

export function getEmptyCache(): LocalGymCache {
  return {
    exercises: DEFAULT_EXERCISES,
    workouts: [],
    sets: [],
    pendingOps: [],
    selectedExerciseId: DEFAULT_EXERCISES[0].id,
    restDurationSeconds: 90,
    autoStartTimer: true,
    lastInputsByExercise: {},
    lastSyncedAt: null,
  };
}

const SERVER_SNAPSHOT: LocalGymCache = getEmptyCache();
let clientSnapshot: LocalGymCache | null = null;
const listeners = new Set<() => void>();

export function loadLocalCache(): LocalGymCache {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getEmptyCache();
    }
    const parsed = JSON.parse(raw) as Partial<LocalGymCache>;
    const exercises =
      Array.isArray(parsed.exercises) && parsed.exercises.length > 0
        ? parsed.exercises
        : DEFAULT_EXERCISES;

    return {
      exercises,
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
      sets: Array.isArray(parsed.sets) ? parsed.sets : [],
      pendingOps: Array.isArray(parsed.pendingOps) ? parsed.pendingOps : [],
      selectedExerciseId:
        typeof parsed.selectedExerciseId === "string"
          ? parsed.selectedExerciseId
          : exercises[0]?.id ?? null,
      restDurationSeconds:
        typeof parsed.restDurationSeconds === "number" && parsed.restDurationSeconds > 0
          ? parsed.restDurationSeconds
          : 90,
      autoStartTimer:
        typeof parsed.autoStartTimer === "boolean" ? parsed.autoStartTimer : true,
      lastInputsByExercise:
        parsed.lastInputsByExercise && typeof parsed.lastInputsByExercise === "object"
          ? parsed.lastInputsByExercise
          : {},
      lastSyncedAt: typeof parsed.lastSyncedAt === "string" ? parsed.lastSyncedAt : null,
    };
  } catch {
    return getEmptyCache();
  }
}

export function saveLocalCache(cache: LocalGymCache): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignorar errores de cuota llena en modo privado
  }
}

export function getCacheSnapshot(): LocalGymCache {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }
  if (!clientSnapshot) {
    clientSnapshot = loadLocalCache();
  }
  return clientSnapshot;
}

export function getServerCacheSnapshot(): LocalGymCache {
  return SERVER_SNAPSHOT;
}

export function subscribeCache(listener: () => void): () => void {
  listeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      clientSnapshot = loadLocalCache();
      listeners.forEach((cb) => cb());
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function setCacheSnapshot(
  updater: (prev: LocalGymCache) => LocalGymCache
): LocalGymCache {
  const prev = getCacheSnapshot();
  const next = updater(prev);
  clientSnapshot = next;
  saveLocalCache(next);
  listeners.forEach((cb) => cb());
  return next;
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const val = char === "x" ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}

export function normalizeExerciseName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}
