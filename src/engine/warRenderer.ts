import {
  createRng,
  FIGHTERS,
  FighterId,
  FighterProfile,
  getActiveAct,
  getActiveSubtitle,
  getFighterHealth,
  INTRO_END_SEC,
  TOTAL_DURATION_SEC,
  WAR_EVENTS,
  WarEvent,
} from './warTimeline';

export type LoadedAssets = Record<string, HTMLImageElement>;

export function loadWarAssets(): Promise<LoadedAssets> {
  const uniqueUrls = Array.from(new Set(FIGHTERS.map((f) => f.imageUrl)));
  return Promise.all(
    uniqueUrls.map(
      (url) =>
        new Promise<[string, HTMLImageElement]>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve([url, img]);
          img.onerror = () => reject(new Error(`Bild konnte nicht geladen werden: ${url}`));
          img.src = url;
        })
    )
  ).then((entries) => Object.fromEntries(entries));
}

const RUIN_BUILDINGS = (() => {
  const rng = createRng(77123);
  const items: Array<{ x: number; w: number; h: number; jagged: number[]; windows: number }> = [];
  let cursor = -0.02;
  while (cursor < 1.05) {
    const w = 0.045 + rng() * 0.065;
    const h = 0.14 + rng() * 0.24;
    const jagged = [rng() * 0.05, rng() * 0.06, rng() * 0.04, rng() * 0.05];
    items.push({ x: cursor, w, h, jagged, windows: Math.floor(2 + rng() * 4) });
    cursor += w * (0.82 + rng() * 0.35);
  }
  return items;
})();

const EMBERS = (() => {
  const rng = createRng(99104);
  return Array.from({ length: 85 }, () => ({
    x0: rng(),
    y0: rng(),
    vx: -0.015 + rng() * 0.055,
    vy: -0.04 - rng() * 0.09,
    size: 1.2 + rng() * 2.6,
    phase: rng() * Math.PI * 2,
    bright: 0.4 + rng() * 0.6,
  }));
})();

const SMOKE_STACKS = [
  { x: 0.12, y: 0.45, scale: 1.0, speed: 0.16 },
  { x: 0.37, y: 0.42, scale: 1.25, speed: 0.12 },
  { x: 0.63, y: 0.44, scale: 1.15, speed: 0.15 },
  { x: 0.87, y: 0.43, scale: 1.3, speed: 0.14 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

interface FighterMotion {
  x: number;
  y: number;
  jumpOffset: number;
  facing: 1 | -1;
  strideSpeed: number;
  armAngle: number;
  punchExtend: number;
  poleSpin: number;
  recoilTilt: number;
  dashing: boolean;
}

function getFighterMotion(id: FighterId, timeSec: number): FighterMotion {
  const profile = FIGHTERS.find((f) => f.id === id)!;
  const hp = getFighterHealth(id, timeSec);
  const eliminated = hp <= 0;

  let x = profile.baseX;
  let y = profile.baseY;
  let jumpOffset = 0;
  let facing: 1 | -1 = profile.side === 'right' ? -1 : 1;
  let strideSpeed = 0;
  let armAngle = 0;
  let punchExtend = 0;
  let poleSpin = 0;
  let recoilTilt = 0;
  let dashing = false;

  if (eliminated) {
    return { x, y: y + 0.03, jumpOffset: 0, facing, strideSpeed: 0, armAngle: 0.8, punchExtend: 0, poleSpin: 0, recoilTilt: 0.45, dashing: false };
  }

  // Mobilization sprint onto the battlefield (31s .. 36s)
  if (timeSec >= 31 && timeSec < 36) {
    const p = easeOutCubic((timeSec - 31) / 5);
    const edgeX = profile.side === 'left' ? -0.08 : profile.side === 'right' ? 1.08 : 0.5;
    const edgeY = profile.side === 'center' ? 0.52 : profile.baseY;
    x = lerp(edgeX, profile.baseX, p);
    y = lerp(edgeY, profile.baseY, p);
    strideSpeed = 14;
    dashing = p < 0.85;
    return { x, y, jumpOffset, facing, strideSpeed, armAngle, punchExtend, poleSpin, recoilTilt, dashing };
  }

  // Continuous dynamic tactical patrol / dodging / weaving during battle
  const phase = profile.baseX * 19.3;
  const weave = Math.sin(timeSec * 1.15 + phase) * 0.035;
  const stepY = Math.cos(timeSec * 0.9 + phase) * 0.012;
  x += weave;
  y += stepY;
  strideSpeed = 5.5;

  // Scripted dynamic clashes & physical combat animations!
  // 1) Act I Clash: Marianne vs Domes dicke Schwester (37..43s) & Sahne Frau melee (48..52s)
  if (id === 'marianne' && timeSec >= 37 && timeSec <= 43) {
    const p = Math.sin(clamp((timeSec - 37) / 6, 0, 1) * Math.PI);
    x = lerp(x, 0.41, p);
    facing = -1;
    jumpOffset = Math.max(0, Math.sin((timeSec - 37.5) * 4.5)) * 0.055;
    poleSpin = (timeSec - 37) * 14;
    punchExtend = Math.max(0, Math.sin((timeSec - 38) * 12));
    strideSpeed = 16;
    dashing = p > 0.35;
  }
  if (id === 'schwester' && timeSec >= 37.5 && timeSec <= 43) {
    const p = Math.sin(clamp((timeSec - 37.5) / 5.5, 0, 1) * Math.PI);
    x = lerp(x, 0.36, p);
    facing = 1;
    punchExtend = timeSec >= 40 && timeSec <= 41.5 ? Math.sin((timeSec - 40) * 9) : 0;
    recoilTilt = timeSec >= 38.2 && timeSec <= 39.2 ? -0.18 : 0;
    strideSpeed = 12;
  }
  if (id === 'sahne' && timeSec >= 48 && timeSec <= 53) {
    const p = Math.sin(clamp((timeSec - 48) / 5, 0, 1) * Math.PI);
    x = lerp(x, 0.34, p);
    facing = 1;
    punchExtend = Math.max(0, Math.sin((timeSec - 48.8) * 10));
    strideSpeed = 14;
    dashing = true;
  }

  // 2) Act II Brawl: Marianne vs Sahne Frau (65..72s) & Jet Dive (75..81s)
  if (id === 'marianne' && timeSec >= 65 && timeSec <= 72) {
    const p = Math.sin(clamp((timeSec - 65) / 7, 0, 1) * Math.PI);
    x = lerp(x, 0.31, p);
    facing = -1;
    jumpOffset = Math.max(0, Math.sin((timeSec - 65.5) * 5)) * 0.065;
    poleSpin = (timeSec - 65) * 16;
    strideSpeed = 16;
    dashing = true;
  }
  if (id === 'sahne' && timeSec >= 65 && timeSec <= 72) {
    const p = Math.sin(clamp((timeSec - 65) / 7, 0, 1) * Math.PI);
    x = lerp(x, 0.25, p);
    facing = 1;
    punchExtend = Math.max(0, Math.sin((timeSec - 68) * 11));
    recoilTilt = timeSec >= 66.2 && timeSec <= 67.2 ? -0.2 : 0;
  }
  if (timeSec >= 75.5 && timeSec <= 81) {
    // Everyone ducks/dodges during jet carpet bombing!
    y += 0.025;
    recoilTilt = Math.sin(timeSec * 12) * 0.12;
  }

  // 3) Act II Heavy Slam: Domes dicke Schwester vs Susanne (100..107s)
  if (id === 'schwester' && timeSec >= 99.5 && timeSec <= 107) {
    const p = Math.sin(clamp((timeSec - 99.5) / 7.5, 0, 1) * Math.PI);
    x = lerp(x, 0.51, p);
    facing = 1;
    punchExtend = Math.max(0, Math.sin((timeSec - 101) * 10));
    strideSpeed = 15;
    dashing = p > 0.4;
  }
  if (id === 'susanne' && timeSec >= 99.5 && timeSec <= 107) {
    const p = Math.sin(clamp((timeSec - 99.5) / 7.5, 0, 1) * Math.PI);
    x = lerp(x, 0.59, p);
    facing = -1;
    punchExtend = Math.max(0, Math.sin((timeSec - 102.5) * 10));
    recoilTilt = timeSec >= 101.2 && timeSec <= 102.0 ? 0.2 : 0;
    strideSpeed = 14;
    dashing = p > 0.4;
  }

  // 4) Act III Susanne hit, Cheese Power-Up & Surge vs Dome (138..176s)
  if (id === 'susanne' && timeSec >= 138 && timeSec <= 143.5) {
    recoilTilt = 0.24;
    y += 0.02;
  }
  if (id === 'susanne' && timeSec >= 169 && timeSec <= 176) {
    const p = Math.sin(clamp((timeSec - 169) / 7, 0, 1) * Math.PI);
    x = lerp(x, 0.74, p);
    facing = -1;
    punchExtend = Math.max(0, Math.sin((timeSec - 171) * 11));
    jumpOffset = Math.max(0, Math.sin((timeSec - 170) * 3.8)) * 0.04;
    dashing = true;
  }

  // 5) Act IV Marianne Acrobatic Pole Rampage (207..220s)
  if (id === 'marianne' && timeSec >= 207 && timeSec < 220) {
    const p = clamp((timeSec - 207) / 13, 0, 1);
    x = lerp(0.50, 0.39, Math.sin(p * Math.PI));
    facing = -1;
    jumpOffset = Math.abs(Math.sin((timeSec - 207) * 4.2)) * 0.075;
    poleSpin = (timeSec - 207) * 18;
    punchExtend = Math.max(0, Math.sin((timeSec - 208) * 13));
    strideSpeed = 18;
    dashing = true;
  }
  if (id === 'schwester' && timeSec >= 208 && timeSec < 220) {
    x = lerp(x, 0.32, 0.6);
    facing = 1;
    punchExtend = timeSec >= 211 && timeSec <= 213 ? 1 : 0;
  }

  // 6) Act V Final Clashes: Schwester vs Susanne (248..258s), then Sahne Frau vs Susanne (264..286s)
  if (id === 'schwester' && timeSec >= 248 && timeSec < 258) {
    const p = Math.sin(clamp((timeSec - 248) / 10, 0, 1) * Math.PI);
    x = lerp(x, 0.45, p);
    facing = 1;
    punchExtend = Math.max(0, Math.sin((timeSec - 250) * 10));
    strideSpeed = 14;
    dashing = true;
  }
  if (id === 'susanne' && timeSec >= 248 && timeSec < 258) {
    const p = Math.sin(clamp((timeSec - 248) / 10, 0, 1) * Math.PI);
    x = lerp(x, 0.54, p);
    facing = -1;
    punchExtend = Math.max(0, Math.sin((timeSec - 251.5) * 10));
    strideSpeed = 14;
  }
  if ((id === 'sahne' || id === 'susanne') && timeSec >= 265 && timeSec < 286) {
    const p = Math.sin(clamp((timeSec - 265) / 21, 0, 1) * Math.PI);
    if (id === 'sahne') {
      x = lerp(0.16, 0.42, p * 0.85);
      facing = 1;
      punchExtend = Math.max(0, Math.sin((timeSec - 267.5) * 9));
      jumpOffset = Math.max(0, Math.sin((timeSec - 267) * 4)) * 0.04;
    } else {
      x = lerp(0.84, 0.56, p * 0.85);
      facing = -1;
      punchExtend = Math.max(0, Math.sin((timeSec - 269) * 9));
      jumpOffset = Math.max(0, Math.sin((timeSec - 269) * 4)) * 0.04;
    }
    strideSpeed = 15;
    dashing = p > 0.2 && timeSec < 276;
  }

  // Trigger quick recoil if a nearby explosion just hit
  for (const ev of WAR_EVENTS) {
    if (ev.time > timeSec) break;
    const age = timeSec - ev.time;
    if (age >= 0 && age < 0.38 && (ev.type === 'explosion' || ev.type === 'big_bomb' || ev.type === 'punch_impact')) {
      if (Math.abs(ev.x - x) < 0.14) {
        recoilTilt = (x < ev.x ? -1 : 1) * 0.22 * (1 - age / 0.38);
      }
    }
  }

  return { x, y, jumpOffset, facing, strideSpeed, armAngle, punchExtend, poleSpin, recoilTilt, dashing };
}

function getCameraTransform(
  timeSec: number,
  activeExplosions: Array<{ ev: WarEvent; age: number }>
): { zoom: number; focusX: number; focusY: number; shakeX: number; shakeY: number } {
  let zoom = 1.0;
  let focusX = 0.5;
  let focusY = 0.52;

  if (timeSec < INTRO_END_SEC) {
    zoom = 1.0;
    focusX = 0.5;
    focusY = 0.5;
  } else if (timeSec >= 37.5 && timeSec <= 43.0) {
    // Opening Marianne vs Schwester clash zoom
    const blend = Math.sin(clamp((timeSec - 37.5) / 5.5, 0, 1) * Math.PI);
    zoom = lerp(1.0, 1.32, Math.min(1, blend * 1.5));
    focusX = lerp(0.5, 0.39, Math.min(1, blend * 1.5));
    focusY = lerp(0.52, 0.62, Math.min(1, blend * 1.5));
  } else if (timeSec >= 100 && timeSec <= 107) {
    // Schwester vs Susanne heavy slam zoom
    const blend = Math.sin(clamp((timeSec - 100) / 7, 0, 1) * Math.PI);
    zoom = lerp(1.0, 1.36, Math.min(1, blend * 1.5));
    focusX = lerp(0.5, 0.55, Math.min(1, blend * 1.5));
    focusY = lerp(0.52, 0.62, Math.min(1, blend * 1.5));
  } else if (timeSec >= 142.5 && timeSec <= 150.5) {
    // Susanne Cheese Ration close-up
    const blend = Math.sin(clamp((timeSec - 142.5) / 8.0, 0, 1) * Math.PI);
    zoom = lerp(1.0, 1.55, Math.min(1, blend * 1.6));
    focusX = lerp(0.5, 0.82, Math.min(1, blend * 1.6));
    focusY = lerp(0.52, 0.60, Math.min(1, blend * 1.6));
  } else if (timeSec >= 207.5 && timeSec <= 217.5) {
    // Marianne spinning pole blitz zoom
    const blend = Math.sin(clamp((timeSec - 207.5) / 10.0, 0, 1) * Math.PI);
    zoom = lerp(1.0, 1.44, Math.min(1, blend * 1.6));
    focusX = lerp(0.5, 0.38, Math.min(1, blend * 1.6));
    focusY = lerp(0.52, 0.62, Math.min(1, blend * 1.6));
  } else if (timeSec >= 265 && timeSec <= 289) {
    // Final 1v1 Sahne Frau vs Susanne
    zoom = 1.22 + Math.sin((timeSec - 265) * 0.5) * 0.04;
    focusX = 0.5 + Math.sin((timeSec - 265) * 0.45) * 0.10;
    focusY = 0.60;
  } else {
    zoom = 1.03 + Math.sin(timeSec * 0.22) * 0.025;
    focusX = 0.5 + Math.sin(timeSec * 0.16) * 0.03;
    focusY = 0.52 + Math.cos(timeSec * 0.19) * 0.015;
  }

  let shakeMag = 0;
  for (const { ev, age } of activeExplosions) {
    if (age >= 0 && age < 1.0) {
      const decay = Math.exp(-age * 4.8);
      const base =
        ev.type === 'big_bomb'
          ? 16
          : ev.type === 'tank_shot'
            ? 9
            : ev.type === 'punch_impact' || ev.type === 'pole_clash'
              ? 6.5
              : 7.5;
      shakeMag += base * ev.intensity * decay;
    }
  }
  shakeMag = Math.min(shakeMag, 26);

  const shakeX = shakeMag * (Math.sin(timeSec * 73.1) * 0.6 + Math.cos(timeSec * 127.7) * 0.4);
  const shakeY = shakeMag * (Math.cos(timeSec * 89.3) * 0.6 + Math.sin(timeSec * 113.9) * 0.4);

  return { zoom, focusX, focusY, shakeX, shakeY };
}

function drawKineticClash(
  ctx: CanvasRenderingContext2D,
  ev: WarEvent,
  age: number,
  w: number,
  h: number
): void {
  // Pure sparks + shockwave ring — ZERO blood!
  const cx = ev.x * w;
  const cy = ev.y * h - h * 0.03;
  const dur = ev.type === 'pole_clash' ? 0.55 : 0.42;
  const p = clamp(age / dur, 0, 1);
  if (p >= 1) return;

  ctx.save();
  // Expanding kinetic impact wave
  const r = (24 + p * 86) * ev.intensity;
  ctx.strokeStyle =
    ev.type === 'pole_clash'
      ? `rgba(253, 224, 71, ${(1 - p) * 0.9})`
      : `rgba(255, 255, 255, ${(1 - p) * 0.85})`;
  ctx.lineWidth = Math.max(1.5, (1 - p) * 5);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp metallic/kinetic spark rays
  const rng = createRng(ev.id * 401);
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2 + rng() * 0.3;
    const len1 = r * 0.35;
    const len2 = r * (0.9 + rng() * 0.6);
    ctx.strokeStyle = `rgba(255, ${185 + Math.floor(rng() * 70)}, 60, ${(1 - p) * 0.95})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * len1, cy + Math.sin(ang) * len1);
    ctx.lineTo(cx + Math.cos(ang) * len2, cy + Math.sin(ang) * len2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawExplosion(
  ctx: CanvasRenderingContext2D,
  ev: WarEvent,
  age: number,
  w: number,
  h: number
): void {
  const cx = ev.x * w;
  const cy = ev.y * h;
  const scale = (ev.type === 'big_bomb' ? 1.45 : 0.95) * ev.intensity;
  const maxR = Math.min(w, h) * 0.22 * scale;

  if (age < 0.48) {
    const p = age / 0.48;
    const ringR = maxR * (0.3 + p * 1.9);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 225, 175, ${(1 - p) * 0.55})`;
    ctx.lineWidth = Math.max(1.5, (1 - p) * 6 * scale);
    ctx.beginPath();
    ctx.ellipse(cx, cy, ringR, ringR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (age > 0.08) {
    const sp = clamp((age - 0.08) / (ev.duration - 0.08), 0, 1);
    const smokeAlpha = Math.sin(sp * Math.PI) * 0.72;
    const rng = createRng(ev.id * 97 + 13);
    for (let i = 0; i < 8; i++) {
      const lift = (0.15 + rng() * 0.85) * sp * maxR * 2.2;
      const drift = (rng() - 0.5) * maxR * (0.7 + sp * 0.8);
      const r = maxR * (0.28 + sp * 0.52) * (0.7 + rng() * 0.5);
      const sx = cx + drift + sp * 18;
      const sy = cy - lift;
      const grad = ctx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
      const dark = Math.floor(28 + rng() * 24);
      grad.addColorStop(0, `rgba(${dark}, ${dark}, ${dark + 4}, ${smokeAlpha})`);
      grad.addColorStop(0.65, `rgba(${dark + 10}, ${dark + 8}, ${dark + 10}, ${smokeAlpha * 0.6})`);
      grad.addColorStop(1, 'rgba(20, 20, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (age < 0.82) {
    const fp = age / 0.82;
    const r = maxR * (0.25 + easeOutCubic(fp) * 0.85);
    const alpha = fp < 0.2 ? 1 : 1 - (fp - 0.2) / 0.8;
    const grad = ctx.createRadialGradient(cx, cy - r * 0.2, r * 0.05, cx, cy - r * 0.15, r);
    grad.addColorStop(0, `rgba(255, 252, 230, ${alpha})`);
    grad.addColorStop(0.28, `rgba(255, 178, 56, ${alpha * 0.95})`);
    grad.addColorStop(0.65, `rgba(220, 62, 18, ${alpha * 0.75})`);
    grad.addColorStop(1, 'rgba(60, 15, 5, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.18, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (age < 1.15) {
    const dp = age / 1.15;
    const rng = createRng(ev.id * 313 + 7);
    const count = ev.type === 'big_bomb' ? 22 : 14;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * (0.12 + rng() * 0.76);
      const speed = (0.45 + rng() * 0.95) * maxR * 2.5;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const px = cx + vx * dp;
      const py = cy + vy * dp + 0.5 * (maxR * 2.8) * dp * dp;
      const fade = 1 - dp;
      if (i % 3 === 0) {
        ctx.fillStyle = `rgba(255, ${140 + Math.floor(rng() * 90)}, 40, ${fade})`;
        ctx.fillRect(px - 1.5, py - 1.5, 3.2, 3.2);
      } else {
        ctx.fillStyle = `rgba(28, 24, 22, ${fade * 0.9})`;
        const sz = 2.5 + rng() * 4;
        ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
    }
  }
}

function drawTracerBurst(
  ctx: CanvasRenderingContext2D,
  ev: WarEvent,
  age: number,
  w: number,
  h: number
): void {
  const tx = (ev.targetX ?? 0.5) * w;
  const ty = (ev.targetY ?? 0.65) * h;
  const sx = ev.x * w;
  const sy = ev.y * h;
  const rounds = ev.type === 'sniper_shot' ? 1 : ev.type === 'tank_shot' ? 1 : 6;

  for (let i = 0; i < rounds; i++) {
    const delay = i * 0.11;
    const localAge = age - delay;
    if (localAge < 0 || localAge > 0.32) continue;

    const p = localAge / 0.32;
    const spreadY = ((i * 37) % 19 - 9) * 2.2;
    const headX = lerp(sx, tx, p);
    const headY = lerp(sy, ty + spreadY, p) - Math.sin(p * Math.PI) * (ev.type === 'tank_shot' ? 14 : 5);
    const tailP = Math.max(0, p - (ev.type === 'sniper_shot' ? 0.45 : 0.25));
    const tailX = lerp(sx, tx, tailP);
    const tailY = lerp(sy, ty + spreadY, tailP) - Math.sin(tailP * Math.PI) * (ev.type === 'tank_shot' ? 14 : 5);

    ctx.save();
    const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
    grad.addColorStop(0, 'rgba(255, 160, 40, 0)');
    grad.addColorStop(0.6, ev.type === 'sniper_shot' ? 'rgba(255, 240, 180, 0.9)' : 'rgba(255, 185, 60, 0.85)');
    grad.addColorStop(1, '#ffffff');
    ctx.strokeStyle = grad;
    ctx.lineWidth = ev.type === 'tank_shot' ? 4.2 : ev.type === 'sniper_shot' ? 2.6 : 2.0;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(headX, headY);
    ctx.stroke();

    if (localAge < 0.08) {
      const mf = (1 - localAge / 0.08) * (ev.type === 'tank_shot' ? 32 : 16);
      const mGrad = ctx.createRadialGradient(sx, sy, 1, sx, sy, mf);
      mGrad.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
      mGrad.addColorStop(0.5, 'rgba(255, 150, 35, 0.7)');
      mGrad.addColorStop(1, 'rgba(255, 80, 10, 0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, mf, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCreamMortar(
  ctx: CanvasRenderingContext2D,
  ev: WarEvent,
  age: number,
  w: number,
  h: number
): void {
  const p = clamp(age / 1.35, 0, 1);
  if (p >= 1) return;
  const sx = ev.x * w;
  const sy = ev.y * h;
  const tx = (ev.targetX ?? 0.6) * w;
  const ty = (ev.targetY ?? 0.69) * h;

  const arcH = h * 0.34;
  const x = lerp(sx, tx, p);
  const y = lerp(sy, ty, p) - Math.sin(p * Math.PI) * arcH;

  ctx.save();
  for (let i = 1; i <= 10; i++) {
    const tp = Math.max(0, p - i * 0.025);
    const px = lerp(sx, tx, tp);
    const py = lerp(sy, ty, tp) - Math.sin(tp * Math.PI) * arcH;
    ctx.fillStyle = `rgba(248, 244, 232, ${(1 - i / 11) * 0.5})`;
    ctx.beginPath();
    ctx.arc(px, py, 3 + i * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawJetFlyby(
  ctx: CanvasRenderingContext2D,
  ev: WarEvent,
  age: number,
  w: number,
  h: number
): void {
  const p = clamp(age / ev.duration, 0, 1);
  const sx = ev.x * w;
  const tx = (ev.targetX ?? 1.0) * w;
  const dir = tx > sx ? 1 : -1;
  const x = lerp(sx - dir * 120, tx + dir * 120, p);
  const y = ev.y * h + Math.sin(p * Math.PI) * 18;

  for (const offset of [-1, 1]) {
    const jx = x - offset * dir * 48;
    const jy = y + offset * 22;

    ctx.save();
    ctx.translate(jx, jy);
    if (dir < 0) ctx.scale(-1, 1);

    const burnGrad = ctx.createLinearGradient(-46, 0, -14, 0);
    burnGrad.addColorStop(0, 'rgba(255, 130, 30, 0)');
    burnGrad.addColorStop(0.6, 'rgba(255, 180, 70, 0.85)');
    burnGrad.addColorStop(1, 'rgba(255, 250, 220, 0.95)');
    ctx.fillStyle = burnGrad;
    ctx.beginPath();
    ctx.moveTo(-16, -3);
    ctx.lineTo(-48 - Math.sin(age * 60) * 6, 0);
    ctx.lineTo(-16, 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#181c22';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(4, -5);
    ctx.lineTo(-16, -15);
    ctx.lineTo(-22, -15);
    ctx.lineTo(-14, -4);
    ctx.lineTo(-20, -4);
    ctx.lineTo(-20, 4);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-18, 13);
    ctx.lineTo(-12, 13);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

function drawHelicopter(
  ctx: CanvasRenderingContext2D,
  ev: WarEvent,
  age: number,
  w: number,
  h: number
): void {
  const p = clamp(age / ev.duration, 0, 1);
  const x = lerp(ev.x * w, (ev.targetX ?? 0.85) * w, p);
  const y = ev.y * h + Math.sin(age * 2.2) * 9;

  ctx.save();
  ctx.translate(x, y);

  const sweep = Math.sin(age * 1.9) * 0.25;
  const beamGrad = ctx.createLinearGradient(0, 10, Math.sin(sweep) * 260, h * 0.48);
  beamGrad.addColorStop(0, 'rgba(220, 235, 255, 0.34)');
  beamGrad.addColorStop(1, 'rgba(220, 235, 255, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(12, 8);
  ctx.lineTo(Math.sin(sweep) * 240 - 75, h * 0.48);
  ctx.lineTo(Math.sin(sweep) * 240 + 75, h * 0.48);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#161a1f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 11, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-52, -4, 30, 5);
  ctx.fillRect(-54, -14, 5, 14);
  ctx.fillStyle = 'rgba(255, 165, 80, 0.55)';
  ctx.beginPath();
  ctx.ellipse(18, -2, 11, 5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  const rotorW = 68 + Math.sin(age * 90) * 14;
  ctx.strokeStyle = 'rgba(210, 218, 228, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-rotorW, -15);
  ctx.lineTo(rotorW, -15);
  ctx.stroke();

  ctx.restore();
}

function drawTank(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facingRight: boolean,
  accent: string,
  recoil: number
): void {
  ctx.save();
  ctx.translate(x - (facingRight ? recoil : -recoil), y);
  if (!facingRight) ctx.scale(-1, 1);

  ctx.fillStyle = '#141619';
  ctx.beginPath();
  ctx.roundRect(-42, 4, 84, 18, 8);
  ctx.fill();
  ctx.strokeStyle = '#2d323b';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#262b33';
  for (let wx = -30; wx <= 30; wx += 15) {
    ctx.beginPath();
    ctx.arc(wx, 13, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#262b26';
  ctx.beginPath();
  ctx.moveTo(-38, 4);
  ctx.lineTo(-30, -9);
  ctx.lineTo(34, -9);
  ctx.lineTo(42, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#313831';
  ctx.beginPath();
  ctx.moveTo(-20, -9);
  ctx.lineTo(-14, -22);
  ctx.lineTo(18, -22);
  ctx.lineTo(24, -9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1f2421';
  ctx.fillRect(18, -18, 42, 5);
  ctx.fillRect(56, -19.5, 8, 8);

  ctx.fillStyle = accent;
  ctx.fillRect(-10, -17, 14, 3);

  ctx.restore();
}

function drawFighterUnit(
  ctx: CanvasRenderingContext2D,
  fighter: FighterProfile,
  assets: LoadedAssets,
  timeSec: number,
  w: number,
  h: number,
  flashIntensity: number
): void {
  const hp = getFighterHealth(fighter.id, timeSec);
  const eliminated = hp <= 0;
  const motion = getFighterMotion(fighter.id, timeSec);

  const px = motion.x * w;
  const groundY = motion.y * h;
  const py = groundY - motion.jumpOffset * h;

  const headRadius = Math.min(w, h) * 0.052;
  const bodyH = headRadius * 1.45;
  const bodyW = headRadius * 1.3;

  ctx.save();

  // Ground shadow under feet (shrinks when jumping)
  ctx.fillStyle = `rgba(0, 0, 0, ${0.45 * (1 - motion.jumpOffset * 4)})`;
  ctx.beginPath();
  ctx.ellipse(px, groundY + bodyH + 14, headRadius * 1.15, headRadius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dash speed afterimage lines when sprinting/charging
  if (motion.dashing && !eliminated) {
    for (let i = 1; i <= 3; i++) {
      ctx.fillStyle = fighter.color;
      ctx.globalAlpha = 0.22 - i * 0.05;
      ctx.beginPath();
      ctx.roundRect(
        px - motion.facing * i * 18 - bodyW * 0.5,
        py - headRadius * 0.4,
        bodyW,
        bodyH + headRadius * 0.8,
        10
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Articulated Combat Body & Limbs
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(motion.recoilTilt);

  if (!eliminated) {
    const legSwing = Math.sin(timeSec * motion.strideSpeed) * (motion.strideSpeed > 10 ? 18 : 7);

    // Legs (animated running/combat stance)
    ctx.strokeStyle = '#181b20';
    ctx.lineWidth = Math.max(7, headRadius * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-bodyW * 0.22, bodyH * 0.48);
    ctx.lineTo(-bodyW * 0.28 + legSwing, bodyH + 10);
    ctx.moveTo(bodyW * 0.22, bodyH * 0.48);
    ctx.lineTo(bodyW * 0.28 - legSwing, bodyH + 10);
    ctx.stroke();

    // Tactical Armored Torso
    ctx.fillStyle = '#1f2329';
    ctx.beginPath();
    ctx.roundRect(-bodyW * 0.52, -headRadius * 0.05, bodyW * 1.04, bodyH * 0.72, 10);
    ctx.fill();
    ctx.strokeStyle = fighter.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Chest faction emblem stripe
    ctx.fillStyle = fighter.accentHex;
    ctx.fillRect(-bodyW * 0.24, headRadius * 0.25, bodyW * 0.48, 4);

    // Articulated Fighting Arm + Weapon / Punch!
    ctx.save();
    ctx.translate(motion.facing * bodyW * 0.42, headRadius * 0.22);
    const punchDist = motion.punchExtend * headRadius * 1.15;

    // Arm
    ctx.strokeStyle = '#2d333d';
    ctx.lineWidth = Math.max(6, headRadius * 0.28);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(motion.facing * (headRadius * 0.65 + punchDist), -4);
    ctx.stroke();

    // Fist / Gauntlet
    ctx.fillStyle = fighter.accentHex;
    ctx.beginPath();
    ctx.arc(motion.facing * (headRadius * 0.72 + punchDist), -4, headRadius * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Signature Weapon Held in Hand
    if (fighter.id === 'marianne') {
      // Spinning gleaming steel battle pole!
      ctx.save();
      ctx.translate(motion.facing * (headRadius * 0.7 + punchDist), -4);
      ctx.rotate(motion.poleSpin);
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-headRadius * 1.65, 0);
      ctx.lineTo(headRadius * 1.65, 0);
      ctx.stroke();
      ctx.restore();
    } else if (fighter.id === 'dome') {
      // Long tactical sniper rifle
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-motion.facing * 8, -2);
      ctx.lineTo(motion.facing * headRadius * 1.65, -4);
      ctx.stroke();
    } else if (fighter.id === 'sahne') {
      // Pressurized mortar tube
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(motion.facing * headRadius * 1.25, -14);
      ctx.stroke();
    } else if (fighter.id === 'susanne' && timeSec >= 143.5 && timeSec <= 150.5) {
      // Golden tactical cheese-power aura!
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 14);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-motion.facing * bodyW * 0.4, -headRadius * 0.2, headRadius * 2.1 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  } else {
    // Eliminated slumped silhouette in smoke (NO blood)
    const elimAge = timeSec - (fighter.eliminatedAt ?? timeSec);
    const smokeDrift = (elimAge * 14) % 40;
    const sGrad = ctx.createRadialGradient(0, -smokeDrift * 0.5, 4, 0, -24, headRadius * 1.6);
    sGrad.addColorStop(0, 'rgba(30, 28, 28, 0.85)');
    sGrad.addColorStop(1, 'rgba(20, 20, 20, 0)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(0, -18, headRadius * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Real Photo Head + Tactical Helmet
  const headY = -headRadius * 0.45;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, headY, headRadius, 0, Math.PI * 2);
  ctx.clip();

  const img = assets[fighter.imageUrl];
  if (img) {
    const sx = fighter.crop.sx * img.naturalWidth;
    const sy = fighter.crop.sy * img.naturalHeight;
    const sw = fighter.crop.sw * img.naturalWidth;
    const sh = fighter.crop.sh * img.naturalHeight;
    ctx.drawImage(
      img,
      sx,
      sy,
      sw,
      sh,
      -headRadius * 1.08,
      headY - headRadius * 1.05,
      headRadius * 2.16,
      headRadius * 2.16
    );
  }

  if (flashIntensity > 0.05 && !eliminated) {
    ctx.fillStyle = `rgba(255, 145, 45, ${Math.min(0.45, flashIntensity * 0.35)})`;
    ctx.fillRect(-headRadius, headY - headRadius, headRadius * 2, headRadius * 2);
  }

  // Tactical combat helmet
  ctx.fillStyle = eliminated ? '#1f1d1d' : '#232824';
  ctx.beginPath();
  ctx.arc(0, headY - headRadius * 0.4, headRadius * 0.94, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(0, headY - headRadius * 0.58, -headRadius * 0.92, headY - headRadius * 0.38);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();

  // Head border ring
  ctx.strokeStyle = eliminated ? '#4b5563' : fighter.color;
  ctx.lineWidth = eliminated ? 2 : 3;
  ctx.beginPath();
  ctx.arc(0, headY, headRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore(); // end recoil/translate

  // Clean tactical nameplate & HP bar above fighter
  const barW = Math.max(106, headRadius * 2.6);
  const labelY = py - headRadius * 1.55 - 24;

  ctx.save();
  ctx.fillStyle = 'rgba(11, 12, 14, 0.84)';
  ctx.beginPath();
  ctx.roundRect(px - barW * 0.5, labelY - 12, barW, 24, 4);
  ctx.fill();

  ctx.font = `600 ${Math.max(10, Math.round(w * 0.0085))}px "Manrope", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = eliminated ? '#9ca3af' : '#f3f4f6';
  ctx.fillText(eliminated ? `${fighter.name} · RAUS` : fighter.name, px, labelY);

  const hpTrackW = barW - 12;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(px - hpTrackW * 0.5, labelY + 5, hpTrackW, 4);
  if (!eliminated) {
    ctx.fillStyle = hp > 45 ? fighter.accentHex : '#ef4444';
    ctx.fillRect(px - hpTrackW * 0.5, labelY + 5, hpTrackW * (hp / 100), 4);
  }
  ctx.restore();

  ctx.restore();
}

function drawAnimatedIntro(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  assets: LoadedAssets
): void {
  // Animated spotlight & ember backdrop for Intro (0..31s)
  ctx.fillStyle = '#090a0d';
  ctx.fillRect(0, 0, w, h);

  // Sweeping searchlight beams
  for (let i = 0; i < 3; i++) {
    const ang = Math.sin(t * (0.7 + i * 0.3) + i * 2.1) * 0.42;
    const ox = w * (0.2 + i * 0.3);
    const beam = ctx.createLinearGradient(ox, h, ox + Math.sin(ang) * w * 0.6, 0);
    beam.addColorStop(0, 'rgba(226, 88, 34, 0.18)');
    beam.addColorStop(1, 'rgba(226, 88, 34, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(ox - 24, h);
    ctx.lineTo(ox + Math.sin(ang) * w * 0.6 - 140, 0);
    ctx.lineTo(ox + Math.sin(ang) * w * 0.6 + 140, 0);
    ctx.lineTo(ox + 24, h);
    ctx.closePath();
    ctx.fill();
  }

  // Rising embers
  for (const e of EMBERS) {
    const px = ((e.x0 + e.vx * t * 1.4) % 1 + 1) % 1 * w;
    const py = ((e.y0 + e.vy * t * 1.6) % 1 + 1) % 1 * h;
    ctx.fillStyle = `rgba(255, 145, 50, ${e.bright * 0.75})`;
    ctx.beginPath();
    ctx.arc(px, py, e.size, 0, Math.PI * 2);
    ctx.fill();
  }

  if (t < 6.0) {
    // 0..6s: Opening War Title Card with animated zoom-in shockwave
    const p = clamp(t / 1.2, 0, 1);
    const scale = lerp(1.22, 1.0, easeOutCubic(p));
    const alpha = t > 5.2 ? 1 - (t - 5.2) / 0.8 : Math.min(1, t / 0.5);

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(w * 0.5, h * 0.46);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';

    ctx.font = `700 ${Math.round(h * 0.03)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#E25822';
    ctx.fillText('EINFÜHRUNG  ·  OHNE BLUT  ·  NUR UNTERTITEL & SOUND', 0, -h * 0.11);

    ctx.font = `700 ${Math.round(h * 0.125)}px "Barlow Condensed", sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('DER GROSSE KONFLIKT', 0, 0);

    ctx.font = `500 ${Math.round(h * 0.036)}px "Manrope", sans-serif`;
    ctx.fillStyle = '#D1D5DB';
    ctx.fillText('Fünf Kämpferinnen treten gegeneinander an — bis zum Schluss', 0, h * 0.085);
    ctx.restore();
  } else if (t < 31.0) {
    // 6..31s: 5 seconds per fighter spotlight introduction!
    const idx = Math.min(4, Math.floor((t - 6.0) / 5.0));
    const localT = t - (6.0 + idx * 5.0);
    const fighter = FIGHTERS[idx];

    const slideIn = easeOutBack(clamp(localT / 0.65, 0, 1));
    const fadeOut = localT > 4.35 ? 1 - (localT - 4.35) / 0.65 : 1;

    ctx.save();
    ctx.globalAlpha = clamp(fadeOut, 0, 1);

    // Diagonal colored faction slash background
    ctx.fillStyle = fighter.color;
    ctx.globalAlpha = 0.16 * clamp(fadeOut, 0, 1);
    ctx.beginPath();
    ctx.moveTo(w * (0.48 - 0.12 * slideIn), 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(w * (0.34 - 0.12 * slideIn), h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = clamp(fadeOut, 0, 1);

    // Large Animated Fighter Portrait Card (left side)
    const img = assets[fighter.imageUrl];
    const cardSize = Math.min(w, h) * 0.50;
    const cx = lerp(-cardSize, w * 0.28, slideIn);
    const cy = h * 0.47;

    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cx - cardSize * 0.5, cy - cardSize * 0.5, cardSize, cardSize, 16);
      ctx.clip();
      const sx = fighter.crop.sx * img.naturalWidth;
      const sy = fighter.crop.sy * img.naturalHeight;
      const sw = fighter.crop.sw * img.naturalWidth;
      const sh = fighter.crop.sh * img.naturalHeight;
      ctx.drawImage(img, sx, sy, sw, sh, cx - cardSize * 0.5, cy - cardSize * 0.5, cardSize, cardSize);
      ctx.restore();

      ctx.strokeStyle = fighter.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(cx - cardSize * 0.5, cy - cardSize * 0.5, cardSize, cardSize, 16);
      ctx.stroke();
    }

    // Animated Text Stack (right side)
    const tx = lerp(w * 1.15, w * 0.52, easeOutCubic(clamp(localT / 0.55, 0, 1)));
    ctx.textAlign = 'left';

    ctx.font = `600 ${Math.round(h * 0.03)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = fighter.accentHex;
    ctx.fillText(`KÄMPFERIN 0${idx + 1} / 05  ·  ${fighter.faction.toUpperCase()}`, tx, h * 0.32);

    ctx.font = `700 ${Math.round(h * 0.098)}px "Barlow Condensed", sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(fighter.name.toUpperCase(), tx, h * 0.44);

    ctx.font = `600 ${Math.round(h * 0.034)}px "Manrope", sans-serif`;
    ctx.fillStyle = '#E5E7EB';
    ctx.fillText(`Bewaffnung: ${fighter.weapon}`, tx, h * 0.53);

    ctx.font = `400 ${Math.round(h * 0.03)}px "Manrope", sans-serif`;
    ctx.fillStyle = '#9CA3AF';
    ctx.fillText(fighter.introQuote, tx, h * 0.60);

    ctx.restore();
  }
}

export function renderWarFrame(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  width: number,
  height: number,
  assets: LoadedAssets
): void {
  const t = clamp(timeSec, 0, TOTAL_DURATION_SEC);
  const barH = Math.round(height * 0.055);

  if (t < 31.0) {
    // Render animated cinematic intro!
    drawAnimatedIntro(ctx, t, width, height, assets);
  } else {
    // Main Battlefield & Dynamic Combat
    const activeEvents: Array<{ ev: WarEvent; age: number }> = [];
    const activeExplosions: Array<{ ev: WarEvent; age: number }> = [];
    const activeClashes: Array<{ ev: WarEvent; age: number }> = [];
    const pastCraters: WarEvent[] = [];

    for (let i = 0; i < WAR_EVENTS.length; i++) {
      const ev = WAR_EVENTS[i];
      if (ev.time > t) break;
      const age = t - ev.time;
      if (age <= ev.duration) {
        activeEvents.push({ ev, age });
        if (
          ev.type === 'explosion' ||
          ev.type === 'big_bomb' ||
          ev.type === 'tank_shot' ||
          ev.type === 'punch_impact' ||
          ev.type === 'pole_clash'
        ) {
          activeExplosions.push({ ev, age });
        }
        if (ev.type === 'punch_impact' || ev.type === 'pole_clash') {
          activeClashes.push({ ev, age });
        }
      }
      if ((ev.type === 'explosion' || ev.type === 'big_bomb') && age > 0.25) {
        pastCraters.push(ev);
      }
    }

    let skyFlash = 0;
    for (const { ev, age } of activeExplosions) {
      if (age < 0.28 && ev.type !== 'punch_impact') {
        skyFlash += (1 - age / 0.28) * (ev.type === 'big_bomb' ? 0.85 : 0.45) * ev.intensity;
      }
    }
    skyFlash = clamp(skyFlash, 0, 1);

    const cam = getCameraTransform(t, activeExplosions);

    ctx.save();
    ctx.translate(width * 0.5 + cam.shakeX, height * 0.5 + cam.shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-width * cam.focusX, -height * cam.focusY);

    // 1. SKY
    const nightMix = clamp((t - 31) / 200, 0, 1);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.65);
    const topR = Math.round(lerp(28, 12, nightMix) + skyFlash * 95);
    const topG = Math.round(lerp(33, 14, nightMix) + skyFlash * 55);
    const topB = Math.round(lerp(42, 20, nightMix) + skyFlash * 25);
    const horR = Math.round(lerp(82, 110, nightMix) + skyFlash * 130);
    const horG = Math.round(lerp(42, 38, nightMix) + skyFlash * 85);
    const horB = Math.round(lerp(28, 18, nightMix) + skyFlash * 25);
    skyGrad.addColorStop(0, `rgb(${topR}, ${topG}, ${topB})`);
    skyGrad.addColorStop(0.75, `rgb(${horR}, ${horG}, ${horB})`);
    skyGrad.addColorStop(1, '#291a14');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-width * 0.2, -height * 0.2, width * 1.4, height * 1.4);

    // Smoke columns
    for (const stack of SMOKE_STACKS) {
      const sx = stack.x * width;
      const sy = stack.y * height;
      for (let j = 0; j < 6; j++) {
        const phase = (t * stack.speed + j * 0.16) % 1;
        const px = sx + phase * 65 * stack.scale + Math.sin(t * 0.8 + j) * 8;
        const py = sy - phase * height * 0.36;
        const r = (18 + phase * 48) * stack.scale;
        const a = (1 - phase) * 0.35;
        const g = ctx.createRadialGradient(px, py, 2, px, py, r);
        g.addColorStop(0, `rgba(22, 22, 26, ${a})`);
        g.addColorStop(1, 'rgba(22, 22, 26, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. RUINS
    const horizonY = height * 0.56;
    ctx.fillStyle = '#121316';
    for (const b of RUIN_BUILDINGS) {
      const bx = b.x * width;
      const bw = b.w * width;
      const bh = b.h * height;
      const topY = horizonY - bh;
      ctx.beginPath();
      ctx.moveTo(bx, horizonY);
      ctx.lineTo(bx, topY + b.jagged[0] * height);
      ctx.lineTo(bx + bw * 0.33, topY + b.jagged[1] * height);
      ctx.lineTo(bx + bw * 0.66, topY + b.jagged[2] * height);
      ctx.lineTo(bx + bw, topY + b.jagged[3] * height);
      ctx.lineTo(bx + bw, horizonY);
      ctx.closePath();
      ctx.fill();

      for (let wi = 0; wi < b.windows; wi++) {
        const flicker = 0.25 + 0.25 * Math.sin(t * 6 + wi * 3 + bx);
        ctx.fillStyle = `rgba(235, 110, 30, ${flicker})`;
        ctx.fillRect(bx + bw * (0.2 + wi * 0.18), horizonY - bh * 0.45, 4, 6);
      }
      ctx.fillStyle = '#121316';
    }

    // 3. GROUND & CRATERS
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    groundGrad.addColorStop(0, '#221d1a');
    groundGrad.addColorStop(0.35, '#1b1816');
    groundGrad.addColorStop(1, '#0e0d0d');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(-width * 0.2, horizonY, width * 1.4, height * 0.7);

    const maxCraters = Math.min(pastCraters.length, 48);
    const craterStep = Math.max(1, Math.floor(pastCraters.length / maxCraters));
    for (let i = 0; i < pastCraters.length; i += craterStep) {
      const c = pastCraters[i];
      const cx = c.x * width;
      const cy = c.y * height + 36;
      const rx = (c.type === 'big_bomb' ? 28 : 17) * c.intensity;
      ctx.fillStyle = 'rgba(8, 7, 7, 0.72)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, rx * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      const age = t - c.time;
      if (age < 12) {
        ctx.fillStyle = `rgba(240, 95, 25, ${(1 - age / 12) * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.35, rx * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. AIRCRAFT
    for (const { ev, age } of activeEvents) {
      if (ev.type === 'jet_flyby') drawJetFlyby(ctx, ev, age, width, height);
      else if (ev.type === 'heli_pass') drawHelicopter(ctx, ev, age, width, height);
    }

    // 5. BATTLE TANKS
    const leftRecoil = activeExplosions.some(
      (x) => x.ev.type === 'tank_shot' && x.ev.actor === 'schwester' && x.age < 0.25
    )
      ? 8
      : 0;
    const rightRecoil = activeExplosions.some(
      (x) => x.ev.type === 'tank_shot' && x.ev.actor === 'susanne' && x.age < 0.25
    )
      ? 8
      : 0;

    if (t < 258) {
      const leftTankX = lerp(0.05, 0.18, clamp((t - 31) / 20, 0, 1)) * width;
      drawTank(ctx, leftTankX, height * 0.75, true, '#94a3b8', leftRecoil);
    }
    const rightTankX = lerp(0.95, 0.82, clamp((t - 31) / 20, 0, 1)) * width;
    drawTank(ctx, rightTankX, height * 0.75, false, '#dc2626', rightRecoil);

    // 6. ALL 5 ANIMATED FIGHTERS
    for (const fighter of FIGHTERS) {
      drawFighterUnit(ctx, fighter, assets, t, width, height, skyFlash);
    }

    // 7. KINETIC CLASHES, MORTARS, TRACERS & EXPLOSIONS
    for (const { ev, age } of activeEvents) {
      if (ev.type === 'cream_mortar') drawCreamMortar(ctx, ev, age, width, height);
      else if (ev.type === 'gun_burst' || ev.type === 'sniper_shot' || ev.type === 'tank_shot') {
        drawTracerBurst(ctx, ev, age, width, height);
      }
    }
    for (const { ev, age } of activeClashes) {
      drawKineticClash(ctx, ev, age, width, height);
    }
    for (const { ev, age } of activeExplosions) {
      if (ev.type === 'explosion' || ev.type === 'big_bomb') {
        drawExplosion(ctx, ev, age, width, height);
      }
    }

    // 8. EMBERS
    for (const e of EMBERS) {
      const px = ((e.x0 + e.vx * t) % 1 + 1) % 1 * width;
      const py = ((e.y0 + e.vy * t) % 1 + 1) % 1 * height;
      const flicker = 0.4 + 0.6 * Math.sin(t * 7 + e.phase);
      ctx.fillStyle = `rgba(255, 140, 45, ${e.bright * flicker * 0.75})`;
      ctx.beginPath();
      ctx.arc(px, py, e.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Mobilization banner overlay (31..36s)
    if (t >= 31 && t <= 36) {
      const p = Math.sin(((t - 31) / 5) * Math.PI);
      ctx.save();
      ctx.globalAlpha = clamp(p * 1.4, 0, 1);
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.round(height * 0.085)}px "Barlow Condensed", sans-serif`;
      ctx.fillStyle = '#FBBF24';
      ctx.fillText('DER KAMPF BEGINNT!', width * 0.5, height * 0.25);
      ctx.restore();
    }
  }

  // Vignette & Cinema Bars
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    width * 0.28,
    width * 0.5,
    height * 0.5,
    width * 0.72
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#070809';
  ctx.fillRect(0, 0, width, barH);
  ctx.fillRect(0, height - barH, width, barH);

  // Top cinema bar info
  const activeAct = getActiveAct(t);
  ctx.save();
  ctx.font = `600 ${Math.round(height * 0.022)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = 'rgba(229, 231, 235, 0.78)';
  const mins = String(Math.floor(t / 60)).padStart(2, '0');
  const secs = String(Math.floor(t % 60)).padStart(2, '0');
  ctx.textAlign = 'left';
  ctx.fillText(
    t < INTRO_END_SEC
      ? `EINFÜHRUNG  ·  ${mins}:${secs} / 05:00`
      : `AKT ${activeAct.id}/5  ·  ${mins}:${secs} / 05:00`,
    22,
    Math.round(barH * 0.68)
  );

  ctx.textAlign = 'right';
  const aliveCount = FIGHTERS.filter((f) => getFighterHealth(f.id, t) > 0).length;
  ctx.fillText(`AKTIVE KÄMPFERINNEN: ${aliveCount}/5`, width - 22, Math.round(barH * 0.68));
  ctx.restore();

  // Opening fade-in & Final Winner Screen
  if (t < 1.2) {
    ctx.fillStyle = `rgba(0, 0, 0, ${1 - t / 1.2})`;
    ctx.fillRect(0, 0, width, height);
  }
  if (t >= 290) {
    const endFade = clamp((t - 290) / 3.0, 0, 1);
    ctx.save();
    ctx.fillStyle = `rgba(7, 8, 10, ${endFade * 0.55})`;
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = endFade;
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(height * 0.078)}px "Barlow Condensed", sans-serif`;
    ctx.fillStyle = '#f87171';
    ctx.fillText('SIEGERIN: SUSANNE', width * 0.5, height * 0.42);
    ctx.font = `500 ${Math.round(height * 0.028)}px "Manrope", sans-serif`;
    ctx.fillStyle = '#e5e7eb';
    ctx.fillText('Rote Käse-Division gewinnt die Schlacht · Laufzeit 05:00', width * 0.5, height * 0.49);
    ctx.restore();
  }

  // Silent Cinema Subtitles
  const sub = getActiveSubtitle(t);
  if (sub) {
    ctx.save();
    const fontSize = Math.round(height * 0.031);
    ctx.font =
      sub.tone === 'title'
        ? `700 ${Math.round(fontSize * 1.12)}px "Barlow Condensed", sans-serif`
        : `600 ${fontSize}px "Manrope", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const textW = ctx.measureText(sub.text).width;
    const subY = height - barH - Math.round(height * 0.065);
    const padX = 20;
    const boxH = Math.round(fontSize * 1.65);

    ctx.fillStyle = 'rgba(7, 8, 10, 0.84)';
    ctx.beginPath();
    ctx.roundRect(width * 0.5 - textW * 0.5 - padX, subY - boxH * 0.5, textW + padX * 2, boxH, 6);
    ctx.fill();

    ctx.fillStyle =
      sub.tone === 'alert' ? '#fbbf24' : sub.tone === 'title' ? '#f87171' : '#f9fafb';
    ctx.fillText(sub.text, width * 0.5, subY);
    ctx.restore();
  }
}
