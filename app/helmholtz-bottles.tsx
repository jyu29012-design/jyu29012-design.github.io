"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

const bottles = [
  { hz: 50, diameter: 142 },
  { hz: 100, diameter: 90.8 },
  { hz: 150, diameter: 69.8 },
  { hz: 200, diameter: 53.6 },
  { hz: 250, diameter: 50.8 },
];

export function HelmholtzBottles() {
  const context = useRef<AudioContext | null>(null);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const mounted = useRef(true);
  const [playing, setPlaying] = useState<number[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    mounted.current = true;
    const silence = () => { if (document.hidden) { void context.current?.suspend(); setPlaying([]); } };
    document.addEventListener("visibilitychange", silence);
    return () => {
      mounted.current = false;
      timers.current.forEach(clearTimeout);
      void context.current?.close();
      context.current = null;
      document.removeEventListener("visibilitychange", silence);
    };
  }, []);
  const blow = async (hz: number) => {
    if (playing.includes(hz)) return;
    try {
      const audio = context.current ?? new AudioContext();
      context.current = audio;
      await audio.resume();
      if (!mounted.current) return;
      setError(false);
      const now = audio.currentTime;
      const tone = audio.createOscillator();
      const envelope = audio.createGain();
      tone.type = "sine";
      tone.frequency.setValueAtTime(hz, now);
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(0.1, now + 0.14);
      envelope.gain.setTargetAtTime(0.0001, now + 0.55, 0.38);
      tone.connect(envelope).connect(audio.destination);
      tone.start(now); tone.stop(now + 2.2);
      const noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 1.3), audio.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const breath = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const breathGain = audio.createGain();
      breath.buffer = noise;
      filter.type = "bandpass"; filter.frequency.value = hz; filter.Q.value = 5;
      breathGain.gain.setValueAtTime(0, now);
      breathGain.gain.linearRampToValueAtTime(0.06, now + 0.08);
      breathGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      breath.connect(filter).connect(breathGain).connect(audio.destination);
      breath.start(now); breath.stop(now + 1.3);
      tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
      breath.onended = () => { breath.disconnect(); filter.disconnect(); breathGain.disconnect(); };
      setPlaying(previous => [...previous, hz]);
      clearTimeout(timers.current.get(hz));
      timers.current.set(hz, setTimeout(() => { if (mounted.current) setPlaying(previous => previous.filter(value => value !== hz)); }, 2200));
    } catch { if (mounted.current) setError(true); }
  };
  return <section className="helmholtz-interaction" aria-label="Interactive Helmholtz resonators">
    <div className="helmholtz-bottles">
      {bottles.map(({ hz, diameter }) => <button key={hz} type="button" className={`helmholtz-bottle${playing.includes(hz) ? " is-blowing" : ""}`} style={{ "--bottle-size": diameter / 142 } as CSSProperties} aria-pressed={playing.includes(hz)} aria-label={`Blow ${hz} Hz resonator, outer diameter ${diameter} millimetres`} title={`${hz} Hz · Ø ${diameter} mm`} onClick={() => void blow(hz)}>
        <svg viewBox="0 0 180 220" aria-hidden="true" fill="none">
          <g className="bottle-drawing" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
            <path d="M79 67V32M101 32V67C136 72 158 99 158 135C158 174 128 203 90 203C52 203 22 174 22 135C22 99 44 72 79 67Z" />
            <ellipse cx="90" cy="32" rx="11" ry="4" />
            <ellipse cx="90" cy="32" rx="7" ry="2.2" />
            <path d="M79 59Q90 65 101 59M24 135C24 112 154 112 156 135M25 148C25 172 155 172 156 148" strokeDasharray="3 4" opacity=".35" />
            <path d="M29 112C2 122 6 165 59 178V161C27 152 20 133 35 126" />
            <path d="M59 161L65 158V175L59 178M30 119C10 131 17 155 59 168" opacity=".5" />
            <path d="M83 29V60M97 29V60" strokeDasharray="2 3" opacity=".3" />
          </g>
          <g className="bottle-breath" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="M42 20H80Q89 20 89 27M48 11H73Q82 11 82 17M50 30H72" />
          </g>
        </svg>
        <span>{hz} Hz</span>
      </button>)}
    </div>
    <p className="helmholtz-hint">{error ? "Sound unavailable. Please try again." : "Click to blow · headphones recommended"}</p>
  </section>;
}
