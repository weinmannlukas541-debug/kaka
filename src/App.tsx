import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CombatantPortrait } from './components/CombatantPortrait';
import { ExportProgress, exportWarVideoMp4 } from './engine/mp4Exporter';
import { WarLiveAudioPlayer } from './engine/warAudio';
import { LoadedAssets, loadWarAssets, renderWarFrame } from './engine/warRenderer';
import {
  ACTS,
  FIGHTERS,
  FighterId,
  getActiveAct,
  getFighterHealth,
  TOTAL_DURATION_SEC,
} from './engine/warTimeline';

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION_SEC, sec));
  const m = Math.floor(clamped / 60);
  const s = Math.floor(clamped % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const FIGHTER_JUMP_TIME: Record<FighterId, number> = {
  sahne: 48,
  schwester: 100,
  marianne: 207,
  dome: 92,
  susanne: 143,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const theaterContainerRef = useRef<HTMLDivElement | null>(null);
  const assetsRef = useRef<LoadedAssets | null>(null);
  const audioRef = useRef<WarLiveAudioPlayer | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const currentTimeRef = useRef<number>(0);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [assetsReady, setAssetsReady] = useState(false);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);

  // MP4 Export settings & state
  const [exportPreset, setExportPreset] = useState<'720p' | '540p'>('720p');
  const [exportFps, setExportFps] = useState<24 | 30>(24);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Load uploaded character images & initialize audio engine
  useEffect(() => {
    let mounted = true;
    const audio = new WarLiveAudioPlayer();
    audioRef.current = audio;

    loadWarAssets()
      .then((loaded) => {
        if (!mounted) return;
        assetsRef.current = loaded;
        setAssetsReady(true);
        if (canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) {
            renderWarFrame(ctx, 0, 1280, 720, loaded);
          }
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setAssetError(err instanceof Error ? err.message : 'Fehler beim Laden der Bilder.');
      });

    return () => {
      mounted = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      audio.dispose();
    };
  }, []);

  // Main animation loop
  useEffect(() => {
    if (!assetsReady) return;

    const drawCurrent = (t: number) => {
      const canvas = canvasRef.current;
      const assets = assetsRef.current;
      if (!canvas || !assets) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderWarFrame(ctx, t, 1280, 720, assets);
    };

    if (!isPlaying) {
      lastFrameTsRef.current = null;
      audioRef.current?.update(currentTimeRef.current, false);
      drawCurrent(currentTimeRef.current);
      return;
    }

    let uiSyncAccum = 0;

    const tick = (now: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = now;
      }
      const dt = Math.min(0.1, (now - lastFrameTsRef.current) / 1000);
      lastFrameTsRef.current = now;

      let nextTime = currentTimeRef.current + dt;
      if (nextTime >= TOTAL_DURATION_SEC) {
        nextTime = TOTAL_DURATION_SEC;
        currentTimeRef.current = nextTime;
        setCurrentTime(nextTime);
        setIsPlaying(false);
        audioRef.current?.update(nextTime, false);
        drawCurrent(nextTime);
        return;
      }

      currentTimeRef.current = nextTime;
      drawCurrent(nextTime);
      audioRef.current?.update(nextTime, true);

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.08) {
        uiSyncAccum = 0;
        setCurrentTime(nextTime);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, assetsReady]);

  const handleTogglePlay = useCallback(async () => {
    if (!assetsReady) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentTimeRef.current >= TOTAL_DURATION_SEC - 0.1) {
      currentTimeRef.current = 0;
      setCurrentTime(0);
      audioRef.current?.resetSeek();
    }
    await audioRef.current?.resume();
    setIsPlaying(true);
  }, [assetsReady, isPlaying]);

  const handleSeek = useCallback((sec: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_DURATION_SEC, sec));
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
    audioRef.current?.resetSeek();
    if (canvasRef.current && assetsRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        renderWarFrame(ctx, clamped, 1280, 720, assetsRef.current);
      }
    }
  }, []);

  const handleJumpAndPlay = useCallback(async (sec: number) => {
    handleSeek(sec);
    await audioRef.current?.resume();
    setIsPlaying(true);
  }, [handleSeek]);

  const handleRestart = useCallback(async () => {
    handleSeek(0);
    await audioRef.current?.resume();
    setIsPlaying(true);
  }, [handleSeek]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleVolumeChange = useCallback((v: number) => {
    setVolume(v);
    audioRef.current?.setVolume(v);
    if (v > 0 && muted) {
      setMuted(false);
      audioRef.current?.setMuted(false);
    }
  }, [muted]);

  const handleFullscreen = useCallback(() => {
    const el = theaterContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  }, []);

  const handleStartExport = useCallback(async () => {
    if (!assetsRef.current || exporting) return;
    // Pause live playback while rendering offline MP4
    setIsPlaying(false);
    setExportError(null);
    setExporting(true);

    const controller = new AbortController();
    exportAbortRef.current = controller;

    const width = exportPreset === '720p' ? 1280 : 960;
    const height = exportPreset === '720p' ? 720 : 540;

    try {
      await exportWarVideoMp4({
        width,
        height,
        fps: exportFps,
        assets: assetsRef.current,
        signal: controller.signal,
        onProgress: (p) => setExportProgress(p),
      });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setExportError(
          err instanceof Error ? err.message : 'MP4-Export konnte nicht abgeschlossen werden.'
        );
      }
    } finally {
      setExporting(false);
      exportAbortRef.current = null;
    }
  }, [exporting, exportPreset, exportFps]);

  const handleCancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  const activeAct = getActiveAct(currentTime);
  const progressPct = (currentTime / TOTAL_DURATION_SEC) * 100;

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F3F4F6] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-white/10 bg-[#0B0C0E]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#gefechtsfeld"
            className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Frontlinie Studio
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-400">
            <a
              href="#gefechtsfeld"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Gefechtsfeld
            </a>
            <a
              href="#kaempferinnen"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Kämpferinnen
            </a>
            <a
              href="#akt-verlauf"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Akt-Verlauf
            </a>
            <a
              href="#mp4-export"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              MP4 Export
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#mp4-export"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('mp4-export')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E25822] hover:bg-[#c94a18] text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              MP4 herunterladen
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-8 space-y-14">
        {/* Hero War Animation Theater */}
        <section id="gefechtsfeld" className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white text-balance">
                Die Fünf-Fronten-Schlacht
              </h1>
              <p className="text-sm text-neutral-400 flex flex-wrap items-center gap-2">
                <span>05:00 Minuten Gesamtlaufzeit</span>
                <span aria-hidden="true">·</span>
                <span>Mit animierter Einführung</span>
                <span aria-hidden="true">·</span>
                <span>Nur Untertitel &amp; Gefechtssound · Ohne Blut</span>
              </p>
            </div>

            <div className="text-sm text-neutral-300 font-mono tabular-nums">
              {activeAct.title}
            </div>
          </div>

          {/* 16:9 Canvas Theater */}
          <div
            ref={theaterContainerRef}
            className="bg-[#121418] border border-white/10 rounded-xl overflow-hidden shadow-2xl"
          >
            <div className="relative aspect-video w-full bg-black">
              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                onClick={handleTogglePlay}
                className="w-full h-full block cursor-pointer"
              />

              {!assetsReady && !assetError && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#0B0C0E]/90 text-sm text-neutral-300">
                  Schlachtfeld &amp; Charakter-Aufnahmen werden geladen...
                </div>
              )}

              {assetError && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#0B0C0E]/95 p-6 text-center text-sm text-red-400">
                  {assetError}
                </div>
              )}

              {assetsReady && !isPlaying && currentTime < 0.2 && (
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label="Kriegsanimation abspielen"
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 hover:bg-black/35 transition-colors group"
                >
                  <span className="w-20 h-20 rounded-full bg-[#E25822] group-hover:bg-[#c94a18] flex items-center justify-center shadow-xl transition-transform duration-150 group-hover:scale-105">
                    <Play className="w-9 h-9 text-white fill-white ml-1" />
                  </span>
                  <span className="mt-4 font-display text-2xl font-semibold tracking-wide text-white">
                    5-Minuten-Schlacht starten (mit Sound)
                  </span>
                </button>
              )}
            </div>

            {/* Video Transport & Timeline Controls */}
            <div className="p-4 sm:p-5 bg-[#14161A] border-t border-white/10 space-y-3">
              {/* Timeline Seekbar with Act Markers */}
              <div className="relative pt-1">
                <input
                  type="range"
                  min={0}
                  max={TOTAL_DURATION_SEC}
                  step={0.1}
                  value={currentTime}
                  aria-label="Zeitachse"
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="cinema-range w-full"
                  style={{
                    background: `linear-gradient(to right, #E25822 0%, #E25822 ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%, rgba(255,255,255,0.14) 100%)`,
                  }}
                />
                <div className="flex justify-between text-[11px] font-mono tabular-nums text-neutral-500 mt-1 px-0.5">
                  <span>00:00 · Akt I</span>
                  <span>01:00 · Akt II</span>
                  <span>02:00 · Akt III</span>
                  <span>03:00 · Akt IV</span>
                  <span>04:00 · Akt V</span>
                  <span>05:00</span>
                </div>
              </div>

              {/* Buttons row */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    disabled={!assetsReady}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E25822] hover:bg-[#c94a18] disabled:opacity-50 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {isPlaying ? 'Pause' : 'Abspielen'}
                  </button>

                  <button
                    type="button"
                    onClick={handleRestart}
                    disabled={!assetsReady}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-neutral-200 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Neustart
                  </button>

                  <span className="ml-2 font-mono text-sm tabular-nums text-neutral-300">
                    {formatTimecode(currentTime)} / 05:00
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-200 transition-colors"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-4 h-4 text-neutral-400" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={muted ? 0 : volume}
                    aria-label="Lautstärke"
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    className="w-24 accent-[#E25822] cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={handleFullscreen}
                    aria-label="Vollbild"
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-200 transition-colors"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* All 5 Combatants from the 3 uploaded photos */}
        <section id="kaempferinnen" className="space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-3xl font-bold tracking-tight text-white">
              Alle Kämpferinnen im Gefecht
            </h2>
            <p className="text-sm text-neutral-400">
              Klicke auf eine Kämpferin, um direkt zu ihrem entscheidenden Kampfeinsatz zu springen.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {FIGHTERS.map((fighter) => {
              const hp = Math.round(getFighterHealth(fighter.id, currentTime));
              const eliminated = hp <= 0;
              return (
                <button
                  key={fighter.id}
                  type="button"
                  onClick={() => handleJumpAndPlay(FIGHTER_JUMP_TIME[fighter.id])}
                  className="text-left p-4 rounded-xl bg-[#14161A] border border-white/10 hover:border-white/25 transition-colors flex items-center gap-4 group"
                >
                  <CombatantPortrait fighter={fighter} eliminated={eliminated} />

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="font-display text-xl font-semibold text-white truncate group-hover:text-[#E25822] transition-colors">
                      {fighter.name}
                    </div>
                    <div className="text-xs text-neutral-400 truncate">
                      {fighter.faction} · {fighter.weapon}
                    </div>
                    <div className="pt-1 space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className={eliminated ? 'text-neutral-500' : 'text-neutral-200'}>
                          {eliminated ? 'AUSGESCHIEDEN' : 'GEFECHTSBEREIT'}
                        </span>
                        <span className={eliminated ? 'text-neutral-500' : 'text-neutral-300'}>
                          {hp}% HP
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full transition-all duration-150"
                          style={{
                            width: `${hp}%`,
                            backgroundColor: eliminated ? '#4b5563' : fighter.color,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 5-Act Battle Timeline */}
        <section id="akt-verlauf" className="space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-3xl font-bold tracking-tight text-white">
              Fünf-Minuten-Verlauf (Akt I – V)
            </h2>
            <p className="text-sm text-neutral-400">
              Wähle ein Kapitel aus, um das Gefecht an dieser Stelle fortzusetzen.
            </p>
          </div>

          <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-[#14161A] overflow-hidden">
            {ACTS.map((act) => {
              const isCurrent = activeAct.id === act.id;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => handleJumpAndPlay(act.startSec)}
                  className={`w-full text-left px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isCurrent ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-[#E25822]">
                        {formatTimecode(act.startSec)} – {formatTimecode(act.endSec)}
                      </span>
                      <span className="font-display text-xl font-semibold text-white">
                        {act.title}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-400">{act.subtitle}</p>
                  </div>

                  <span className="text-xs font-semibold text-neutral-300 whitespace-nowrap shrink-0">
                    {isCurrent ? 'Aktuelles Kapitel' : 'Abspielen'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* MP4 Download / Export Studio */}
        <section
          id="mp4-export"
          className="p-6 sm:p-8 rounded-xl bg-[#14161A] border border-white/10 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                Video als MP4-Datei herunterladen
              </h2>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Rendert die kompletten 5 Minuten inklusive aller Untertitel, Bombenexplosionen,
                Panzergefechte und des gesamten Soundspektrums in eine abspielbare H.264/AAC MP4-Datei.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Resolution segmented control */}
              <div className="flex items-center p-1 rounded-lg bg-[#0B0C0E] border border-white/10">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => setExportPreset('720p')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    exportPreset === '720p'
                      ? 'bg-[#E25822] text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  1280×720 HD
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => setExportPreset('540p')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    exportPreset === '540p'
                      ? 'bg-[#E25822] text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  960×540 Schnell
                </button>
              </div>

              {/* FPS segmented control */}
              <div className="flex items-center p-1 rounded-lg bg-[#0B0C0E] border border-white/10">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => setExportFps(24)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    exportFps === 24
                      ? 'bg-white/15 text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  24 fps Kino
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => setExportFps(30)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    exportFps === 30
                      ? 'bg-white/15 text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  30 fps Flüssig
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={!assetsReady || exporting}
              onClick={handleStartExport}
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#E25822] hover:bg-[#c94a18] disabled:opacity-50 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'MP4 wird erstellt...' : '5-Minuten-MP4 erstellen & herunterladen'}
            </button>

            {exporting && (
              <button
                type="button"
                onClick={handleCancelExport}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-neutral-300 transition-colors whitespace-nowrap shrink-0"
              >
                <X className="w-4 h-4" />
                Abbrechen
              </button>
            )}
          </div>

          {exportProgress && (
            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-300">
                <span>
                  {exportProgress.stage === 'audio' && 'Audiospur (5 Min. Gefechtssound) wird generiert...'}
                  {exportProgress.stage === 'frames' &&
                    `Video-Einzelbilder werden gerendert (${exportProgress.currentFrame.toLocaleString('de-DE')} / ${exportProgress.totalFrames.toLocaleString('de-DE')})...`}
                  {exportProgress.stage === 'encoding' && 'MP4-Container (H.264 + AAC) wird finalisiert...'}
                  {exportProgress.stage === 'done' && 'Fertig — MP4-Download wurde gestartet.'}
                </span>
                <span className="font-mono tabular-nums text-neutral-400">
                  {Math.round(exportProgress.progress * 100)}% · {exportProgress.engineLabel}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#E25822] transition-all duration-150"
                  style={{ width: `${Math.round(exportProgress.progress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {exportError && (
            <div className="p-4 rounded-lg bg-red-950/50 border border-red-500/30 text-sm text-red-300">
              {exportError}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
