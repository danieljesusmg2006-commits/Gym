"use client";

import { Bell, Pause, Play, RotateCcw, Timer, Volume2 } from "lucide-react";
import type { RestTimerControls } from "@/lib/hooks/useRestTimer";

const PRESETS = [
  { label: "60s", seconds: 60 },
  { label: "90s", seconds: 90 },
  { label: "2m", seconds: 120 },
  { label: "3m", seconds: 180 },
];

interface RestTimerProps {
  presetSeconds: number;
  onPresetChange: (seconds: number) => void;
  autoStart: boolean;
  onAutoStartChange: (enabled: boolean) => void;
  timer: RestTimerControls;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function RestTimer({
  presetSeconds,
  onPresetChange,
  autoStart,
  onAutoStartChange,
  timer,
}: RestTimerProps) {
  const isRunning = timer.mode === "running";
  const justFinished = timer.mode === "finished";
  const isPaused = timer.mode === "paused";

  const progressPct =
    timer.totalSeconds > 0
      ? Math.min(100, Math.max(0, (timer.remainingSeconds / timer.totalSeconds) * 100))
      : 0;

  return (
    <section
      aria-label="Temporizador de descanso"
      className={`rounded-2xl border p-4 transition-colors ${
        justFinished
          ? "border-emerald-400 bg-emerald-950/50 shadow-[0_0_24px_rgba(16,185,129,0.28)]"
          : isRunning
            ? "border-sky-500/60 bg-zinc-900"
            : "border-zinc-800 bg-zinc-900/90"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {justFinished ? (
            <Bell className="h-5 w-5 animate-bounce text-emerald-400" />
          ) : (
            <Timer
              className={`h-5 w-5 ${isRunning ? "text-sky-400" : "text-zinc-400"}`}
            />
          )}
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Descanso
          </span>
        </div>

        <button
          type="button"
          onClick={() => onAutoStartChange(!autoStart)}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition active:scale-95 ${
            autoStart
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-zinc-700 bg-zinc-800 text-zinc-400"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              autoStart ? "bg-emerald-400" : "bg-zinc-500"
            }`}
          />
          Auto al guardar
        </button>
      </div>

      {justFinished && (
        <button
          type="button"
          onClick={timer.resetTimer}
          className="mt-3 flex w-full items-center justify-between rounded-xl bg-emerald-500 px-3.5 py-2.5 text-sm font-bold text-zinc-950"
        >
          <span className="flex items-center gap-2">
            <Volume2 className="h-4 w-4" />
            ¡Descanso listo! Toca para cerrar
          </span>
          <span className="text-xs uppercase opacity-80">OK</span>
        </button>
      )}

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="font-mono text-5xl font-bold tracking-tight tabular-nums text-zinc-50">
          {formatClock(timer.remainingSeconds)}
        </div>

        <div className="flex items-center gap-1.5">
          {PRESETS.map((preset) => {
            const active = presetSeconds === preset.seconds;
            return (
              <button
                key={preset.seconds}
                type="button"
                onClick={() => {
                  onPresetChange(preset.seconds);
                  timer.startTimer(preset.seconds);
                }}
                className={`min-h-[40px] rounded-xl px-2.5 text-xs font-semibold transition active:scale-95 ${
                  active
                    ? "bg-sky-500 text-zinc-950"
                    : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className={`h-full transition-all duration-200 ${
            justFinished
              ? "bg-emerald-400"
              : isRunning
                ? "bg-sky-400"
                : "bg-zinc-600"
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => timer.adjustSeconds(-15)}
          className="flex min-h-[46px] items-center justify-center rounded-xl bg-zinc-800 text-sm font-semibold text-zinc-200 transition active:scale-95 hover:bg-zinc-700"
        >
          -15s
        </button>

        <button
          type="button"
          onClick={timer.toggleRun}
          className={`col-span-2 flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition active:scale-95 ${
            isRunning
              ? "bg-amber-500 text-zinc-950 hover:bg-amber-400"
              : "bg-sky-500 text-zinc-950 hover:bg-sky-400"
          }`}
        >
          {isRunning ? (
            <>
              <Pause className="h-4 w-4" />
              Pausar
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              {isPaused ? "Reanudar" : "Iniciar"}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => timer.adjustSeconds(15)}
          className="flex min-h-[46px] items-center justify-center rounded-xl bg-zinc-800 text-sm font-semibold text-zinc-200 transition active:scale-95 hover:bg-zinc-700"
        >
          +15s
        </button>
      </div>

      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={timer.resetTimer}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-zinc-400 transition hover:text-zinc-200"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reiniciar a {formatClock(presetSeconds)}
        </button>
      </div>
    </section>
  );
}
