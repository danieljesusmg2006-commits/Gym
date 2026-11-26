"use client";

import { useState } from "react";
import { Check, Dumbbell, Plus } from "lucide-react";
import { normalizeExerciseName } from "@/lib/storage/localWorkoutCache";
import type { Exercise } from "@/lib/types";

interface ExercisePickerProps {
  exercises: Exercise[];
  selectedExerciseId: string | null;
  todaySetCounts: Record<string, number>;
  onSelectExercise: (exerciseId: string) => void;
  onCreateOrSelectExercise: (name: string) => void;
}

export function ExercisePicker({
  exercises,
  selectedExerciseId,
  todaySetCounts,
  onSelectExercise,
  onCreateOrSelectExercise,
}: ExercisePickerProps) {
  const [draftName, setDraftName] = useState("");

  const trimmed = draftName.trim().replace(/\s+/g, " ");
  const normalizedDraft = normalizeExerciseName(trimmed);

  const filteredExercises = normalizedDraft
    ? exercises.filter((ex) =>
        normalizeExerciseName(ex.name).includes(normalizedDraft)
      )
    : exercises;

  const exactMatch = exercises.find(
    (ex) => normalizeExerciseName(ex.name) === normalizedDraft
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    onCreateOrSelectExercise(trimmed);
    setDraftName("");
  };

  return (
    <section
      aria-label="Selección de ejercicio"
      className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <label
          htmlFor="exercise-input"
          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400"
        >
          <Dumbbell className="h-4 w-4 text-emerald-400" />
          Ejercicio actual
        </label>
        <span className="text-xs text-zinc-500">
          {exercises.length} guardados
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          id="exercise-input"
          type="text"
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          placeholder="Buscar o crear (ej. Press inclinado)"
          autoComplete="off"
          className="min-h-[48px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!trimmed}
          className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-zinc-800 px-4 text-sm font-semibold text-zinc-100 transition active:scale-95 enabled:hover:bg-zinc-700 disabled:opacity-40"
        >
          {exactMatch ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" />
              Usar
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 text-emerald-400" />
              Crear
            </>
          )}
        </button>
      </form>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {filteredExercises.map((exercise) => {
          const isSelected = exercise.id === selectedExerciseId;
          const setsToday = todaySetCounts[exercise.id] ?? 0;

          return (
            <button
              key={exercise.id}
              type="button"
              onClick={() => {
                onSelectExercise(exercise.id);
                setDraftName("");
              }}
              className={`flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition active:scale-95 ${
                isSelected
                  ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                  : "border-zinc-700/80 bg-zinc-800/90 text-zinc-200 hover:bg-zinc-700"
              }`}
            >
              <span>{exercise.name}</span>
              {setsToday > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-xs font-bold ${
                    isSelected
                      ? "bg-zinc-950/20 text-zinc-950"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {setsToday}
                </span>
              )}
            </button>
          );
        })}

        {filteredExercises.length === 0 && trimmed && (
          <p className="py-2 text-xs text-zinc-400">
            No existe todavía. Toca <strong className="text-zinc-200">Crear</strong> para agregar &ldquo;{trimmed}&rdquo;.
          </p>
        )}
      </div>
    </section>
  );
}
