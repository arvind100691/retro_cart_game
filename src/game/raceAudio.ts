export interface RaceAudio {
  unlock: () => Promise<void>;
  updateEngine: (speed: number, accelerating: boolean, enabled: boolean) => void;
  playCountdown: (go: boolean) => void;
  playDrift: () => void;
  playBoost: () => void;
  playFinish: () => void;
  dispose: () => void;
}

export function createRaceAudio(): RaceAudio {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.22;
  master.connect(context.destination);

  const engineGain = context.createGain();
  engineGain.gain.value = 0;
  engineGain.connect(master);
  const engineFilter = context.createBiquadFilter();
  engineFilter.type = "lowpass";
  engineFilter.frequency.value = 520;
  engineFilter.connect(engineGain);

  const engineOscillator = context.createOscillator();
  engineOscillator.type = "sawtooth";
  engineOscillator.frequency.value = 48;
  engineOscillator.connect(engineFilter);
  engineOscillator.start();

  const engineOvertone = context.createOscillator();
  engineOvertone.type = "triangle";
  engineOvertone.frequency.value = 96;
  const overtoneGain = context.createGain();
  overtoneGain.gain.value = 0.28;
  engineOvertone.connect(overtoneGain);
  overtoneGain.connect(engineFilter);
  engineOvertone.start();

  let disposed = false;
  let unlocked = false;
  let engineLevel = 0;
  const activeOscillators = new Set<OscillatorNode>();

  const unlock = async () => {
    if (disposed) return;
    if (context.state !== "running") await context.resume();
    unlocked = true;
  };

  const playTone = (
    frequencies: number[],
    duration: number,
    type: OscillatorType = "triangle",
  ) => {
    if (!unlocked || disposed) return;
    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(master);

    frequencies.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(
        frequency,
        now + index * (duration / frequencies.length),
      );
      oscillator.connect(gain);
      activeOscillators.add(oscillator);
      oscillator.addEventListener(
        "ended",
        () => {
          activeOscillators.delete(oscillator);
          oscillator.disconnect();
        },
        { once: true },
      );
      oscillator.start(now + index * (duration / frequencies.length));
      oscillator.stop(now + duration);
    });

    window.setTimeout(() => gain.disconnect(), duration * 1000 + 100);
  };

  return {
    unlock,
    updateEngine: (speed, accelerating, enabled) => {
      if (!unlocked || disposed) return;
      const now = context.currentTime;
      const targetLevel = enabled ? (accelerating ? 0.085 : 0.035) : 0;
      const targetFrequency = 42 + Math.min(speed, 16) * 11;
      engineLevel = engineLevel * 0.82 + targetLevel * 0.18;
      engineOscillator.frequency.setTargetAtTime(targetFrequency, now, 0.08);
      engineOvertone.frequency.setTargetAtTime(targetFrequency * 2, now, 0.08);
      engineFilter.frequency.setTargetAtTime(
        360 + Math.min(speed, 16) * 75,
        now,
        0.1,
      );
      engineGain.gain.setTargetAtTime(engineLevel, now, 0.06);
    },
    playCountdown: (go) =>
      playTone(go ? [660, 880] : [440], go ? 0.32 : 0.18),
    playDrift: () => playTone([230, 310], 0.12, "sawtooth"),
    playBoost: () => playTone([520, 760, 1040], 0.42, "sawtooth"),
    playFinish: () => playTone([523, 659, 784, 1046], 0.72),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      engineOscillator.stop();
      engineOvertone.stop();
      for (const oscillator of activeOscillators) oscillator.stop();
      activeOscillators.clear();
      void context.close();
    },
  };
}
