"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { OrbSettings } from "./data";
import { buildDecorations, type OrbShape } from "./orb-decor";
import { buildOrbs, type Orb } from "./orb-field-data";
import type { Photo } from "./photos";

type Props = {
  settings: OrbSettings;
  photos: Photo[];
  /** 把图片拖到画面上时回调，交给外面去做压缩和入库 */
  onDropFiles?: (files: File[]) => void;
  /**
   * 叠加模式：铺在别的东西（比如 /moss 的 3D 画布）上面当一层。
   * 背景透明、不吃鼠标事件、不显示拖拽提示；视差改从 window 上取，
   * 否则这一层会把底下画布的点击全挡住。
   */
  overlay?: boolean;
};

export default function OrbField({ settings, photos, onDropFiles, overlay = false }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(stageRef);
  const [dragging, setDragging] = useState(false);

  const orbs = useMemo(
    () => (size.w > 0 ? buildOrbs(settings, size.w, size.h) : []),
    [settings, size.w, size.h]
  );
  const decor = useMemo(
    () => (size.w > 0 ? buildDecorations(settings, size.w, size.h) : []),
    [settings, size.w, size.h]
  );

  // 动画每帧直接写 DOM，不走 React：92 颗球每秒 60 次重渲染是扛不住的
  const nodes = useRef<(HTMLDivElement | null)[]>([]);
  const backLayer = useRef<SVGGElement>(null);
  const frontLayer = useRef<SVGGElement>(null);
  const pointer = useRef({ x: 0, y: 0 });

  // 参数和球体列表都放进 ref 里给动画循环读：
  // 拖滑块时不必重启循环，动画也就不会每帧从头开始跳一下
  const settingsRef = useRef(settings);
  const orbsRef = useRef(orbs);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    orbsRef.current = orbs;
  }, [orbs]);

  useEffect(() => {
    if (size.w === 0) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const s = settingsRef.current;
      const cx = size.w * s.centerX;
      const cy = size.h * s.centerY;
      // 降低动效偏好下静止在 t=0，但视差仍然跟手
      const t = reduced ? 0 : ((now - start) / 1000) * s.driftSpeed;
      const swirl = t * s.swirl * 0.25;
      const cos = Math.cos(swirl);
      const sin = Math.sin(swirl);
      const px = pointer.current.x * s.parallax;
      const py = pointer.current.y * s.parallax;

      const list = orbsRef.current;
      for (let i = 0; i < list.length; i++) {
        const node = nodes.current[i];
        if (!node) continue;
        const orb = list[i];

        // 整团绕中心慢慢转
        const rx = orb.x - cx;
        const ry = orb.y - cy;
        const sx = cx + rx * cos - ry * sin;
        const sy = cy + rx * sin + ry * cos;

        // 每颗球自己的漂浮：大球慢半拍、幅度更大，小球轻快
        const amp = (6 + orb.size * 0.22) * s.driftAmount;
        const dx = Math.sin(t * orb.speed + orb.phase) * orb.ampX * amp;
        const dy = Math.cos(t * orb.speed * 0.78 + orb.phase * 1.7) * orb.ampY * amp;

        // 近处的球（z 大）视差位移更多
        const depth = 0.25 + orb.z;
        const x = sx + dx - px * depth - orb.size / 2;
        const y = sy + dy - py * depth - orb.size / 2;

        node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }

      const lineTransform = `translate(${(-px * 0.5).toFixed(1)}, ${(-py * 0.5).toFixed(
        1
      )}) rotate(${((swirl * 180) / Math.PI).toFixed(2)} ${cx.toFixed(1)} ${cy.toFixed(1)})`;
      backLayer.current?.setAttribute("transform", lineTransform);
      frontLayer.current?.setAttribute("transform", lineTransform);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [size.w, size.h]);

  // 叠加模式下这一层是 pointer-events: none，收不到自己的事件，只能听 window
  useEffect(() => {
    if (!overlay) return;
    const onMove = (e: PointerEvent) => {
      const el = stageRef.current;
      if (!el || e.pointerType !== "mouse") return;
      const rect = el.getBoundingClientRect();
      pointer.current = {
        x: (e.clientX - rect.left) / rect.width - 0.5,
        y: (e.clientY - rect.top) / rect.height - 0.5,
      };
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [overlay]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointer.current = {
      x: (e.clientX - rect.left) / rect.width - 0.5,
      y: (e.clientY - rect.top) / rect.height - 0.5,
    };
  }, []);

  const resetPointer = useCallback(() => {
    pointer.current = { x: 0, y: 0 };
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragging(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) onDropFiles?.(files);
    },
    [onDropFiles]
  );

  const stageProps = overlay
    ? // 不加 overflow-hidden：容器被缩小当定位用，裁掉会在半空切出一条硬边
      { className: "pointer-events-none absolute inset-0 select-none" }
    : {
        onPointerMove: handlePointerMove,
        onPointerLeave: resetPointer,
        onDragOver: (e: React.DragEvent<HTMLDivElement>) => {
          e.preventDefault();
          setDragging(true);
        },
        onDragLeave: () => setDragging(false),
        onDrop: handleDrop,
        className: "relative h-full w-full overflow-hidden select-none",
        style: { background: settings.background },
      };

  return (
    <div ref={stageRef} {...stageProps}>
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
        aria-hidden
      >
        <g ref={backLayer}>{decor.filter((s) => !s.front).map(renderShape)}</g>
      </svg>

      {orbs.map((orb, i) => (
        <div
          key={orb.id}
          ref={(el) => {
            nodes.current[i] = el;
          }}
          className="orb"
          style={orbStyle(orb, settings, photos)}
        />
      ))}

      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
        aria-hidden
      >
        <g ref={frontLayer}>{decor.filter((s) => s.front).map(renderShape)}</g>
      </svg>

      {!overlay && photos.length === 0 && (
        <p className="pointer-events-none absolute inset-x-0 bottom-8 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-400">
          把照片拖进来 · 球体会用你的照片当贴图
        </p>
      )}

      {dragging && (
        <div className="pointer-events-none absolute inset-3 rounded-lg border-2 border-dashed border-neutral-400/70 bg-white/40" />
      )}
    </div>
  );
}

function renderShape(shape: OrbShape) {
  switch (shape.kind) {
    case "dot":
      return (
        <circle
          key={shape.id}
          cx={shape.x}
          cy={shape.y}
          r={shape.r}
          fill={shape.color}
          fillOpacity={shape.opacity}
        />
      );
    case "fill":
      return (
        <path key={shape.id} d={shape.d} fill={shape.color} fillOpacity={shape.opacity} />
      );
    case "stroke":
      return (
        <path
          key={shape.id}
          d={shape.d}
          fill="none"
          stroke={shape.color}
          strokeWidth={shape.width}
          strokeOpacity={shape.opacity}
          strokeLinecap={shape.cap}
          strokeDasharray={shape.dash}
        />
      );
  }
}

function orbStyle(orb: Orb, s: OrbSettings, photos: Photo[]): React.CSSProperties {
  const photo = photos.length > 0 ? photos[Math.floor(orb.pick * photos.length) % photos.length] : null;
  const metal = s.metalness;
  const rough = s.roughness;

  // 全场共用一个光源方向，每颗球只允许 ±2.5% 的偏差。
  // 高光在迎光面，明暗交界和地面反光在背光面——三者由同一个角度推出来。
  const rad = (s.lightAngle * Math.PI) / 180;
  const lx = 50 + Math.cos(rad) * 24 + orb.lightJx * 2.5;
  const ly = 50 + Math.sin(rad) * 24 + orb.lightJy * 2.5;
  const shadeX = 50 - Math.cos(rad) * 24;
  const shadeY = 50 - Math.sin(rad) * 24;
  const bounceX = 50 - Math.cos(rad) * 12;
  const bounceY = 50 - Math.sin(rad) * 40;

  // 粗糙度摊开高光、金属度提亮高光——这是「金属 / 玻璃」读起来的差别所在
  const specRadius = 13 + rough * 44;
  const specAlpha = (0.32 + metal * 0.55) * s.gloss;
  // 镜面点：一磨砂就该消失，所以对粗糙度是三次方衰减
  const dotAlpha = Math.pow(1 - rough, 3) * s.gloss * 0.95;
  // 金属没有漫反射，越金属暗部越黑、边缘亮边越硬
  const shadeAlpha = (0.42 + metal * 0.34) * s.shade;
  const bounceAlpha = Math.max(0, 0.3 - metal * 0.24) * s.gloss;

  return {
    width: orb.size,
    height: orb.size,
    // 远处的球虚一点、淡一点；金属度顺带压一点对比
    filter: [
      `saturate(${(s.saturation * (1 - metal * 0.35)).toFixed(2)})`,
      `contrast(${(1 + metal * 0.22).toFixed(2)})`,
      `blur(${((1 - orb.z) * s.depthBlur).toFixed(2)}px)`,
    ].join(" "),
    backgroundImage: photo
      ? `url(${photo.src})`
      : `linear-gradient(145deg, hsl(${orb.hue} 45% 72%), hsl(${(orb.hue + 40) % 360} 40% 46%))`,
    backgroundSize: `${orb.bgScale * 100}%`,
    backgroundPosition: `${orb.bgX}% ${orb.bgY}%`,
    boxShadow: [
      // 贴着球底的接触阴影：又小又实，是「落在某个面上」而不是飘着的关键
      `0 ${orb.size * 0.05}px ${orb.size * 0.07}px rgba(0,0,0,${(0.3 * s.shadow).toFixed(3)})`,
      // 扩散投影
      `0 ${orb.size * 0.16}px ${orb.size * 0.3}px rgba(0,0,0,${(0.22 * s.shadow).toFixed(3)})`,
    ].join(", "),
    "--orb-lx": `${lx.toFixed(1)}%`,
    "--orb-ly": `${ly.toFixed(1)}%`,
    "--orb-shade-x": `${shadeX.toFixed(1)}%`,
    "--orb-shade-y": `${shadeY.toFixed(1)}%`,
    "--orb-bounce-x": `${bounceX.toFixed(1)}%`,
    "--orb-bounce-y": `${bounceY.toFixed(1)}%`,
    "--orb-spec-a": specAlpha.toFixed(3),
    "--orb-spec-r": `${specRadius.toFixed(1)}%`,
    "--orb-dot-a": dotAlpha.toFixed(3),
    "--orb-dot-r": `${(4 + rough * 7).toFixed(1)}%`,
    "--orb-rim-a": (s.rim * (0.45 + metal * 0.5)).toFixed(3),
    // 粗糙度越高亮边越宽越柔（起点往内挪）
    "--orb-rim-start": `${(88 - rough * 16).toFixed(1)}%`,
    "--orb-refract-a": (0.3 * s.shade).toFixed(3),
    "--orb-shade-a": shadeAlpha.toFixed(3),
    "--orb-bounce-a": bounceAlpha.toFixed(3),
    "--orb-smoke-a": (s.smoke * 0.6).toFixed(3),
  } as React.CSSProperties;
}

/** 用 ResizeObserver 拿容器像素尺寸，球和线条都在这个坐标系里算 */
function useElementSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) =>
        Math.abs(prev.w - width) < 1 && Math.abs(prev.h - height) < 1
          ? prev
          : { w: width, h: height }
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}
