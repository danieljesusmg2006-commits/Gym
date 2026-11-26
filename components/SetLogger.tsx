"use client";

import { useState } from "react";
import { CheckCircle2, Minus, Plus, Trash2 } from "lucide-react";
import type { Exercise, ExerciseLastInput, WorkoutSet } from "@/lib/types";

interface SetLoggerProps {
  exercise: Exercise | null;
  setsForExercise: WorkoutSet[];
  lastInput?: ExerciseLastInput;
  todayExercisesSummary: Array<{
    exercise: Exercise;
    setCount: number;
    totalReps: number;
  }>;
  onAddSet: (reps: number, weightKg: number | null) => void;
  onDeleteSet: (setId: string) => void;
  onSelectExercise: (exerciseId: string) => void;
}

export function SetLogger({
  exercise,
  setsForExercise,
  lastInput,
  todayExercisesSummary,
  onAddSet,
  onDeleteSet,
  onSelectExercise,
}: SetLoggerProps) {
  const latestToday = setsForExercise[setsForExercise.length - 1];

  const [repsText, setRepsText] = useState(() => {
    if (latestToday) return String(latestToday.reps);
    if (lastInput) return String(lastInput.reps);
    return "10";
  });

  const [weightText, setWeightText] = useState(() => {
    if (latestToday) {
      return latestToday.weight_kg !== null ? String(latestToday.weight_kg) : "";
    }
    if (lastInput) return lastInput.weightKg;
    return "";
  });

  if (!exercise) {
    return (
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 text-center text-sm text-zinc-400">
        Selecciona o crea un ejercicio arriba para comenzar a registrar series.
      </section>
    );
  }

  const completedCount = setsForExercise.length;
  const nextSetNumber = completedCount + 1;
  const parsedReps = Number.parseInt(repsText, 10);
  const isValidReps = Number.isFinite(parsedReps) && parsedReps > 0;

  const adjustReps = (delta: number) => {
    const current = Number.isFinite(parsedReps) ? parsedReps : 0;
    const next = Math.max(1, current + delta);
    setRepsText(String(next));
  };

  const adjustWeight = (delta: number) => {
    const normalized = weightText.replace(",", ".");
    const current = Number.parseFloat(normalized);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, Math.round((base + delta) * 100) / 100);
    setWeightText(next === 0 ? "" : String(next));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidReps) return;

    const cleanWeight = weightText.trim().replace(",", ".");
    const parsedWeight = cleanWeight === "" ? null : Number.parseFloat(cleanWeight);
    const safeWeight =
      parsedWeight !== null && Number.isFinite(parsedWeight) && parsedWeight >= 0
        ? Math.round(parsedWeight * 100) / 100
        : null;

    onAddSet(parsedReps, safeWeight);
  };

  return (
    <div className="space-y-4">
      <section
        aria-label="Registro rápido de serie"
        className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-zinc-50">
              {exercise.name}
            </h2>
            <p className="mt-0.5 text-sm font-medium text-zinc-400">
              {completedCount > 0 ? (
                <>
                  Llevas{" "}
                  <span className="font-bold text-emerald-400">
                    Serie {completedCount}
                  </span>{" "}
                  completada · Sigue la{" "}
                  <span className="font-semibold text-zinc-200">
                    Serie {nextSetNumber}
                  </span>
                </>
              ) : (
                "Sin series hoy · Empieza con Serie 1"
              )}
            </p>
          </div>

          <div className="flex flex-col items-end rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              Series hoy
            </span>
            <span className="font-mono text-2xl font-extrabold leading-none text-emerald-400">
              {completedCount}
            </span>
          </div>
        </div>

        <form onSubmit={handleAdd} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Repeticiones */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3">
              <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Repeticiones
              </span>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustReps(-1)}
                  aria-label="Restar 1 repetición"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-100 transition active:scale-95 hover:bg-zinc-700"
                >
                  <Minus className="h-5 w-5" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={repsText}
                  onChange={(e) => setRepsText(e.target.value.replace(/[^0-9]/g, ""))}
                  aria-label="Número de repeticiones"
                  className="h-12 w-full rounded-xl border border-zinc-800 bg-zinc-900 text-center font-mono text-2xl font-bold text-zinc-50 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => adjustReps(1)}
                  aria-label="Sumar 1 repetición"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-100 transition active:scale-95 hover:bg-zinc-700"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Peso opcional */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Peso (kg)
                </span>
                <span className="text-[11px] text-zinc-500">Opcional</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustWeight(-2.5)}
                  aria-label="Restar 2.5 kg"
                  className="flex h-12 shrink-0 items-center justify-center rounded-xl bg-zinc-800 px-3 text-xs font-bold text-zinc-100 transition active:scale-95 hover:bg-zinc-700"
                >
                  -2.5
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightText}
                  placeholder="—"
                  onChange={(e) =>
                    setWeightText(e.target.value.replace(/[^0-9.,]/g, ""))
                  }
                  aria-label="Peso en kilogramos"
                  className="h-12 w-full rounded-xl border border-zinc-800 bg-zinc-900 text-center font-mono text-2xl font-bold text-zinc-50 placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => adjustWeight(2.5)}
                  aria-label="Sumar 2.5 kg"
                  className="flex h-12 shrink-0 items-center justify-center rounded-xl bg-zinc-800 px-3 text-xs font-bold text-zinc-100 transition active:scale-95 hover:bg-zinc-700"
                >
                  +2.5
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!isValidReps}
            className="flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-5 text-lg font-extrabold text-zinc-950 shadow-lg shadow-emerald-500/20 transition active:scale-[0.98] enabled:hover:bg-emerald-400 disabled:opacity-40"
          >
            <CheckCircle2 className="h-6 w-6" />
            Agregar serie {nextSetNumber}
          </button>
        </form>
      </section>

      {/* Listado en vivo de series de este ejercicio */}
      <section
        aria-label="Series completadas de hoy"
        className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Series completadas · {exercise.name}
          </h3>
          {setsForExercise.length > 0 && (
            <span className="text-xs font-medium text-zinc-400">
              Total:{" "}
              {setsForExercise.reduce((acc, item) => acc + item.reps, 0)} reps
            </span>
          )}
        </div>

        {setsForExercise.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 py-5 text-center text-sm text-zinc-500">
            Aún no registras series de {exercise.name} hoy.
          </p>
        ) : (
          <ul className="space-y-2">
            {[...setsForExercise].reverse().map((setItem, index) => {
              const isLatest = index === 0;
              return (
                <li
                  key={setItem.id}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-3 ${
                    isLatest
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "border-zinc-800 bg-zinc-950/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex min-w-[72px] items-center justify-center rounded-lg px-2.5 py-1 text-xs font-bold ${
                        isLatest
                          ? "bg-emerald-500 text-zinc-950"
                          : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      Serie {setItem.set_number}
                    </span>

                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-lg font-bold text-zinc-100">
                        {setItem.reps} reps
                      </span>
                      {setItem.weight_kg !== null && (
                        <span className="font-mono text-sm font-medium text-zinc-400">
                          · {setItem.weight_kg} kg
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteSet(setItem.id)}
                    aria-label={`Eliminar Serie ${setItem.set_number}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-red-500/15 hover:text-red-400 active:scale-95"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Resumen rápido de otros ejercicios entrenados hoy */}
      {todayExercisesSummary.length > 0 && (
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4">
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Resumen de hoy
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {todayExercisesSummary.map((item) => {
              const isCurrent = item.exercise.id === exercise.id;
              return (
                <button
                  key={item.exercise.id}
                  type="button"
                  onClick={() => onSelectExercise(item.exercise.id)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                    isCurrent
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "border-zinc-800 bg-zinc-950/60 hover:bg-zinc-800/70"
                  }`}
                >
                  <span className="truncate text-sm font-semibold text-zinc-200">
                    {item.exercise.name}
                  </span>
                  <span className="ml-2 shrink-0 font-mono text-xs text-zinc-400">
                    {item.setCount} {item.setCount === 1 ? "serie" : "series"} ·{" "}
                    {item.totalReps}r
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
