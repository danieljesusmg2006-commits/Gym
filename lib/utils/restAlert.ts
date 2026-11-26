let sharedAudioContext: AudioContext | null = null;

/**
 * Desbloquea el AudioContext en navegadores móviles durante la interacción del usuario
 * (ej. al tocar "Agregar serie") para que luego pueda sonar al terminar el descanso.
 */
export function primeRestAudio(): void {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === "suspended") {
      void sharedAudioContext.resume();
    }
  } catch {
    // Ignorar si el navegador bloquea AudioContext
  }
}

/**
 * Reproduce un aviso triple corto por Web Audio API y vibra el teléfono si está soportado.
 */
export function triggerRestFinishedAlert(): void {
  if (typeof window === "undefined") return;

  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate([220, 100, 220, 100, 320]);
    } catch {
      // Ignorar si el navegador no permite vibración
    }
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx();
    }
    const ctx = sharedAudioContext;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const beeps = [0, 0.22, 0.44];

    beeps.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(idx === 2 ? 1046.5 : 880, now + offset);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.28, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  } catch {
    // Ignorar si no es posible reproducir audio
  }
}
