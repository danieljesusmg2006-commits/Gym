"use client";

import { CalendarDays, Dumbbell, RefreshCw } from "lucide-react";
import type { Exercise, Workout, WorkoutSet } from "@/lib/types";

interface HistoryViewProps {
  workouts: Workout[];
  sets: WorkoutSet[];
  exercises: Exercise[];
  todayDate: string;
  onRefresh: () => void;
  isSyncing: boolean;
}

function formatReadableDate(isoDate: string, todayDate: string): string {
  if (isoDate === todayDate) {
    return "Hoy";
  }

  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  const dateObj = new Date(year, month - 1, day);

  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dateObj);
}

export function HistoryView({
  workouts,
  sets,
  exercises,
  todayDate,
  onRefresh,
  isSyncing,
}: HistoryViewProps) {
  const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex.name]));

  const sortedWorkouts = [...workouts]
    .filter((workout) => sets.some((s) => s.workout_id === workout.id))
    .sort((a, b) => b.workout_date.localeCompare(a.workout_date));

  return (
    <section aria-label="Historial de entrenamientos" className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/90 px-4 py-3">
        <div>
          <h2 className="text-base font-bold text-zinc-100">
            Entrenamientos guardados
          </h2>
          <p className="text-xs text-zinc-400">
            {sortedWorkouts.length}{" "}
            {sortedWorkouts.length === 1 ? "sesión registrada" : "sesiones registradas"}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isSyncing}
          className="flex min-h-[42px] items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 text-xs font-semibold text-zinc-200 transition active:scale-95 enabled:hover:bg-zinc-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      {sortedWorkouts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 p-8 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-zinc-600" />
          <p className="mt-2 text-sm font-medium text-zinc-300">
            Todavía no hay entrenamientos registrados.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Agrega tu primera serie en la pestaña Entrenar para empezar tu historial.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedWorkouts.map((workout) => {
            const workoutSets = sets
              .filter((s) => s.workout_id === workout.id)
              .sort((a, b) => a.performed_at.localeCompare(b.performed_at));

            // Agrupar series por ejercicio respetando el orden de aparición
            const groupedByExercise: Array<{
              exerciseId: string;
              exerciseName: string;
              items: WorkoutSet[];
            }> = [];

            for (const setItem of workoutSets) {
              let group = groupedByExercise.find(
                (g) => g.exerciseId === setItem.exercise_id
              );
              if (!group) {
                group = {
                  exerciseId: setItem.exercise_id,
                  exerciseName:
                    exerciseMap.get(setItem.exercise_id) ?? "Ejercicio",
                  items: [],
                };
                groupedByExercise.push(group);
              }
              group.items.push(setItem);
            }

            return (
              <article
                key={workout.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-emerald-400" />
                    <h3 className="text-sm font-bold capitalize text-zinc-100">
                      {formatReadableDate(workout.workout_date, todayDate)}
                    </h3>
                    <span className="font-mono text-xs text-zinc-500">
                      {workout.workout_date}
                    </span>
                  </div>
                  <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 font-mono text-xs font-semibold text-zinc-300">
                    {workoutSets.length}{" "}
                    {workoutSets.length === 1 ? "serie" : "series"}
                  </span>
                </div>

                <div className="mt-3 space-y-3">
                  {groupedByExercise.map((group) => (
                    <div key={group.exerciseId}>
                      <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-zinc-200">
                        <Dumbbell className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{group.exerciseName}</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {group.items.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-mono text-xs text-zinc-300"
                          >
                            <span className="text-zinc-500">
                              S{item.set_number}:
                            </span>
                            <strong className="text-zinc-100">
                              {item.reps}
                            </strong>
                            {item.weight_kg !== null && (
                              <span className="text-emerald-400">
                                ×{item.weight_kg}kg
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
