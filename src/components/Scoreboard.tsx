import { useEffect, useState } from 'react';
import {
  Clock,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  MatchPeriod,
  MatchSnapshot,
  TeamConfig,
  TeamSide,
  TimerDisplayMode,
} from '../types/game';
import { KIT_SWATCHES } from '../utils/crestSvg';
import { formatClock } from '../utils/storage';
import { TeamCrest } from './TeamCrest';

interface ScoreboardProps {
  snapshot: MatchSnapshot;
  homeTeam: TeamConfig;
  awayTeam: TeamConfig;
  timerDisplay: TimerDisplayMode;
  muted: boolean;
  onToggleTimerDisplay: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onResetTimer: () => void;
  onAdjustScore: (team: TeamSide, delta: 1 | -1) => void;
  onUndoLastGoal: () => void;
  onUpdateTeam: (side: TeamSide, updated: TeamConfig) => void;
  onDurationChange: (seconds: number) => void;
  onOpenFullLog: () => void;
}

const PERIOD_LABELS: Record<MatchPeriod, string> = {
  FIRST_HALF: 'الشوط الأول',
  SECOND_HALF: 'الشوط الثاني',
  EXTRA_TIME: 'الهدف الذهبي',
  FULL_TIME: 'نهاية المباراة',
};

const DURATION_OPTIONS = [
  { label: '1 د', value: 60 },
  { label: '2 د', value: 120 },
  { label: '3 د', value: 180 },
  { label: '5 د', value: 300 },
];

export function Scoreboard({
  snapshot,
  homeTeam,
  awayTeam,
  timerDisplay,
  muted,
  onToggleTimerDisplay,
  onToggleMute,
  onTogglePause,
  onResetTimer,
  onAdjustScore,
  onUndoLastGoal,
  onUpdateTeam,
  onDurationChange,
  onOpenFullLog,
}: ScoreboardProps) {
  const [controlsOpen, setControlsOpen] = useState(false);
  const [homeBump, setHomeBump] = useState(false);
  const [awayBump, setAwayBump] = useState(false);

  useEffect(() => {
    if (snapshot.homeScore > 0) {
      setHomeBump(true);
      const t = setTimeout(() => setHomeBump(false), 380);
      return () => clearTimeout(t);
    }
  }, [snapshot.homeScore]);

  useEffect(() => {
    if (snapshot.awayScore > 0) {
      setAwayBump(true);
      const t = setTimeout(() => setAwayBump(false), 380);
      return () => clearTimeout(t);
    }
  }, [snapshot.awayScore]);

  const remaining = Math.max(0, snapshot.durationSeconds - snapshot.elapsedSeconds);
  const mainClock =
    snapshot.period === 'EXTRA_TIME'
      ? formatClock(snapshot.elapsedSeconds)
      : timerDisplay === 'countdown'
        ? formatClock(remaining)
        : formatClock(snapshot.elapsedSeconds);

  const canPause =
    snapshot.gameState === 'PLAYING' || snapshot.gameState === 'PAUSED';
  const latestGoals = [...snapshot.goals].slice(-3).reverse();

  return (
    <section
      aria-label="لوحة النتيجة المباشرة"
      className="w-full rounded-lg border border-slate-800 bg-[#121B24] overflow-hidden"
    >
      {/* Main Broadcast Scoreboard Row */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 px-3 py-3 sm:px-5">
        {/* Home Team (Right in RTL) */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="hidden sm:block h-9 w-1 rounded-sm shrink-0"
              style={{ backgroundColor: homeTeam.primaryColor }}
            />
            <TeamCrest crest={homeTeam.crest} size={38} className="hidden sm:flex" />
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-lg font-bold text-slate-50 truncate">
                {homeTeam.name}
              </div>
              <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400">
                <span>أرض الملعب</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{snapshot.stats.home.shots} تسديدة</span>
              </div>
            </div>
          </div>

          <div
            aria-label={`أهداف ${homeTeam.name}`}
            className={`font-mono-tabular text-3xl sm:text-4xl font-bold tracking-tight text-white px-2.5 sm:px-4 py-1 rounded-md bg-[#0B1218] border border-slate-800 shrink-0 ${
              homeBump ? 'animate-score-bump text-amber-300' : ''
            }`}
          >
            {snapshot.homeScore}
          </div>
        </div>

        {/* Center Timer Module */}
        <div className="flex flex-col items-center justify-center px-2 sm:px-5 border-x border-slate-800/90 min-w-[116px] sm:min-w-[168px]">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-slate-300 whitespace-nowrap">
            <span>{PERIOD_LABELS[snapshot.period]}</span>
            {snapshot.stoppageActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400 font-semibold">بدل ضائع</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleTimerDisplay}
            title="تبديل عرض المؤقت بين تنازلي وتصاعدي"
            className="font-mono-tabular text-2xl sm:text-[28px] font-bold tracking-wider text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer leading-tight mt-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-sm"
          >
            {mainClock}
          </button>

          {/* Compact Utility Controls */}
          <div className="mt-1.5 flex items-center gap-1">
            <button
              type="button"
              onClick={onTogglePause}
              disabled={!canPause}
              title={snapshot.gameState === 'PAUSED' ? 'استئناف المباراة' : 'إيقاف مؤقت'}
              aria-label={snapshot.gameState === 'PAUSED' ? 'استئناف المباراة' : 'إيقاف مؤقت'}
              className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              {snapshot.gameState === 'PAUSED' ? (
                <Play className="w-3.5 h-3.5" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onResetTimer}
              title="إعادة ضبط المؤقت"
              aria-label="إعادة ضبط المؤقت"
              className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setControlsOpen((v) => !v)}
              title="تعديل لوحة النتيجة والفرق"
              aria-label="تعديل لوحة النتيجة والفرق"
              aria-expanded={controlsOpen}
              className={`p-1.5 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                controlsOpen
                  ? 'bg-emerald-600/20 text-emerald-300'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              {controlsOpen ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <SlidersHorizontal className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Away Team (Left in RTL) */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <div
            aria-label={`أهداف ${awayTeam.name}`}
            className={`font-mono-tabular text-3xl sm:text-4xl font-bold tracking-tight text-white px-2.5 sm:px-4 py-1 rounded-md bg-[#0B1218] border border-slate-800 shrink-0 ${
              awayBump ? 'animate-score-bump text-amber-300' : ''
            }`}
          >
            {snapshot.awayScore}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 justify-end">
            <div className="min-w-0 text-left">
              <div className="font-display text-sm sm:text-lg font-bold text-slate-50 truncate">
                {awayTeam.name}
              </div>
              <div className="hidden md:flex items-center justify-end gap-1.5 text-xs text-slate-400">
                <span className="font-mono-tabular">{snapshot.stats.away.shots} تسديدة</span>
                <span aria-hidden="true">·</span>
                <span>الضيف</span>
              </div>
            </div>
            <TeamCrest crest={awayTeam.crest} size={38} className="hidden sm:flex" />
            <span
              aria-hidden="true"
              className="hidden sm:block h-9 w-1 rounded-sm shrink-0"
              style={{ backgroundColor: awayTeam.primaryColor }}
            />
          </div>
        </div>
      </div>

      {/* Live Goals Ticker Strip (clean unboxed text metadata) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-[#0E161E] px-4 py-2 text-xs text-slate-400">
        <div className="flex items-center gap-3 overflow-x-auto min-w-0">
          <span className="text-slate-300 font-semibold whitespace-nowrap shrink-0">
            آخر الأهداف:
          </span>
          {latestGoals.length === 0 ? (
            <span className="text-slate-500 whitespace-nowrap">
              لم يُسجل أي هدف بعد · اضغط ابدأ اللعب أو استخدم أزرار التحكيم
            </span>
          ) : (
            latestGoals.map((goal, idx) => {
              const teamName = goal.team === 'home' ? homeTeam.name : awayTeam.name;
              const teamColor =
                goal.team === 'home' ? homeTeam.primaryColor : awayTeam.primaryColor;
              return (
                <span
                  key={goal.id}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {idx > 0 && (
                    <span aria-hidden="true" className="text-slate-600 ml-1.5">
                      /
                    </span>
                  )}
                  <span className="font-mono-tabular text-amber-400 font-semibold">
                    {goal.minuteLabel}
                  </span>
                  <span style={{ color: teamColor }} className="font-semibold">
                    {teamName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-200">{goal.scorerName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{goal.goalType}</span>
                </span>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={onOpenFullLog}
          className="text-emerald-400 hover:text-emerald-300 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          عرض السجل الكامل ({snapshot.goals.length})
        </button>
      </div>

      {/* Collapsible Interactive Scoreboard Editor & Referee Panel */}
      {controlsOpen && (
        <div className="border-t border-slate-800 bg-[#15202B] px-4 py-4 sm:px-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Home Team Manual Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="home-team-name"
                  className="text-xs font-semibold text-slate-300"
                >
                  الفريق الأول (أرض الملعب)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAdjustScore('home', 1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" />
                    هدف
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustScore('home', -1)}
                    disabled={snapshot.homeScore === 0}
                    aria-label="إنقاص هدف الفريق الأول"
                    className="inline-flex items-center p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <input
                id="home-team-name"
                type="text"
                maxLength={16}
                value={homeTeam.name}
                onChange={(e) =>
                  onUpdateTeam('home', {
                    ...homeTeam,
                    name: e.target.value,
                    crest: { ...homeTeam.crest, titleText: e.target.value },
                  })
                }
                className="w-full rounded-md border border-slate-700 bg-[#0B1218] px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />

              <div className="flex flex-wrap items-center gap-1.5">
                {KIT_SWATCHES.map((sw) => (
                  <button
                    key={sw.primary}
                    type="button"
                    title={sw.label}
                    aria-label={`لون قميص الفريق الأول: ${sw.label}`}
                    onClick={() =>
                      onUpdateTeam('home', {
                        ...homeTeam,
                        primaryColor: sw.primary,
                        secondaryColor: sw.secondary,
                        numberColor: sw.number,
                      })
                    }
                    className={`w-6 h-6 rounded-sm border transition-transform cursor-pointer ${
                      homeTeam.primaryColor === sw.primary
                        ? 'border-white scale-110'
                        : 'border-slate-700 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.primary }}
                  />
                ))}
              </div>
            </div>

            {/* Timer & Referee Controls */}
            <div className="space-y-3 border-y md:border-y-0 md:border-x border-slate-800 py-3 md:py-0 md:px-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  مدة المباراة
                </span>
                <span className="font-mono-tabular text-slate-400">
                  {timerDisplay === 'countdown' ? 'عد تنازلي' : 'وقت منقضٍ'}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onDurationChange(opt.value)}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      snapshot.durationSeconds === opt.value
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#0B1218] text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={onUndoLastGoal}
                  disabled={snapshot.goals.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0B1218] text-slate-200 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  تراجع عن آخر هدف
                </button>
                <button
                  type="button"
                  onClick={onToggleTimerDisplay}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0B1218] text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  تبديل العداد
                </button>
              </div>
            </div>

            {/* Away Team Manual Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="away-team-name"
                  className="text-xs font-semibold text-slate-300"
                >
                  الفريق الثاني (الضيف)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAdjustScore('away', 1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" />
                    هدف
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustScore('away', -1)}
                    disabled={snapshot.awayScore === 0}
                    aria-label="إنقاص هدف الفريق الثاني"
                    className="inline-flex items-center p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <input
                id="away-team-name"
                type="text"
                maxLength={16}
                value={awayTeam.name}
                onChange={(e) =>
                  onUpdateTeam('away', {
                    ...awayTeam,
                    name: e.target.value,
                    crest: { ...awayTeam.crest, titleText: e.target.value },
                  })
                }
                className="w-full rounded-md border border-slate-700 bg-[#0B1218] px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />

              <div className="flex flex-wrap items-center gap-1.5">
                {KIT_SWATCHES.map((sw) => (
                  <button
                    key={sw.primary}
                    type="button"
                    title={sw.label}
                    aria-label={`لون قميص الفريق الثاني: ${sw.label}`}
                    onClick={() =>
                      onUpdateTeam('away', {
                        ...awayTeam,
                        primaryColor: sw.primary,
                        secondaryColor: sw.secondary,
                        numberColor: sw.number,
                      })
                    }
                    className={`w-6 h-6 rounded-sm border transition-transform cursor-pointer ${
                      awayTeam.primaryColor === sw.primary
                        ? 'border-white scale-110'
                        : 'border-slate-700 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.primary }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
