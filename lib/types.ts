export interface Exercise {
  id: string;
  name: string;
  created_at: string;
}

export interface Workout {
  id: string;
  workout_date: string; // YYYY-MM-DD (fecha local)
  notes?: string | null;
  created_at: string;
}

export interface WorkoutSet {
  id: string;
  workout_id: string;
  exercise_id: string;
  set_number: number;
  reps: number;
  weight_kg: number | null;
  rest_seconds: number | null;
  performed_at: string;
}

export interface WorkoutSetWithExercise extends WorkoutSet {
  exercise_name: string;
}

export interface WorkoutSession {
  workout: Workout;
  sets: WorkoutSet[];
}

export type PendingOperation =
  | {
      id: string;
      type: "upsert_exercise";
      payload: Exercise;
      createdAt: string;
    }
  | {
      id: string;
      type: "upsert_workout";
      payload: Workout;
      createdAt: string;
    }
  | {
      id: string;
      type: "insert_set";
      payload: WorkoutSet;
      createdAt: string;
    }
  | {
      id: string;
      type: "delete_set";
      payload: { id: string };
      createdAt: string;
    };

export type SyncState = "local-only" | "syncing" | "synced" | "offline-pending" | "error";

export interface ExerciseLastInput {
  reps: number;
  weightKg: string;
}

export interface LocalGymCache {
  exercises: Exercise[];
  workouts: Workout[];
  sets: WorkoutSet[];
  pendingOps: PendingOperation[];
  selectedExerciseId: string | null;
  restDurationSeconds: number;
  autoStartTimer: boolean;
  lastInputsByExercise: Record<string, ExerciseLastInput>;
  lastSyncedAt: string | null;
}
