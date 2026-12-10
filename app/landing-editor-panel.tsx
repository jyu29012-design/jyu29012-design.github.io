"use client";

import { useState } from "react";
import type { LandingEditorConfig } from "./landing-editor-config";
import { orbControlGroups } from "./orbs/data";

type Tab = "layout" | "content" | "scene" | "orbs";

type Props = {
  config: LandingEditorConfig;
  saved: boolean;
  onChange: (next: LandingEditorConfig) => void;
  onApply3D: () => void;
  onSave: () => void;
  onReset: () => void;
  onDownload: () => void;
};

export function LandingEditorPanel({ config, saved, onChange, onApply3D, onSave, onReset, onDownload }: Props) {
  const [tab, setTab] = useState<Tab>("layout");
  const [open, setOpen] = useState(true);

  const patch = <K extends keyof LandingEditorConfig>(section: K, values: Partial<LandingEditorConfig[K]>) =>
    onChange({ ...config, [section]: { ...config[section], ...values } });

  if (!open) {
    return <button className="landing-editor-reopen" type="button" onClick={() => setOpen(true)}>LANDING EDITOR</button>;
  }

  return (
    <aside className="landing-editor-panel">
      <header className="landing-editor-header">
        <div><strong>LANDING EDITOR</strong><span>{saved ? "SAVED" : "UNSAVED"}</span></div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close editor">×</button>
      </header>
      <nav className="landing-editor-tabs" aria-label="Editor sections">
        {(["layout", "content", "scene", "orbs"] as Tab[]).map((item) => (
          <button key={item} type="button" className={tab === item ? "is-active" : ""} onClick={() => setTab(item)}>{item}</button>
        ))}
      </nav>
      <div className="landing-editor-body">
        {tab === "layout" ? (
          <EditorSection title="PAGE / TYPE">
            <Range label="Left column" value={config.layout.splitLeft} min={35} max={70} step={1} unit="%" onChange={(value) => patch("layout", { splitLeft: value })} />
            <Range label="Left type" value={config.layout.leftFontVw} min={1.5} max={5} step={0.05} unit="vw" onChange={(value) => patch("layout", { leftFontVw: value })} />
            <Range label="Right type" value={config.layout.rightFontVw} min={1.2} max={4} step={0.05} unit="vw" onChange={(value) => patch("layout", { rightFontVw: value })} />
            <Range label="Horizontal padding" value={config.layout.contentPaddingX} min={0} max={60} step={1} unit="px" onChange={(value) => patch("layout", { contentPaddingX: value })} />
            <Range label="Top padding" value={config.layout.contentPaddingTop} min={0} max={100} step={1} unit="px" onChange={(value) => patch("layout", { contentPaddingTop: value })} />
          </EditorSection>
        ) : null}

        {tab === "content" ? (
          <EditorSection title="TEXT / LINKS">
            <Text label="Brand" value={config.content.brand} onChange={(value) => patch("content", { brand: value })} />
            <Text label="Status" value={config.content.status} onChange={(value) => patch("content", { status: value })} />
            <Text label="Left heading" value={config.content.leftLabel} onChange={(value) => patch("content", { leftLabel: value })} />
            {config.content.profile.map((value, index) => <Text key={index} label={`Profile ${index + 1}`} value={value} onChange={(next) => { const profile = [...config.content.profile] as LandingEditorConfig["content"]["profile"]; profile[index] = next; patch("content", { profile }); }} />)}
            <Text label="Right heading" value={config.content.rightLabel} onChange={(value) => patch("content", { rightLabel: value })} />
            <Text label="Resume label" value={config.content.resumeLabel} onChange={(value) => patch("content", { resumeLabel: value })} />
            <Text label="Resume URL" value={config.content.resumeHref} onChange={(value) => patch("content", { resumeHref: value })} />
            <Text label="Portfolio label" value={config.content.portfolioLabel} onChange={(value) => patch("content", { portfolioLabel: value })} />
            <Text label="Portfolio URL" value={config.content.portfolioHref} onChange={(value) => patch("content", { portfolioHref: value })} />
            <Text label="Contact label" value={config.content.contactLabel} onChange={(value) => patch("content", { contactLabel: value })} />
            <Text label="Contact URL" value={config.content.contactHref} onChange={(value) => patch("content", { contactHref: value })} />
          </EditorSection>
        ) : null}

        {tab === "scene" ? (
          <>
            <EditorSection title="MODEL / CAMERA">
              <Range label="Model rotation" value={config.scene.modelRotationY} min={-45} max={45} step={1} unit="°" onChange={(value) => patch("scene", { modelRotationY: value })} />
              <Range label="Material light" value={config.scene.materialEnvironmentIntensity} min={0} max={2} step={0.02} onChange={(value) => patch("scene", { materialEnvironmentIntensity: value })} />
              <Range label="Studio reflection" value={config.scene.studioEnvironmentIntensity} min={0} max={2} step={0.02} onChange={(value) => patch("scene", { studioEnvironmentIntensity: value })} />
              <Range label="Overview distance" value={config.scene.overviewMargin} min={0.65} max={1.5} step={0.01} onChange={(value) => patch("scene", { overviewMargin: value })} />
              <Range label="Overview height" value={config.scene.overviewElevation} min={-0.1} max={0.6} step={0.01} onChange={(value) => patch("scene", { overviewElevation: value })} />
              <Range label="Desk distance" value={config.scene.deskMargin} min={0.65} max={1.8} step={0.01} onChange={(value) => patch("scene", { deskMargin: value })} />
              <Range label="Desk height" value={config.scene.deskElevation} min={0.05} max={0.8} step={0.01} onChange={(value) => patch("scene", { deskElevation: value })} />
              <Range label="Desk angle" value={config.scene.deskAzimuthDegrees} min={-60} max={60} step={1} unit="°" onChange={(value) => patch("scene", { deskAzimuthDegrees: value })} />
            </EditorSection>
            <EditorSection title="LIGHT / RENDER">
              <Range label="Softbox light" value={config.scene.softboxIntensity} min={0} max={6} step={0.05} onChange={(value) => patch("scene", { softboxIntensity: value })} />
              <Range label="Exposure" value={config.scene.exposure} min={0.4} max={2} step={0.02} onChange={(value) => patch("scene", { exposure: value })} />
              <Range label="Ambient" value={config.scene.ambientIntensity} min={0} max={3} step={0.02} onChange={(value) => patch("scene", { ambientIntensity: value })} />
              <Range label="Hemisphere" value={config.scene.hemisphereIntensity} min={0} max={3} step={0.02} onChange={(value) => patch("scene", { hemisphereIntensity: value })} />
              <Range label="Key light" value={config.scene.keyIntensity} min={0} max={5} step={0.05} onChange={(value) => patch("scene", { keyIntensity: value })} />
              <Range label="Fill light" value={config.scene.fillIntensity} min={0} max={5} step={0.05} onChange={(value) => patch("scene", { fillIntensity: value })} />
              <Range label="Rim light" value={config.scene.rimIntensity} min={0} max={4} step={0.05} onChange={(value) => patch("scene", { rimIntensity: value })} />
              <Range label="Grid opacity" value={config.scene.gridOpacity} min={0} max={1} step={0.01} onChange={(value) => patch("scene", { gridOpacity: value })} />
              <Color label="Background" value={config.scene.background} onChange={(value) => patch("scene", { background: value })} />
              <Range label="Grass saturation" value={config.scene.foliageSaturation} min={0} max={1.5} step={0.02} onChange={(value) => patch("scene", { foliageSaturation: value })} />
              <Range label="Grass brightness" value={config.scene.foliageBrightness} min={0.35} max={1.4} step={0.02} onChange={(value) => patch("scene", { foliageBrightness: value })} />
              <Color label="Grass tint" value={config.scene.foliageTint} onChange={(value) => patch("scene", { foliageTint: value })} />
              <button className="landing-editor-apply" type="button" onClick={onApply3D}>APPLY 3D SETTINGS</button>
            </EditorSection>
            <EditorSection title="METAL / SURFACE">
              <Range label="Table metalness" value={config.scene.tabletopMetalness} min={0} max={1} step={0.01} onChange={(value) => patch("scene", { tabletopMetalness: value })} />
              <Range label="Table roughness" value={config.scene.tabletopRoughness} min={0.08} max={0.9} step={0.01} onChange={(value) => patch("scene", { tabletopRoughness: value })} />
              <Range label="Frame metalness" value={config.scene.frameMetalness} min={0} max={1} step={0.01} onChange={(value) => patch("scene", { frameMetalness: value })} />
              <Range label="Frame roughness" value={config.scene.frameRoughness} min={0.05} max={0.8} step={0.01} onChange={(value) => patch("scene", { frameRoughness: value })} />
              <Range label="Brushed detail" value={config.scene.metalDetailStrength} min={0} max={1.5} step={0.02} onChange={(value) => patch("scene", { metalDetailStrength: value })} />
              <button className="landing-editor-apply" type="button" onClick={onApply3D}>APPLY METAL SETTINGS</button>
            </EditorSection>
          </>
        ) : null}

        {tab === "orbs" ? (
          <>
            {orbControlGroups.map((group) => (
              <EditorSection title={group.title} key={group.title}>
                {group.controls.map((control) => <Range key={control.key} label={control.label} value={config.orbs[control.key]} min={control.min} max={control.max} step={control.step} unit={control.unit} display={control.display} onChange={(value) => patch("orbs", { [control.key]: value })} />)}
              </EditorSection>
            ))}
            <EditorSection title="ORBS / COLOR"><Range label="Seed" value={config.orbs.seed} min={0} max={99999} step={1} onChange={(value) => patch("orbs", { seed: value })} /><Color label="Fallback background" value={config.orbs.background} onChange={(value) => patch("orbs", { background: value })} /></EditorSection>
          </>
        ) : null}
      </div>
      <footer className="landing-editor-footer">
        <button type="button" className="is-primary" onClick={onSave}>{saved ? "SAVED" : "SAVE ALL"}</button>
        <button type="button" onClick={onDownload}>EXPORT JSON</button>
        <button type="button" onClick={onReset}>RESET</button>
      </footer>
    </aside>
  );
}

function EditorSection({ title, children }: { title: string; children: React.ReactNode }) { return <section className="landing-editor-section"><h3>{title}</h3>{children}</section>; }
function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <label className="landing-editor-text"><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} /></label>; }
function Color({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <label className="landing-editor-color"><span>{label}</span><input type="color" value={value} onChange={(event) => onChange(event.target.value)} /></label>; }
function Range({ label, value, min, max, step, unit = "", display = 1, onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; display?: number; onChange: (value: number) => void }) { return <label className="landing-editor-range"><span><i>{label}</i><b>{format(value * display)}{unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>; }
function format(value: number) { return Number.isInteger(value) ? String(value) : value.toFixed(Math.abs(value) < 10 ? 2 : 0).replace(/\.?0+$/, ""); }
