/**
 * 悬浮球体星团的全部可调参数。
 *
 * 页面上的控制面板直接读写这份结构，调好之后点「复制配置」，
 * 把 JSON 粘回下面的 defaultOrbSettings 就固化成默认效果了。
 */

export type OrbSettings = {
  /** 随机种子：同一个种子永远生成同一团球，方便调好了再固定下来 */
  seed: number;

  // —— 星团 ——
  count: number;
  /** 星团半径，按舞台短边的百分比算 */
  clusterRadius: number;
  /** 向心聚集度：越大，每颗球越往自己那圈的内沿挤——大球结团、小球越往外越稀 */
  coreBias: number;
  /**
   * 小球避心：小球的禁入半径，1 = 最小的球完全被挡在星团半径之外。
   * 核心因此只留给大球。中等个头的球受影响很小，仍会挨着核心。
   */
  coreClearance: number;
  /** 小球散布：小球能飘到星团半径的多少倍之外 */
  scatterReach: number;
  spreadX: number;
  spreadY: number;
  /** 外围球往下坠落的程度，做出参考图里往下飘散的尾巴 */
  fallout: number;
  /** 星团中心的纵向位置（0 = 顶部，1 = 底部） */
  centerY: number;
  /** 星团中心的横向位置（0 = 左侧，1 = 右侧） */
  centerX: number;

  // —— 球体 ——
  minSize: number;
  maxSize: number;
  /** 尺寸分布：越大则大球越少、小球越多 */
  sizeFalloff: number;
  /** 高光强度 */
  gloss: number;
  /** 暗部/明暗交界强度 */
  shade: number;
  /**
   * 金属度：高光更亮更硬、漫反射更暗、对比更强。
   * 0 = 通透的玻璃珠，1 = 打磨过的金属球。
   */
  metalness: number;
  /** 粗糙度：0 = 镜面（高光是一个点），1 = 磨砂（高光摊成一大片） */
  roughness: number;
  /** 边缘亮边（菲涅尔）：玻璃球的轮廓永远比中心亮，这一圈决定「像不像玻璃」 */
  rim: number;
  /**
   * 光源方向（度）。全场共用一个光源——每颗球的高光各朝各的，
   * 是最容易让一堆球看起来「不在同一个空间里」的原因。
   * 0 = 右，90 = 下，180 = 左，270 = 上。
   */
  lightAngle: number;
  /** 烟熏：往球体里灌深灰，做烟熏玻璃那种通透但压暗的质感 */
  smoke: number;
  /** 投影强度 */
  shadow: number;
  saturation: number;
  /** 景深虚化：远处的球会糊一点 */
  depthBlur: number;

  // —— 运动 ——
  driftSpeed: number;
  driftAmount: number;
  /** 整团缓慢自转 */
  swirl: number;
  /** 鼠标视差最大位移（px） */
  parallax: number;

  // —— 装饰物 ——
  lineCount: number;
  lineLength: number;
  lineOpacity: number;
  lineWiggle: number;
  lineWidth: number;
  /**
   * 物件占比：0 = 全是线条（卷线 / 抛物线 / 毛刺 / 画笔笔触），
   * 1 = 全是物件（色条、串珠链、细杆、飘带、十字刻度）。
   */
  objectRatio: number;

  // —— 画面 ——
  background: string;
};

export const defaultOrbSettings: OrbSettings = {
  seed: 7,

  count: 92,
  clusterRadius: 25,
  coreBias: 3.6,
  coreClearance: 0.45,
  scatterReach: 1.6,
  spreadX: 1.15,
  spreadY: 0.9,
  fallout: 1.1,
  centerY: 0.38,
  centerX: 0.5,

  minSize: 0.9,
  maxSize: 7,
  sizeFalloff: 2.4,
  gloss: 0.55,
  shade: 0.45,
  metalness: 0.32,
  roughness: 0.26,
  rim: 0.7,
  lightAngle: 228,
  smoke: 0.18,
  shadow: 0.35,
  saturation: 1,
  depthBlur: 0.6,

  driftSpeed: 0.5,
  driftAmount: 1,
  swirl: 0.12,
  parallax: 26,

  lineCount: 30,
  lineLength: 0.7,
  lineOpacity: 0.75,
  lineWiggle: 1,
  lineWidth: 1,
  objectRatio: 0.38,

  background: "#fbfbf9",
};

export type OrbControl = {
  key: Exclude<keyof OrbSettings, "background" | "seed">;
  label: string;
  min: number;
  max: number;
  step: number;
  /** 显示时乘以这个数，纯粹为了读数好看（比如把 0.55 显示成 55） */
  display?: number;
  unit?: string;
};

export type OrbControlGroup = {
  title: string;
  controls: OrbControl[];
};

export const orbControlGroups: OrbControlGroup[] = [
  {
    title: "星团",
    controls: [
      { key: "count", label: "球数量", min: 4, max: 260, step: 1 },
      { key: "clusterRadius", label: "星团半径", min: 5, max: 60, step: 0.5, unit: "%" },
      { key: "coreBias", label: "向心聚集", min: 0.6, max: 12, step: 0.1 },
      { key: "coreClearance", label: "小球避心", min: 0, max: 1, step: 0.02, display: 100 },
      { key: "scatterReach", label: "小球散布", min: 0, max: 3, step: 0.05, display: 100 },
      { key: "spreadX", label: "横向铺开", min: 0.3, max: 2.4, step: 0.05 },
      { key: "spreadY", label: "纵向铺开", min: 0.3, max: 2.4, step: 0.05 },
      { key: "fallout", label: "坠落散开", min: 0, max: 3, step: 0.05 },
      { key: "centerY", label: "中心高度", min: 0.1, max: 0.9, step: 0.01, display: 100, unit: "%" },
      { key: "centerX", label: "中心水平", min: 0.1, max: 0.9, step: 0.01, display: 100, unit: "%" },
    ],
  },
  {
    title: "球体",
    controls: [
      { key: "minSize", label: "最小直径", min: 0.3, max: 8, step: 0.1, unit: "%" },
      { key: "maxSize", label: "最大直径", min: 1, max: 26, step: 0.2, unit: "%" },
      { key: "sizeFalloff", label: "大小分布", min: 0.5, max: 6, step: 0.1 },
      { key: "gloss", label: "高光", min: 0, max: 1.4, step: 0.02, display: 100 },
      { key: "roughness", label: "粗糙度", min: 0, max: 1, step: 0.02, display: 100 },
      { key: "metalness", label: "金属度", min: 0, max: 1, step: 0.02, display: 100 },
      { key: "rim", label: "边缘亮边", min: 0, max: 1.6, step: 0.02, display: 100 },
      { key: "lightAngle", label: "光源方向", min: 0, max: 360, step: 1, unit: "°" },
      { key: "smoke", label: "烟熏", min: 0, max: 1, step: 0.02, display: 100 },
      { key: "shade", label: "暗部", min: 0, max: 1.2, step: 0.02, display: 100 },
      { key: "shadow", label: "投影", min: 0, max: 1.2, step: 0.02, display: 100 },
      { key: "saturation", label: "饱和度", min: 0, max: 2, step: 0.02, display: 100 },
      { key: "depthBlur", label: "景深虚化", min: 0, max: 3, step: 0.05, display: 100 },
    ],
  },
  {
    title: "运动",
    controls: [
      { key: "driftSpeed", label: "漂浮速度", min: 0, max: 3, step: 0.02, display: 100 },
      { key: "driftAmount", label: "漂浮幅度", min: 0, max: 4, step: 0.05, display: 100 },
      { key: "swirl", label: "整体旋转", min: -1, max: 1, step: 0.01, display: 100 },
      { key: "parallax", label: "鼠标视差", min: 0, max: 90, step: 1, unit: "px" },
    ],
  },
  {
    title: "装饰物",
    controls: [
      { key: "lineCount", label: "装饰数量", min: 0, max: 90, step: 1 },
      { key: "objectRatio", label: "物件占比", min: 0, max: 1, step: 0.02, display: 100 },
      { key: "lineLength", label: "尺寸长度", min: 0.2, max: 2.5, step: 0.05, display: 100 },
      { key: "lineWiggle", label: "扭曲程度", min: 0, max: 3, step: 0.05, display: 100 },
      { key: "lineWidth", label: "线条粗细", min: 0.2, max: 4, step: 0.1, display: 100 },
      { key: "lineOpacity", label: "整体浓度", min: 0, max: 1, step: 0.02, display: 100 },
    ],
  },
];
