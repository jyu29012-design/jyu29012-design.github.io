/**
 * 星团周围的装饰物。
 *
 * 分两类：
 *   线条类——弹簧卷线、抛物线、毛刺、画笔笔触；
 *   物件类——色条 / 刻度尺、串珠链、细杆、十字刻度、飘带。
 * 两类的比例由 objectRatio 控制。
 *
 * 全部输出成一组扁平的 SVG 图元（描边 / 填充 / 圆点），
 * 坐标用舞台像素，和球体共用一套坐标系。
 */

import type { OrbSettings } from "./data";
import { fmt, makeRandom, type Random } from "./random";

type Common = {
  id: number;
  /** true 时画在球体前面，让装饰看起来是穿插在球中间的 */
  front: boolean;
  color: string;
  opacity: number;
};

export type OrbShape =
  | (Common & {
      kind: "stroke";
      d: string;
      width: number;
      dash?: string;
      cap: "round" | "butt";
    })
  /** 画笔笔触、色条这类有面积的东西：用填充路径，笔画才能有粗细变化 */
  | (Common & { kind: "fill"; d: string })
  | (Common & { kind: "dot"; x: number; y: number; r: number });

/** 内置的 Omit 不会在联合类型上分发，会把三种图元压成只剩公共字段 */
type NewShape = OrbShape extends infer S ? (S extends OrbShape ? Omit<S, "id"> : never) : never;

/** 参考图里那种低饱和的杂色：墨黑、青、群青、赭石 */
const INK_COLORS = [
  "#1f2a2e",
  "#2f6f74",
  "#1d3f8f",
  "#8a6a2f",
  "#7a2f2f",
  "#4a4a44",
  "#2b7a5a",
];

/** 色条专用：比线条鲜亮，做参考图里那根彩色条 */
const BAR_COLORS = ["#d5453a", "#e79a24", "#e9d24b", "#3f9c5c", "#2f5fae", "#7a4a97"];

export function buildDecorations(s: OrbSettings, w: number, h: number): OrbShape[] {
  const rand = makeRandom(s.seed * 31 + 17);
  const base = Math.min(w, h);
  const cx = w * s.centerX;
  const cy = h * s.centerY;
  const radius = (s.clusterRadius / 100) * base;
  // 以 900px 短边为基准，换屏幕时粗细看起来才一致
  const scale = base / 900;

  const shapes: OrbShape[] = [];
  let nextId = 0;

  for (let i = 0; i < s.lineCount; i++) {
    // 装饰大多贴着核心长出来，少数甩得远一点
    const t = 0.15 + Math.pow(rand(), 1.6) * 0.95;
    const angle = rand() * Math.PI * 2;
    const ox = cx + Math.cos(angle) * t * radius * s.spreadX;
    const oy = cy + Math.sin(angle) * t * radius * s.spreadY * 0.9;
    const len = (0.25 + rand() * 0.75) * radius * s.lineLength;
    const dir = angle + (rand() - 0.5) * 1.6;

    const color = INK_COLORS[Math.floor(rand() * INK_COLORS.length)];
    const width = (0.35 + rand() * 1.1) * s.lineWidth * scale;
    const opacity = (0.35 + rand() * 0.65) * s.lineOpacity;
    const front = rand() < 0.45;

    const ctx: Ctx = {
      rand,
      color,
      width,
      opacity,
      front,
      wiggle: s.lineWiggle,
      scale,
      push: (shape) => shapes.push({ ...shape, id: nextId++ } as OrbShape),
    };

    const pick = rand();
    if (rand() < s.objectRatio) {
      if (pick < 0.26) stripeBar(ctx, ox, oy, dir, len);
      else if (pick < 0.52) beadChain(ctx, ox, oy, dir, len);
      else if (pick < 0.74) rod(ctx, ox, oy, dir, len);
      else if (pick < 0.88) ribbon(ctx, ox, oy, dir, len);
      else crossMarks(ctx, ox, oy, dir, len);
    } else {
      if (pick < 0.28) brush(ctx, ox, oy, dir, len);
      else if (pick < 0.52) coil(ctx, ox, oy, dir, len);
      else if (pick < 0.78) arc(ctx, ox, oy, dir, len);
      else burst(ctx, ox, oy, dir, len);
    }
  }

  return shapes;
}

// —————————————————————— 各种装饰 ——————————————————————

type Ctx = {
  rand: Random;
  color: string;
  width: number;
  opacity: number;
  front: boolean;
  wiggle: number;
  scale: number;
  push: (shape: NewShape) => void;
};

/** 画笔笔触：起收笔有粗细变化，所以走填充多边形而不是等宽描边 */
function brush(c: Ctx, x: number, y: number, dir: number, len: number) {
  const r = c.rand();
  const profile =
    r < 0.4
      ? // 两头尖，中间饱满
        (p: number) => Math.pow(Math.sin(Math.PI * p), 0.55)
      : r < 0.75
        ? // 起笔重、收笔甩出去
          (p: number) => Math.pow(1 - p, 0.75)
        : // 逗号一样的顿挫
          (p: number) => Math.pow(p, 0.32) * Math.pow(1 - p, 0.85);

  c.push({
    kind: "fill",
    d: brushPath(
      x,
      y,
      dir,
      // 偏长偏细才像书法笔画；太短太粗会糊成一团墨
      len * (1.2 + c.rand() * 1.1),
      (c.rand() - 0.5) * len * 0.7 * c.wiggle,
      c.width * (2.5 + c.rand() * 5.5),
      profile,
      c.rand() * 0.12
    ),
    color: c.color,
    opacity: c.opacity,
    front: c.front,
  });
}

/** 弹簧似的小卷线 */
function coil(c: Ctx, x: number, y: number, dir: number, len: number) {
  const turns = 3 + Math.floor(c.rand() * 5);
  const amp = (0.05 + c.rand() * 0.1) * len * c.wiggle;
  const steps = Math.max(24, turns * 12);
  const nx = Math.cos(dir);
  const ny = Math.sin(dir);
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const p = i / steps;
    // 越往前摆幅越大，看起来像被甩开的弹簧
    const off = Math.sin(p * turns * Math.PI * 2) * amp * (0.35 + p);
    d += `${i === 0 ? "M" : "L"}${fmt(x + nx * p * len - ny * off)} ${fmt(
      y + ny * p * len + nx * off
    )}`;
  }
  c.push({ kind: "stroke", d, color: c.color, width: c.width, opacity: c.opacity, cap: "round", front: c.front });
}

/** 长长的抛物线，像抛出去的轨迹；有时候是虚线或一串点 */
function arc(c: Ctx, x: number, y: number, dir: number, len: number) {
  const r = c.rand();
  const dotted = r < 0.22;
  const dashed = !dotted && r < 0.45;
  const width = dotted ? c.width * 1.4 : c.width;
  c.push({
    kind: "stroke",
    d: arcPath(x, y, dir, len * 1.6, (c.rand() - 0.5) * len * 0.9 * c.wiggle),
    color: c.color,
    width,
    opacity: c.opacity,
    dash: dotted ? `0.1 ${width * 6}` : dashed ? `${width * 4} ${width * 5}` : undefined,
    cap: "round",
    front: c.front,
  });
}

/** 从一点炸开的短毛刺 */
function burst(c: Ctx, x: number, y: number, dir: number, len: number) {
  const spokes = 5 + Math.floor(c.rand() * 9);
  let d = "";
  for (let k = 0; k < spokes; k++) {
    const a = dir + (k / spokes) * Math.PI * (0.7 + c.rand() * 0.8);
    const r0 = len * 0.12;
    const r1 = len * (0.3 + c.rand() * 0.45);
    d += `M${fmt(x + Math.cos(a) * r0)} ${fmt(y + Math.sin(a) * r0)}L${fmt(
      x + Math.cos(a) * r1
    )} ${fmt(y + Math.sin(a) * r1)}`;
  }
  c.push({
    kind: "stroke",
    d,
    color: c.color,
    width: c.width * 0.7,
    opacity: c.opacity,
    cap: "round",
    front: c.front,
  });
}

/** 色条 / 刻度尺：一根被切成小段的长条，彩色或黑白相间 */
function stripeBar(c: Ctx, x: number, y: number, dir: number, len: number) {
  const rainbow = c.rand() < 0.45;
  const segs = 5 + Math.floor(c.rand() * 9);
  const half = c.width * (1.6 + c.rand() * 3.4);
  const barLen = len * (0.7 + c.rand() * 0.6);

  for (let k = 0; k < segs; k++) {
    // 黑白刻度条隔一段空一段，彩条则段段填满
    if (!rainbow && k % 2 === 1) continue;
    c.push({
      kind: "fill",
      d: barSegment(x, y, dir, (k / segs) * barLen, ((k + 1) / segs) * barLen, half),
      color: rainbow ? BAR_COLORS[k % BAR_COLORS.length] : c.color,
      opacity: c.opacity * (rainbow ? 1 : 0.95),
      front: c.front,
    });
  }
}

/** 串珠链：沿着一条弧线由大到小排开的小圆点 */
function beadChain(c: Ctx, x: number, y: number, dir: number, len: number) {
  const beads = 8 + Math.floor(c.rand() * 18);
  const bend = (c.rand() - 0.5) * len * 1.1 * c.wiggle;
  const r0 = c.width * (1.4 + c.rand() * 2.2);
  for (let k = 0; k <= beads; k++) {
    const p = k / beads;
    const pt = arcPoint(x, y, dir, len * 1.4, bend, p);
    c.push({
      kind: "dot",
      x: pt.x,
      y: pt.y,
      // 由粗到细，再叠一点抖动，免得像等距的机械排列
      r: Math.max(0.4, r0 * (1 - p * 0.65) * (0.75 + c.rand() * 0.5)),
      color: c.color,
      opacity: c.opacity,
      front: c.front,
    });
  }
}

/** 细杆：一根直线，一头带个小球，像插在画面里的针 */
function rod(c: Ctx, x: number, y: number, dir: number, len: number) {
  const nx = Math.cos(dir);
  const ny = Math.sin(dir);
  const rodLen = len * (0.8 + c.rand() * 1.2);
  const ex = x + nx * rodLen;
  const ey = y + ny * rodLen;

  c.push({
    kind: "stroke",
    d: `M${fmt(x)} ${fmt(y)}L${fmt(ex)} ${fmt(ey)}`,
    color: c.color,
    width: c.width * (1 + c.rand() * 1.6),
    opacity: c.opacity,
    cap: "round",
    front: c.front,
  });
  c.push({
    kind: "dot",
    x: ex,
    y: ey,
    r: c.width * (1.6 + c.rand() * 2.4),
    color: c.color,
    opacity: c.opacity,
    front: c.front,
  });

  // 另一头偶尔加一道横向短刻度，更像量具
  if (c.rand() < 0.5) {
    const px = -ny * c.width * 4;
    const py = nx * c.width * 4;
    c.push({
      kind: "stroke",
      d: `M${fmt(x + px)} ${fmt(y + py)}L${fmt(x - px)} ${fmt(y - py)}`,
      color: c.color,
      width: c.width,
      opacity: c.opacity,
      cap: "butt",
      front: c.front,
    });
  }
}

/** 飘带：一条来回绕的宽笔触，比画笔更长更飘 */
function ribbon(c: Ctx, x: number, y: number, dir: number, len: number) {
  const nx = Math.cos(dir);
  const ny = Math.sin(dir);
  const total = len * (1.4 + c.rand() * 1.4);
  const waves = 1.5 + c.rand() * 2;
  const amp = total * (0.1 + c.rand() * 0.18) * c.wiggle;
  const halfMax = c.width * (2 + c.rand() * 4);
  const steps = 60;

  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = i / steps;
    const off = Math.sin(p * waves * Math.PI * 2) * amp;
    const px = x + nx * p * total - ny * off;
    const py = y + ny * p * total + nx * off;
    // 切线方向随波形转，宽度沿长度渐收，飘带才有「翻面」的感觉
    const dOff = Math.cos(p * waves * Math.PI * 2) * waves * Math.PI * 2 * amp;
    const tx = nx * total - ny * dOff;
    const ty = ny * total + nx * dOff;
    const l = Math.hypot(tx, ty) || 1;
    const halfW = halfMax * Math.pow(Math.sin(Math.PI * p), 0.4) * (0.5 + 0.5 * Math.abs(Math.cos(p * waves * Math.PI * 2)));
    left.push(`${fmt(px - (ty / l) * halfW)} ${fmt(py + (tx / l) * halfW)}`);
    right.push(`${fmt(px + (ty / l) * halfW)} ${fmt(py - (tx / l) * halfW)}`);
  }

  c.push({
    kind: "fill",
    d: `M${left.join("L")}L${right.reverse().join("L")}Z`,
    color: c.color,
    opacity: c.opacity * 0.85,
    front: c.front,
  });
}

/** 散落的十字刻度 */
function crossMarks(c: Ctx, x: number, y: number, dir: number, len: number) {
  const marks = 3 + Math.floor(c.rand() * 5);
  const nx = Math.cos(dir);
  const ny = Math.sin(dir);
  let d = "";
  for (let k = 0; k < marks; k++) {
    const p = (k / marks) * len * 1.5 + c.rand() * len * 0.2;
    const jitter = (c.rand() - 0.5) * len * 0.4;
    const mx = x + nx * p - ny * jitter;
    const my = y + ny * p + nx * jitter;
    const size = c.width * (2 + c.rand() * 3);
    d += `M${fmt(mx - size)} ${fmt(my)}L${fmt(mx + size)} ${fmt(my)}`;
    d += `M${fmt(mx)} ${fmt(my - size)}L${fmt(mx)} ${fmt(my + size)}`;
  }
  c.push({
    kind: "stroke",
    d,
    color: c.color,
    width: c.width,
    opacity: c.opacity,
    cap: "round",
    front: c.front,
  });
}

// —————————————————————— 几何工具 ——————————————————————

/** 单段二次贝塞尔，bend 控制弯曲方向和程度 */
function arcPath(x: number, y: number, dir: number, len: number, bend: number) {
  const { ex, ey, mx, my } = arcControls(x, y, dir, len, bend);
  return `M${fmt(x)} ${fmt(y)}Q${fmt(mx)} ${fmt(my)} ${fmt(ex)} ${fmt(ey)}`;
}

function arcPoint(x: number, y: number, dir: number, len: number, bend: number, p: number) {
  const { ex, ey, mx, my } = arcControls(x, y, dir, len, bend);
  const u = 1 - p;
  return {
    x: u * u * x + 2 * u * p * mx + p * p * ex,
    y: u * u * y + 2 * u * p * my + p * p * ey,
  };
}

function arcControls(x: number, y: number, dir: number, len: number, bend: number) {
  const nx = Math.cos(dir);
  const ny = Math.sin(dir);
  return {
    ex: x + nx * len,
    ey: y + ny * len,
    mx: x + nx * len * 0.5 - ny * bend,
    my: y + ny * len * 0.5 + nx * bend,
  };
}

/**
 * 把一条二次贝塞尔「加粗」成一个闭合多边形：
 * 沿曲线采样，按 profile 给出的粗细往两侧偏移，去程接回程闭合。
 * SVG 的描边宽度是恒定的，想要毛笔那种提按变化只能这么做。
 */
function brushPath(
  x: number,
  y: number,
  dir: number,
  len: number,
  bend: number,
  maxWidth: number,
  profile: (p: number) => number,
  wobble: number
) {
  const { ex, ey, mx, my } = arcControls(x, y, dir, len, bend);
  const steps = 30;
  const left: string[] = [];
  const right: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const p = i / steps;
    const u = 1 - p;
    const px = u * u * x + 2 * u * p * mx + p * p * ex;
    const py = u * u * y + 2 * u * p * my + p * p * ey;

    // 切线（贝塞尔一阶导），法线就是它转 90°
    const tx = 2 * u * (mx - x) + 2 * p * (ex - mx);
    const ty = 2 * u * (my - y) + 2 * p * (ey - my);
    const l = Math.hypot(tx, ty) || 1;

    const half = maxWidth * 0.5 * profile(p) * (1 + Math.sin(p * 9.1) * wobble);
    left.push(`${fmt(px - (ty / l) * half)} ${fmt(py + (tx / l) * half)}`);
    right.push(`${fmt(px + (ty / l) * half)} ${fmt(py - (tx / l) * half)}`);
  }

  return `M${left.join("L")}L${right.reverse().join("L")}Z`;
}

/** 长条上的一小段：沿 dir 从 from 到 to、两侧各 half 宽的四边形 */
function barSegment(
  x: number,
  y: number,
  dir: number,
  from: number,
  to: number,
  half: number
) {
  const nx = Math.cos(dir);
  const ny = Math.sin(dir);
  const px = -ny * half;
  const py = nx * half;
  const ax = x + nx * from;
  const ay = y + ny * from;
  const bx = x + nx * to;
  const by = y + ny * to;
  return `M${fmt(ax + px)} ${fmt(ay + py)}L${fmt(bx + px)} ${fmt(by + py)}L${fmt(
    bx - px
  )} ${fmt(by - py)}L${fmt(ax - px)} ${fmt(ay - py)}Z`;
}
