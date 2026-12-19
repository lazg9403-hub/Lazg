import { useState } from 'react';
import { ArrowDown, ArrowUp, Download, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { CrestConfig, ShieldShape, TeamConfig, TeamSide } from '../types/game';
import {
  CREST_PRESETS,
  createDefaultAwayTeam,
  createDefaultHomeTeam,
  exportCrestSvg,
} from '../utils/crestSvg';
import { TeamCrest } from './TeamCrest';

interface CrestStudioProps {
  homeTeam: TeamConfig;
  awayTeam: TeamConfig;
  onUpdateTeam: (side: TeamSide, updated: TeamConfig) => void;
}

const SHIELD_SHAPES: Array<{ id: ShieldShape; label: string }> = [
  { id: 'classic', label: 'درع كلاسيكي' },
  { id: 'crest', label: 'شعار ملكي' },
  { id: 'hexagon', label: 'سداسي' },
  { id: 'circle', label: 'دائري' },
];

export function CrestStudio({ homeTeam, awayTeam, onUpdateTeam }: CrestStudioProps) {
  const [selectedSide, setSelectedSide] = useState<TeamSide>('home');
  const activeTeam = selectedSide === 'home' ? homeTeam : awayTeam;
  const crest = activeTeam.crest;

  const updateCrest = (nextCrest: CrestConfig) => {
    onUpdateTeam(selectedSide, { ...activeTeam, crest: nextCrest });
  };

  const toggleLayerVisibility = (idx: number) => {
    const nextLayers = crest.layers.map((layer, i) =>
      i === idx ? { ...layer, visible: !layer.visible } : layer
    );
    updateCrest({ ...crest, layers: nextLayers });
  };

  const updateLayerColor = (idx: number, color: string) => {
    const nextLayers = crest.layers.map((layer, i) =>
      i === idx ? { ...layer, color } : layer
    );
    updateCrest({ ...crest, layers: nextLayers });
  };

  const moveLayer = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= crest.layers.length) return;
    const nextLayers = [...crest.layers];
    const [item] = nextLayers.splice(idx, 1);
    nextLayers.splice(target, 0, item);
    updateCrest({ ...crest, layers: nextLayers });
  };

  const applyPreset = (presetCrest: CrestConfig) => {
    updateCrest({
      ...presetCrest,
      titleText: activeTeam.name,
      layers: presetCrest.layers.map((l) => ({ ...l })),
    });
  };

  const resetDefault = () => {
    const def = selectedSide === 'home' ? createDefaultHomeTeam() : createDefaultAwayTeam();
    updateCrest(def.crest);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            استوديو تصميم شعار الفريق
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            تحكم في طبقات SVG القابلة للتعديل، غيّر ترتيبها وألوانها ونصوصها، وطبقها مباشرة على لوحة النتيجة أو صدّرها كملف SVG.
          </p>
        </div>

        {/* Team selector segmented control */}
        <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#121B24] border border-slate-800">
          {(['home', 'away'] as const).map((side) => {
            const t = side === 'home' ? homeTeam : awayTeam;
            return (
              <button
                key={side}
                type="button"
                onClick={() => setSelectedSide(side)}
                className={`px-4 py-1.5 text-sm font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  selectedSide === side
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6 items-start">
        {/* Live Preview Column */}
        <section className="rounded-lg border border-slate-800 bg-[#121B24] p-6 flex flex-col items-center space-y-5">
          <div className="w-full aspect-square max-w-[260px] flex items-center justify-center rounded-md border border-slate-800 bg-[#0B1218] p-6">
            <TeamCrest crest={crest} size={200} />
          </div>

          <div className="text-center">
            <div className="font-display text-lg font-bold text-white">{activeTeam.name}</div>
            <div className="text-xs text-slate-400 mt-0.5">
              يتم تحديث الشعار تلقائياً في لوحة النتيجة والمباراة
            </div>
          </div>

          <div className="w-full flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportCrestSvg(crest, `${activeTeam.name.replace(/\s+/g, '-')}-crest.svg`)
              }
              className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-2.5 px-4 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              تصدير SVG
            </button>
            <button
              type="button"
              onClick={resetDefault}
              title="استعادة الشعار الافتراضي"
              aria-label="استعادة الشعار الافتراضي"
              className="inline-flex items-center justify-center p-2.5 rounded-md border border-slate-700 bg-[#0B1218] hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Presets */}
          <div className="w-full pt-3 border-t border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">نماذج جاهزة</div>
            <div className="grid grid-cols-2 gap-2">
              {CREST_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => applyPreset(preset.crest)}
                  className="flex items-center gap-2 p-2 rounded-md border border-slate-800 bg-[#0B1218] hover:border-slate-600 transition-colors cursor-pointer text-right"
                >
                  <TeamCrest crest={preset.crest} size={28} />
                  <span className="text-xs text-slate-200 truncate">{preset.name}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Layer Editor Column */}
        <section className="rounded-lg border border-slate-800 bg-[#121B24] p-5 space-y-6">
          {/* Text & Shape controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="crest-title-input" className="text-xs font-semibold text-slate-300">
                النص الرئيسي داخل الشعار
              </label>
              <input
                id="crest-title-input"
                type="text"
                maxLength={14}
                value={crest.titleText}
                onChange={(e) => updateCrest({ ...crest, titleText: e.target.value })}
                className="w-full rounded-md border border-slate-700 bg-[#0B1218] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="crest-sub-input" className="text-xs font-semibold text-slate-300">
                النص الفرعي (سنة التأسيس / رمز)
              </label>
              <input
                id="crest-sub-input"
                type="text"
                maxLength={10}
                value={crest.subtitleText}
                onChange={(e) => updateCrest({ ...crest, subtitleText: e.target.value })}
                className="w-full rounded-md border border-slate-700 bg-[#0B1218] px-3 py-2 text-sm font-mono-tabular text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Shield shape */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">شكل الدرع</div>
            <div className="flex flex-wrap gap-2">
              {SHIELD_SHAPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => updateCrest({ ...crest, shape: s.id })}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    crest.shape === s.id
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-[#0B1218] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Editable SVG Layers list */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">
                طبقات SVG (الأعلى في القائمة يظهر خلف الطبقات التي تليه)
              </span>
              <span className="text-slate-500 font-mono-tabular">
                {crest.layers.filter((l) => l.visible).length}/{crest.layers.length} ظاهرة
              </span>
            </div>

            <div className="divide-y divide-slate-800 rounded-md border border-slate-800 bg-[#0B1218] overflow-hidden">
              {crest.layers.map((layer, idx) => (
                <div
                  key={layer.id}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors ${
                    layer.visible ? 'bg-transparent' : 'bg-slate-900/50 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleLayerVisibility(idx)}
                      aria-label={layer.visible ? `إخفاء ${layer.label}` : `إظهار ${layer.label}`}
                      className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {layer.visible ? (
                        <Eye className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-slate-500" />
                      )}
                    </button>
                    <span className="text-sm font-medium text-slate-100 truncate">
                      {layer.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="color"
                      aria-label={`لون ${layer.label}`}
                      value={layer.color}
                      onChange={(e) => updateLayerColor(idx, e.target.value)}
                      className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                    />
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveLayer(idx, -1)}
                        aria-label={`تحريك ${layer.label} للخلف`}
                        className="p-1.5 rounded text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === crest.layers.length - 1}
                        onClick={() => moveLayer(idx, 1)}
                        aria-label={`تحريك ${layer.label} للأمام`}
                        className="p-1.5 rounded text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
