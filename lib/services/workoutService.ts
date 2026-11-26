import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { normalizeExerciseName } from "@/lib/storage/localWorkoutCache";
import type {
  Exercise,
  PendingOperation,
  Workout,
  WorkoutSet,
} from "@/lib/types";

export interface RemoteGymSnapshot {
  exercises: Exercise[];
  workouts: Workout[];
  sets: WorkoutSet[];
}

export async function fetchRemoteGymSnapshot(): Promise<RemoteGymSnapshot | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const [exercisesRes, workoutsRes, setsRes] = await Promise.all([
    supabase
      .from("exercises")
      .select("id, name, created_at")
      .order("created_at", { ascending: true }),
    supabase
      .from("workouts")
      .select("id, workout_date, notes, created_at")
      .order("workout_date", { ascending: false })
      .limit(60),
    supabase
      .from("workout_sets")
      .select("id, workout_id, exercise_id, set_number, reps, weight_kg, rest_seconds, performed_at")
      .order("performed_at", { ascending: true })
      .limit(1000),
  ]);

  if (exercisesRes.error) throw exercisesRes.error;
  if (workoutsRes.error) throw workoutsRes.error;
  if (setsRes.error) throw setsRes.error;

  return {
    exercises: (exercisesRes.data ?? []) as Exercise[],
    workouts: (workoutsRes.data ?? []) as Workout[],
    sets: ((setsRes.data ?? []) as WorkoutSet[]).map((item) => ({
      ...item,
      weight_kg: item.weight_kg !== null ? Number(item.weight_kg) : null,
    })),
  };
}

async function ensureExerciseInSupabase(exercise: Exercise): Promise<Exercise> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error("Supabase no configurado");
  }

  const trimmedName = exercise.name.trim().replace(/\s+/g, " ");
  const normalizedTarget = normalizeExerciseName(trimmedName);

  const { data: existingList, error: fetchError } = await supabase
    .from("exercises")
    .select("id, name, created_at");

  if (fetchError) throw fetchError;

  const matched = (existingList as Exercise[] | null)?.find(
    (item) =>
      item.id === exercise.id ||
      normalizeExerciseName(item.name) === normalizedTarget
  );

  if (matched) {
    return matched;
  }

  const { data: inserted, error: insertError } = await supabase
    .from("exercises")
    .insert({
      id: exercise.id,
      name: trimmedName,
      created_at: exercise.created_at,
    })
    .select("id, name, created_at")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      const { data: retryList, error: retryError } = await supabase
        .from("exercises")
        .select("id, name, created_at");
      if (retryError) throw retryError;
      const retryMatch = (retryList as Exercise[] | null)?.find(
        (item) => normalizeExerciseName(item.name) === normalizedTarget
      );
      if (retryMatch) return retryMatch;
    }
    throw insertError;
  }

  return inserted as Exercise;
}

async function ensureWorkoutInSupabase(workout: Workout): Promise<Workout> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error("Supabase no configurado");
  }

  const { data: existing, error: fetchError } = await supabase
    .from("workouts")
    .select("id, workout_date, notes, created_at")
    .eq("workout_date", workout.workout_date)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (existing) return existing as Workout;

  const { data: inserted, error: insertError } = await supabase
    .from("workouts")
    .insert({
      id: workout.id,
      workout_date: workout.workout_date,
      notes: workout.notes ?? null,
      created_at: workout.created_at,
    })
    .select("id, workout_date, notes, created_at")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      const { data: retry, error: retryError } = await supabase
        .from("workouts")
        .select("id, workout_date, notes, created_at")
        .eq("workout_date", workout.workout_date)
        .single();
      if (retryError) throw retryError;
      return retry as Workout;
    }
    throw insertError;
  }

  return inserted as Workout;
}

export interface SyncPendingResult {
  remainingOps: PendingOperation[];
  exerciseIdRemaps: Record<string, string>;
  workoutIdRemaps: Record<string, string>;
}

/**
 * Procesa la cola de operaciones pendientes en orden FIFO.
 * Si un ejercicio o sesión ya existía en Supabase con otro UUID, remapea los IDs
 * de las operaciones siguientes para no romper las llaves foráneas.
 */
export async function syncPendingOperations(
  pendingOps: PendingOperation[]
): Promise<SyncPendingResult> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || pendingOps.length === 0) {
    return {
      remainingOps: pendingOps,
      exerciseIdRemaps: {},
      workoutIdRemaps: {},
    };
  }

  const exerciseIdRemaps: Record<string, string> = {};
  const workoutIdRemaps: Record<string, string> = {};
  const remainingOps: PendingOperation[] = [];

  for (let i = 0; i < pendingOps.length; i += 1) {
    const op = pendingOps[i];
    try {
      if (op.type === "upsert_exercise") {
        const canonical = await ensureExerciseInSupabase(op.payload);
        if (canonical.id !== op.payload.id) {
          exerciseIdRemaps[op.payload.id] = canonical.id;
        }
      } else if (op.type === "upsert_workout") {
        const canonical = await ensureWorkoutInSupabase(op.payload);
        if (canonical.id !== op.payload.id) {
          workoutIdRemaps[op.payload.id] = canonical.id;
        }
      } else if (op.type === "insert_set") {
        const resolvedExerciseId =
          exerciseIdRemaps[op.payload.exercise_id] ?? op.payload.exercise_id;
        const resolvedWorkoutId =
          workoutIdRemaps[op.payload.workout_id] ?? op.payload.workout_id;

        const { error } = await supabase.from("workout_sets").upsert(
          {
            id: op.payload.id,
            workout_id: resolvedWorkoutId,
            exercise_id: resolvedExerciseId,
            set_number: op.payload.set_number,
            reps: op.payload.reps,
            weight_kg: op.payload.weight_kg,
            rest_seconds: op.payload.rest_seconds,
            performed_at: op.payload.performed_at,
          },
          { onConflict: "id" }
        );
        if (error) throw error;
      } else if (op.type === "delete_set") {
        const { error } = await supabase
          .from("workout_sets")
          .delete()
          .eq("id", op.payload.id);
        if (error) throw error;
      }
    } catch {
      // Si falla una operación (ej. sin red), conservamos esta y las siguientes en orden
      remainingOps.push(...pendingOps.slice(i));
      break;
    }
  }

  return {
    remainingOps,
    exerciseIdRemaps,
    workoutIdRemaps,
  };
}
