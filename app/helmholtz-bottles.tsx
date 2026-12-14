"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

const bottles = [
  { hz: 50, diameter: 142, pairedHz: 55, pairedDiameter: 133.2 },
  { hz: 100, diameter: 90.8, pairedHz: 105, pairedDiameter: 88 },
  { hz: 150, diameter: 69.8, pairedHz: 145, pairedDiameter: 71.8 },
  { hz: 200, diameter: 53.6, pairedHz: 195, pairedDiameter: 58.6 },
  { hz: 250, diameter: 50.8, pairedHz: 245, pairedDiameter: 51.4 },
];

function BottleDrawing() {
  return <svg viewBox="0 0 180 220" aria-hidden="true" fill="none">
    <g className="bottle-drawing" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
      <path d="M79 32V67C44 72 22 99 22 135C22 174 52 203 90 203C128 203 158 174 158 135C158 99 136 72 101 67V32" />
      <ellipse cx="90" cy="32" rx="11" ry="4" /><ellipse cx="90" cy="32" rx="7" ry="2.2" />
      <path d="M79 59Q90 65 101 59M24 135C24 112 154 112 156 135M25 148C25 172 155 172 156 148" strokeDasharray="3 4" opacity=".35" />
      <path d="M28 109C5 120 6 154 59 172L59 160C25 148 18 133 32 122" />
      <path d="M59 160L65 157V169L59 172M28 115C10 127 18 150 59 166" opacity=".5" />
      <path d="M83 35V60M97 35V60" strokeDasharray="2 3" opacity=".3" />
    </g>
    <g className="bottle-breath" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M40 20H69C85 20 85 3 75 3C66 3 64 10 67 14M30 27H88C104 27 104 9 94 9C85 9 83 16 86 20M40 34H75C91 34 91 52 80 52C71 52 68 45 71 40" />
    </g>
  </svg>;
}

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
  const blow = async (hz: number, duration = 2.2) => {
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
      envelope.gain.linearRampToValueAtTime(duration > 3 ? 0.055 : 0.1, now + 0.14);
      envelope.gain.setTargetAtTime(0.0001, now + duration - 1.65, 0.38);
      tone.connect(envelope).connect(audio.destination);
      tone.start(now); tone.stop(now + duration);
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
      timers.current.set(hz, setTimeout(() => { if (mounted.current) setPlaying(previous => previous.filter(value => value !== hz)); }, duration * 1000));
    } catch { if (mounted.current) setError(true); }
  };
  return <section className="helmholtz-interaction" aria-label="Interactive Helmholtz resonators">
    <div className="helmholtz-bottles">
      {bottles.map(({ hz, diameter, pairedHz, pairedDiameter }) => {
        const largest = Math.max(diameter, pairedDiameter);
        return <div className="helmholtz-pair" key={hz} style={{ "--pair-size": largest / 142 } as CSSProperties}>
          <div className="helmholtz-upper"><button type="button" className={`helmholtz-bottle${playing.includes(hz) ? " is-blowing" : ""}`} style={{ width: `${diameter / largest * 100}%` }} aria-pressed={playing.includes(hz)} aria-label={`Blow ${hz} Hz resonator`} title={`${hz} Hz · Ø ${diameter} mm`} onClick={() => void blow(hz)}><span>{hz} Hz</span><BottleDrawing /></button></div>
          <button type="button" className={`helmholtz-beat${playing.includes(hz) && playing.includes(pairedHz) ? " is-playing" : ""}`} aria-label={`Play ${hz} and ${pairedHz} Hz, 5 Hz beating`} title={`${hz} + ${pairedHz} Hz · 5 Hz beating`} onClick={() => { void blow(hz, 4.8); void blow(pairedHz, 4.8); }}><svg viewBox="0 0 30 42" aria-hidden="true"><path d="M15 2L9 10L20 18L9 26L20 34L15 40" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg></button>
          <div className="helmholtz-lower"><button type="button" className={`helmholtz-bottle${playing.includes(pairedHz) ? " is-blowing" : ""}`} style={{ width: `${pairedDiameter / largest * 100}%` }} aria-pressed={playing.includes(pairedHz)} aria-label={`Blow ${pairedHz} Hz resonator`} title={`${pairedHz} Hz · Ø ${pairedDiameter} mm`} onClick={() => void blow(pairedHz)}><BottleDrawing /><span>{pairedHz} Hz</span></button></div>
        </div>;
      })}
      <span className="helmholtz-beat-label">Beating sound<br /><span>Δf = 5 Hz</span></span>
    </div>
    <p className="helmholtz-hint">{error ? "Sound unavailable. Please try again." : "Click bottle: tone · click between: 5 Hz beats · headphones recommended"}</p>
  </section>;
}
