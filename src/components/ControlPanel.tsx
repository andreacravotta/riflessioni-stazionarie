import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  StepBack,
  StepForward,
} from 'lucide-react';
import {
  FREQ_STEP,
  HARMONICS,
  HarmonicInfo,
  LayerVisibility,
  MAX_FREQ,
  MIN_FREQ,
  SPEED_PRESETS,
  STEP_DT,
  TimeMode,
  formatIt,
  harmonicFrequency,
} from '../physics/waveModel';

interface ControlPanelProps {
  mode: TimeMode;
  onModeChange: (mode: TimeMode) => void;
  frequency: number;
  onFrequencyChange: (freq: number) => void;
  onSelectHarmonic: (n: number) => void;
  info: HarmonicInfo;
  isPlaying: boolean;
  isSingleComplete: boolean;
  onTogglePlay: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onReset: () => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  layers: LayerVisibility;
  onToggleLayer: (key: keyof LayerVisibility) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  mode,
  onModeChange,
  frequency,
  onFrequencyChange,
  onSelectHarmonic,
  info,
  isPlaying,
  isSingleComplete,
  onTogglePlay,
  onStepForward,
  onStepBackward,
  onReset,
  speed,
  onSpeedChange,
  layers,
  onToggleLayer,
}) => {
  const layerItems: Array<{
    key: keyof LayerVisibility;
    label: string;
    formula: string;
    swatch: React.ReactNode;
    note?: string;
  }> = [
    {
      key: 'incident',
      label: 'Onda incidente',
      formula: 'y₁(x, t)',
      swatch: (
        <svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true" className="shrink-0">
          <line x1="0" y1="5" x2="20" y2="5" stroke="#2563EB" strokeWidth="2" strokeDasharray="4 3" />
          <polygon points="26,5 19,2 19,8" fill="#2563EB" />
        </svg>
      ),
    },
    {
      key: 'reflected',
      label: 'Onda riflessa',
      formula: 'y₂(x, t)',
      swatch: (
        <svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true" className="shrink-0">
          <polygon points="0,5 7,2 7,8" fill="#DC2626" />
          <line x1="6" y1="5" x2="26" y2="5" stroke="#DC2626" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      ),
    },
    {
      key: 'resultant',
      label: 'Onda risultante',
      formula: 'y_tot',
      swatch: (
        <svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true" className="shrink-0">
          <line x1="0" y1="5" x2="26" y2="5" stroke="#2E1065" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      key: 'nodesAntinodes',
      label: 'Nodi e ventri',
      formula: 'N / V',
      note: !info.isResonant ? 'Solo in risonanza' : undefined,
      swatch: (
        <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true" className="shrink-0">
          <line x1="2" y1="7" x2="24" y2="7" stroke="#94A3B8" strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="13" cy="7" r="4.5" fill="#FFFFFF" stroke="#047857" strokeWidth="1.8" />
          <circle cx="13" cy="7" r="1.9" fill="#047857" />
        </svg>
      ),
    },
  ];

  return (
    <aside
      aria-label="Pannello di controllo interattivo"
      className="bg-white border border-[#DCE2EA] rounded-xl divide-y divide-[#E7ECF2] flex flex-col"
    >
      {/* 1. Modalità temporale */}
      <div className="p-5 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
            Modalità temporale
          </h2>
          <span className="text-xs font-mono text-[#64748B] whitespace-nowrap">
            {mode === 'single' ? '0 ≤ t ≤ 2L/v' : 't continuo'}
          </span>
        </div>

        <div
          role="group"
          aria-label="Seleziona modalità temporale"
          className="grid grid-cols-2 gap-1 p-1 bg-[#F1F4F8] rounded-lg"
        >
          <button
            type="button"
            onClick={() => onModeChange('single')}
            aria-pressed={mode === 'single'}
            className={`min-h-[40px] px-2.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-[#3730A3] ${
              mode === 'single'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#526071] hover:text-[#0F172A]'
            }`}
          >
            Singola riflessione
          </button>
          <button
            type="button"
            onClick={() => onModeChange('continuous')}
            aria-pressed={mode === 'continuous'}
            className={`min-h-[40px] px-2.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-[#3730A3] ${
              mode === 'continuous'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#526071] hover:text-[#0F172A]'
            }`}
          >
            Regime continuo
          </button>
        </div>

        <p className="text-xs text-[#526071] leading-relaxed">
          {mode === 'single'
            ? 'Segue l’onda incidente fino a x = L, il rimbalzo invertito di π e l’arrivo a x = 0 prima di nuove riflessioni.'
            : 'Mostra la sovrapposizione permanente tra onda incidente e riflessa su tutta la corda.'}
        </p>
      </div>

      {/* 2. Controllo Frequenza e Armoniche */}
      <div className="p-5 space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
            Frequenza e armoniche
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#526071] whitespace-nowrap">
            f_n = n·(v/2L)
          </span>
        </div>

        {/* Pulsanti rapidi n = 1..5 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#526071]">
            <span>Armoniche vincolate</span>
            <span className="font-mono tabular-nums text-[11px]">n = 1 fondamentale</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Armoniche vincolate">
            {HARMONICS.map((n) => {
              const active = info.harmonicN === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => onSelectHarmonic(n)}
                  aria-pressed={active}
                  title={
                    n === 1
                      ? `1ª armonica (fondamentale): f₁ = ${formatIt(harmonicFrequency(n), 2)} Hz, λ = 2L`
                      : `${n}ª armonica: f_${n} = ${formatIt(harmonicFrequency(n), 2)} Hz, λ = 2L/${n}`
                  }
                  className={`min-h-[42px] px-1 py-1.5 rounded-lg border text-center transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#3730A3] ${
                    active
                      ? 'bg-[#1E1B4B] border-[#1E1B4B] text-white'
                      : 'bg-white border-[#D8DEE7] text-[#1E293B] hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span className="block font-mono text-xs font-semibold tabular-nums">
                    n={n}
                  </span>
                  <span
                    className={`block text-[10px] font-mono tabular-nums mt-0.5 ${
                      active ? 'text-[#C7D2FE]' : 'text-[#64748B]'
                    }`}
                  >
                    {formatIt(harmonicFrequency(n), 2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Slider continuo frequenza */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <label htmlFor="frequency-slider" className="font-medium text-[#334155]">
              Frequenza continua f
            </label>
            <span className="font-mono tabular-nums text-sm font-semibold text-[#0F172A]">
              {formatIt(frequency, 3).replace(/0$/, '')} Hz
            </span>
          </div>

          <input
            id="frequency-slider"
            type="range"
            min={MIN_FREQ}
            max={MAX_FREQ}
            step={FREQ_STEP}
            value={frequency}
            onChange={(e) => onFrequencyChange(parseFloat(e.target.value))}
            className="lab-slider"
          />

          {/* Exact SVG tick scale for f1..f5 aligned with range slider */}
          <svg
            viewBox="0 0 100 18"
            className="w-full h-[20px] -mt-1.5 overflow-visible"
            aria-hidden="true"
          >
            {HARMONICS.map((n) => {
              const fn = harmonicFrequency(n);
              // Map slider thumb travel (~2.5% inset on each side for 16px thumb)
              const pct = 2.5 + ((fn - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * 95;
              const active = info.harmonicN === n;
              return (
                <g key={n}>
                  <line
                    x1={pct}
                    y1={0}
                    x2={pct}
                    y2={5.5}
                    stroke={active ? '#1E1B4B' : '#94A3B8'}
                    strokeWidth={active ? 1.1 : 0.7}
                  />
                  <text
                    x={pct}
                    y={15}
                    textAnchor="middle"
                    fontSize="5.4"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={active ? 600 : 400}
                    fill={active ? '#1E1B4B' : '#64748B'}
                  >
                    f{n}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Ratio L / (lambda/2) + dual-coded resonance status */}
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between text-xs border-t border-[#EDF1F6] pt-2.5">
              <span className="text-[#526071]">Rapporto L / (λ/2)</span>
              <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                {formatIt(info.halfWaveRatio, 2)}
                {info.isResonant && info.harmonicN !== null && (
                  <span className="text-[#047857] font-medium"> (= {info.harmonicN})</span>
                )}
              </span>
            </div>

            <div
              role="status"
              aria-live="polite"
              className={`flex items-start gap-2.5 px-3 py-2.5 rounded-lg border text-xs leading-snug ${
                info.isResonant
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {info.isResonant ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#047857]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
              )}
              <div>
                <p className="font-semibold">
                  {info.isResonant && info.harmonicN !== null
                    ? `In risonanza · Armonica n = ${info.harmonicN}`
                    : 'Fuori risonanza'}
                </p>
                <p className={info.isResonant ? 'text-[#047857] mt-0.5' : 'text-[#B91C1C] mt-0.5'}>
                  {info.isResonant
                    ? `${info.lengthInLambdaLabel} (${info.lambdaInLengthLabel}). Nodo fisso rispettato in x = 0.`
                    : `L’estremo x = 0 non è compatibile con il vincolo fisso (Δy max = ${formatIt(info.leftBoundaryMaxAmp, 2)} A).`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Controlli di riproduzione */}
      <div className="p-5 space-y-4">
        <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
          Riproduzione
        </h2>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1E1B4B] hover:bg-[#312E81] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3730A3]"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" aria-hidden="true" />
                <span>Pausa</span>
              </>
            ) : isSingleComplete && mode === 'single' ? (
              <>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Riproduci</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onStepBackward}
            title={`Indietro di −${formatIt(STEP_DT, 2)} s`}
            aria-label={`Indietro di ${formatIt(STEP_DT, 2)} secondi`}
            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-[#D8DEE7] bg-white hover:bg-[#F8FAFC] text-[#1E293B] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#3730A3]"
          >
            <StepBack className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onStepForward}
            title={`Passo-passo (+Δt = +${formatIt(STEP_DT, 2)} s)`}
            aria-label={`Avanza passo-passo di ${formatIt(STEP_DT, 2)} secondi`}
            className="min-h-[42px] px-3 inline-flex items-center justify-center gap-1 rounded-lg border border-[#D8DEE7] bg-white hover:bg-[#F8FAFC] text-[#1E293B] text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#3730A3]"
          >
            <span>+Δt</span>
            <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onReset}
            title="Reset a t = 0"
            aria-label="Ripristina tempo a zero"
            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-[#D8DEE7] bg-white hover:bg-[#F8FAFC] text-[#1E293B] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#3730A3]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Slider velocità animazione + slow-motion 0.25x */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <label htmlFor="speed-slider" className="font-medium text-[#334155]">
              Velocità animazione
            </label>
            <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
              {formatIt(speed, 2)}×
              {speed <= 0.3 && (
                <span className="font-sans font-normal text-[#526071]"> · slow-motion</span>
              )}
            </span>
          </div>

          <input
            id="speed-slider"
            type="range"
            min={0.1}
            max={2.0}
            step={0.05}
            value={speed}
            onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
            className="lab-slider"
          />

          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Velocità predefinite">
            {SPEED_PRESETS.map((preset) => {
              const active = Math.abs(speed - preset) < 0.01;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onSpeedChange(preset)}
                  aria-pressed={active}
                  className={`min-h-[34px] px-2 py-1 text-xs font-mono tabular-nums rounded-md border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#3730A3] ${
                    active
                      ? 'bg-[#EEF2FF] border-[#818CF8] text-[#1E1B4B] font-semibold'
                      : 'bg-white border-[#E2E8F0] text-[#526071] hover:text-[#0F172A] hover:border-[#CBD5E1]'
                  }`}
                >
                  {preset === 0.25 ? '0,25×' : preset === 0.5 ? '0,5×' : preset === 1 ? '1×' : '1,5×'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Visibilità livelli */}
      <div className="p-5 space-y-3">
        <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
          Livelli visibili
        </h2>

        <div className="space-y-1">
          {layerItems.map((item) => {
            const checked = layers[item.key];
            return (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-[#F6F8FB] transition-colors cursor-pointer select-none"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleLayer(item.key)}
                    className="w-4 h-4 rounded border-[#CBD5E1] accent-[#1E1B4B] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#3730A3]"
                  />
                  {item.swatch}
                  <span className="text-sm text-[#1E293B] truncate">
                    {item.label}
                  </span>
                </span>
                <span className="text-xs font-mono text-[#64748B] whitespace-nowrap shrink-0">
                  {item.note ? item.note : item.formula}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
