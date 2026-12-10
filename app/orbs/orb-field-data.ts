/**
 * 根据参数 + 随机种子，算出一团球。装饰物在 orbDecor.ts。
 *
 * 纯函数：同样的 settings 一定得到同样的结果，
 * 所以拖动滑块时画面是「连续变形」而不是每帧乱跳。
 * 坐标一律用舞台像素，SVG 和 DOM 共用一套坐标系。
 */

import type { OrbSettings } from "./data";
import { makeRandom } from "./random";

export type Orb = {
  id: number;
  /** 静止时的圆心（px） */
  x: number;
  y: number;
  size: number;
  /** 0 = 最远，1 = 最近；决定视差、虚化和叠放顺序 */
  z: number;
  /** 0~1，用来挑照片：照片增减时不会整团重排 */
  pick: number;
  /** 没有照片时的兜底配色 */
  hue: number;
  /** 每颗球自己的漂浮相位与节奏 */
  phase: number;
  speed: number;
  ampX: number;
  ampY: number;
  /** 贴图的偏移与缩放，让同一张照片贴在不同球上也不重样 */
  bgX: number;
  bgY: number;
  bgScale: number;
  /** 高光位置的微小扰动（-1~1）：整场共用一个光源，只留一点点不齐 */
  lightJx: number;
  lightJy: number;
};

export function buildOrbs(s: OrbSettings, w: number, h: number): Orb[] {
  const rand = makeRandom(s.seed);
  const base = Math.min(w, h);
  const cx = w * s.centerX;
  const cy = h * s.centerY;
  const radius = (s.clusterRadius / 100) * base;

  const orbs: Orb[] = [];
  for (let i = 0; i < s.count; i++) {
    // 先抽尺寸，再让尺寸决定这颗球能落在哪一圈——
    // 核心是留给大球的，小球被挡在外面，同时能飘得更远。
    const sizeT = Math.pow(rand(), s.sizeFalloff); // 0 = 最小，1 = 最大
    const small = 1 - sizeT;

    // 禁入半径用平方：中等个头的球仍然能挨着核心，把「团」撑起来，
    // 只有真正的小球才被推远。可达半径保持线性，好让个别小球甩得很出去。
    const inner = small * small * s.coreClearance;
    const outer = 1 + small * s.scatterReach;

    // 每颗球都往自己那条环带的内沿堆：
    // 大球的内沿就是圆心，于是在中心结成团；
    // 小球贴着核心外缘密、越往外越稀，是「渐渐散开」而不是「均匀铺满」。
    const p = Math.pow(rand(), s.coreBias); // 0 = 贴着内沿，1 = 甩到外沿
    const t = inner + (outer - inner) * p;

    const angle = rand() * Math.PI * 2;
    const x = cx + Math.cos(angle) * t * radius * s.spreadX;
    // 各自环带的外沿额外往下坠，形成参考图里向下飘散的尾巴
    const y =
      cy + Math.sin(angle) * t * radius * s.spreadY + p * p * radius * s.fallout;

    const sizePct = s.minSize + (s.maxSize - s.minSize) * sizeT;
    const size = (sizePct / 100) * base;

    orbs.push({
      id: i,
      x,
      y,
      size: Math.max(2, size),
      z: rand(),
      pick: rand(),
      hue: rand() * 360,
      phase: rand() * Math.PI * 2,
      speed: 0.35 + rand() * 0.9,
      ampX: 0.6 + rand() * 1.1,
      ampY: 0.5 + rand() * 1.3,
      bgX: 25 + rand() * 50,
      bgY: 25 + rand() * 50,
      bgScale: 1 + rand() * 0.5,
      lightJx: rand() * 2 - 1,
      lightJy: rand() * 2 - 1,
    });
  }

  // 小球画在上面：大球当背景，小球像浮在前面的尘埃
  return orbs.sort((a, b) => b.size - a.size);
}
