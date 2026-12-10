"use client";

import { useRef, useState } from "react";

import { orbControlGroups, type OrbSettings } from "./data";
import type { Photo } from "./photos";

type Props = {
  settings: OrbSettings;
  onChange: (patch: Partial<OrbSettings>) => void;
  onReset: () => void;
  photos: Photo[];
  onAddFiles: (files: File[]) => void;
  onRemovePhoto: (id: string) => void;
  onClearPhotos: () => void;
  onSave: () => void;
  onDownload: () => void;
  saved: boolean;
  /** 上传出错 / 超出存储配额时的提示 */
  notice?: string | null;
};

export default function OrbControls({
  settings,
  onChange,
  onReset,
  photos,
  onAddFiles,
  onRemovePhoto,
  onClearPhotos,
  onSave,
  onDownload,
  saved,
  notice,
}: Props) {
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const copyConfig = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(settings, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute right-4 top-4 z-20 rounded border border-black/10 bg-white/85 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-600 backdrop-blur hover:text-neutral-900"
      >
        控制面板
      </button>
    );
  }

  return (
    <aside className="absolute right-4 top-4 bottom-4 z-20 flex w-[min(288px,calc(100vw-2rem))] flex-col rounded border border-black/10 bg-white/90 shadow-sm backdrop-blur">
      <header className="flex items-center justify-between border-b border-black/10 px-3 py-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-500">
          控制面板
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="收起控制面板"
          className="font-mono text-[13px] leading-none text-neutral-400 hover:text-neutral-900"
        >
          ×
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {/* —— 照片 —— */}
        <Section title={`照片贴图 · ${photos.length}`}>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex-1 rounded border border-black/15 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-neutral-700 hover:bg-black/[0.04]"
            >
              上传照片
            </button>
            <button
              type="button"
              onClick={onClearPhotos}
              disabled={photos.length === 0}
              className="rounded border border-black/15 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-neutral-700 hover:bg-black/[0.04] disabled:opacity-35"
            >
              清空
            </button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) onAddFiles(files);
              e.target.value = ""; // 允许重复选同一批文件
            }}
          />

          {photos.length > 0 && (
            <div className="mt-2 grid grid-cols-6 gap-1.5">
              {photos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  title={`移除 ${photo.name}`}
                  onClick={() => onRemovePhoto(photo.id)}
                  className="group relative aspect-square overflow-hidden rounded-full border border-black/10"
                >
                  {/* 这里是用户本地生成的 data URL，用不上 next/image 的优化 */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.src} alt={photo.name} className="h-full w-full object-cover" />
                  <span className="absolute inset-0 hidden place-items-center bg-black/55 text-[11px] leading-none text-white group-hover:grid">
                    ×
                  </span>
                </button>
              ))}
            </div>
          )}

          <p className="mt-2 text-[10px] leading-relaxed text-neutral-400">
            照片只存在这台电脑的浏览器里，不会上传到任何服务器。
          </p>
        </Section>

        {/* —— 参数 —— */}
        {orbControlGroups.map((group) => (
          <Section key={group.title} title={group.title}>
            {group.controls.map((control) => {
              const value = settings[control.key];
              const scale = control.display ?? 1;
              return (
                <label key={control.key} className="mt-2.5 block first:mt-0">
                  <span className="flex items-baseline justify-between font-mono text-[10px] tracking-[0.08em] text-neutral-500">
                    {control.label}
                    <span className="tabular-nums text-neutral-800">
                      {formatValue(value * scale)}
                      {control.unit ?? ""}
                    </span>
                  </span>
                  <input
                    type="range"
                    className="orb-slider mt-1"
                    min={control.min}
                    max={control.max}
                    step={control.step}
                    value={value}
                    onChange={(e) =>
                      onChange({ [control.key]: Number(e.target.value) } as Partial<OrbSettings>)
                    }
                  />
                </label>
              );
            })}
          </Section>
        ))}

        {/* —— 画面 —— */}
        <Section title="画面">
          <label className="flex items-center justify-between font-mono text-[10px] tracking-[0.08em] text-neutral-500">
            背景色
            <input
              type="color"
              value={settings.background}
              onChange={(e) => onChange({ background: e.target.value })}
              className="h-6 w-12 cursor-pointer rounded border border-black/15 bg-transparent"
            />
          </label>

          <label className="mt-2.5 flex items-center justify-between font-mono text-[10px] tracking-[0.08em] text-neutral-500">
            随机种子
            <input
              type="number"
              value={settings.seed}
              onChange={(e) => onChange({ seed: Number(e.target.value) || 0 })}
              className="w-16 rounded border border-black/15 bg-transparent px-1.5 py-0.5 text-right font-mono text-[11px] text-neutral-800"
            />
          </label>

          <button
            type="button"
            onClick={() => onChange({ seed: Math.floor(Math.random() * 100000) })}
            className="mt-2 w-full rounded border border-black/15 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-neutral-700 hover:bg-black/[0.04]"
          >
            换一团
          </button>
        </Section>
      </div>

      {notice && (
        <p className="border-t border-black/10 px-3 py-2 text-[10px] leading-relaxed text-amber-700">
          {notice}
        </p>
      )}

      <footer className="grid grid-cols-2 gap-2 border-t border-black/10 px-3 py-2">
        <button
          type="button"
          onClick={onSave}
          className="rounded border border-black bg-black px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white hover:bg-neutral-700"
        >
          {saved ? "已保存" : "保存调整"}
        </button>
        <button
          type="button"
          onClick={copyConfig}
          className="rounded border border-black/15 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-neutral-700 hover:bg-black/[0.04]"
        >
          {copied ? "已复制" : "复制配置"}
        </button>
        <button
          type="button"
          onClick={onDownload}
          className="rounded border border-black/15 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-neutral-700 hover:bg-black/[0.04]"
        >
          下载 JSON
        </button>
        <button
          type="button"
          onClick={onReset}
          className="rounded border border-black/15 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-neutral-700 hover:bg-black/[0.04]"
        >
          恢复默认
        </button>
      </footer>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-4 border-b border-black/[0.07] pb-3 last:mb-0 last:border-0 last:pb-0">
      <h3 className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400">
        {title}
      </h3>
      {children}
    </section>
  );
}

function formatValue(n: number) {
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(Math.abs(n) < 10 ? 2 : 0).replace(/\.?0+$/, "");
}
