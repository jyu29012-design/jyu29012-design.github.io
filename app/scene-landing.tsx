"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { SCENE_SETTINGS, SITE_CONTENT } from "./site-config";
import { ProjectOrbOverlay } from "./orbs/project-orb-overlay";
import { LandingEditorPanel } from "./landing-editor-panel";
import {
  LANDING_SETTINGS_KEY,
  applySceneEditorConfig,
  defaultLandingEditorConfig,
  readLandingEditorConfig,
  type LandingEditorConfig,
} from "./landing-editor-config";

type SceneViewportProps = {
  focused: boolean;
  onFocusDesk: () => void;
  onOpenProject: () => void;
  onReady: () => void;
  onProgress: (value: number | null) => void;
  onError: () => void;
  onProjectHover: (hovered: boolean) => void;
  sceneConfig: LandingEditorConfig["scene"];
  sceneRevision: number;
};

type View = {
  position: THREE.Vector3;
  target: THREE.Vector3;
};

type CameraMove = {
  fromPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toPosition: THREE.Vector3;
  toTarget: THREE.Vector3;
  startedAt: number;
  duration: number;
};

const FOV = SCENE_SETTINGS.camera.fov;
const ORBIT_LIMIT = THREE.MathUtils.degToRad(SCENE_SETTINGS.interaction.orbitLimitDegrees);

function easeInOutCubic(value: number) {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function createBrushedMetalTexture(maxAnisotropy: number) {
  const size = 256;
  const data = new Uint8Array(size * size);
  let seed = 104729;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y += 1) {
    const longGrain = Math.sin(y * 0.72) * 10 + Math.sin(y * 0.137) * 7;
    for (let x = 0; x < size; x += 1) {
      const fineGrain = (random() - 0.5) * 18;
      const slowVariation = Math.sin(x * 0.045 + y * 0.018) * 5;
      data[y * size + x] = THREE.MathUtils.clamp(
        Math.round(222 + longGrain + fineGrain + slowVariation),
        176,
        255,
      );
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  texture.name = "procedural-brushed-metal";
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 3);
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function frameBox(
  box: THREE.Box3,
  aspect: number,
  margin: number,
  elevation: number,
  azimuth = 0,
): View {
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const verticalFov = THREE.MathUtils.degToRad(FOV);
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * Math.max(aspect, 0.35));
  const projectedWidth = Math.hypot(size.x, size.z);
  const distance =
    Math.max(
      size.y / Math.max(2 * Math.tan(verticalFov / 2), 0.001),
      projectedWidth / Math.max(2 * Math.tan(horizontalFov / 2), 0.001),
    ) * margin;
  const angle = THREE.MathUtils.degToRad(azimuth);
  const direction = new THREE.Vector3(Math.sin(angle), elevation, Math.cos(angle)).normalize();

  return {
    position: center.clone().add(direction.multiplyScalar(distance + projectedWidth * 0.2)),
    target: center,
  };
}

function SceneViewport({
  focused,
  onFocusDesk,
  onOpenProject,
  onReady,
  onProgress,
  onError,
  onProjectHover,
  sceneConfig,
  sceneRevision,
}: SceneViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const setFocusedViewRef = useRef<(next: boolean, immediate?: boolean) => void>(() => undefined);
  const callbacksRef = useRef({ onFocusDesk, onOpenProject, onReady, onProgress, onError, onProjectHover });

  useEffect(() => {
    callbacksRef.current = { onFocusDesk, onOpenProject, onReady, onProgress, onError, onProjectHover };
  }, [onFocusDesk, onOpenProject, onReady, onProgress, onError, onProjectHover]);

  useEffect(() => {
    setFocusedViewRef.current(focused);
  }, [focused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    applySceneEditorConfig(sceneConfig);

    let disposed = false;
    let model: THREE.Group | null = null;
    let deskHitbox: THREE.Mesh | null = null;
    let projectSprite: THREE.Sprite | null = null;
    let projectSpriteMaterial: THREE.SpriteMaterial | null = null;
    let projectSpriteShadow: THREE.Mesh | null = null;
    let projectSpriteBaseY = 0;
    let projectSpriteBaseSize = 1;
    let overviewView: View | null = null;
    let deskView: View | null = null;
    let deskFocusBox: THREE.Box3 | null = null;
    const currentTarget = new THREE.Vector3();
    let cameraMove: CameraMove | null = null;
    let currentFocused = false;
    let pointerDown = { x: 0, y: 0 };
    let previousPointerX = 0;
    let activePointerId: number | null = null;
    let orbitAngle = 0;
    let orbitTarget = 0;
    let projectHovered = false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(SCENE_SETTINGS.renderer.background);
    scene.fog = new THREE.Fog(
      SCENE_SETTINGS.renderer.background,
      SCENE_SETTINGS.renderer.fogNear,
      SCENE_SETTINGS.renderer.fogFar,
    );

    const camera = new THREE.PerspectiveCamera(
      FOV,
      1,
      SCENE_SETTINGS.camera.near,
      SCENE_SETTINGS.camera.far,
    );
    camera.position.set(...SCENE_SETTINGS.camera.loadingPosition);
    currentTarget.set(...SCENE_SETTINGS.camera.loadingTarget);
    camera.lookAt(currentTarget);
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: SCENE_SETTINGS.renderer.antialias,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // AgX 保留亮金属的高光层次，避免高曝光下直接变成一块白色。
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = SCENE_SETTINGS.renderer.exposure;
    renderer.shadowMap.enabled = SCENE_SETTINGS.renderer.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnvironment = new RoomEnvironment();
    const environmentTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
    scene.environment = environmentTarget.texture;
    scene.environmentIntensity = SCENE_SETTINGS.studio.environmentIntensity;
    roomEnvironment.dispose();
    pmremGenerator.dispose();

    const brushedMetalTexture = createBrushedMetalTexture(
      renderer.capabilities.getMaxAnisotropy(),
    );

    const ambient = new THREE.AmbientLight(
      SCENE_SETTINGS.lights.ambient.color,
      SCENE_SETTINGS.lights.ambient.intensity,
    );
    const hemisphere = new THREE.HemisphereLight(
      SCENE_SETTINGS.lights.hemisphere.skyColor,
      SCENE_SETTINGS.lights.hemisphere.groundColor,
      SCENE_SETTINGS.lights.hemisphere.intensity,
    );
    const key = new THREE.DirectionalLight(
      SCENE_SETTINGS.lights.key.color,
      SCENE_SETTINGS.lights.key.intensity,
    );
    const fill = new THREE.DirectionalLight(
      SCENE_SETTINGS.lights.fill.color,
      SCENE_SETTINGS.lights.fill.intensity,
    );
    const rim = new THREE.DirectionalLight(
      SCENE_SETTINGS.lights.rim.color,
      SCENE_SETTINGS.lights.rim.intensity,
    );
    key.position.set(...SCENE_SETTINGS.lights.key.position);
    fill.position.set(...SCENE_SETTINGS.lights.fill.position);
    rim.position.set(...SCENE_SETTINGS.lights.rim.position);
    key.castShadow = SCENE_SETTINGS.renderer.shadows;
    key.shadow.mapSize.setScalar(SCENE_SETTINGS.lights.shadows.mapSize);
    key.shadow.camera.near = SCENE_SETTINGS.lights.shadows.near;
    key.shadow.camera.far = SCENE_SETTINGS.lights.shadows.far;
    key.shadow.camera.left = -SCENE_SETTINGS.lights.shadows.cameraSize;
    key.shadow.camera.right = SCENE_SETTINGS.lights.shadows.cameraSize;
    key.shadow.camera.top = SCENE_SETTINGS.lights.shadows.cameraSize;
    key.shadow.camera.bottom = -SCENE_SETTINGS.lights.shadows.cameraSize;
    key.shadow.bias = SCENE_SETTINGS.lights.shadows.bias;
    key.shadow.normalBias = SCENE_SETTINGS.lights.shadows.normalBias;
    const topSoftbox = new THREE.RectAreaLight(
      "#fffdf8",
      SCENE_SETTINGS.studio.softboxIntensity,
      8,
      4.5,
    );
    topSoftbox.position.set(-4.5, 11, 5.5);
    topSoftbox.lookAt(0, 1.5, 0);
    const sideSoftbox = new THREE.RectAreaLight(
      "#eef4ff",
      SCENE_SETTINGS.studio.softboxIntensity * 0.52,
      3,
      7,
    );
    sideSoftbox.position.set(9, 5, 1);
    sideSoftbox.lookAt(0, 1.8, 0);
    scene.add(ambient, hemisphere, key, fill, rim, topSoftbox, sideSoftbox);

    const floorMaterial = new THREE.MeshStandardMaterial({
      color: SCENE_SETTINGS.floor.color,
      roughness: SCENE_SETTINGS.floor.roughness,
      metalness: SCENE_SETTINGS.floor.metalness,
    });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(SCENE_SETTINGS.floor.size, SCENE_SETTINGS.floor.size),
      floorMaterial,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = SCENE_SETTINGS.floor.y;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(
      SCENE_SETTINGS.grid.size,
      SCENE_SETTINGS.grid.divisions,
      SCENE_SETTINGS.grid.centerColor,
      SCENE_SETTINGS.grid.lineColor,
    );
    grid.position.y = SCENE_SETTINGS.grid.y;
    const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material];
    for (const material of gridMaterials) {
      material.transparent = true;
      material.opacity = SCENE_SETTINGS.grid.opacity;
    }
    scene.add(grid);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const pointerHitsDesk = (event: PointerEvent) => {
      if (!deskHitbox) return false;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObject(deskHitbox, false).length > 0;
    };

    const pointerHitsProject = (event: PointerEvent) => {
      if (!projectSprite) return false;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObject(projectSprite, false).length > 0;
    };

    const setProjectHovered = (next: boolean) => {
      if (projectHovered === next) return;
      projectHovered = next;
      callbacksRef.current.onProjectHover(next);
    };

    const rotateView = (view: View, angle: number): View => {
      const offset = view.position
        .clone()
        .sub(view.target)
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle);
      return { position: view.target.clone().add(offset), target: view.target.clone() };
    };

    const beginCameraMove = (nextFocused: boolean, immediate = false) => {
      currentFocused = nextFocused;
      const next = nextFocused
        ? deskView
        : overviewView
          ? rotateView(overviewView, orbitAngle)
          : null;
      if (!next) return;

      if (immediate) {
        camera.position.copy(next.position);
        currentTarget.copy(next.target);
        camera.lookAt(currentTarget);
        cameraMove = null;
        return;
      }

      cameraMove = {
        fromPosition: camera.position.clone(),
        fromTarget: currentTarget.clone(),
        toPosition: next.position.clone(),
        toTarget: next.target.clone(),
        startedAt: performance.now(),
        duration: nextFocused
          ? SCENE_SETTINGS.camera.focusDurationMs
          : SCENE_SETTINGS.camera.returnDurationMs,
      };
    };
    setFocusedViewRef.current = beginCameraMove;

    const updateViews = (immediate = false) => {
      if (!model) return;
      const modelBox = new THREE.Box3().setFromObject(model);
      const modelSize = modelBox.getSize(new THREE.Vector3());
      const overviewBox = modelBox.clone();
      overviewBox.min.y += modelSize.y * 0.04;
      overviewView = frameBox(
        overviewBox,
        camera.aspect,
        SCENE_SETTINGS.camera.overviewMargin,
        SCENE_SETTINGS.camera.overviewElevation,
      );

      deskView = deskFocusBox
        ? frameBox(
            deskFocusBox,
            camera.aspect,
            SCENE_SETTINGS.camera.deskMargin,
            SCENE_SETTINGS.camera.deskElevation,
            SCENE_SETTINGS.camera.deskAzimuthDegrees,
          )
        : overviewView;
      beginCameraMove(currentFocused, immediate);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, SCENE_SETTINGS.renderer.maxPixelRatio),
      );
      renderer.setSize(width, height, false);
      updateViews(true);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (currentFocused) {
        const hitsProject = pointerHitsProject(event);
        setProjectHovered(hitsProject);
        canvas.style.cursor = hitsProject ? "pointer" : "default";
        return;
      }
      setProjectHovered(false);
      if (activePointerId === event.pointerId && !currentFocused) {
        const delta = event.clientX - previousPointerX;
        previousPointerX = event.clientX;
        orbitTarget = THREE.MathUtils.clamp(
          orbitTarget - delta * SCENE_SETTINGS.interaction.dragSensitivity,
          -ORBIT_LIMIT,
          ORBIT_LIMIT,
        );
        canvas.style.cursor = "grabbing";
        return;
      }
      canvas.style.cursor = pointerHitsDesk(event) ? "zoom-in" : "grab";
    };
    const onPointerDown = (event: PointerEvent) => {
      pointerDown = { x: event.clientX, y: event.clientY };
      previousPointerX = event.clientX;
      activePointerId = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      if (!currentFocused) canvas.style.cursor = "grabbing";
    };
    const onPointerUp = (event: PointerEvent) => {
      const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      activePointerId = null;
      canvas.style.cursor = currentFocused ? "pointer" : "grab";
      if (
        moved < SCENE_SETTINGS.interaction.clickMovementThreshold &&
        (currentFocused ? pointerHitsProject(event) : pointerHitsDesk(event))
      ) {
        if (currentFocused) {
          callbacksRef.current.onOpenProject();
        } else {
          callbacksRef.current.onFocusDesk();
        }
      }
    };
    const onPointerCancel = (event: PointerEvent) => {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      activePointerId = null;
      canvas.style.cursor = currentFocused ? "default" : "grab";
      setProjectHovered(false);
    };
    const onPointerLeave = () => setProjectHovered(false);

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerCancel);
    canvas.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("resize", resize);
    resize();

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      SCENE_SETTINGS.model.url,
      (gltf) => {
        if (disposed) return;
        model = gltf.scene;

        model.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          object.castShadow = true;
          object.receiveShadow = true;
          const normalizedObjectName = object.name.replace(/[._\s-]/g, "").toLowerCase();
          const isTablePart = normalizedObjectName.startsWith("实验台") || normalizedObjectName.includes("table");
          const isFramePart = normalizedObjectName.includes("框架") || normalizedObjectName.includes("frame");
          const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
          const materials = sourceMaterials.map((sourceMaterial) =>
            isTablePart || isFramePart ? sourceMaterial.clone() : sourceMaterial,
          );
          if (Array.isArray(object.material)) object.material = materials;
          else object.material = materials[0];
          for (const material of materials) {
            if (material instanceof THREE.MeshStandardMaterial) {
              material.envMapIntensity = SCENE_SETTINGS.model.materialEnvironmentIntensity;
              material.side = THREE.DoubleSide;
              material.shadowSide = THREE.DoubleSide;

              const isNearBlackUntextured =
                !material.map &&
                Math.max(material.color.r, material.color.g, material.color.b) <
                  SCENE_SETTINGS.darkMaterials.threshold;
              if (isNearBlackUntextured) {
                material.color.set(SCENE_SETTINGS.darkMaterials.minimumColor);
                material.roughness = SCENE_SETTINGS.darkMaterials.roughness;
                material.metalness = Math.min(
                  material.metalness,
                  SCENE_SETTINGS.darkMaterials.maxMetalness,
                );
              }

              if (isTablePart && !material.map) {
                const tableStyle = SCENE_SETTINGS.metalSurfaces.tabletop;
                const isDarkInset = Math.max(material.color.r, material.color.g, material.color.b) < 0.08;
                if (isDarkInset) {
                  material.color.set(SCENE_SETTINGS.metalSurfaces.darkInset.color);
                  material.metalness = SCENE_SETTINGS.metalSurfaces.darkInset.metalness;
                  material.roughness = SCENE_SETTINGS.metalSurfaces.darkInset.roughness;
                } else {
                  material.color.set(tableStyle.color);
                  material.metalness = tableStyle.metalness;
                  material.roughness = tableStyle.roughness;
                  material.envMapIntensity *= tableStyle.reflectionMultiplier;
                  material.roughnessMap = brushedMetalTexture;
                  material.bumpMap = brushedMetalTexture;
                  material.bumpScale = tableStyle.bumpScale * SCENE_SETTINGS.metalSurfaces.detailStrength;
                }
                material.needsUpdate = true;
              }

              if (isFramePart && !material.map) {
                const frameStyle = SCENE_SETTINGS.metalSurfaces.frame;
                const isDarkInsert = Math.max(material.color.r, material.color.g, material.color.b) < 0.08;
                material.color.set(
                  isDarkInsert ? SCENE_SETTINGS.metalSurfaces.darkInset.color : frameStyle.color,
                );
                material.metalness = isDarkInsert
                  ? SCENE_SETTINGS.metalSurfaces.darkInset.metalness
                  : frameStyle.metalness;
                material.roughness = isDarkInsert
                  ? SCENE_SETTINGS.metalSurfaces.darkInset.roughness
                  : frameStyle.roughness;
                material.envMapIntensity *= frameStyle.reflectionMultiplier;
                if (!isDarkInsert) {
                  material.roughnessMap = brushedMetalTexture;
                  material.bumpMap = brushedMetalTexture;
                  material.bumpScale = frameStyle.bumpScale * SCENE_SETTINGS.metalSurfaces.detailStrength;
                }
                material.needsUpdate = true;
              }

              const isFoliage = material.name.startsWith(
                SCENE_SETTINGS.foliage.materialNamePrefix,
              );
              if (isFoliage) {
                // Cutout transparency writes stable depth from every orbit angle;
                // BLEND would reveal the soil whenever grass cards overlap.
                material.transparent = false;
                material.alphaTest = SCENE_SETTINGS.foliage.alphaTest;
                material.depthWrite = true;
                material.depthTest = true;
                material.normalScale.multiplyScalar(SCENE_SETTINGS.foliage.normalStrength);
                if (material.map) {
                  material.map.anisotropy = Math.min(
                    SCENE_SETTINGS.foliage.anisotropy,
                    renderer.capabilities.getMaxAnisotropy(),
                  );
                }
                const foliageSaturation = SCENE_SETTINGS.foliage.saturation.toFixed(3);
                const foliageBrightness = SCENE_SETTINGS.foliage.brightness.toFixed(3);
                const foliageTint = new THREE.Color(SCENE_SETTINGS.foliage.tint);
                const tint = `${foliageTint.r.toFixed(3)}, ${foliageTint.g.toFixed(3)}, ${foliageTint.b.toFixed(3)}`;
                material.onBeforeCompile = (shader) => {
                  shader.fragmentShader = shader.fragmentShader.replace(
                    "#include <map_fragment>",
                    `#include <map_fragment>
                    float foliageLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
                    diffuseColor.rgb = mix(vec3(foliageLuma), diffuseColor.rgb, ${foliageSaturation});
                    diffuseColor.rgb *= vec3(${tint}) * ${foliageBrightness};`,
                  );
                };
                material.customProgramCacheKey = () => `foliage-${foliageSaturation}-${foliageBrightness}-${SCENE_SETTINGS.foliage.tint}`;
                material.needsUpdate = true;
              }
            }
          }
        });

        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const scale = SCENE_SETTINGS.model.targetWidth / Math.max(rawSize.x, rawSize.z, 0.001);
        model.scale.setScalar(scale);
        model.rotation.y = THREE.MathUtils.degToRad(SCENE_SETTINGS.model.rotationYDegrees);
        model.updateMatrixWorld(true);
        const orientedBox = new THREE.Box3().setFromObject(model);
        const orientedCenter = orientedBox.getCenter(new THREE.Vector3());
        model.position.set(-orientedCenter.x, -orientedBox.min.y, -orientedCenter.z);
        model.updateMatrixWorld(true);
        scene.add(model);

        const fittedBox = new THREE.Box3().setFromObject(model);
        const fittedSize = fittedBox.getSize(new THREE.Vector3());
        const tableBox = new THREE.Box3();
        const surfaceBox = new THREE.Box3();
        let hasTable = false;
        let hasSurface = false;

        model.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          const normalized = object.name.replace(/[._\s-]/g, "").toLowerCase();
          const isTable = normalized.startsWith("实验台") || normalized.includes("table");
          const isSurface = normalized === "实验台1" || normalized.includes("tabletop");
          if (isTable) {
            tableBox.expandByObject(object, true);
            hasTable = true;
          }
          if (isSurface) {
            surfaceBox.expandByObject(object, true);
            hasSurface = true;
          }
        });

        if (!hasTable) {
          tableBox.copy(fittedBox);
          tableBox.min.x += fittedSize.x * 0.12;
          tableBox.max.x -= fittedSize.x * 0.12;
          tableBox.min.y += fittedSize.y * 0.18;
          tableBox.max.y = tableBox.min.y + fittedSize.y * 0.34;
          tableBox.min.z += fittedSize.z * 0.18;
          tableBox.max.z -= fittedSize.z * 0.18;
        }

        const deskSurface = hasSurface ? surfaceBox : tableBox;
        const surfaceSize = deskSurface.getSize(new THREE.Vector3());
        const surfaceCenter = deskSurface.getCenter(new THREE.Vector3());
        const hitSize = new THREE.Vector3(
          Math.max(surfaceSize.x, 2),
          Math.max(surfaceSize.y, fittedSize.y * 0.16),
          Math.max(surfaceSize.z, 1.5),
        );
        const hitCenter = surfaceCenter.clone();
        hitCenter.y += hitSize.y * 0.35;
        deskHitbox = new THREE.Mesh(
          new THREE.BoxGeometry(hitSize.x, hitSize.y, hitSize.z),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
        );
        deskHitbox.position.copy(hitCenter);
        deskHitbox.userData.role = "desktop";
        scene.add(deskHitbox);

        const spriteSettings = SCENE_SETTINGS.projectSprite;
        const spriteTexture = new THREE.TextureLoader().load(spriteSettings.url);
        spriteTexture.colorSpace = THREE.SRGBColorSpace;
        spriteTexture.magFilter = THREE.NearestFilter;
        spriteTexture.minFilter = THREE.NearestFilter;
        spriteTexture.generateMipmaps = false;
        projectSpriteMaterial = new THREE.SpriteMaterial({
          map: spriteTexture,
          transparent: true,
          alphaTest: spriteSettings.alphaTest,
          depthTest: true,
          depthWrite: false,
          fog: false,
          toneMapped: false,
          opacity: spriteSettings.overviewOpacity,
        });
        projectSprite = new THREE.Sprite(projectSpriteMaterial);
        projectSpriteBaseSize = THREE.MathUtils.clamp(
          surfaceSize.x * spriteSettings.heightRatio,
          spriteSettings.minHeight,
          spriteSettings.maxHeight,
        );
        projectSpriteBaseY = deskSurface.max.y + 0.035;
        projectSprite.position.set(
          surfaceCenter.x + surfaceSize.x * spriteSettings.xRatio,
          projectSpriteBaseY,
          surfaceCenter.z + surfaceSize.z * spriteSettings.zRatio,
        );
        projectSprite.center.set(0.5, 0);
        projectSprite.scale.setScalar(projectSpriteBaseSize * spriteSettings.overviewScale);
        projectSprite.renderOrder = 4;
        projectSprite.userData.role = "project-01-pixel-model";
        scene.add(projectSprite);

        const shadowMaterial = new THREE.MeshBasicMaterial({
          color: "#243f55",
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        projectSpriteShadow = new THREE.Mesh(
          new THREE.CircleGeometry(projectSpriteBaseSize * 0.31, 24),
          shadowMaterial,
        );
        projectSpriteShadow.rotation.x = -Math.PI / 2;
        projectSpriteShadow.scale.y = 0.36;
        projectSpriteShadow.position.set(
          projectSprite.position.x,
          deskSurface.max.y + 0.012,
          projectSprite.position.z,
        );
        projectSpriteShadow.renderOrder = 3;
        scene.add(projectSpriteShadow);

        const focusBox = deskSurface.clone();
        focusBox.min.y -= fittedSize.y * 0.015;
        focusBox.max.y += fittedSize.y * 0.34;
        focusBox.expandByVector(new THREE.Vector3(fittedSize.x * 0.025, 0, fittedSize.z * 0.035));
        // Open the tabletop from a three-quarter view instead of a flat frontal elevation.
        deskFocusBox = focusBox;

        updateViews(true);
        callbacksRef.current.onProgress(100);
        callbacksRef.current.onReady();
      },
      (event) => {
        if (disposed) return;
        callbacksRef.current.onProgress(
          event.total > 0 ? Math.min(99, Math.round((event.loaded / event.total) * 100)) : null,
        );
      },
      () => {
        if (!disposed) callbacksRef.current.onError();
      },
    );

    const render = (now: number) => {
      if (cameraMove) {
        const progress = Math.min(1, (now - cameraMove.startedAt) / cameraMove.duration);
        const eased = easeInOutCubic(progress);
        camera.position.lerpVectors(cameraMove.fromPosition, cameraMove.toPosition, eased);
        currentTarget.lerpVectors(cameraMove.fromTarget, cameraMove.toTarget, eased);
        camera.lookAt(currentTarget);
        if (progress >= 1) cameraMove = null;
      } else if (!currentFocused && overviewView) {
        orbitAngle = THREE.MathUtils.lerp(orbitAngle, orbitTarget, 0.085);
        const orbitView = rotateView(overviewView, orbitAngle);
        camera.position.lerp(orbitView.position, 0.12);
        currentTarget.lerp(orbitView.target, 0.12);
        camera.lookAt(currentTarget);
      }

      if (projectSprite && projectSpriteMaterial) {
        const spriteSettings = SCENE_SETTINGS.projectSprite;
        const focusAmount = currentFocused ? 1 : 0;
        const targetScale = projectSpriteBaseSize * (
          currentFocused ? spriteSettings.focusedScale : spriteSettings.overviewScale
        );
        const nextScale = THREE.MathUtils.lerp(projectSprite.scale.x, targetScale, 0.085);
        const bob = Math.sin((now / 1000) * spriteSettings.bobSpeed) *
          spriteSettings.bobAmplitude * (0.42 + focusAmount * 0.58);
        projectSprite.scale.setScalar(nextScale);
        projectSprite.position.y = projectSpriteBaseY + bob;
        projectSpriteMaterial.opacity = THREE.MathUtils.lerp(
          projectSpriteMaterial.opacity,
          currentFocused ? spriteSettings.focusedOpacity : spriteSettings.overviewOpacity,
          0.1,
        );
        if (projectSpriteShadow) {
          const shadowMaterial = projectSpriteShadow.material as THREE.MeshBasicMaterial;
          const bobRatio = spriteSettings.bobAmplitude > 0
            ? Math.min(1, Math.abs(bob) / spriteSettings.bobAmplitude)
            : 0;
          shadowMaterial.opacity = 0.1 + (1 - bobRatio) * 0.06;
        }
      }
      renderer.render(scene, camera);
    };
    renderer.setAnimationLoop(render);

    return () => {
      disposed = true;
      setFocusedViewRef.current = () => undefined;
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      callbacksRef.current.onProjectHover(false);
      projectSpriteMaterial?.map?.dispose();
      projectSpriteMaterial?.dispose();
      brushedMetalTexture.dispose();
      environmentTarget.dispose();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      });
      renderer.dispose();
    };
  }, [sceneRevision]);

  return (
    <canvas
      ref={canvasRef}
      className="scene-canvas"
      tabIndex={0}
      aria-label={focused
        ? "Resonant Field project model. Press Enter or click the model to open the project detail page."
        : "Interactive 3D studio model. Drag left or right to orbit; click the tabletop to move closer."}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (focused) onOpenProject();
          else onFocusDesk();
        }
      }}
    />
  );
}

export function SceneLanding() {
  const [focused, setFocused] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState<number | null>(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorConfig, setEditorConfig] = useState<LandingEditorConfig>(defaultLandingEditorConfig);
  const [editorSaved, setEditorSaved] = useState(true);
  const [sceneRevision, setSceneRevision] = useState(0);
  const [hoveredProject, setHoveredProject] = useState(false);
  const sceneReadoutRef = useRef<HTMLDivElement>(null);

  const focusDesk = useCallback(() => setFocused(true), []);
  const returnToOverview = useCallback(() => setFocused(false), []);
  const openResonantField = useCallback(() => {
    window.location.href = "/portfolio/resonant-field";
  }, []);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => setFailed(true), []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = readLandingEditorConfig();
    setEditorOpen(params.get("edit") === "landing");
    setEditorConfig(next);
    applySceneEditorConfig(next.scene);
    setSceneRevision((value) => value + 1);
  }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFocused(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const content = editorConfig.content;
  const layoutStyle = {
    "--landing-split-left": `${editorConfig.layout.splitLeft}%`,
    "--landing-split-right": `${100 - editorConfig.layout.splitLeft}%`,
    "--landing-left-font": `${editorConfig.layout.leftFontVw}vw`,
    "--landing-right-font": `${editorConfig.layout.rightFontVw}vw`,
    "--landing-content-x": `${editorConfig.layout.contentPaddingX}px`,
    "--landing-content-top": `${editorConfig.layout.contentPaddingTop}px`,
  } as React.CSSProperties;

  const changeEditorConfig = (next: LandingEditorConfig) => {
    setEditorConfig(next);
    setEditorSaved(false);
  };
  const saveEditorConfig = () => {
    localStorage.setItem(LANDING_SETTINGS_KEY, JSON.stringify(editorConfig));
    setEditorSaved(true);
  };
  const apply3D = () => {
    localStorage.setItem(LANDING_SETTINGS_KEY, JSON.stringify(editorConfig));
    applySceneEditorConfig(editorConfig.scene);
    setSceneRevision((value) => value + 1);
    setEditorSaved(true);
  };
  const resetEditor = () => {
    localStorage.removeItem(LANDING_SETTINGS_KEY);
    setEditorConfig(defaultLandingEditorConfig);
    applySceneEditorConfig(defaultLandingEditorConfig.scene);
    setSceneRevision((value) => value + 1);
    setEditorSaved(true);
  };
  const downloadEditorConfig = () => {
    const blob = new Blob([JSON.stringify(editorConfig, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "personalweb-landing-settings.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const moveSceneReadout = (event: React.PointerEvent<HTMLElement>) => {
    const readout = sceneReadoutRef.current;
    if (!readout || event.pointerType === "touch") return;
    const coordinate = readout.firstElementChild;
    const target = readout.lastElementChild;
    if (coordinate) {
      coordinate.textContent = `X ${(event.clientX / window.innerWidth).toFixed(3)}  Y ${(event.clientY / window.innerHeight).toFixed(3)}`;
    }
    if (target) {
      target.textContent = focused
        ? hoveredProject ? "TARGET / 01 RESONANT FIELD" : "DESK VIEW / SELECT OBJECT"
        : "SCENE / ORBIT · CLICK TABLE";
    }
    readout.style.opacity = "1";
    readout.style.transform = `translate3d(${event.clientX + 16}px, ${event.clientY + 14}px, 0)`;
  };
  const hideSceneReadout = () => {
    if (sceneReadoutRef.current) sceneReadoutRef.current.style.opacity = "0";
  };

  return (
    <main
      className={`landing ${focused ? "is-focused" : ""} ${editorOpen ? "is-editing-landing" : ""}`}
      style={layoutStyle}
      onPointerMove={moveSceneReadout}
      onPointerLeave={hideSceneReadout}
    >
      <SceneViewport
        focused={focused}
        onFocusDesk={focusDesk}
        onOpenProject={openResonantField}
        onReady={markReady}
        onProgress={setProgress}
        onError={markFailed}
        onProjectHover={setHoveredProject}
        sceneConfig={editorConfig.scene}
        sceneRevision={sceneRevision}
      />
      <ProjectOrbOverlay settingsOverride={editorConfig.orbs} fullEditing={editorOpen} />

      <div className="landing-atmosphere" aria-hidden="true">
        <i className="landing-cool-fog" />
        <i className="landing-vignette" />
        <i className="landing-grain" />
      </div>

      <div className="landing-frame" aria-hidden="true">
        <i className="landing-corner landing-corner-tl" />
        <i className="landing-corner landing-corner-tr" />
        <i className="landing-corner landing-corner-bl" />
        <i className="landing-corner landing-corner-br" />
      </div>

      <div className="scene-readout" ref={sceneReadoutRef} aria-hidden="true">
        <span>X 0.000  Y 0.000</span>
        <span>SCENE / ORBIT · CLICK TABLE</span>
      </div>

      <section className="catalogue-layer" aria-label="About Yujin">
        <div className="catalogue-grid">
          <section className="catalogue-column" aria-labelledby="side-a">
            <h1 className="column-label" id="side-a">{content.leftLabel}</h1>
            <ol>
              {content.profile.map((line, index) => (
                <li className="profile-line" key={`${line}-${index}`}><span>{line}</span></li>
              ))}
            </ol>
          </section>

          <section className="catalogue-column catalogue-column-right" aria-labelledby="side-b">
            <h1 className="column-label" id="side-b">{content.rightLabel}</h1>
            <ol>
              {[
                { title: content.portfolioLabel, note: "(01)", href: content.portfolioHref },
                { title: content.resumeLabel, note: "(02)", href: content.resumeHref },
                { title: content.contactLabel.replace(" ↗", ""), note: "(03)", href: content.contactHref },
              ].map((line) => (
                <li className="profile-line" key={line.title}>
                  <a className="profile-link" href={line.href}>
                    <span className="profile-note">{line.note}</span>
                    <span>{line.title}</span>
                    <span className="profile-arrow" aria-hidden="true"> ↗</span>
                  </a>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="landing-scene-meta" aria-label="Scene information">
          <p>SPATIAL PRACTICE INDEX</p>
          <p>REAL-TIME SCENE / WEBGL</p>
        </aside>

      </section>

      <section className="focus-interface" aria-hidden={!focused}>
        <figure className={`project-hover-preview ${hoveredProject ? "is-visible" : ""}`}>
          <img src="/images/resonant-field-hero.png" alt="Resonant Field project preview" />
          <figcaption><span>01</span><span>RESONANT FIELD</span><span>OPEN ↗</span></figcaption>
        </figure>

        <ol className="slot-list">
          {SITE_CONTENT.deskSlots.map((slot) => (
            <li key={slot.number}>
              <span>{slot.number}</span>
              <span>{slot.title}</span>
              <span>{slot.state}</span>
            </li>
          ))}
        </ol>

        <div className="focus-markers">
          <a href="/portfolio/resonant-field" aria-label="Open Resonant Field project">01</a>
          <span>02</span>
          <span>03</span>
        </div>

        <button className="return-button" type="button" onClick={returnToOverview}>
          {SITE_CONTENT.focus.returnLabel} <span>{SITE_CONTENT.focus.returnKey}</span>
        </button>
      </section>

      {!ready && !failed ? (
        <p className="loading-index" role="status">
          {SITE_CONTENT.loading.progressPrefix} {progress === null ? "…" : `${progress}%`}
        </p>
      ) : null}

      {failed ? (
        <p className="loading-index" role="status">
          {SITE_CONTENT.loading.error}
        </p>
      ) : null}

      {editorOpen ? (
        <LandingEditorPanel
          config={editorConfig}
          saved={editorSaved}
          onChange={changeEditorConfig}
          onApply3D={apply3D}
          onSave={saveEditorConfig}
          onReset={resetEditor}
          onDownload={downloadEditorConfig}
        />
      ) : null}
    </main>
  );
}
