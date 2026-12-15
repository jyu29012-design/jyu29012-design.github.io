"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

const bottles = [
  { hz: 50, diameter: 142, pairedHz: 55, pairedDiameter: 133.2 },
  { hz: 100, diameter: 90.8, pairedHz: 105, pairedDiameter: 88 },
  { hz: 150, diameter: 69.8, pairedHz: 145, pairedDiameter: 71.8 },
  { hz: 200, diameter: 53.6, pairedHz: 195, pairedDiameter: 58.6 },
  { hz: 250, diameter: 50.8, pairedHz: 245, pairedDiameter: 51.4 },
];

function windCursor(diameter: number) {
  const width = Math.max(14, Math.round(40 * diameter / 142));
  const height = Math.round(width * 0.9);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 40 36"><path d="M7 12h16c12 0 12-11 4-11-6 0-8 5-6 8M2 19h29c11 0 11-11 4-11-6 0-7 5-5 8M7 26h17c12 0 12 10 4 10-6 0-8-5-6-8" fill="none" stroke="#0034e0" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.round(width * .075)} ${Math.round(height * .5)}, pointer`;
}

function BottleDrawing() {
  return <svg viewBox="0 0 180 220" aria-hidden="true" fill="none">
    <g className="bottle-drawing" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
      {/* Rear ring: hidden behind the spherical chamber. */}
      <g strokeDasharray="2 3" opacity=".3">
        <path d="M24 116C46 91 135 91 155 124M23 125C48 101 138 102 157 133M24 135C51 113 139 113 158 142" />
        <path d="M29 153C52 181 137 189 154 158M33 165C59 195 139 193 150 171" />
        <path d="M26 111C18 130 20 151 29 166" />
      </g>
      {/* Sphere contour stops where the foreground ring occludes it. */}
      <path d="M79 67C54 71 34 86 26 111M29 166C40 189 63 203 90 203C128 203 158 174 158 135C158 99 136 72 101 67" />
      <path d="M79 70C52 75 34 96 28 120M37 177C52 193 73 200 92 200C126 199 154 174 155 140C156 110 136 80 104 71" strokeDasharray="2 3" opacity=".25" />
      {/* Continuous front ring with a single, closed end section. */}
      <path d="M26 111C-1 124 5 155 60 174L60 187C1 168-8 128 26 111Z" fill="white" />
      <path d="M26 117C6 130 15 154 60 180" opacity=".5" />
      <path d="M60 174L65 170V183L60 187Z" fill="white" />
      <path d="M60 180L65 176" opacity=".4" />
      {/* Neck is an open cylinder; no diagonal closure across its face. */}
      <path d="M79 32V75M101 32V75" />
      <ellipse cx="90" cy="32" rx="11" ry="4" /><ellipse cx="90" cy="32" rx="7" ry="2.2" />
      <path d="M79 75C79 81 101 81 101 75" />
      <path d="M79 75C79 69 101 69 101 75M83 36V74M97 36V74" strokeDasharray="2 3" opacity=".3" />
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
  const frame = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const resize = new ResizeObserver(() => setScale(Math.max(0, Math.min(1, element.clientWidth / 360, element.clientHeight / 385))));
    resize.observe(element);
    return () => resize.disconnect();
  }, []);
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
  return <section ref={frame} className="helmholtz-interaction" style={{ "--resonator-scale": scale } as CSSProperties} aria-label="Interactive Helmholtz resonators">
    <div className="helmholtz-interaction-inner">
    <div className="helmholtz-bottles">
      {bottles.map(({ hz, diameter, pairedHz, pairedDiameter }) => {
        const largest = Math.max(diameter, pairedDiameter);
        return <div className="helmholtz-pair" key={hz} style={{ "--pair-size": largest / 142 } as CSSProperties}>
          <div className="helmholtz-upper"><button type="button" className={`helmholtz-bottle${playing.includes(hz) ? " is-blowing" : ""}`} style={{ width: `${diameter / largest * 100}%`, cursor: windCursor(diameter) }} aria-pressed={playing.includes(hz)} aria-label={`Blow ${hz} Hz resonator`} title={`${hz} Hz · Ø ${diameter} mm`} onClick={() => void blow(hz)}><span>{hz} Hz</span><BottleDrawing /></button></div>
          <button type="button" className={`helmholtz-beat${playing.includes(hz) && playing.includes(pairedHz) ? " is-playing" : ""}`} aria-label={`Play ${hz} and ${pairedHz} Hz, 5 Hz beating`} title={`${hz} + ${pairedHz} Hz · 5 Hz beating`} onClick={() => { void blow(hz, 4.8); void blow(pairedHz, 4.8); }}><svg viewBox="0 0 30 42" aria-hidden="true"><path d="M15 2L9 10L20 18L9 26L20 34L15 40" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg></button>
          <div className="helmholtz-lower"><button type="button" className={`helmholtz-bottle${playing.includes(pairedHz) ? " is-blowing" : ""}`} style={{ width: `${pairedDiameter / largest * 100}%`, cursor: windCursor(pairedDiameter) }} aria-pressed={playing.includes(pairedHz)} aria-label={`Blow ${pairedHz} Hz resonator`} title={`${pairedHz} Hz · Ø ${pairedDiameter} mm`} onClick={() => void blow(pairedHz)}><BottleDrawing /><span>{pairedHz} Hz</span></button></div>
        </div>;
      })}
      <span className="helmholtz-beat-label">Beating sound<br /><span>Δf = 5 Hz</span></span>
    </div>
    <p className="helmholtz-hint">{error ? "Sound unavailable. Please try again." : "Click bottle: tone · click between: 5 Hz beats · headphones recommended"}</p>
    </div>
  </section>;
}
