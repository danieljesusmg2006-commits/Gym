"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { primeRestAudio, triggerRestFinishedAlert } from "@/lib/utils/restAlert";

type TimerMode = "idle" | "running" | "paused" | "finished";

interface TimerState {
  mode: TimerMode;
  totalSeconds: number;
  remainingSeconds: number;
}

export interface RestTimerControls {
  mode: TimerMode;
  totalSeconds: number;
  remainingSeconds: number;
  startTimer: (seconds: number) => void;
  toggleRun: () => void;
  adjustSeconds: (delta: number) => void;
  resetTimer: () => void;
}

export function useRestTimer(presetSeconds: number): RestTimerControls {
  const [state, setState] = useState<TimerState>({
    mode: "idle",
    totalSeconds: presetSeconds,
    remainingSeconds: presetSeconds,
  });

  const endAtMsRef = useRef<number | null>(null);

  useEffect(() => {
    if (state.mode !== "running") return;

    const interval = window.setInterval(() => {
      if (endAtMsRef.current === null) return;
      const diffMs = endAtMsRef.current - Date.now();

      if (diffMs <= 0) {
        endAtMsRef.current = null;
        setState((prev) => ({
          ...prev,
          mode: "finished",
          remainingSeconds: 0,
        }));
        triggerRestFinishedAlert();
      } else {
        const nextRemaining = Math.ceil(diffMs / 1000);
        setState((prev) =>
          prev.remainingSeconds === nextRemaining
            ? prev
            : { ...prev, remainingSeconds: nextRemaining }
        );
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [state.mode]);

  const startTimer = useCallback((seconds: number) => {
    primeRestAudio();
    const safe = Math.max(5, seconds);
    endAtMsRef.current = Date.now() + safe * 1000;
    setState({
      mode: "running",
      totalSeconds: safe,
      remainingSeconds: safe,
    });
  }, []);

  const toggleRun = useCallback(() => {
    primeRestAudio();
    if (state.mode === "running") {
      const left =
        endAtMsRef.current !== null
          ? Math.max(1, Math.ceil((endAtMsRef.current - Date.now()) / 1000))
          : state.remainingSeconds;
      endAtMsRef.current = null;
      setState((prev) => ({
        ...prev,
        mode: "paused",
        remainingSeconds: left,
      }));
      return;
    }

    const base =
      state.mode === "paused" && state.remainingSeconds > 0
        ? state.remainingSeconds
        : presetSeconds;
    const total =
      state.mode === "paused" && state.remainingSeconds > 0
        ? state.totalSeconds
        : presetSeconds;

    endAtMsRef.current = Date.now() + base * 1000;
    setState({
      mode: "running",
      totalSeconds: total,
      remainingSeconds: base,
    });
  }, [state.mode, state.remainingSeconds, state.totalSeconds, presetSeconds]);

  const adjustSeconds = useCallback(
    (delta: number) => {
      primeRestAudio();
      if (state.mode === "running" && endAtMsRef.current !== null) {
        const currentLeft = Math.max(
          0,
          Math.ceil((endAtMsRef.current - Date.now()) / 1000)
        );
        const next = Math.max(0, currentLeft + delta);

        if (next === 0) {
          endAtMsRef.current = null;
          setState((prev) => ({
            ...prev,
            mode: "finished",
            remainingSeconds: 0,
          }));
          triggerRestFinishedAlert();
        } else {
          endAtMsRef.current = Date.now() + next * 1000;
          setState((prev) => ({
            ...prev,
            totalSeconds: Math.max(prev.totalSeconds, next),
            remainingSeconds: next,
          }));
        }
        return;
      }

      const current = state.mode === "idle" ? presetSeconds : state.remainingSeconds;
      const next = Math.max(5, current + delta);
      setState((prev) => ({
        mode: "paused",
        totalSeconds: Math.max(
          state.mode === "idle" ? presetSeconds : prev.totalSeconds,
          next
        ),
        remainingSeconds: next,
      }));
    },
    [state.mode, state.remainingSeconds, presetSeconds]
  );

  const resetTimer = useCallback(() => {
    endAtMsRef.current = null;
    setState({
      mode: "idle",
      totalSeconds: presetSeconds,
      remainingSeconds: presetSeconds,
    });
  }, [presetSeconds]);

  const totalSeconds =
    state.mode === "idle" ? presetSeconds : state.totalSeconds;
  const remainingSeconds =
    state.mode === "idle" ? presetSeconds : state.remainingSeconds;

  return {
    mode: state.mode,
    totalSeconds,
    remainingSeconds,
    startTimer,
    toggleRun,
    adjustSeconds,
    resetTimer,
  };
}
