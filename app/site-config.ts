/**
 * 网站的常用可调参数。
 *
 * 日常修改优先改这个文件：文字、模型路径、相机、灯光、背景、网格和渲染质量
 * 都集中在这里。更详细的说明见项目根目录的 README.md。
 */
export const SITE_CONTENT = {
  header: {
    brand: "YUJIN® / SELECTED WORKS",
    status: "LONDON · 2023—2026",
    tableLabel: "TABLE",
    contactLabel: "CONTACT ↗",
    contactHref: "mailto:jyu29012@gmail.com",
  },
  columns: {
    leftLabel: "Side A",
    rightLabel: "Side B",
    profile: [
      { title: "YUJIN", note: "(LONDON)" },
      { title: "ARTIST / DESIGNER", note: "" },
      { title: "SPATIAL PRACTITIONER", note: "" },
      { title: "MAKER / RESEARCHER", note: "" },
    ],
    links: [
      { title: "RESUME / CV", note: "(01)", href: "/resume" },
      { title: "PORTFOLIO / SELECTED WORKS", note: "(02)", href: "/portfolio" },
    ],
  },
  footer: [
    "YUJIN · ARTIST / DESIGNER · LONDON",
    "CLICK THE TABLE TO ENTER / 按 ESC 返回",
    "DRAG LEFT / RIGHT TO ORBIT · © 2026",
  ],
  focus: {
    eyebrow: "TABLE / 01",
    titleLines: ["RESONANT", "FIELD"],
    note: "CLICK THE INSTALLATION TO OPEN THE FULL PROJECT / 点击模型进入作品详情",
    returnLabel: "← OVERVIEW",
    returnKey: "ESC",
  },
  loading: {
    progressPrefix: "LOADING LIVE MODEL",
    error: "MODEL UNAVAILABLE / CHECK GLB FILE",
  },
  deskSlots: [
    { number: "01", title: "RESONANT FIELD", state: "OPEN ↗" },
    { number: "02", title: "FUTURE MODEL", state: "RESERVED" },
    { number: "03", title: "FUTURE MODEL", state: "RESERVED" },
  ],
} as const;

export const SCENE_SETTINGS = {
  model: {
    // 替换 GLB 后修改 v= 后面的数字，避免浏览器继续使用旧缓存。
    url: "/models/scene.glb?v=20260813-2",
    targetWidth: 13.4,
    // 整体模型水平旋转角度。正数向左转，负数向右转。
    rotationYDegrees: 0,
    materialEnvironmentIntensity: 0.65,
  },
  studio: {
    // 反射棚提供金属所需的明暗带；背景仍由 renderer.background 独立控制。
    environmentIntensity: 0.82,
    softboxIntensity: 2.8,
  },
  metalSurfaces: {
    tabletop: {
      color: "#929795",
      metalness: 0.78,
      roughness: 0.34,
      reflectionMultiplier: 1.48,
      bumpScale: 0.008,
    },
    frame: {
      color: "#b4b8b6",
      metalness: 0.9,
      roughness: 0.22,
      reflectionMultiplier: 1.72,
      bumpScale: 0.003,
    },
    darkInset: {
      color: "#303538",
      metalness: 0.62,
      roughness: 0.36,
    },
    // 0 关闭微表面，1 为当前的轻微拉丝效果。
    detailStrength: 0.72,
  },
  foliage: {
    // 植被透明贴图使用裁切而不是 BLEND，可避免换到右视角后土地透过草片。
    materialNamePrefix: "Lime.",
    alphaTest: 0.32,
    normalStrength: 0.82,
    anisotropy: 8,
    // 将鲜绿草地压成偏灰的苔藓色，使其与灰色桌面和作品图统一。
    saturation: 0.42,
    brightness: 0.96,
    tint: "#d7d0bf",
  },
  darkMaterials: {
    // GLB 中部分桌板/框架材质接近纯黑；稍微抬高黑位才能让灯光显出表面结构。
    threshold: 0.035,
    minimumColor: "#1b1e20",
    roughness: 0.64,
    maxMetalness: 0.28,
  },
  projectSprite: {
    // 01 号作品的像素小模型。xRatio / zRatio 以桌面中心为 0，范围通常在 -0.5 到 0.5。
    url: "/images/resonant-field-pixel-sprite-muted.png?v=20260813-1",
    xRatio: -0.23,
    zRatio: 0.03,
    heightRatio: 0.17,
    minHeight: 0.82,
    maxHeight: 1.38,
    overviewScale: 0.76,
    focusedScale: 0.94,
    overviewOpacity: 0.48,
    focusedOpacity: 0.68,
    alphaTest: 0.025,
    bobAmplitude: 0.022,
    bobSpeed: 1.35,
  },
  camera: {
    fov: 31,
    near: 0.05,
    far: 160,
    loadingPosition: [0, 6, 14],
    loadingTarget: [0, 1.8, 0],
    // 数字越小镜头越近；0.88 比上一版约放大 14%。
    overviewMargin: 0.88,
    overviewElevation: 0.135,
    deskMargin: 1.08,
    deskElevation: 0.34,
    deskAzimuthDegrees: 30,
    focusDurationMs: 1250,
    returnDurationMs: 950,
  },
  interaction: {
    orbitLimitDegrees: 12,
    dragSensitivity: 0.0032,
    clickMovementThreshold: 8,
  },
  renderer: {
    background: "#f3f3f0",
    // 提高整体中间调，让黑色框架和桌面保留颜色但显出结构细节。
    exposure: 1.14,
    // 2 会比 1.5 更清晰，但高分屏 GPU 开销更高；移动端卡顿可改回 1.5。
    maxPixelRatio: 2,
    antialias: true,
    shadows: true,
    fogNear: 24,
    fogFar: 58,
  },
  lights: {
    ambient: { color: "#ffffff", intensity: 1.30 },
    hemisphere: {
      skyColor: "#ffffff",
      groundColor: "#c7c7bd",
      intensity: 1.46,
    },
    key: { color: "#fffaf1", intensity: 2.58, position: [-7, 14, 11] },
    // 提高右前方补光，打开桌面下方和植被内部的暗部。
    fill: { color: "#eef4ff", intensity: 1.82, position: [9, 9, 9] },
    // 背光用于分离黑色框架与白色背景，不参与投射阴影。
    rim: { color: "#ffffff", intensity: 1.22, position: [0, 11, -9] },
    shadows: {
      mapSize: 2048,
      cameraSize: 10,
      near: 0.5,
      far: 36,
      bias: -0.00015,
      normalBias: 0.025,
    },
  },
  floor: {
    size: 80,
    y: -0.04,
    color: "#f3f3f0",
    roughness: 1,
    metalness: 0,
  },
  grid: {
    size: 80,
    divisions: 80,
    centerColor: "#c5c5bd",
    lineColor: "#d9d9d3",
    y: -0.025,
    opacity: 0.58,
  },
} as const;
