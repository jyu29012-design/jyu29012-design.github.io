import { SCENE_SETTINGS, SITE_CONTENT } from "./site-config";
import { defaultOrbSettings, type OrbSettings } from "./orbs/data";

export const LANDING_SETTINGS_KEY = "personalweb.landing.settings.v1";

export type LandingEditorConfig = {
  layout: {
    splitLeft: number;
    leftFontVw: number;
    rightFontVw: number;
    contentPaddingX: number;
    contentPaddingTop: number;
  };
  content: {
    brand: string;
    status: string;
    tableLabel: string;
    contactLabel: string;
    contactHref: string;
    leftLabel: string;
    rightLabel: string;
    profile: [string, string, string, string];
    resumeLabel: string;
    resumeHref: string;
    portfolioLabel: string;
    portfolioHref: string;
  };
  scene: {
    modelRotationY: number;
    materialEnvironmentIntensity: number;
    studioEnvironmentIntensity: number;
    softboxIntensity: number;
    tabletopMetalness: number;
    tabletopRoughness: number;
    frameMetalness: number;
    frameRoughness: number;
    metalDetailStrength: number;
    overviewMargin: number;
    overviewElevation: number;
    deskMargin: number;
    deskElevation: number;
    deskAzimuthDegrees: number;
    exposure: number;
    ambientIntensity: number;
    hemisphereIntensity: number;
    keyIntensity: number;
    fillIntensity: number;
    rimIntensity: number;
    gridOpacity: number;
    background: string;
    foliageSaturation: number;
    foliageBrightness: number;
    foliageTint: string;
  };
  orbs: OrbSettings;
};

export const defaultLandingEditorConfig: LandingEditorConfig = {
  layout: {
    splitLeft: 35,
    leftFontVw: 2.3,
    rightFontVw: 2.3,
    contentPaddingX: 0,
    contentPaddingTop: 0,
  },
  content: {
    brand: "YUJIN®",
    status: "2023—2026",
    tableLabel: SITE_CONTENT.header.tableLabel,
    contactLabel: SITE_CONTENT.header.contactLabel,
    contactHref: SITE_CONTENT.header.contactHref,
    leftLabel: "",
    rightLabel: "",
    profile: ["YUJIN", "ARTIST / DESIGNER", "SPATIAL Designer", "MAKER / RESEARCHER"],
    resumeLabel: "RESUME / CV",
    resumeHref: SITE_CONTENT.columns.links[0].href,
    portfolioLabel: "SELECTED WORKS",
    portfolioHref: SITE_CONTENT.columns.links[1].href,
  },
  scene: {
    modelRotationY: SCENE_SETTINGS.model.rotationYDegrees,
    materialEnvironmentIntensity: 0.94,
    studioEnvironmentIntensity: SCENE_SETTINGS.studio.environmentIntensity,
    softboxIntensity: 2.7,
    tabletopMetalness: 0.62,
    tabletopRoughness: 0.48,
    frameMetalness: 0.75,
    frameRoughness: 0.44,
    metalDetailStrength: 1.5,
    overviewMargin: 0.74,
    overviewElevation: 0.08,
    deskMargin: 0.85,
    deskElevation: 0.35,
    deskAzimuthDegrees: 30,
    exposure: 1.46,
    ambientIntensity: 2.46,
    hemisphereIntensity: 0.58,
    keyIntensity: 5,
    fillIntensity: 5,
    rimIntensity: 2.65,
    gridOpacity: 0.53,
    background: "#ededed",
    foliageSaturation: 0.5,
    foliageBrightness: 1.03,
    foliageTint: "#d4d06e",
  },
  orbs: {
    ...defaultOrbSettings,
    seed: 21545,
    count: 54,
    clusterRadius: 15.5,
    coreBias: 8.2,
    coreClearance: 1,
    scatterReach: 3,
    spreadX: 1.25,
    spreadY: 1.25,
    fallout: 3,
    centerY: 0.2,
    centerX: 0.79,
    minSize: 2.1,
    maxSize: 9.4,
    sizeFalloff: 2,
    gloss: 1.4,
    shade: 0,
    metalness: 0.04,
    roughness: 1,
    rim: 1.08,
    lightAngle: 214,
    smoke: 0.6,
    shadow: 0.26,
    saturation: 2,
    depthBlur: 0.6,
    driftSpeed: 0.44,
    driftAmount: 1.1,
    swirl: 0,
    parallax: 90,
    lineCount: 54,
    lineLength: 0.75,
    lineOpacity: 0.78,
    lineWiggle: 0.15,
    lineWidth: 0.4,
    objectRatio: 0.36,
    background: "#ffffff",
  },
};

export function readLandingEditorConfig(): LandingEditorConfig {
  if (typeof window === "undefined") return defaultLandingEditorConfig;
  try {
    const raw = localStorage.getItem(LANDING_SETTINGS_KEY);
    if (!raw) return defaultLandingEditorConfig;
    const stored = JSON.parse(raw) as Partial<LandingEditorConfig>;
    const scene = { ...defaultLandingEditorConfig.scene, ...stored.scene };
    // 将上一版默认的 0.90 轻微提亮；用户自行设定的其他数值仍完整保留。
    if (stored.scene?.foliageBrightness === 0.9) scene.foliageBrightness = 0.96;
    return {
      layout: { ...defaultLandingEditorConfig.layout, ...stored.layout },
      content: { ...defaultLandingEditorConfig.content, ...stored.content },
      scene,
      orbs: { ...defaultOrbSettings, ...stored.orbs },
    };
  } catch {
    return defaultLandingEditorConfig;
  }
}

export function applySceneEditorConfig(scene: LandingEditorConfig["scene"]) {
  const settings = SCENE_SETTINGS as unknown as {
    model: { rotationYDegrees: number; materialEnvironmentIntensity: number };
    studio: { environmentIntensity: number; softboxIntensity: number };
    metalSurfaces: {
      tabletop: { metalness: number; roughness: number };
      frame: { metalness: number; roughness: number };
      detailStrength: number;
    };
    foliage: { saturation: number; brightness: number; tint: string };
    camera: { overviewMargin: number; overviewElevation: number; deskMargin: number; deskElevation: number; deskAzimuthDegrees: number };
    renderer: { exposure: number; background: string };
    lights: {
      ambient: { intensity: number };
      hemisphere: { intensity: number };
      key: { intensity: number };
      fill: { intensity: number };
      rim: { intensity: number };
    };
    grid: { opacity: number };
    floor: { color: string };
  };
  settings.model.rotationYDegrees = scene.modelRotationY;
  settings.model.materialEnvironmentIntensity = scene.materialEnvironmentIntensity;
  settings.studio.environmentIntensity = scene.studioEnvironmentIntensity;
  settings.studio.softboxIntensity = scene.softboxIntensity;
  settings.metalSurfaces.tabletop.metalness = scene.tabletopMetalness;
  settings.metalSurfaces.tabletop.roughness = scene.tabletopRoughness;
  settings.metalSurfaces.frame.metalness = scene.frameMetalness;
  settings.metalSurfaces.frame.roughness = scene.frameRoughness;
  settings.metalSurfaces.detailStrength = scene.metalDetailStrength;
  settings.foliage.saturation = scene.foliageSaturation;
  settings.foliage.brightness = scene.foliageBrightness;
  settings.foliage.tint = scene.foliageTint;
  Object.assign(settings.camera, {
    overviewMargin: scene.overviewMargin,
    overviewElevation: scene.overviewElevation,
    deskMargin: scene.deskMargin,
    deskElevation: scene.deskElevation,
    deskAzimuthDegrees: scene.deskAzimuthDegrees,
  });
  settings.renderer.exposure = scene.exposure;
  settings.renderer.background = scene.background;
  settings.floor.color = scene.background;
  settings.grid.opacity = scene.gridOpacity;
  settings.lights.ambient.intensity = scene.ambientIntensity;
  settings.lights.hemisphere.intensity = scene.hemisphereIntensity;
  settings.lights.key.intensity = scene.keyIntensity;
  settings.lights.fill.intensity = scene.fillIntensity;
  settings.lights.rim.intensity = scene.rimIntensity;
}
