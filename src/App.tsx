import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { DidacticPanel } from './components/DidacticPanel';
import { WaveCanvas } from './components/WaveCanvas';
import {
  LayerVisibility,
  SINGLE_WINDOW_END,
  STEP_DT,
  TimeMode,
  getHarmonicInfo,
  harmonicFrequency,
} from './physics/waveModel';

const DEFAULT_HARMONIC = 3;

export default function App() {
  const [mode, setMode] = useState<TimeMode>('single');
  const [frequency, setFrequency] = useState<number>(() => harmonicFrequency(DEFAULT_HARMONIC));
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1.0);
  const [displayTime, setDisplayTime] = useState<number>(0);
  const [isSingleComplete, setIsSingleComplete] = useState<boolean>(false);
  const [layers, setLayers] = useState<LayerVisibility>({
    incident: true,
    reflected: true,
    resultant: true,
    nodesAntinodes: true,
  });

  const timeRef = useRef<number>(0);
  const lastFrameMsRef = useRef<number | null>(null);
  const lastUiSyncMsRef = useRef<number>(0);

  const info = useMemo(() => getHarmonicInfo(frequency), [frequency]);

  // Physics time integration loop (decoupled from React renders for smooth 60fps Canvas)
  useEffect(() => {
    if (!isPlaying) {
      lastFrameMsRef.current = null;
      return;
    }

    let rafId = 0;

    const tick = (nowMs: number) => {
      if (lastFrameMsRef.current === null) {
        lastFrameMsRef.current = nowMs;
      }
      const rawDt = (nowMs - lastFrameMsRef.current) / 1000;
      lastFrameMsRef.current = nowMs;
      const dt = Math.min(Math.max(rawDt, 0), 0.05) * speed;

      if (mode === 'single') {
        const next = timeRef.current + dt;
        if (next >= SINGLE_WINDOW_END) {
          timeRef.current = SINGLE_WINDOW_END;
          setDisplayTime(SINGLE_WINDOW_END);
          setIsSingleComplete(true);
          setIsPlaying(false);
          return;
        }
        timeRef.current = next;
      } else {
        timeRef.current += dt;
      }

      if (nowMs - lastUiSyncMsRef.current >= 50) {
        lastUiSyncMsRef.current = nowMs;
        setDisplayTime(timeRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      lastFrameMsRef.current = null;
    };
  }, [isPlaying, speed, mode]);

  const handleModeChange = useCallback((nextMode: TimeMode) => {
    setMode(nextMode);
    if (nextMode === 'single') {
      timeRef.current = 0;
      setDisplayTime(0);
      setIsSingleComplete(false);
      setIsPlaying(true);
    } else {
      setIsSingleComplete(false);
      setIsPlaying(true);
    }
  }, []);

  const handleSelectHarmonic = useCallback((n: number) => {
    setFrequency(harmonicFrequency(n));
  }, []);

  const handleFrequencyChange = useCallback((nextFreq: number) => {
    setFrequency(nextFreq);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (mode === 'single' && timeRef.current >= SINGLE_WINDOW_END - 1e-4) {
      timeRef.current = 0;
      setDisplayTime(0);
      setIsSingleComplete(false);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => {
      const next = !prev;
      if (!next) {
        setDisplayTime(timeRef.current);
      }
      return next;
    });
  }, [mode]);

  const handleReplay = useCallback(() => {
    timeRef.current = 0;
    setDisplayTime(0);
    setIsSingleComplete(false);
    setIsPlaying(true);
  }, []);

  const handleReset = useCallback(() => {
    timeRef.current = 0;
    setDisplayTime(0);
    setIsSingleComplete(false);
    setIsPlaying(false);
  }, []);

  const handleStepForward = useCallback(() => {
    setIsPlaying(false);
    if (mode === 'single') {
      const next = Math.min(SINGLE_WINDOW_END, timeRef.current + STEP_DT);
      timeRef.current = next;
      setDisplayTime(next);
      setIsSingleComplete(next >= SINGLE_WINDOW_END - 1e-4);
    } else {
      const next = timeRef.current + STEP_DT;
      timeRef.current = next;
      setDisplayTime(next);
    }
  }, [mode]);

  const handleStepBackward = useCallback(() => {
    setIsPlaying(false);
    const next = Math.max(0, timeRef.current - STEP_DT);
    timeRef.current = next;
    setDisplayTime(next);
    setIsSingleComplete(false);
  }, []);

  const handleScrubTime = useCallback((newTime: number) => {
    setIsPlaying(false);
    const clamped = Math.max(0, Math.min(SINGLE_WINDOW_END, newTime));
    timeRef.current = clamped;
    setDisplayTime(clamped);
    setIsSingleComplete(clamped >= SINGLE_WINDOW_END - 1e-4);
  }, []);

  const handleToggleLayer = useCallback((key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Keyboard shortcuts for classroom demonstration
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStepBackward();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      } else if (e.key >= '1' && e.key <= '5') {
        handleSelectHarmonic(Number(e.key));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleTogglePlay,
    handleStepForward,
    handleStepBackward,
    handleReset,
    handleSelectHarmonic,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FA] text-[#111827]">
      {/* Clean single-row top bar */}
      <header className="bg-white border-b border-[#DCE2EA]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          <a
            href="#simulazione"
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            Onde su una corda
          </a>

          <nav
            aria-label="Sezioni della simulazione"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#526071]"
          >
            <a
              href="#simulazione"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Simulazione
            </a>
            <a
              href="#analisi"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Analisi fisica
            </a>
            <a
              href="#controlli"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Controlli
            </a>
          </nav>

          <button
            type="button"
            onClick={handleReplay}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1E1B4B] hover:bg-[#312E81] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3730A3]"
          >
            Avvia da t = 0
          </button>
        </div>
      </header>

      {/* Main Two-Zone Educational Sandbox */}
      <main
        id="simulazione"
        className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A] text-balance">
            Riflessione, sovrapposizione e onde stazionarie
          </h1>
          <p className="text-xs sm:text-sm text-[#526071]">
            Corda fissata in x = 0 e x = L · L = 2,0 m · v = 1,0 m/s
          </p>
        </div>

        <div className="flex flex-col lg:flex-row items-start gap-5">
          {/* Dominant Left Stage Zone (~70% desktop width) */}
          <div className="w-full lg:flex-1 min-w-0 space-y-5">
            <WaveCanvas
              timeRef={timeRef}
              displayTime={displayTime}
              mode={mode}
              info={info}
              layers={layers}
              isPlaying={isPlaying}
              isSingleComplete={isSingleComplete}
              onToggleLayer={handleToggleLayer}
              onScrubTime={handleScrubTime}
              onReplay={handleReplay}
            />

            <div id="analisi">
              <DidacticPanel info={info} />
            </div>
          </div>

          {/* Right Interactive Control Deck (~30% desktop width) */}
          <div id="controlli" className="w-full lg:w-[368px] xl:w-[392px] shrink-0">
            <ControlPanel
              mode={mode}
              onModeChange={handleModeChange}
              frequency={frequency}
              onFrequencyChange={handleFrequencyChange}
              onSelectHarmonic={handleSelectHarmonic}
              info={info}
              isPlaying={isPlaying}
              isSingleComplete={isSingleComplete}
              onTogglePlay={handleTogglePlay}
              onStepForward={handleStepForward}
              onStepBackward={handleStepBackward}
              onReset={handleReset}
              speed={speed}
              onSpeedChange={setSpeed}
              layers={layers}
              onToggleLayer={handleToggleLayer}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
