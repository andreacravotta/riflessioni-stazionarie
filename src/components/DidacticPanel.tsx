import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  HarmonicInfo,
  STRING_LENGTH,
  WAVE_SPEED,
  formatIt,
  getHarmonicOrdinalLabel,
} from '../physics/waveModel';

interface DidacticPanelProps {
  info: HarmonicInfo;
}

export const DidacticPanel: React.FC<DidacticPanelProps> = ({ info }) => {
  const [showFormulas, setShowFormulas] = useState(false);

  return (
    <section
      aria-label="Riquadro parametri fisici"
      className="bg-white border border-[#DCE2EA] rounded-xl divide-y divide-[#E7ECF2]"
    >
      {/* 3-column unboxed tabular physics metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E7ECF2]">
        <div className="p-4 sm:px-5">
          <div className="text-xs text-[#64748B]">Armonica (n)</div>
          <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
            {info.harmonicN !== null ? `n = ${info.harmonicN}` : 'Non intera'}
          </div>
          <div className="mt-0.5 text-xs text-[#526071] truncate">
            {info.harmonicN !== null
              ? getHarmonicOrdinalLabel(info.harmonicN)
              : `Vicina a n = ${Math.max(1, Math.min(5, info.nearestN))}`}
          </div>
        </div>

        <div className="p-4 sm:px-5">
          <div className="text-xs text-[#64748B]">Lunghezza d’onda λ</div>
          <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
            {info.lengthInLambdaLabel}
          </div>
          <div className="mt-0.5 text-xs font-mono tabular-nums text-[#526071] truncate">
            {info.lambdaInLengthLabel} · {formatIt(info.wavelength, 2)} m
          </div>
        </div>

        <div className="p-4 sm:px-5">
          <div className="text-xs text-[#64748B]">Rapporto L / (λ/2)</div>
          <div
            className={`mt-1 font-mono tabular-nums text-lg font-semibold ${
              info.isResonant ? 'text-[#047857]' : 'text-[#B91C1C]'
            }`}
          >
            {formatIt(info.halfWaveRatio, 2)}
          </div>
          <div className="mt-0.5 text-xs text-[#526071] truncate">
            {info.isResonant ? 'Numero intero di semionde' : 'Semionde non intere'}
          </div>
        </div>
      </div>

      {/* Compact progressive-disclosure mathematical model drawer */}
      <div className="px-5 py-3 bg-[#FAFBFD]">
        <button
          type="button"
          onClick={() => setShowFormulas((prev) => !prev)}
          aria-expanded={showFormulas}
          className="w-full flex items-center justify-between gap-4 text-xs font-medium text-[#334155] hover:text-[#0F172A] transition-colors cursor-pointer py-1 focus-visible:outline-2 focus-visible:outline-[#3730A3] rounded"
        >
          <span>
            Equazioni del modello fisico e parametri (L = {formatIt(STRING_LENGTH, 1)} m, v ={' '}
            {formatIt(WAVE_SPEED, 1)} m/s)
          </span>
          <span className="inline-flex items-center gap-1 text-[#526071] shrink-0">
            {showFormulas ? 'Nascondi' : 'Mostra'}
            {showFormulas ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </span>
        </button>

        {showFormulas && (
          <div className="mt-3 pt-3 border-t border-[#E7ECF2] grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs font-mono tabular-nums text-[#1E293B]">
            <div>
              <span className="font-sans text-[#2563EB] font-medium block mb-0.5">
                Onda incidente (x ≤ v·t)
              </span>
              y₁(x, t) = A · sin(k·x − ω·t)
            </div>
            <div>
              <span className="font-sans text-[#DC2626] font-medium block mb-0.5">
                Onda riflessa con inversione π (x ≥ 2L − v·t)
              </span>
              y₂(x, t) = −A · sin(k·(2L − x) − ω·t)
            </div>
            <div>
              <span className="font-sans text-[#2E1065] font-medium block mb-0.5">
                Sovrapposizione risultante
              </span>
              y_tot(x, t) = y₁ + y₂ = 2A · sin(k(x − L)) · cos(kL − ωt)
            </div>
            <div>
              <span className="font-sans text-[#047857] font-medium block mb-0.5">
                Parametri istantanei
              </span>
              k = {formatIt(info.k, 2)} rad/m · ω = {formatIt(info.omega, 2)} rad/s · T ={' '}
              {formatIt(info.period, 2)} s
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
