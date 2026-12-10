"use client";

import { useCallback, useEffect, useState } from "react";
import OrbControls from "./orb-controls";
import OrbField from "./orb-field";
import { defaultOrbSettings, type OrbSettings } from "./data";
import { filesToPhotos, loadPhotos, savePhotos, type Photo } from "./photos";

const SETTINGS_KEY = "personalweb.orbs.settings.v1";

const PROJECT_PHOTOS: Photo[] = [
  { id: "01", name: "Resonant Field", src: "/images/orbs/resonant-field.webp" },
  { id: "02", name: "Domestication", src: "/images/orbs/domestication.webp" },
  { id: "03", name: "Fanakalo: Embodied", src: "/images/orbs/fanakalo.webp" },
  { id: "04", name: "The Dunes", src: "/images/orbs/the-dunes.webp" },
  { id: "05", name: "Indian Fisheries Center", src: "/images/orbs/indian-fisheries.webp" },
];

export function ProjectOrbOverlay({ settingsOverride, fullEditing = false }: { settingsOverride?: OrbSettings; fullEditing?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [settings, setSettings] = useState<OrbSettings>(defaultOrbSettings);
  const [photos, setPhotos] = useState<Photo[]>(PROJECT_PHOTOS);
  const [notice, setNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setEditing(!fullEditing && params.get("orbs") === "edit");
    setSettings(settingsOverride ?? readSettings());
    const localPhotos = loadPhotos();
    if (localPhotos.length > 0) setPhotos(localPhotos);
  }, [fullEditing, settingsOverride]);

  const update = useCallback((patch: Partial<OrbSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
    setSaved(false);
  }, []);

  const save = useCallback(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      setSaved(true);
      setNotice("调整已保存到这台设备的浏览器。普通访客仍使用网站默认配置。");
    } catch {
      setNotice("浏览器无法保存配置，请使用“下载 JSON”保留结果。");
    }
  }, [settings]);

  const reset = useCallback(() => {
    setSettings(defaultOrbSettings);
    localStorage.removeItem(SETTINGS_KEY);
    setSaved(true);
    setNotice("已恢复网站默认配置。");
  }, []);

  const download = useCallback(() => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "personalweb-orbs-settings.json";
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("配置 JSON 已下载。把这个文件发给我即可固化到线上默认布局。");
  }, [settings]);

  const commitPhotos = useCallback((next: Photo[]) => {
    setPhotos(next.length > 0 ? next : PROJECT_PHOTOS);
    setNotice(savePhotos(next) ? "本地照片已保存。" : "照片太多，浏览器无法保存全部图片。");
  }, []);

  const addFiles = useCallback(async (files: File[]) => {
    const added = await filesToPhotos(files);
    if (added.length === 0) {
      setNotice("没有读到可用的图片文件。");
      return;
    }
    setPhotos((current) => {
      const next = [...current, ...added];
      setNotice(savePhotos(next) ? "照片已加入并保存到本地浏览器。" : "照片太多，浏览器无法保存全部图片。");
      return next;
    });
  }, []);

  return (
    <div className={`project-orb-overlay ${editing ? "is-editing" : ""}`} aria-hidden={!editing}>
      <OrbField settings={settings} photos={photos} overlay />
      {editing ? (
        <OrbControls
          settings={settings}
          onChange={update}
          onReset={reset}
          photos={photos}
          onAddFiles={addFiles}
          onRemovePhoto={(id) => commitPhotos(photos.filter((photo) => photo.id !== id))}
          onClearPhotos={() => commitPhotos([])}
          onSave={save}
          onDownload={download}
          saved={saved}
          notice={notice}
        />
      ) : null}
    </div>
  );
}

function readSettings(): OrbSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultOrbSettings;
    const stored = JSON.parse(raw) as Record<string, unknown>;
    const next = { ...defaultOrbSettings };
    for (const key of Object.keys(next) as (keyof OrbSettings)[]) {
      if (typeof stored[key] === typeof next[key]) {
        (next as Record<string, unknown>)[key] = stored[key];
      }
    }
    return next;
  } catch {
    return defaultOrbSettings;
  }
}
