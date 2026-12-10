/** mulberry32：小而稳的伪随机数发生器，同一个种子永远得到同一串数 */
export function makeRandom(seed: number) {
  let a = (seed >>> 0) + 0x6d2b79f5;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Random = ReturnType<typeof makeRandom>;

/** 保留一位小数就够了，路径字符串能短一大截 */
export function fmt(n: number) {
  return Math.round(n * 10) / 10;
}
