"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const IMAGE_SIZE = 1254;
const MAX_STAGE = 4;
const MAX_GENERATION = 4;
const FACE_GRADE = "brightness(1) saturate(0.68) contrast(0.94)";

type Point = { x: number; y: number };
type Bounds = { x: number; y: number; width: number; height: number };

type ComponentAsset = Bounds & {
  id: number;
  face: HTMLCanvasElement;
  edge: HTMLCanvasElement;
  pixelCount: number;
  rootArea: number;
};

type MaskData = {
  width: number;
  height: number;
  labels: Int16Array;
  components: ComponentAsset[];
};

type Shard = {
  points: Point[];
  componentId: number;
  rootArea: number;
  cx: number;
  cy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationVelocity: number;
  z: number;
  vz: number;
  generation: number;
  lastSplitAngle: number | null;
  thickness: number;
};

type Ripple = { x: number; y: number; born: number };

type Chip = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotationVelocity: number;
  born: number;
  life: number;
  pale: boolean;
};

type Layout = { x: number; y: number; scale: number };
type Hit = { shard: Shard; local: Point };

const stageCopy = [
  { number: "00", cn: "待击", en: "READY" },
  { number: "01", cn: "裂隙", en: "CRACKED" },
  { number: "02", cn: "剥离", en: "SPLIT" },
  { number: "03", cn: "断裂", en: "FRACTURED" },
  { number: "04", cn: "扩散", en: "DISPERSED" },
];

function mulberry32(seed: number) {
  return () => {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function getLayout(width: number, height: number): Layout {
  const mobile = width < 680;
  const maxWidth = mobile ? width * 1.46 : Math.min(width * 0.66, 940);
  const maxHeight = mobile ? height * 1.04 : height * 1.02;
  const scale = Math.min(maxWidth / IMAGE_SIZE, maxHeight / IMAGE_SIZE);
  return {
    x: (width - IMAGE_SIZE * scale) / 2,
    y: (height - IMAGE_SIZE * scale) / 2 + height * (mobile ? 0.09 : 0.055),
    scale,
  };
}

function polygonArea(points: Point[]) {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const next = points[(i + 1) % points.length];
    sum += points[i].x * next.y - next.x * points[i].y;
  }
  return Math.abs(sum) / 2;
}

function polygonCentroid(points: Point[]): Point {
  let crossSum = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < points.length; i += 1) {
    const next = points[(i + 1) % points.length];
    const cross = points[i].x * next.y - next.x * points[i].y;
    crossSum += cross;
    x += (points[i].x + next.x) * cross;
    y += (points[i].y + next.y) * cross;
  }
  if (Math.abs(crossSum) < 0.001) {
    return {
      x: points.reduce((total, point) => total + point.x, 0) / points.length,
      y: points.reduce((total, point) => total + point.y, 0) / points.length,
    };
  }
  return { x: x / (3 * crossSum), y: y / (3 * crossSum) };
}

function makeShard(
  points: Point[],
  componentId: number,
  rootArea: number,
  generation = 0,
): Shard {
  const center = polygonCentroid(points);
  return {
    points,
    componentId,
    rootArea,
    cx: center.x,
    cy: center.y,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rotation: 0,
    rotationVelocity: 0,
    z: 0,
    vz: 0,
    generation,
    lastSplitAngle: null,
    thickness: 0,
  };
}

function pointInPolygon(point: Point, polygon: Point[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    const intersects = ((a.y > point.y) !== (b.y > point.y))
      && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || 0.0001) + a.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

function segmentImage(image: HTMLImageElement): MaskData {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = width;
  sourceCanvas.height = height;
  const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
  if (!sourceContext) throw new Error("Unable to prepare ceramic image");
  sourceContext.drawImage(image, 0, 0);
  const source = sourceContext.getImageData(0, 0, width, height);
  const labels = new Int16Array(width * height);
  const queue = new Int32Array(width * height);
  const rawComponents: Array<Bounds & { rawId: number; pixelCount: number }> = [];
  let rawId = 0;

  for (let index = 0; index < width * height; index += 1) {
    if (source.data[index * 4 + 3] <= 36 || labels[index] !== 0) continue;
    rawId += 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = index;
    labels[index] = rawId;
    let minX = index % width;
    let maxX = minX;
    let minY = Math.floor(index / width);
    let maxY = minY;
    let pixelCount = 0;

    while (head < tail) {
      const current = queue[head++];
      const x = current % width;
      const y = Math.floor(current / width);
      pixelCount += 1;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);

      for (let oy = -1; oy <= 1; oy += 1) {
        const ny = y + oy;
        if (ny < 0 || ny >= height) continue;
        for (let ox = -1; ox <= 1; ox += 1) {
          if (ox === 0 && oy === 0) continue;
          const nx = x + ox;
          if (nx < 0 || nx >= width) continue;
          const neighbor = ny * width + nx;
          if (labels[neighbor] !== 0 || source.data[neighbor * 4 + 3] <= 36) continue;
          labels[neighbor] = rawId;
          queue[tail++] = neighbor;
        }
      }
    }

    rawComponents.push({
      rawId,
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
      pixelCount,
    });
  }

  const accepted = rawComponents.filter((component) => component.pixelCount > 650);
  const remap = new Int16Array(rawId + 1);
  accepted.forEach((component, index) => {
    remap[component.rawId] = index + 1;
  });
  for (let i = 0; i < labels.length; i += 1) labels[i] = remap[labels[i]];

  const components = accepted.map((component, componentId): ComponentAsset => {
    const face = document.createElement("canvas");
    const edge = document.createElement("canvas");
    face.width = component.width;
    face.height = component.height;
    edge.width = component.width;
    edge.height = component.height;
    const faceContext = face.getContext("2d");
    const edgeContext = edge.getContext("2d");
    if (!faceContext || !edgeContext) throw new Error("Unable to prepare ceramic fragment");
    const faceData = faceContext.createImageData(component.width, component.height);
    const edgeData = edgeContext.createImageData(component.width, component.height);

    for (let localY = 0; localY < component.height; localY += 1) {
      for (let localX = 0; localX < component.width; localX += 1) {
        const sourceX = component.x + localX;
        const sourceY = component.y + localY;
        const sourceIndex = sourceY * width + sourceX;
        if (labels[sourceIndex] !== componentId + 1) continue;
        const sourceOffset = sourceIndex * 4;
        const targetOffset = (localY * component.width + localX) * 4;
        faceData.data[targetOffset] = source.data[sourceOffset];
        faceData.data[targetOffset + 1] = source.data[sourceOffset + 1];
        faceData.data[targetOffset + 2] = source.data[sourceOffset + 2];
        faceData.data[targetOffset + 3] = source.data[sourceOffset + 3];

        const hash = Math.imul(sourceX + 11, 374761393) ^ Math.imul(sourceY + 17, 668265263);
        const fine = ((hash ^ (hash >>> 13)) >>> 0) % 256;
        const grain = ((sourceX * 17 + sourceY * 29) % 19) - 9;
        const mineral = Math.sin(sourceX * 0.17 + sourceY * 0.11) * 7
          + Math.sin(sourceX * 0.037 - sourceY * 0.071) * 5;
        const pore = fine > 238 ? -54 - (fine - 238) * 1.5 : 0;
        edgeData.data[targetOffset] = Math.max(0, Math.min(255, 225 + mineral + grain * 0.55 + pore));
        edgeData.data[targetOffset + 1] = Math.max(0, Math.min(255, 210 + mineral * 0.72 + grain * 0.42 + pore * 0.82));
        edgeData.data[targetOffset + 2] = Math.max(0, Math.min(255, 191 + mineral * 0.5 + grain * 0.3 + pore * 0.62));
        edgeData.data[targetOffset + 3] = source.data[sourceOffset + 3] * (fine > 247 ? 0.72 : 1);
      }
    }
    faceContext.putImageData(faceData, 0, 0);
    edgeContext.putImageData(edgeData, 0, 0);
    return {
      id: componentId,
      x: component.x,
      y: component.y,
      width: component.width,
      height: component.height,
      face,
      edge,
      pixelCount: component.pixelCount,
      rootArea: component.width * component.height,
    };
  });

  return { width, height, labels, components };
}

function makeInitialShards(components: ComponentAsset[]) {
  return components.map((component) => makeShard([
    { x: component.x - 1, y: component.y - 1 },
    { x: component.x + component.width + 1, y: component.y - 1 },
    { x: component.x + component.width + 1, y: component.y + component.height + 1 },
    { x: component.x - 1, y: component.y + component.height + 1 },
  ], component.id, component.rootArea));
}

function sampleComponent(mask: MaskData | null, point: Point, componentId: number) {
  if (!mask) return false;
  const x = Math.max(0, Math.min(mask.width - 1, Math.round(point.x)));
  const y = Math.max(0, Math.min(mask.height - 1, Math.round(point.y)));
  return mask.labels[y * mask.width + x] === componentId + 1;
}

function pointToShardLocal(point: Point, shard: Shard): Point {
  const depthScale = Math.max(0.72, Math.min(1.36, 1 + shard.z / 980));
  const dx = (point.x - shard.cx - shard.x) / depthScale;
  const dy = (point.y - shard.cy - shard.y) / depthScale;
  const cosine = Math.cos(-shard.rotation);
  const sine = Math.sin(-shard.rotation);
  return {
    x: shard.cx + dx * cosine - dy * sine,
    y: shard.cy + dx * sine + dy * cosine,
  };
}

function findHit(shards: Shard[], mask: MaskData | null, point: Point): Hit | null {
  const sorted = [...shards].sort((a, b) => b.z - a.z || b.generation - a.generation);
  for (const shard of sorted) {
    const local = pointToShardLocal(point, shard);
    if (pointInPolygon(local, shard.points) && sampleComponent(mask, local, shard.componentId)) {
      return { shard, local };
    }
  }
  return null;
}

function signedLineDistance(point: Point, linePoint: Point, direction: Point) {
  return direction.x * (point.y - linePoint.y) - direction.y * (point.x - linePoint.x);
}

function clipPolygon(points: Point[], linePoint: Point, direction: Point, keepPositive: boolean) {
  const output: Point[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i];
    const next = points[(i + 1) % points.length];
    const currentDistance = signedLineDistance(current, linePoint, direction);
    const nextDistance = signedLineDistance(next, linePoint, direction);
    const currentInside = keepPositive ? currentDistance >= -0.001 : currentDistance <= 0.001;
    const nextInside = keepPositive ? nextDistance >= -0.001 : nextDistance <= 0.001;

    if (currentInside && nextInside) {
      output.push(next);
    } else if (currentInside && !nextInside) {
      const t = currentDistance / (currentDistance - nextDistance || 0.0001);
      output.push({ x: current.x + (next.x - current.x) * t, y: current.y + (next.y - current.y) * t });
    } else if (!currentInside && nextInside) {
      const t = currentDistance / (currentDistance - nextDistance || 0.0001);
      output.push({ x: current.x + (next.x - current.x) * t, y: current.y + (next.y - current.y) * t });
      output.push(next);
    }
  }
  return output;
}

function angleDistance(a: number, b: number) {
  let difference = Math.abs((a % Math.PI) - (b % Math.PI));
  if (difference > Math.PI / 2) difference = Math.PI - difference;
  return Math.abs(difference);
}

function findNaturalSplit(
  points: Point[],
  preferredPoint: Point,
  baseAngle: number,
  minimumRatio: number,
  random: () => number,
  previousAngle: number | null,
): { groups: [Point[], Point[]]; angle: number } | null {
  const totalArea = polygonArea(points);
  const centroid = polygonCentroid(points);
  const linePoint = {
    x: preferredPoint.x * 0.48 + centroid.x * 0.52,
    y: preferredPoint.y * 0.48 + centroid.y * 0.52,
  };

  for (let attempt = 0; attempt < 14; attempt += 1) {
    let angle = baseAngle + (random() - 0.5) * 1.18 + attempt * 0.41;
    const normalized = ((angle % Math.PI) + Math.PI) % Math.PI;
    if (Math.abs(Math.cos(normalized)) < 0.18 || Math.abs(Math.sin(normalized)) < 0.13) {
      angle += 0.3 + random() * 0.28;
    }
    if (previousAngle !== null && angleDistance(angle, previousAngle) < 0.42) angle += 0.68;
    const direction = { x: Math.cos(angle), y: Math.sin(angle) };
    const positive = clipPolygon(points, linePoint, direction, true);
    const negative = clipPolygon(points, linePoint, direction, false);
    if (positive.length < 3 || negative.length < 3) continue;
    const positiveArea = polygonArea(positive);
    const negativeArea = polygonArea(negative);
    if (positiveArea / totalArea < minimumRatio || negativeArea / totalArea < minimumRatio) continue;
    return { groups: [positive, negative], angle };
  }
  return null;
}

function roughenPolygon(points: Point[], random: () => number, intensity: number) {
  if (points.length > 72) return points;
  const roughened: Point[] = [];

  for (let index = 0; index < points.length; index += 1) {
    const start = points[index];
    const end = points[(index + 1) % points.length];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    roughened.push(start);
    if (length < 22) continue;

    const normalX = -dy / length;
    const normalY = dx / length;
    const tangentX = dx / length;
    const tangentY = dy / length;
    const segmentCount = Math.min(7, Math.max(2, Math.floor(length / (34 + random() * 17))));

    for (let step = 1; step < segmentCount; step += 1) {
      const t = step / segmentCount;
      const envelope = Math.sin(Math.PI * t);
      const broadChip = (random() - 0.5) * 2 * intensity * (0.58 + random() * 0.58) * envelope;
      const smallChip = random() > 0.72 ? (random() - 0.5) * intensity * 1.35 : 0;
      const drag = (random() - 0.5) * 2.8;
      roughened.push({
        x: start.x + dx * t + normalX * (broadChip + smallChip) + tangentX * drag,
        y: start.y + dy * t + normalY * (broadChip + smallChip) + tangentY * drag,
      });
    }
  }

  return roughened;
}

function splitShard(shard: Shard, impact: Point, random: () => number): Shard[] {
  const parentArea = polygonArea(shard.points);
  const minimumArea = Math.max(1700, shard.rootArea * 0.055);
  if (shard.generation >= MAX_GENERATION || parentArea < minimumArea * 2.4) return [shard];

  const center = { x: shard.cx, y: shard.cy };
  const radial = Math.atan2(impact.y - center.y, impact.x - center.x);
  const baseAngle = Number.isFinite(radial) ? radial + Math.PI / 2 : random() * Math.PI;
  const first = findNaturalSplit(shard.points, impact, baseAngle, 0.22, random, shard.lastSplitAngle);
  if (!first) return [shard];

  const desiredCount = shard.generation < 2 && random() > 0.48 ? 3 : 2;
  const groups: Point[][] = [...first.groups];
  const splitAngles = [first.angle];

  if (desiredCount === 3) {
    const firstArea = polygonArea(groups[0]);
    const secondArea = polygonArea(groups[1]);
    const largerIndex = firstArea >= secondArea ? 0 : 1;
    const candidate = groups[largerIndex];
    const second = findNaturalSplit(
      candidate,
      polygonCentroid(candidate),
      first.angle + (random() > 0.5 ? 1 : -1) * (0.72 + random() * 0.42),
      0.25,
      random,
      first.angle,
    );
    if (second && second.groups.every((group) => polygonArea(group) > minimumArea)) {
      groups.splice(largerIndex, 1, ...second.groups);
      splitAngles.push(second.angle);
    }
  }

  if (groups.some((group) => polygonArea(group) < minimumArea)) return [shard];
  return groups.map((points, index) => {
    const edgeIntensity = Math.min(11, 5.4 + shard.generation * 1.65 + random() * 2.7);
    const roughPoints = roughenPolygon(points, random, edgeIntensity);
    const child = makeShard(roughPoints, shard.componentId, shard.rootArea, shard.generation + 1);
    child.x = shard.x;
    child.y = shard.y;
    child.vx = shard.vx * 0.48;
    child.vy = shard.vy * 0.48;
    child.rotation = shard.rotation;
    child.rotationVelocity = shard.rotationVelocity * 0.42;
    child.z = 0;
    child.vz = 0;
    child.lastSplitAngle = splitAngles[Math.min(index, splitAngles.length - 1)];
    child.thickness = Math.min(16, 6.4 + child.generation * 1.55 + random() * 4);
    return child;
  });
}

function tracePolygon(context: CanvasRenderingContext2D, points: Point[]) {
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
  context.closePath();
}

function drawShardLayer(
  context: CanvasRenderingContext2D,
  shard: Shard,
  asset: ComponentAsset,
  layer: HTMLCanvasElement,
  offsetX: number,
  offsetY: number,
  alpha = 1,
  filter = "none",
) {
  const depthScale = Math.max(0.72, Math.min(1.36, 1 + shard.z / 980));
  context.save();
  context.globalAlpha = alpha;
  context.filter = filter;
  context.translate(shard.cx + shard.x + offsetX, shard.cy + shard.y + offsetY);
  context.rotate(shard.rotation);
  context.scale(depthScale, depthScale);
  context.translate(-shard.cx, -shard.cy);
  tracePolygon(context, shard.points);
  context.clip();
  context.drawImage(layer, asset.x, asset.y);
  context.restore();
}

function makeCrackSound(stage: number) {
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) return;
  const audio = new AudioContextClass();
  const now = audio.currentTime;
  const totalDuration = 0.54 + stage * 0.035;
  const master = audio.createGain();
  const compressor = audio.createDynamicsCompressor();
  master.gain.value = 0.58;
  compressor.threshold.value = -14;
  compressor.knee.value = 10;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.001;
  compressor.release.value = 0.16;
  master.connect(compressor).connect(audio.destination);

  const makeNoise = (duration: number, grit = 1) => {
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let index = 0; index < data.length; index += 1) {
      const white = Math.random() * 2 - 1;
      previous = previous * (0.22 + grit * 0.08) + white * (0.78 - grit * 0.08);
      data[index] = previous;
    }
    return buffer;
  };

  // The first millisecond is a hard ceramic impact, followed by a brittle crack.
  const impactSource = audio.createBufferSource();
  impactSource.buffer = makeNoise(0.15, 0.35);
  const impactFilter = audio.createBiquadFilter();
  impactFilter.type = "highpass";
  impactFilter.frequency.value = 690 + stage * 55;
  impactFilter.Q.value = 0.72;
  const impactGain = audio.createGain();
  impactGain.gain.setValueAtTime(0.0001, now);
  impactGain.gain.exponentialRampToValueAtTime(0.34, now + 0.0015);
  impactGain.gain.exponentialRampToValueAtTime(0.075, now + 0.021);
  impactGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);
  impactSource.connect(impactFilter).connect(impactGain).connect(master);
  impactSource.start(now);
  impactSource.stop(now + 0.15);

  // A quiet, low body knock keeps the strike from sounding like paper or glass.
  const body = audio.createOscillator();
  const bodyGain = audio.createGain();
  body.type = "triangle";
  body.frequency.setValueAtTime(248 - stage * 9, now);
  body.frequency.exponentialRampToValueAtTime(126, now + 0.095);
  bodyGain.gain.setValueAtTime(0.15, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
  body.connect(bodyGain).connect(master);
  body.start(now);
  body.stop(now + 0.12);

  // Several uneven resonances reproduce the short, hollow ring of glazed ceramic.
  const resonances = [860, 1320, 2070, 2940, 3860];
  resonances.forEach((frequency, index) => {
    const start = now + index * 0.0017;
    const duration = 0.105 + Math.random() * 0.13;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = index < 2 ? "triangle" : "sine";
    oscillator.frequency.value = frequency * (0.94 + Math.random() * 0.12) * (1 + stage * 0.008);
    oscillator.detune.value = (Math.random() - 0.5) * 24;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.046 - index * 0.004, start + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
  });

  // Small fragments chatter outward after the main fracture instead of one flat noise burst.
  const shardCount = 8 + stage * 2;
  for (let index = 0; index < shardCount; index += 1) {
    const start = now + 0.026 + Math.random() * (0.25 + stage * 0.018);
    const duration = 0.018 + Math.random() * 0.055;
    const source = audio.createBufferSource();
    source.buffer = makeNoise(duration, 0.8);
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1550 + Math.random() * 3900;
    filter.Q.value = 2.8 + Math.random() * 4.8;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.045 + Math.random() * 0.055, start + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain);
    if (typeof audio.createStereoPanner === "function") {
      const panner = audio.createStereoPanner();
      panner.pan.value = (Math.random() - 0.5) * 1.45;
      gain.connect(panner).connect(master);
    } else {
      gain.connect(master);
    }
    source.start(start);
    source.stop(start + duration);
  }

  window.setTimeout(() => {
    if (audio.state !== "closed") void audio.close().catch(() => undefined);
  }, Math.ceil((totalDuration + 0.12) * 1000));
}

// In-memory only: survives route changes, resets on a full page refresh.
let ceramicVisitState: { shards: Shard[]; stage: number } | null = null;

export function CeramicMaskInteraction() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const maskRef = useRef<MaskData | null>(null);
  const shardsRef = useRef<Shard[]>([]);
  const ripplesRef = useRef<Ripple[]>([]);
  const chipsRef = useRef<Chip[]>([]);
  const stageRef = useRef(0);
  const mutedRef = useRef(false);
  const lastFrameRef = useRef(0);
  const [stage, setStage] = useState(0);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [pressed, setPressed] = useState(false);

  const reset = useCallback(() => {
    const mask = maskRef.current;
    if (mask) shardsRef.current = makeInitialShards(mask.components);
    stageRef.current = 0;
    setStage(0);
    ripplesRef.current = [];
    chipsRef.current = [];
    if (cursorRef.current) cursorRef.current.dataset.mask = "false";
  }, []);

  const screenPointToImage = useCallback((screenX: number, screenY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const layout = getLayout(rect.width, rect.height);
    return {
      x: (screenX - rect.left - layout.x) / layout.scale,
      y: (screenY - rect.top - layout.y) / layout.scale,
      canvasX: screenX - rect.left,
      canvasY: screenY - rect.top,
    };
  }, []);

  const impact = useCallback((screenX: number, screenY: number) => {
    const mapped = screenPointToImage(screenX, screenY);
    if (!mapped || !maskRef.current) return false;
    const hit = findHit(shardsRef.current, maskRef.current, mapped);
    if (!hit) return false;

    const nextStage = Math.min(MAX_STAGE, stageRef.current + 1);
    stageRef.current = nextStage;
    setStage(nextStage);
    const now = performance.now();
    const random = mulberry32(Math.floor(now) + shardsRef.current.length * 613 + hit.shard.componentId * 97);
    const children = splitShard(hit.shard, hit.local, random);
    const didSplit = children.length > 1;

    if (didSplit) {
      const targetIndex = shardsRef.current.indexOf(hit.shard);
      const baseImpulse = 2.9 + random() * 2.2 + hit.shard.generation * 0.45;
      children.forEach((child, index) => {
        let angle = Math.atan2(child.cy - hit.local.y, child.cx - hit.local.x);
        if (!Number.isFinite(angle) || Math.hypot(child.cx - hit.local.x, child.cy - hit.local.y) < 10) {
          angle = (Math.PI * 2 * index) / children.length + random() * 0.6;
        }
        angle += (random() - 0.5) * 0.36;
        const impulse = baseImpulse * (0.78 + random() * 0.5);
        child.vx += Math.cos(angle) * impulse;
        child.vy += Math.sin(angle) * impulse;
        child.rotationVelocity += (random() - 0.5) * (0.018 + child.generation * 0.003);
        child.z = 0;
        child.vz = 0;
      });
      shardsRef.current.splice(targetIndex, 1, ...children);
    } else {
      const angle = Math.atan2(hit.shard.cy - hit.local.y, hit.shard.cx - hit.local.x) + (random() - 0.5) * 0.5;
      hit.shard.vx += Math.cos(angle) * 1.5;
      hit.shard.vy += Math.sin(angle) * 1.5;
      hit.shard.rotationVelocity += (random() - 0.5) * 0.012;
      hit.shard.z = 0;
      hit.shard.vz = 0;
      hit.shard.thickness = Math.max(hit.shard.thickness, 7);
    }

    ripplesRef.current.push({ x: mapped.canvasX, y: mapped.canvasY, born: now });
    const chipCount = didSplit ? 7 + Math.floor(random() * 5) : 4;
    for (let i = 0; i < chipCount; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 1.1 + random() * 3.3;
      chipsRef.current.push({
        x: mapped.canvasX,
        y: mapped.canvasY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.5 + random() * 4.2,
        rotation: random() * Math.PI,
        rotationVelocity: (random() - 0.5) * 0.15,
        born: now,
        life: 520 + random() * 520,
        pale: random() > 0.35,
      });
    }

    if (!mutedRef.current) makeCrackSound(nextStage);
    if (navigator.vibrate) navigator.vibrate(16);
    return true;
  }, [screenPointToImage]);

  useEffect(() => {
    const image = new Image();
    image.src = "/images/ceramic-mask-matte.png";
    image.onload = () => {
      const mask = segmentImage(image);
      imageRef.current = image;
      maskRef.current = mask;
      try {
        const saved = ceramicVisitState;
        shardsRef.current = saved?.shards ?? makeInitialShards(mask.components);
        stageRef.current = saved?.stage ?? 0;
        setStage(stageRef.current);
      } catch { shardsRef.current = makeInitialShards(mask.components); }
      setReady(true);
    };
    const save = () => { ceramicVisitState = { shards: structuredClone(shardsRef.current), stage: stageRef.current }; };
    window.addEventListener("pagehide", save);
    return () => { save(); window.removeEventListener("pagehide", save); image.onload = null; };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let animationFrame = 0;

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.round(rect.width * dpr);
      const pixelHeight = Math.round(rect.height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, rect.width, rect.height);
      const dt = Math.min(2.1, (now - (lastFrameRef.current || now)) / 16.667);
      lastFrameRef.current = now;
      const layout = getLayout(rect.width, rect.height);
      const image = imageRef.current;
      const mask = maskRef.current;
      if (image && stageRef.current === 0) {
        context.save();
        context.globalAlpha = 0;
        context.filter = "brightness(0) blur(8px)";
        context.drawImage(
          image,
          layout.x + 10,
          layout.y + 16,
          image.naturalWidth * layout.scale,
          image.naturalHeight * layout.scale,
        );
        context.restore();

        context.save();
        context.filter = FACE_GRADE;
        context.drawImage(
          image,
          layout.x,
          layout.y,
          image.naturalWidth * layout.scale,
          image.naturalHeight * layout.scale,
        );
        context.restore();
      } else if (mask) {
        const sorted = [...shardsRef.current].sort((a, b) => (b.cy + b.y) - (a.cy + a.y));
        const settled: Array<{x:number; radius:number; top:number}> = [];
        context.save();
        context.translate(layout.x, layout.y);
        context.scale(layout.scale, layout.scale);

        for (const shard of sorted) {
          const friction = Math.pow(0.978, dt);
          if (shard.generation > 0) shard.vy += 0.38 * dt;
          shard.x += shard.vx * dt;
          shard.y += shard.vy * dt;
          shard.rotation += shard.rotationVelocity * dt;
          shard.vx *= friction;
          if (shard.generation === 0) shard.vy *= friction;
          shard.z = 0;
          shard.vz = 0;
          shard.rotationVelocity *= Math.pow(0.982, dt);

          if (shard.generation > 0) {
            const asset = mask.components[shard.componentId];
            const radius = Math.max(8, Math.sqrt(Math.abs(shard.points.reduce((area, point, i, points) => { const next = points[(i+1)%points.length]; return area + point.x*next.y-next.x*point.y; }, 0))/2) * .22);
            const left = -layout.x/layout.scale + radius;
            const right = (rect.width-layout.x)/layout.scale-radius;
            const x = Math.max(left, Math.min(right, shard.cx+shard.x));
            if(x !== shard.cx+shard.x) shard.vx *= -.3;
            shard.x=x-shard.cx;
            let floor=(rect.height-layout.y)/layout.scale;
            for(const other of settled) if(Math.abs(x-other.x)<radius+other.radius) floor=Math.min(floor,other.top);
            if(shard.cy+shard.y+radius>=floor && shard.vy>=0){
              shard.y=floor-radius-shard.cy;
              shard.vy=Math.abs(shard.vy)>1.2?-shard.vy*.23:0;
              shard.vx*=.7;shard.rotationVelocity*=.65;
              settled.push({x,radius,top:floor-radius*.65});
            }
          }
        }

        for (const shard of sorted) {
          const asset = mask.components[shard.componentId];
          drawShardLayer(
            context,
            shard,
            asset,
            asset.edge,
            10,
            14,
            0,
            "brightness(0.12) blur(4px)",
          );
        }

        for (const shard of sorted) {
          if (shard.generation === 0 && shard.thickness === 0) continue;
          const asset = mask.components[shard.componentId];
          const thickness = shard.thickness || 6;
          const driftX = Math.max(-2, Math.min(2, shard.vx * 0.12));
          const driftY = Math.max(-2, Math.min(2, shard.vy * 0.12));
          drawShardLayer(
            context,
            shard,
            asset,
            asset.edge,
            thickness * 0.94 - driftX,
            thickness * 1.24 - driftY,
            0.22,
            "brightness(0.58) saturate(0.58)",
          );
          drawShardLayer(
            context,
            shard,
            asset,
            asset.edge,
            thickness * 0.48 - driftX,
            thickness * 0.76 - driftY,
            0.98,
            "contrast(1.08) saturate(0.82)",
          );
        }

        for (const shard of sorted) {
          const asset = mask.components[shard.componentId];
          drawShardLayer(context, shard, asset, asset.face, 0, 0, 1, FACE_GRADE);
        }
        context.restore();
      }

      ripplesRef.current = ripplesRef.current.filter((ripple) => now - ripple.born < 470);
      for (const ripple of ripplesRef.current) {
        const progress = (now - ripple.born) / 470;
        const radius = 7 + (1 - Math.pow(1 - progress, 3)) * 74;
        const flash = context.createRadialGradient(ripple.x, ripple.y, 0, ripple.x, ripple.y, radius * 0.48);
        flash.addColorStop(0, `rgba(255, 244, 235, ${Math.max(0, 0.22 - progress * 0.25)})`);
        flash.addColorStop(1, "rgba(225, 147, 104, 0)");
        context.fillStyle = flash;
        context.beginPath();
        context.arc(ripple.x, ripple.y, radius * 0.48, 0, Math.PI * 2);
        context.fill();
      }

      chipsRef.current = chipsRef.current.filter((chip) => now - chip.born < chip.life);
      for (const chip of chipsRef.current) {
        const life = (now - chip.born) / chip.life;
        chip.x += chip.vx * dt;
        chip.y += chip.vy * dt;
        chip.vx *= Math.pow(0.983, dt);
        chip.vy *= Math.pow(0.983, dt);
        chip.rotation += chip.rotationVelocity * dt;
        context.save();
        context.translate(chip.x, chip.y);
        context.rotate(chip.rotation);
        context.globalAlpha = 1 - life;
        context.fillStyle = chip.pale ? "#efd6c3" : "#8f4b33";
        context.beginPath();
        context.moveTo(-chip.size, chip.size * 0.7);
        context.lineTo(chip.size, 0);
        context.lineTo(-chip.size * 0.35, -chip.size * 0.75);
        context.closePath();
        context.fill();
        context.restore();
      }

      animationFrame = requestAnimationFrame(draw);
    };
    animationFrame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animationFrame);
  }, [ready]);

  const updateCursorMask = (screenX: number, screenY: number) => {
    const mapped = screenPointToImage(screenX, screenY);
    const hit = mapped ? findHit(shardsRef.current, maskRef.current, mapped) : null;
    if (cursorRef.current) cursorRef.current.dataset.mask = hit ? "true" : "false";
    return Boolean(hit);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (cursorRef.current) {
      cursorRef.current.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      cursorRef.current.dataset.visible = "true";
    }
    updateCursorMask(event.clientX, event.clientY);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (!ready || event.button !== 0 || !updateCursorMask(event.clientX, event.clientY)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setPressed(true);
    impact(event.clientX, event.clientY);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const layout = getLayout(rect.width, rect.height);
    impact(rect.left + layout.x + IMAGE_SIZE * layout.scale * 0.44, rect.top + layout.y + IMAGE_SIZE * layout.scale * 0.55);
  };

  const toggleMute = () => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
  };

  return (
    <div
      className={`ceramic-interaction ${pressed ? "is-pressed" : ""}`}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => {
        setPressed(false);
        if (cursorRef.current) {
          cursorRef.current.dataset.visible = "false";
          cursorRef.current.dataset.mask = "false";
        }
      }}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="application"
      aria-label="陶瓷面具敲碎互动。将锤子移到一块陶瓷上单击，每次只破碎命中的那一块。"
    >
      <canvas ref={canvasRef} className="ceramic-canvas" aria-hidden="true" />

      <div className="ceramic-controls" aria-label="Ceramic interaction controls">
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            toggleMute();
          }}
        >
          SOUND {muted ? "OFF" : "ON"}
        </button>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            reset();
          }}
        >
          RESET {stage > 0 ? `(${stage})` : ""}
        </button>
      </div>

      <div ref={cursorRef} className="ceramic-cursor" data-visible="false" data-mask="false" aria-hidden="true">
        <span className="ceramic-hammer-emoji">🔨</span>
      </div>
      <div className={`ceramic-loading ${ready ? "is-ready" : ""}`} aria-hidden="true">
        <span />
      </div>
    </div>
  );
}
