"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Cloud,
  CloudOff,
  History,
  Loader2,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { ExercisePicker } from "@/components/ExercisePicker";
import { HistoryView } from "@/components/HistoryView";
import { RestTimer } from "@/components/RestTimer";
import { SetLogger } from "@/components/SetLogger";
import { useRestTimer } from "@/lib/hooks/useRestTimer";
import {
  fetchRemoteGymSnapshot,
  syncPendingOperations,
} from "@/lib/services/workoutService";
import {
  createId,
  getCacheSnapshot,
  getLocalDateString,
  getServerCacheSnapshot,
  normalizeExerciseName,
  setCacheSnapshot,
  subscribeCache,
} from "@/lib/storage/localWorkoutCache";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  Exercise,
  LocalGymCache,
  PendingOperation,
  SyncState,
  Workout,
  WorkoutSet,
} from "@/lib/types";
import { primeRestAudio } from "@/lib/utils/restAlert";

type ActiveTab = "train" | "history";

const emptySubscribe = () => () => {};

function applyIdRemaps(
  cache: LocalGymCache,
  exerciseRemaps: Record<string, string>,
  workoutRemaps: Record<string, string>
): LocalGymCache {
  const hasExerciseRemap = Object.keys(exerciseRemaps).length > 0;
  const hasWorkoutRemap = Object.keys(workoutRemaps).length > 0;
  if (!hasExerciseRemap && !hasWorkoutRemap) return cache;

  const remappedExercises = cache.exercises.map((ex) =>
    exerciseRemaps[ex.id] ? { ...ex, id: exerciseRemaps[ex.id] } : ex
  );
  const uniqueExercisesMap = new Map<string, Exercise>();
  for (const ex of remappedExercises) {
    uniqueExercisesMap.set(ex.id, ex);
  }

  const remappedWorkouts = cache.workouts.map((w) =>
    workoutRemaps[w.id] ? { ...w, id: workoutRemaps[w.id] } : w
  );
  const uniqueWorkoutsMap = new Map<string, Workout>();
  for (const w of remappedWorkouts) {
    uniqueWorkoutsMap.set(w.id, w);
  }

  const remappedSets = cache.sets.map((s) => ({
    ...s,
    exercise_id: exerciseRemaps[s.exercise_id] ?? s.exercise_id,
    workout_id: workoutRemaps[s.workout_id] ?? s.workout_id,
  }));

  const remappedLastInputs = { ...cache.lastInputsByExercise };
  for (const [oldId, newId] of Object.entries(exerciseRemaps)) {
    if (remappedLastInputs[oldId]) {
      remappedLastInputs[newId] = remappedLastInputs[oldId];
      delete remappedLastInputs[oldId];
    }
  }

  return {
    ...cache,
    exercises: Array.from(uniqueExercisesMap.values()),
    workouts: Array.from(uniqueWorkoutsMap.values()),
    sets: remappedSets,
    selectedExerciseId:
      cache.selectedExerciseId && exerciseRemaps[cache.selectedExerciseId]
        ? exerciseRemaps[cache.selectedExerciseId]
        : cache.selectedExerciseId,
    lastInputsByExercise: remappedLastInputs,
  };
}

export function GymTrackerApp() {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const cache = useSyncExternalStore(
    subscribeCache,
    getCacheSnapshot,
    getServerCacheSnapshot
  );

  const todayDate = isHydrated ? getLocalDateString() : "";

  const [activeTab, setActiveTab] = useState<ActiveTab>("train");
  const [syncState, setSyncState] = useState<SyncState>("local-only");
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);

  const timer = useRestTimer(cache.restDurationSeconds);
  const syncInFlightRef = useRef(false);

  const runCloudSync = useCallback(async () => {
    if (syncInFlightRef.current) return;

    if (!isSupabaseConfigured()) {
      setSyncState("local-only");
      setSyncErrorMsg(null);
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const current = getCacheSnapshot();
      setSyncState(current.pendingOps.length > 0 ? "offline-pending" : "error");
      setSyncErrorMsg("Sin conexión a internet");
      return;
    }

    syncInFlightRef.current = true;
    setSyncState("syncing");
    setSyncErrorMsg(null);

    try {
      const pendingBefore = getCacheSnapshot().pendingOps;
      const syncResult = await syncPendingOperations(pendingBefore);
      const snapshot = await fetchRemoteGymSnapshot();

      const updatedCache = setCacheSnapshot((latest) => {
        let workingCache = applyIdRemaps(
          latest,
          syncResult.exerciseIdRemaps,
          syncResult.workoutIdRemaps
        );

        const processedCount =
          pendingBefore.length - syncResult.remainingOps.length;
        const newlyAddedOps = latest.pendingOps.slice(pendingBefore.length);
        const nextPendingOps = [...syncResult.remainingOps, ...newlyAddedOps];

        if (snapshot && nextPendingOps.length === 0) {
          const mergedExercisesMap = new Map<string, Exercise>();
          for (const remoteEx of snapshot.exercises) {
            mergedExercisesMap.set(
              normalizeExerciseName(remoteEx.name),
              remoteEx
            );
          }
          for (const localEx of workingCache.exercises) {
            const key = normalizeExerciseName(localEx.name);
            if (!mergedExercisesMap.has(key)) {
              mergedExercisesMap.set(key, localEx);
            }
          }

          const currentSelected = workingCache.exercises.find(
            (e) => e.id === workingCache.selectedExerciseId
          );
          const remappedSelected = currentSelected
            ? mergedExercisesMap.get(
                normalizeExerciseName(currentSelected.name)
              )?.id ?? workingCache.selectedExerciseId
            : Array.from(mergedExercisesMap.values())[0]?.id ?? null;

          workingCache = {
            ...workingCache,
            exercises: Array.from(mergedExercisesMap.values()),
            workouts: snapshot.workouts,
            sets: snapshot.sets,
            pendingOps: nextPendingOps,
            selectedExerciseId: remappedSelected,
            lastSyncedAt: new Date().toISOString(),
          };
        } else {
          workingCache = {
            ...workingCache,
            pendingOps: nextPendingOps,
            lastSyncedAt:
              processedCount > 0
                ? new Date().toISOString()
                : workingCache.lastSyncedAt,
          };
        }

        return workingCache;
      });

      if (updatedCache.pendingOps.length > 0) {
        setSyncState("offline-pending");
      } else {
        setSyncState("synced");
      }
    } catch (err) {
      const current = getCacheSnapshot();
      setSyncState(current.pendingOps.length > 0 ? "offline-pending" : "error");
      setSyncErrorMsg(
        err instanceof Error ? err.message : "No se pudo conectar con Supabase"
      );
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  // Sincronización inicial al montar en cliente y al recuperar internet
  useEffect(() => {
    if (!isHydrated) return;

    const kickoff = window.setTimeout(() => {
      void runCloudSync();
    }, 0);

    const handleOnline = () => {
      void runCloudSync();
    };
    window.addEventListener("online", handleOnline);

    return () => {
      window.clearTimeout(kickoff);
      window.removeEventListener("online", handleOnline);
    };
  }, [isHydrated, runCloudSync]);

  const todayWorkout = useMemo(() => {
    if (!todayDate) return null;
    return cache.workouts.find((w) => w.workout_date === todayDate) ?? null;
  }, [cache.workouts, todayDate]);

  const todaySets = useMemo(() => {
    if (!todayWorkout) return [];
    return cache.sets
      .filter((s) => s.workout_id === todayWorkout.id)
      .sort((a, b) => a.performed_at.localeCompare(b.performed_at));
  }, [cache.sets, todayWorkout]);

  const todaySetCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of todaySets) {
      counts[s.exercise_id] = (counts[s.exercise_id] ?? 0) + 1;
    }
    return counts;
  }, [todaySets]);

  const selectedExercise = useMemo(
    () =>
      cache.exercises.find((ex) => ex.id === cache.selectedExerciseId) ?? null,
    [cache.exercises, cache.selectedExerciseId]
  );

  const setsForSelectedExercise = useMemo(() => {
    if (!selectedExercise) return [];
    return todaySets
      .filter((s) => s.exercise_id === selectedExercise.id)
      .sort((a, b) => a.set_number - b.set_number);
  }, [todaySets, selectedExercise]);

  const todayExercisesSummary = useMemo(() => {
    const map = new Map<
      string,
      { exercise: Exercise; setCount: number; totalReps: number }
    >();

    for (const setItem of todaySets) {
      const ex = cache.exercises.find((e) => e.id === setItem.exercise_id);
      if (!ex) continue;
      const existing = map.get(ex.id);
      if (existing) {
        existing.setCount += 1;
        existing.totalReps += setItem.reps;
      } else {
        map.set(ex.id, {
          exercise: ex,
          setCount: 1,
          totalReps: setItem.reps,
        });
      }
    }

    return Array.from(map.values());
  }, [todaySets, cache.exercises]);

  const handleSelectExercise = (exerciseId: string) => {
    setCacheSnapshot((prev) => ({
      ...prev,
      selectedExerciseId: exerciseId,
    }));
  };

  const handleCreateOrSelectExercise = (rawName: string) => {
    const cleanName = rawName.trim().replace(/\s+/g, " ");
    if (!cleanName) return;

    const normalized = normalizeExerciseName(cleanName);
    const existing = getCacheSnapshot().exercises.find(
      (ex) => normalizeExerciseName(ex.name) === normalized
    );

    if (existing) {
      setCacheSnapshot((prev) => ({
        ...prev,
        selectedExerciseId: existing.id,
      }));
      return;
    }

    const newExercise: Exercise = {
      id: createId(),
      name: cleanName,
      created_at: new Date().toISOString(),
    };

    const op: PendingOperation = {
      id: createId(),
      type: "upsert_exercise",
      payload: newExercise,
      createdAt: new Date().toISOString(),
    };

    setCacheSnapshot((prev) => ({
      ...prev,
      exercises: [newExercise, ...prev.exercises],
      selectedExerciseId: newExercise.id,
      pendingOps: [...prev.pendingOps, op],
    }));

    void runCloudSync();
  };

  const handleAddSet = (reps: number, weightKg: number | null) => {
    if (!selectedExercise) return;
    primeRestAudio();

    const activeDate = todayDate || getLocalDateString();
    const nowIso = new Date().toISOString();

    const snapshot = getCacheSnapshot();
    const existingWorkout = snapshot.workouts.find(
      (w) => w.workout_date === activeDate
    );

    const workout: Workout = existingWorkout ?? {
      id: createId(),
      workout_date: activeDate,
      notes: null,
      created_at: nowIso,
    };

    const currentSetsForEx = snapshot.sets.filter(
      (s) =>
        s.workout_id === workout.id && s.exercise_id === selectedExercise.id
    );
    const nextSetNumber =
      currentSetsForEx.reduce((max, s) => Math.max(max, s.set_number), 0) + 1;

    const newSet: WorkoutSet = {
      id: createId(),
      workout_id: workout.id,
      exercise_id: selectedExercise.id,
      set_number: nextSetNumber,
      reps,
      weight_kg: weightKg,
      rest_seconds: snapshot.restDurationSeconds,
      performed_at: nowIso,
    };

    const opsToQueue: PendingOperation[] = [
      {
        id: createId(),
        type: "upsert_exercise",
        payload: selectedExercise,
        createdAt: nowIso,
      },
      {
        id: createId(),
        type: "upsert_workout",
        payload: workout,
        createdAt: nowIso,
      },
      {
        id: createId(),
        type: "insert_set",
        payload: newSet,
        createdAt: nowIso,
      },
    ];

    setCacheSnapshot((prev) => ({
      ...prev,
      workouts: existingWorkout ? prev.workouts : [workout, ...prev.workouts],
      sets: [...prev.sets, newSet],
      pendingOps: [...prev.pendingOps, ...opsToQueue],
      lastInputsByExercise: {
        ...prev.lastInputsByExercise,
        [selectedExercise.id]: {
          reps,
          weightKg: weightKg !== null ? String(weightKg) : "",
        },
      },
    }));

    if (snapshot.autoStartTimer) {
      timer.startTimer(snapshot.restDurationSeconds);
    }

    void runCloudSync();
  };

  const handleDeleteSet = (setId: string) => {
    const op: PendingOperation = {
      id: createId(),
      type: "delete_set",
      payload: { id: setId },
      createdAt: new Date().toISOString(),
    };

    setCacheSnapshot((prev) => ({
      ...prev,
      sets: prev.sets.filter((s) => s.id !== setId),
      pendingOps: [...prev.pendingOps, op],
    }));

    void runCloudSync();
  };

  const renderSyncBadge = () => {
    if (!isHydrated) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-400">
          Local
        </span>
      );
    }

    if (syncState === "local-only") {
      return (
        <span
          title="Agrega NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY para sincronizar en la nube"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-300"
        >
          <CloudOff className="h-3.5 w-3.5 text-zinc-400" />
          Solo local
        </span>
      );
    }

    if (syncState === "syncing") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Guardando...
        </span>
      );
    }

    if (syncState === "offline-pending" || syncState === "error") {
      const pendingCount = cache.pendingOps.length;
      return (
        <button
          type="button"
          onClick={() => void runCloudSync()}
          title={syncErrorMsg ?? "Toca para reintentar sincronización"}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 transition active:scale-95"
        >
          <WifiOff className="h-3.5 w-3.5" />
          {pendingCount > 0 ? `${pendingCount} pendientes` : "Reintentar"}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void runCloudSync()}
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 transition active:scale-95"
      >
        <Cloud className="h-3.5 w-3.5" />
        Sincronizado
      </button>
    );
  };

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800/90 bg-zinc-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-zinc-50">
              GymSeries
            </h1>
            <p className="text-xs text-zinc-400">
              {todayDate ? `Hoy · ${todayDate}` : "Entrenamiento en vivo"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {renderSyncBadge()}
            {isHydrated && isSupabaseConfigured() && syncState !== "syncing" && (
              <button
                type="button"
                onClick={() => void runCloudSync()}
                aria-label="Sincronizar ahora"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:text-zinc-200 active:scale-95"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Navegación simple de dos pestañas */}
        <div className="mx-auto grid max-w-lg grid-cols-2 gap-2 px-4 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("train")}
            className={`min-h-[42px] rounded-xl text-sm font-bold transition active:scale-[0.98] ${
              activeTab === "train"
                ? "bg-zinc-100 text-zinc-950"
                : "bg-zinc-900 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Entrenar ({todaySets.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition active:scale-[0.98] ${
              activeTab === "history"
                ? "bg-zinc-100 text-zinc-950"
                : "bg-zinc-900 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <History className="h-4 w-4" />
            Historial
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 py-4 pb-10">
        {activeTab === "train" ? (
          <>
            <RestTimer
              presetSeconds={cache.restDurationSeconds}
              onPresetChange={(seconds) =>
                setCacheSnapshot((prev) => ({
                  ...prev,
                  restDurationSeconds: seconds,
                }))
              }
              autoStart={cache.autoStartTimer}
              onAutoStartChange={(enabled) =>
                setCacheSnapshot((prev) => ({
                  ...prev,
                  autoStartTimer: enabled,
                }))
              }
              timer={timer}
            />

            <ExercisePicker
              exercises={cache.exercises}
              selectedExerciseId={cache.selectedExerciseId}
              todaySetCounts={todaySetCounts}
              onSelectExercise={handleSelectExercise}
              onCreateOrSelectExercise={handleCreateOrSelectExercise}
            />

            <SetLogger
              key={selectedExercise?.id ?? "none"}
              exercise={selectedExercise}
              setsForExercise={setsForSelectedExercise}
              lastInput={
                selectedExercise
                  ? cache.lastInputsByExercise[selectedExercise.id]
                  : undefined
              }
              todayExercisesSummary={todayExercisesSummary}
              onAddSet={handleAddSet}
              onDeleteSet={handleDeleteSet}
              onSelectExercise={handleSelectExercise}
            />
          </>
        ) : (
          <HistoryView
            workouts={cache.workouts}
            sets={cache.sets}
            exercises={cache.exercises}
            todayDate={todayDate}
            onRefresh={() => void runCloudSync()}
            isSyncing={syncState === "syncing"}
          />
        )}
      </main>
    </div>
  );
}
