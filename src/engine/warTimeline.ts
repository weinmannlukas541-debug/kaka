export const TOTAL_DURATION_SEC = 300;
export const INTRO_END_SEC = 36;

export type FighterId = 'sahne' | 'schwester' | 'marianne' | 'dome' | 'susanne';

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface FighterProfile {
  id: FighterId;
  name: string;
  faction: string;
  weapon: string;
  introQuote: string;
  color: string;
  accentHex: string;
  imageUrl: string;
  crop: CropRect;
  secondaryCrop?: CropRect;
  side: 'left' | 'right' | 'center';
  baseX: number;
  baseY: number;
  eliminatedAt: number | null;
}

export const FIGHTERS: FighterProfile[] = [
  {
    id: 'sahne',
    name: 'Sahne Frau',
    faction: 'Sahne-Artillerie',
    weapon: 'Schwerer Druck-Mörser & Faustkampf',
    introQuote: 'Gnadenlose Druckwellen aus dem West-Sektor',
    color: '#A855F7',
    accentHex: '#C084FC',
    imageUrl: '/assets/aistudio/image_6250733b.png',
    crop: { sx: 0.66, sy: 0.04, sw: 0.31, sh: 0.56 },
    secondaryCrop: { sx: 0.08, sy: 0.02, sw: 0.42, sh: 0.72 },
    side: 'left',
    baseX: 0.14,
    baseY: 0.68,
    eliminatedAt: 286,
  },
  {
    id: 'schwester',
    name: 'Domes dicke Schwester',
    faction: 'Streifen-Brigade',
    weapon: 'Sturmgeschütz & Wucht-Rammstoß',
    introQuote: 'Schwere Panzerung und unaufhaltsame Wucht',
    color: '#94A3B8',
    accentHex: '#E2E8F0',
    imageUrl: '/assets/aistudio/image_b9780e9b.png',
    crop: { sx: 0.06, sy: 0.07, sw: 0.36, sh: 0.58 },
    side: 'left',
    baseX: 0.29,
    baseY: 0.71,
    eliminatedAt: 258,
  },
  {
    id: 'marianne',
    name: 'Marianne',
    faction: 'Stangen-Stoßtrupp',
    weapon: 'Stahlstange & Sprungangriff',
    introQuote: 'Blitzschnelle Nahkampf-Kombos an der Front',
    color: '#F59E0B',
    accentHex: '#FBBF24',
    imageUrl: '/assets/aistudio/image_b9780e9b.png',
    crop: { sx: 0.58, sy: 0.24, sw: 0.21, sh: 0.42 },
    side: 'center',
    baseX: 0.50,
    baseY: 0.69,
    eliminatedAt: 220,
  },
  {
    id: 'dome',
    name: 'Dome',
    faction: 'Olive Schützen-Einheit',
    weapon: 'Präzisionsgewehr & Kontertritt',
    introQuote: 'Taktische Präzision aus jeder Deckung',
    color: '#84CC16',
    accentHex: '#A3E635',
    imageUrl: '/assets/aistudio/image_b9780e9b.png',
    crop: { sx: 0.75, sy: 0.22, sw: 0.15, sh: 0.34 },
    side: 'right',
    baseX: 0.71,
    baseY: 0.71,
    eliminatedAt: 176,
  },
  {
    id: 'susanne',
    name: 'Susanne',
    faction: 'Rote Käse-Division',
    weapon: 'Kampfpanzer, Brandhaubitze & Käse-Kraft',
    introQuote: 'Unerschütterliche Kampfkraft im Kugelhagel',
    color: '#DC2626',
    accentHex: '#F87171',
    imageUrl: '/assets/aistudio/image_bf1d738e.png',
    crop: { sx: 0.30, sy: 0.03, sw: 0.34, sh: 0.52 },
    secondaryCrop: { sx: 0.50, sy: 0.42, sw: 0.22, sh: 0.28 },
    side: 'right',
    baseX: 0.86,
    baseY: 0.68,
    eliminatedAt: null,
  },
];

export interface ActInfo {
  id: number;
  title: string;
  subtitle: string;
  startSec: number;
  endSec: number;
}

export const ACTS: ActInfo[] = [
  {
    id: 1,
    title: 'Akt I: Einführung & Erste Gefechte',
    subtitle: 'Animierte Vorstellung aller 5 Kämpferinnen, Mobilmachung und erster Nahkampf-Schlagabtausch.',
    startSec: 0,
    endSec: 60,
  },
  {
    id: 2,
    title: 'Akt II: Häuserkampf & Luftangriff',
    subtitle: 'Sprungduelle zwischen Marianne, Sahne Frau und Domes dicke Schwester im Jet-Bombenteppich.',
    startSec: 60,
    endSec: 120,
  },
  {
    id: 3,
    title: 'Akt III: Panzerschlacht & Susannes Käse-Kraft',
    subtitle: 'Schweres Panzerduell, Nahkampfschlacht und Susannes Comeback gegen Dome.',
    startSec: 120,
    endSec: 180,
  },
  {
    id: 4,
    title: 'Akt IV: Nachtbelagerung & Stangen-Sturm',
    subtitle: 'Kampfhubschrauber über den Ruinen, Mariannes Stangen-Wirbel und Munitionsdepot-Detonation.',
    startSec: 180,
    endSec: 240,
  },
  {
    id: 5,
    title: 'Akt V: Finale Entscheidungsschlacht',
    subtitle: 'Letzter Showdown zwischen Sahne Frau und Susanne um den totalen Sieg.',
    startSec: 240,
    endSec: 300,
  },
];

export type WarEventType =
  | 'intro_boom'
  | 'siren'
  | 'explosion'
  | 'big_bomb'
  | 'artillery_whistle'
  | 'gun_burst'
  | 'tank_shot'
  | 'jet_flyby'
  | 'heli_pass'
  | 'cream_mortar'
  | 'sniper_shot'
  | 'pole_clash'
  | 'punch_impact'
  | 'dash_whoosh'
  | 'cheese_surge';

export interface WarEvent {
  id: number;
  time: number;
  duration: number;
  type: WarEventType;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  intensity: number;
  actor?: FighterId;
}

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
  tone: 'sfx' | 'title' | 'alert';
}

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildWarEvents(): WarEvent[] {
  const rng = createRng(19450508);
  const events: WarEvent[] = [];
  let nextId = 1;

  const push = (e: Omit<WarEvent, 'id'>) => {
    events.push({ ...e, id: nextId++ });
  };

  // Intro booms for title & 5 fighter spotlight cards
  push({ time: 0.4, duration: 2.2, type: 'intro_boom', x: 0.5, y: 0.5, intensity: 1.15 });
  push({ time: 6.0, duration: 1.5, type: 'intro_boom', x: 0.3, y: 0.5, intensity: 1.0, actor: 'sahne' });
  push({ time: 11.0, duration: 1.5, type: 'intro_boom', x: 0.5, y: 0.5, intensity: 1.0, actor: 'schwester' });
  push({ time: 16.0, duration: 1.5, type: 'pole_clash', x: 0.5, y: 0.5, intensity: 0.95, actor: 'marianne' });
  push({ time: 21.0, duration: 1.2, type: 'sniper_shot', x: 0.7, y: 0.5, targetX: 0.3, targetY: 0.5, intensity: 0.95, actor: 'dome' });
  push({ time: 26.0, duration: 1.8, type: 'intro_boom', x: 0.7, y: 0.5, intensity: 1.2, actor: 'susanne' });

  // Sirens at combat start (31s) and Act IV night siege (181s)
  push({ time: 31.0, duration: 6.8, type: 'siren', x: 0.5, y: 0.2, intensity: 1.0 });
  push({ time: 181.0, duration: 6.0, type: 'siren', x: 0.8, y: 0.2, intensity: 0.9 });

  // Act I Opening Clash (36s - 60s): Marianne & Domes dicke Schwester collide in center!
  push({ time: 37.5, duration: 0.6, type: 'dash_whoosh', x: 0.45, y: 0.68, intensity: 1.0 });
  push({ time: 38.2, duration: 1.8, type: 'pole_clash', x: 0.46, y: 0.68, intensity: 1.25, actor: 'marianne' });
  push({ time: 40.5, duration: 0.5, type: 'punch_impact', x: 0.44, y: 0.68, intensity: 1.2, actor: 'schwester' });
  push({ time: 42.8, duration: 1.0, type: 'artillery_whistle', x: 0.52, y: 0.68, intensity: 1.0 });
  push({ time: 43.8, duration: 2.1, type: 'big_bomb', x: 0.52, y: 0.68, intensity: 1.3 });
  push({ time: 49.0, duration: 0.6, type: 'punch_impact', x: 0.36, y: 0.69, intensity: 1.15, actor: 'sahne' });
  push({ time: 54.0, duration: 1.5, type: 'pole_clash', x: 0.58, y: 0.68, intensity: 1.1, actor: 'marianne' });

  // Sahne Frau cream mortar salvos
  for (const t of [45, 56, 86, 114, 152, 206, 266, 278]) {
    const targetX = t > 250 ? 0.78 : 0.45 + rng() * 0.36;
    push({
      time: t,
      duration: 1.6,
      type: 'cream_mortar',
      x: 0.16,
      y: 0.62,
      targetX,
      targetY: 0.69,
      intensity: t > 260 ? 1.4 : 1.05,
      actor: 'sahne',
    });
    push({
      time: t + 1.35,
      duration: 1.9,
      type: 'explosion',
      x: targetX,
      y: 0.69,
      intensity: t > 260 ? 1.35 : 1.05,
    });
  }

  // Act II Brawls & Jet Carpet Bombing (60s - 120s)
  push({ time: 65.5, duration: 0.5, type: 'dash_whoosh', x: 0.32, y: 0.68, intensity: 1.0 });
  push({ time: 66.2, duration: 1.8, type: 'pole_clash', x: 0.35, y: 0.68, intensity: 1.3, actor: 'marianne' });
  push({ time: 69.0, duration: 0.6, type: 'punch_impact', x: 0.34, y: 0.68, intensity: 1.25, actor: 'sahne' });
  push({ time: 74.0, duration: 4.5, type: 'jet_flyby', x: 0.0, y: 0.20, targetX: 1.0, targetY: 0.20, intensity: 1.25 });
  for (let i = 0; i < 6; i++) {
    const bt = 76.2 + i * 0.72;
    const bx = 0.18 + i * 0.13;
    push({ time: bt - 0.7, duration: 0.7, type: 'artillery_whistle', x: bx, y: 0.69, intensity: 0.9 });
    push({ time: bt, duration: 2.2, type: 'big_bomb', x: bx, y: 0.69, intensity: 1.3 });
  }

  // Domes dicke Schwester vs Susanne heavy slam duel (98s - 114s)
  push({ time: 96.0, duration: 4.2, type: 'jet_flyby', x: 1.0, y: 0.17, targetX: 0.0, targetY: 0.17, intensity: 1.15 });
  push({ time: 100.5, duration: 0.6, type: 'dash_whoosh', x: 0.55, y: 0.68, intensity: 1.1 });
  push({ time: 101.2, duration: 0.7, type: 'punch_impact', x: 0.56, y: 0.69, intensity: 1.4, actor: 'schwester' });
  push({ time: 103.0, duration: 0.7, type: 'punch_impact', x: 0.54, y: 0.69, intensity: 1.35, actor: 'susanne' });
  push({ time: 105.0, duration: 1.8, type: 'explosion', x: 0.55, y: 0.69, intensity: 1.25 });

  // Dome sniper shots
  for (const t of [62, 92, 108, 118, 134, 162]) {
    push({
      time: t,
      duration: 0.9,
      type: 'sniper_shot',
      x: 0.71,
      y: 0.66,
      targetX: 0.25 + rng() * 0.3,
      targetY: 0.68,
      intensity: 1.15,
      actor: 'dome',
    });
  }

  // Act III Tank Duel, Brawls & Susanne's Cheese Power-Up (120s - 180s)
  for (const t of [122, 127, 133, 139, 158, 165, 246, 253, 272]) {
    const fromRight = t % 2 === 0;
    push({
      time: t,
      duration: 1.2,
      type: 'tank_shot',
      x: fromRight ? 0.80 : 0.22,
      y: 0.70,
      targetX: fromRight ? 0.28 : 0.74,
      targetY: 0.70,
      intensity: 1.25,
      actor: fromRight ? 'susanne' : 'schwester',
    });
    push({
      time: t + 0.55,
      duration: 2.0,
      type: 'explosion',
      x: fromRight ? 0.28 + (rng() - 0.5) * 0.08 : 0.74 + (rng() - 0.5) * 0.08,
      y: 0.70,
      intensity: 1.2,
    });
  }

  // Critical bomb hit on Susanne before Cheese Power-up
  push({ time: 137.0, duration: 1.0, type: 'artillery_whistle', x: 0.84, y: 0.68, intensity: 1.1 });
  push({ time: 138.0, duration: 2.4, type: 'big_bomb', x: 0.84, y: 0.68, intensity: 1.35 });
  push({ time: 144.0, duration: 5.5, type: 'cheese_surge', x: 0.82, y: 0.66, intensity: 1.25, actor: 'susanne' });

  // Susanne counter-dash and heavy slam knocking Dome out at 176s
  push({ time: 170.5, duration: 0.6, type: 'dash_whoosh', x: 0.76, y: 0.69, intensity: 1.2 });
  push({ time: 172.0, duration: 0.7, type: 'punch_impact', x: 0.72, y: 0.69, intensity: 1.35, actor: 'susanne' });
  push({ time: 174.8, duration: 1.1, type: 'artillery_whistle', x: 0.71, y: 0.70, intensity: 1.2 });
  push({ time: 176.0, duration: 2.8, type: 'big_bomb', x: 0.71, y: 0.70, intensity: 1.45, actor: 'susanne' });

  // Act IV Helicopter Gunship & Marianne's Rampage (180s - 240s)
  push({ time: 188.0, duration: 16.0, type: 'heli_pass', x: 0.1, y: 0.24, targetX: 0.86, targetY: 0.22, intensity: 1.15 });
  for (const t of [191, 194, 197, 200]) {
    push({
      time: t,
      duration: 1.4,
      type: 'gun_burst',
      x: 0.45,
      y: 0.26,
      targetX: 0.25 + rng() * 0.5,
      targetY: 0.70,
      intensity: 1.15,
    });
    push({ time: t + 0.35, duration: 1.4, type: 'explosion', x: 0.28 + rng() * 0.45, y: 0.70, intensity: 0.95 });
  }

  // Marianne spinning steel pole blitz vs Domes dicke Schwester & Sahne Frau
  push({ time: 207.5, duration: 0.5, type: 'dash_whoosh', x: 0.44, y: 0.69, intensity: 1.2 });
  push({ time: 208.5, duration: 2.8, type: 'pole_clash', x: 0.38, y: 0.69, intensity: 1.35, actor: 'marianne' });
  push({ time: 211.5, duration: 0.7, type: 'punch_impact', x: 0.37, y: 0.69, intensity: 1.3, actor: 'schwester' });
  push({ time: 214.0, duration: 2.0, type: 'pole_clash', x: 0.42, y: 0.69, intensity: 1.25, actor: 'marianne' });
  push({ time: 218.8, duration: 1.1, type: 'artillery_whistle', x: 0.46, y: 0.69, intensity: 1.25 });
  push({ time: 220.0, duration: 3.0, type: 'big_bomb', x: 0.46, y: 0.69, intensity: 1.5, actor: 'schwester' });

  // Act V Final Showdown (240s - 300s)
  // Domes dicke Schwester vs Susanne melee & explosion at 258s
  push({ time: 249.0, duration: 0.6, type: 'dash_whoosh', x: 0.45, y: 0.69, intensity: 1.2 });
  push({ time: 250.2, duration: 0.8, type: 'punch_impact', x: 0.50, y: 0.69, intensity: 1.4, actor: 'schwester' });
  push({ time: 252.0, duration: 0.8, type: 'punch_impact', x: 0.48, y: 0.69, intensity: 1.4, actor: 'susanne' });
  push({ time: 256.8, duration: 1.2, type: 'artillery_whistle', x: 0.34, y: 0.70, intensity: 1.3 });
  push({ time: 258.0, duration: 3.2, type: 'big_bomb', x: 0.34, y: 0.70, intensity: 1.5, actor: 'susanne' });

  // Final 1v1: Sahne Frau vs Susanne (264s - 288s)
  push({ time: 267.0, duration: 0.6, type: 'dash_whoosh', x: 0.5, y: 0.68, intensity: 1.25 });
  push({ time: 268.2, duration: 0.8, type: 'punch_impact', x: 0.50, y: 0.68, intensity: 1.45, actor: 'sahne' });
  push({ time: 270.0, duration: 0.8, type: 'punch_impact', x: 0.52, y: 0.68, intensity: 1.45, actor: 'susanne' });
  push({ time: 275.5, duration: 4.5, type: 'jet_flyby', x: 0.0, y: 0.19, targetX: 1.0, targetY: 0.19, intensity: 1.35 });
  push({ time: 281.0, duration: 1.2, type: 'tank_shot', x: 0.78, y: 0.68, targetX: 0.24, targetY: 0.68, intensity: 1.4, actor: 'susanne' });
  push({ time: 284.7, duration: 1.2, type: 'artillery_whistle', x: 0.24, y: 0.68, intensity: 1.45 });
  push({ time: 286.0, duration: 3.8, type: 'big_bomb', x: 0.24, y: 0.68, intensity: 1.5, actor: 'susanne' });

  // Ambient continuous war combat events across 36s .. 285s
  for (let t = 37; t < 284; t += 1.6) {
    const roll = rng();
    const actIntensity = t < 90 ? 0.85 : t < 180 ? 1.05 : t < 240 ? 1.2 : 1.35;

    if (roll < 0.36) {
      const fromLeft = rng() < 0.5;
      const sx = fromLeft ? 0.14 + rng() * 0.26 : 0.60 + rng() * 0.26;
      const tx = fromLeft ? 0.56 + rng() * 0.30 : 0.14 + rng() * 0.30;
      push({
        time: t + rng() * 0.35,
        duration: 0.9 + rng() * 0.6,
        type: 'gun_burst',
        x: sx,
        y: 0.66 + rng() * 0.06,
        targetX: tx,
        targetY: 0.65 + rng() * 0.07,
        intensity: (0.75 + rng() * 0.4) * actIntensity,
      });
    } else if (roll < 0.74) {
      const ex = 0.16 + rng() * 0.68;
      const ey = 0.66 + rng() * 0.06;
      if (rng() < 0.55) {
        push({
          time: Math.max(36, t - 0.85),
          duration: 0.85,
          type: 'artillery_whistle',
          x: ex,
          y: ey,
          intensity: 0.65 * actIntensity,
        });
      }
      push({
        time: t,
        duration: 1.6 + rng() * 0.7,
        type: rng() < 0.28 ? 'big_bomb' : 'explosion',
        x: ex,
        y: ey,
        intensity: (0.78 + rng() * 0.45) * actIntensity,
      });
    } else {
      // Mid-battle kinetic punch/spark clash + background blast
      const cx = 0.32 + rng() * 0.36;
      push({
        time: t,
        duration: 0.6,
        type: 'punch_impact',
        x: cx,
        y: 0.69,
        intensity: 0.85 * actIntensity,
      });
      push({
        time: t + 0.45,
        duration: 1.6,
        type: 'explosion',
        x: 0.2 + rng() * 0.6,
        y: 0.68,
        intensity: 0.9 * actIntensity,
      });
    }
  }

  events.sort((a, b) => a.time - b.time);
  return events;
}

export const WAR_EVENTS: WarEvent[] = buildWarEvents();

// Strictly silent cinema subtitles (Intro titles + action & SFX captions, zero spoken dialogue)
export const SUBTITLE_CUES: SubtitleCue[] = [
  { start: 0.4, end: 5.6, text: 'EINFÜHRUNG · FÜNF KÄMPFERINNEN · KEIN ZURÜCK', tone: 'title' },
  { start: 6.0, end: 10.6, text: '01 · SAHNE FRAU — SCHWERER DRUCK-MÖRSER', tone: 'title' },
  { start: 11.0, end: 15.6, text: '02 · DOMES DICKE SCHWESTER — STREIFEN-BRIGADE', tone: 'title' },
  { start: 16.0, end: 20.6, text: '03 · MARIANNE — STANGEN-STOSSTRUPP', tone: 'title' },
  { start: 21.0, end: 25.6, text: '04 · DOME — OLIVE SCHÜTZEN-EINHEIT', tone: 'title' },
  { start: 26.0, end: 30.6, text: '05 · SUSANNE — ROTE KÄSE-DIVISION', tone: 'title' },
  { start: 31.0, end: 35.8, text: '[Luftschutzsirenen heulen — ALLE STELLEN SICH ZUM KAMPF]', tone: 'alert' },

  { start: 36.2, end: 42.2, text: '[Marianne stürmt vor — Stahlstange prallt auf Schutzschild]', tone: 'sfx' },
  { start: 42.5, end: 48.5, text: '[Ohrenbetäubender Artillerieeinschlag schleudert Staub auf]', tone: 'sfx' },
  { start: 49.0, end: 55.5, text: '[Sahne Frau teilt harte Treffer im Nahkampf aus]', tone: 'sfx' },
  { start: 56.0, end: 59.8, text: '[Dichtes Maschinengewehrfeuer zerreißt das Zentrum]', tone: 'sfx' },

  { start: 60.5, end: 65.5, text: 'AKT II · HÄUSERKAMPF & LUFTANGRIFF', tone: 'title' },
  { start: 65.8, end: 72.8, text: '[Blitzschnelle Schlagabtausche und Funkenflug im Trümmerfeld]', tone: 'sfx' },
  { start: 73.5, end: 80.5, text: '[Kampfjets im Tiefflug — Bombenteppich zwingt alle in Deckung]', tone: 'alert' },
  { start: 81.0, end: 88.5, text: '[Sechs gewaltige Druckwellen erschüttern den Boden]', tone: 'sfx' },
  { start: 91.5, end: 99.0, text: '[Dome feuert Präzisionsschüsse über das brennende Feld]', tone: 'sfx' },
  { start: 100.0, end: 108.5, text: '[Domes dicke Schwester und Susanne prallen mit voller Wucht zusammen]', tone: 'alert' },
  { start: 109.5, end: 118.5, text: '[Druck-Mörser und Scharfschützenfeuer im Kreuzfeuer]', tone: 'sfx' },

  { start: 120.5, end: 126.0, text: 'AKT III · PANZERSCHLACHT & SUSANNES KÄSE-KRAFT', tone: 'title' },
  { start: 126.5, end: 135.5, text: '[Schwere Kampfpanzer feuern panzerbrechende Salven]', tone: 'sfx' },
  { start: 136.5, end: 142.8, text: '[Volltreffer im Südsektor — Susanne geht in die Knie]', tone: 'alert' },
  { start: 143.5, end: 150.5, text: '[Mitten im Gefecht: Susanne aktiviert die Taktische Käse-Ration]', tone: 'alert' },
  { start: 151.0, end: 160.0, text: '[Mit neuer Energie stürmt Susanne in den Gegenangriff]', tone: 'sfx' },
  { start: 162.0, end: 173.5, text: '[Harte Faustschläge und Druckwellen durchbrechen Domes Deckung]', tone: 'sfx' },
  { start: 174.5, end: 179.8, text: '[Gewaltiger Einschlag — DOME SCHEIDET AUS DEM KAMPF AUS]', tone: 'alert' },

  { start: 180.5, end: 186.5, text: 'AKT IV · NACHTBELAGERUNG & STANGEN-STURM', tone: 'title' },
  { start: 188.0, end: 196.5, text: '[Kampfhubschrauber kreist mit Suchscheinwerfer über den Ruinen]', tone: 'sfx' },
  { start: 197.0, end: 205.5, text: '[30-mm-Bordkanone hämmert unaufhörlich auf das Kraterfeld]', tone: 'sfx' },
  { start: 207.0, end: 217.5, text: '[Marianne wirbelt mit ihrer Stahlstange durch das Feuergefecht]', tone: 'alert' },
  { start: 218.5, end: 226.0, text: '[Munitionsdepot detoniert — MARIANNE SCHEIDET AUS]', tone: 'alert' },
  { start: 228.0, end: 238.0, text: '[Nur noch drei Kämpferinnen: unerbittliches Trommelfeuer]', tone: 'sfx' },

  { start: 240.5, end: 246.5, text: 'AKT V · FINALE ENTSCHEIDUNGSSCHLACHT', tone: 'title' },
  { start: 247.5, end: 255.5, text: '[Domes dicke Schwester und Susanne liefern sich ein wuchtiges Duell]', tone: 'sfx' },
  { start: 256.5, end: 263.8, text: '[Direkter Panzer-Treffer — DOMES DICKE SCHWESTER SCHEIDET AUS]', tone: 'alert' },
  { start: 265.0, end: 274.5, text: 'FINALES DUELL: SAHNE FRAU GEGEN SUSANNE.', tone: 'alert' },
  { start: 275.5, end: 283.5, text: '[Letzte Schläge, Druck-Mörser und Tiefflieger-Bombardement]', tone: 'sfx' },
  { start: 284.5, end: 291.5, text: '[Gigantische Schockwelle beendet den Angriff von Sahne Frau]', tone: 'alert' },
  { start: 292.0, end: 299.5, text: '[Stille kehrt ein — SUSANNE GEWINNT DIE SCHLACHT]', tone: 'title' },
];

export function getActiveSubtitle(timeSec: number): SubtitleCue | null {
  for (let i = SUBTITLE_CUES.length - 1; i >= 0; i--) {
    const cue = SUBTITLE_CUES[i];
    if (timeSec >= cue.start && timeSec <= cue.end) {
      return cue;
    }
  }
  return null;
}

export function getActiveAct(timeSec: number): ActInfo {
  for (const act of ACTS) {
    if (timeSec >= act.startSec && timeSec < act.endSec) {
      return act;
    }
  }
  return ACTS[ACTS.length - 1];
}

export function getFighterHealth(id: FighterId, timeSec: number): number {
  if (timeSec < INTRO_END_SEC) return 100;
  const battleT = timeSec - INTRO_END_SEC;

  if (id === 'dome') {
    if (timeSec >= 176) return 0;
    if (battleT < 40) return 100 - battleT * 0.25;
    return Math.max(10, 90 - ((timeSec - 76) / 100) * 80);
  }
  if (id === 'marianne') {
    if (timeSec >= 220) return 0;
    if (battleT < 60) return 100 - battleT * 0.28;
    return Math.max(8, 83 - ((timeSec - 96) / 124) * 75);
  }
  if (id === 'schwester') {
    if (timeSec >= 258) return 0;
    if (battleT < 70) return 100 - battleT * 0.20;
    return Math.max(10, 86 - ((timeSec - 106) / 152) * 76);
  }
  if (id === 'sahne') {
    if (timeSec >= 286) return 0;
    if (battleT < 80) return 100 - battleT * 0.16;
    return Math.max(8, 87 - ((timeSec - 116) / 170) * 79);
  }
  // Susanne (winner)
  if (timeSec < 138) {
    return Math.max(22, 100 - (battleT / 102) * 76);
  }
  if (timeSec < 144) return 22;
  if (timeSec < 150) {
    return 22 + ((timeSec - 144) / 6) * 58;
  }
  if (timeSec < 286) {
    return Math.max(30, 80 - ((timeSec - 150) / 136) * 48);
  }
  return 32;
}
