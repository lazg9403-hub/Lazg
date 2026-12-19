import { useRef, useState } from 'react';
import { Play, RotateCcw, Trophy, Zap } from 'lucide-react';
import type {
  Difficulty,
  GameMode,
  MatchSnapshot,
  TeamConfig,
} from '../types/game';
import { formatClock } from '../utils/storage';
import { TeamCrest } from './TeamCrest';

const HERO_IMAGE = '/src/assets/images/stadium_hero_night_1797667686793.jpg';

interface FootballCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  snapshot: MatchSnapshot;
  homeTeam: TeamConfig;
  awayTeam: TeamConfig;
  mode: GameMode;
  difficulty: Difficulty;
  durationSeconds: number;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (difficulty: Difficulty) => void;
  onDurationChange: (seconds: number) => void;
  onStartMatch: () => void;
  onResume: () => void;
  onStartSecondHalf: () => void;
  onStartGoldenGoal: () => void;
  onReturnTitle: () => void;
  onTouchInput: (dx: number, dy: number, shoot: boolean, sprint: boolean) => void;
  onSwitchPlayer: () => void;
}

export function FootballCanvas({
  canvasRef,
  snapshot,
  homeTeam,
  awayTeam,
  mode,
  difficulty,
  durationSeconds,
  onModeChange,
  onDifficultyChange,
  onDurationChange,
  onStartMatch,
  onResume,
  onStartSecondHalf,
  onStartGoldenGoal,
  onReturnTitle,
  onTouchInput,
  onSwitchPlayer,
}: FootballCanvasProps) {
  const [heroFailed, setHeroFailed] = useState(false);
  const touchState = useRef({ dx: 0, dy: 0, shoot: false, sprint: false });

  const updateTouch = (patch: Partial<typeof touchState.current>) => {
    touchState.current = { ...touchState.current, ...patch };
    onTouchInput(
      touchState.current.dx,
      touchState.current.dy,
      touchState.current.shoot,
      touchState.current.sprint
    );
  };

  const totalPossession =
    snapshot.stats.home.possessionSeconds + snapshot.stats.away.possessionSeconds;
  const homePossPct =
    totalPossession > 0
      ? Math.round((snapshot.stats.home.possessionSeconds / totalPossession) * 100)
      : 50;
  const awayPossPct = 100 - homePossPct;

  const isTitle = snapshot.gameState === 'TITLE_MENU';

  return (
    <div className="w-full space-y-3">
      {/* Pitch Frame */}
      <div className="relative w-full aspect-[1040/640] rounded-lg overflow-hidden border border-slate-800 bg-[#0C171E] select-none">
        <canvas
          ref={canvasRef}
          className="block w-full h-full"
          aria-label="ملعب مباراة كرة القدم"
        />

        {/* TITLE MENU OVERLAY (uses generated stadium hero backdrop) */}
        {isTitle && (
          <div className="absolute inset-0 flex flex-col justify-between p-5 sm:p-8 bg-[#0B1218]">
            {!heroFailed && (
              <img
                src={HERO_IMAGE}
                alt="ملعب كرة قدم ليلي تحت الأضواء الكاشفة"
                referrerPolicy="no-referrer"
                onError={() => setHeroFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B1218]/95 via-[#0B1218]/65 to-[#0B1218]/50"
            />

            {/* Top hero identity */}
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div className="max-w-xl">
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white [text-wrap:balance]">
                  مباراة كاملة في أرض الميدان
                </h1>
                <p className="mt-2 text-sm sm:text-base text-slate-200 leading-relaxed max-w-md">
                  اختر نمط اللعب ومدة الشوطين، ونافس بالتمريرات والتسديدات مع تسجيل فوري لكل هدف.
                </p>
              </div>

              <div className="hidden sm:flex items-center gap-3 pt-1 shrink-0">
                <TeamCrest crest={homeTeam.crest} size={52} />
                <span className="font-mono-tabular text-sm font-bold text-slate-300">VS</span>
                <TeamCrest crest={awayTeam.crest} size={52} />
              </div>
            </div>

            {/* Bottom match setup & single dominant CTA */}
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[1fr_auto] items-end gap-4 pt-4">
              <div className="flex flex-wrap items-end gap-4 sm:gap-6">
                {/* Mode Selector */}
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-300">نمط اللعب</div>
                  <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#0B1218]/90 border border-slate-700/80">
                    {(
                      [
                        { id: 'vs_ai', label: 'ضد الكمبيوتر' },
                        { id: 'local_2p', label: 'لاعبان معاً' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onModeChange(opt.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                          mode === opt.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Difficulty Selector */}
                {mode === 'vs_ai' && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-300">مستوى المنافس</div>
                    <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#0B1218]/90 border border-slate-700/80">
                      {(
                        [
                          { id: 'easy', label: 'سهل' },
                          { id: 'medium', label: 'متوسط' },
                          { id: 'hard', label: 'صعب' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onDifficultyChange(opt.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                            difficulty === opt.id
                              ? 'bg-slate-100 text-slate-900'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Duration Selector */}
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-300">مدة المباراة</div>
                  <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#0B1218]/90 border border-slate-700/80">
                    {[60, 120, 180, 300].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onDurationChange(sec)}
                        className={`px-2.5 py-1.5 text-xs font-mono-tabular font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                          durationSeconds === sec
                            ? 'bg-slate-100 text-slate-900'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {sec / 60} د
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartMatch}
                className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-display text-base font-bold px-8 py-3 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <Play className="w-5 h-5 fill-current" />
                ابدأ المباراة
              </button>
            </div>
          </div>
        )}

        {/* COUNTDOWN OVERLAY */}
        {snapshot.gameState === 'COUNTDOWN' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/25">
            <div className="flex flex-col items-center">
              <div className="font-mono-tabular text-7xl sm:text-8xl font-bold text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
                {snapshot.countdownValue}
              </div>
              <div className="mt-2 text-sm font-semibold text-amber-300">
                {snapshot.period === 'EXTRA_TIME' ? 'بداية الهدف الذهبي' : 'استعد لركلة البداية'}
              </div>
            </div>
          </div>
        )}

        {/* GOAL CELEBRATION OVERLAY */}
        {snapshot.gameState === 'GOAL_CELEBRATION' && snapshot.lastGoal && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/35">
            <div className="animate-goal-pop flex flex-col items-center text-center px-8 py-6 rounded-lg bg-[#0B1218]/90 border border-slate-700/80">
              <div className="font-display text-5xl sm:text-6xl font-extrabold text-amber-400 tracking-tight">
                هدف!
              </div>
              <div className="mt-2 font-display text-xl sm:text-2xl font-bold text-white">
                {snapshot.lastGoal.team === 'home' ? homeTeam.name : awayTeam.name}
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-sm text-slate-300">
                <span>{snapshot.lastGoal.scorerName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-amber-300">
                  {snapshot.lastGoal.minuteLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{snapshot.lastGoal.goalType}</span>
              </div>
              <div className="mt-3 font-mono-tabular text-3xl font-bold text-white">
                {snapshot.homeScore} — {snapshot.awayScore}
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {snapshot.gameState === 'PAUSED' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-xs rounded-lg border border-slate-700 bg-[#121B24] p-6 text-center space-y-4">
              <h2 className="font-display text-2xl font-bold text-white">المباراة متوقفة</h2>
              <div className="font-mono-tabular text-3xl font-bold text-emerald-400">
                {snapshot.homeScore} — {snapshot.awayScore}
              </div>
              <div className="text-xs text-slate-400">
                الوقت المنقضي: <span className="font-mono-tabular">{formatClock(snapshot.elapsedSeconds)}</span>
              </div>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={onResume}
                  className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 px-4 rounded-md transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  استئناف اللعب
                </button>
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="w-full inline-flex items-center justify-center gap-2 border border-slate-700 bg-[#0B1218] hover:bg-slate-800 text-slate-100 font-medium py-2.5 px-4 rounded-md transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  إعادة المباراة
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="w-full text-xs text-slate-400 hover:text-white py-1.5 transition-colors cursor-pointer"
                >
                  العودة للإعدادات
                </button>
              </div>
            </div>
          </div>
        )}

        {/* HALF-TIME OVERLAY */}
        {snapshot.gameState === 'HALF_TIME' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-md rounded-lg border border-slate-700 bg-[#121B24] p-6 space-y-5">
              <div className="text-center">
                <div className="text-xs font-semibold text-amber-400">استراحة ما بين الشوطين</div>
                <h2 className="font-display text-2xl font-bold text-white mt-1">
                  نهاية الشوط الأول
                </h2>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-y border-slate-800">
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamCrest crest={homeTeam.crest} size={36} />
                  <span className="font-display font-bold text-white truncate">{homeTeam.name}</span>
                </div>
                <div className="font-mono-tabular text-3xl font-bold text-white shrink-0">
                  {snapshot.homeScore} — {snapshot.awayScore}
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-display font-bold text-white truncate">{awayTeam.name}</span>
                  <TeamCrest crest={awayTeam.crest} size={36} />
                </div>
              </div>

              <div className="grid grid-cols-3 text-center text-xs gap-2">
                <div>
                  <div className="font-mono-tabular text-base font-bold text-slate-100">
                    {snapshot.stats.home.shots} / {snapshot.stats.away.shots}
                  </div>
                  <div className="text-slate-400 mt-0.5">التسديدات</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-base font-bold text-slate-100">
                    {homePossPct}% / {awayPossPct}%
                  </div>
                  <div className="text-slate-400 mt-0.5">الاستحواذ</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-base font-bold text-slate-100">
                    {snapshot.stats.home.saves} / {snapshot.stats.away.saves}
                  </div>
                  <div className="text-slate-400 mt-0.5">التصديات</div>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartSecondHalf}
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold py-3 px-5 rounded-md transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                بدء الشوط الثاني
              </button>
            </div>
          </div>
        )}

        {/* GAME OVER OVERLAY */}
        {snapshot.gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-lg rounded-lg border border-slate-700 bg-[#121B24] p-6 space-y-5">
              <div className="text-center">
                <div className="inline-flex items-center gap-1.5 text-amber-400 text-sm font-semibold">
                  <Trophy className="w-4 h-4" />
                  <span>صافرة النهاية</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {snapshot.winner === 'home'
                    ? `فوز ${homeTeam.name}`
                    : snapshot.winner === 'away'
                      ? `فوز ${awayTeam.name}`
                      : 'تعادل مثير بين الفريقين'}
                </h2>
              </div>

              <div className="flex items-center justify-between gap-4 py-4 border-y border-slate-800">
                <div className="flex items-center gap-3 min-w-0">
                  <TeamCrest crest={homeTeam.crest} size={46} />
                  <span className="font-display text-lg font-bold text-white truncate">
                    {homeTeam.name}
                  </span>
                </div>
                <div className="font-mono-tabular text-4xl font-bold text-white shrink-0">
                  {snapshot.homeScore} — {snapshot.awayScore}
                </div>
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-display text-lg font-bold text-white truncate">
                    {awayTeam.name}
                  </span>
                  <TeamCrest crest={awayTeam.crest} size={46} />
                </div>
              </div>

              {/* Compact End-of-Match Stats */}
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div>
                  <div className="font-mono-tabular text-sm font-bold text-white">
                    {snapshot.stats.home.shots} - {snapshot.stats.away.shots}
                  </div>
                  <div className="text-slate-400 mt-0.5">التسديدات</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-sm font-bold text-white">
                    {snapshot.stats.home.shotsOnTarget} - {snapshot.stats.away.shotsOnTarget}
                  </div>
                  <div className="text-slate-400 mt-0.5">على المرمى</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-sm font-bold text-white">
                    {snapshot.stats.home.saves} - {snapshot.stats.away.saves}
                  </div>
                  <div className="text-slate-400 mt-0.5">التصديات</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-sm font-bold text-white">
                    {homePossPct}% - {awayPossPct}%
                  </div>
                  <div className="text-slate-400 mt-0.5">الاستحواذ</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {snapshot.winner === 'draw' && (
                  <button
                    type="button"
                    onClick={onStartGoldenGoal}
                    className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold py-2.5 px-5 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Zap className="w-4 h-4 fill-current" />
                    الهدف الذهبي
                  </button>
                )}
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold py-2.5 px-6 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  العب مرة أخرى
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="border border-slate-700 bg-[#0B1218] hover:bg-slate-800 text-slate-200 font-medium py-2.5 px-4 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  تعديل الإعدادات
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Controls Legend & Live Stamina Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-800/80 bg-[#111922] px-4 py-2.5 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: homeTeam.primaryColor }}
            />
            <span className="font-semibold text-white">اللاعب 1:</span>
            <span className="text-slate-400">
              {mode === 'vs_ai' ? 'الأسهم أو WASD' : 'WASD'} للحركة ·{' '}
              <kbd className="font-mono-tabular px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                Space
              </kbd>{' '}
              للتسديد (استمر لزيادة القوة) ·{' '}
              <kbd className="font-mono-tabular px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                Shift
              </kbd>{' '}
              للسرعة ·{' '}
              <kbd className="font-mono-tabular px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                E
              </kbd>{' '}
              تبديل اللاعب
            </span>
          </div>

          {mode === 'local_2p' && (
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: awayTeam.primaryColor }}
              />
              <span className="font-semibold text-white">اللاعب 2:</span>
              <span className="text-slate-400">
                الأسهم للحركة ·{' '}
                <kbd className="font-mono-tabular px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                  Enter
                </kbd>{' '}
                للتسديد ·{' '}
                <kbd className="font-mono-tabular px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                  M
                </kbd>{' '}
                تبديل
              </span>
            </div>
          )}
        </div>

        {/* Stamina readout */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-slate-400">اللياقة</span>
          <div className="w-20 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-[width] duration-100"
              style={{ width: `${Math.round(snapshot.p1Stamina)}%` }}
            />
          </div>
          <span className="font-mono-tabular text-slate-200 w-8 text-left">
            {Math.round(snapshot.p1Stamina)}%
          </span>
        </div>
      </div>

      {/* Touch Controls for mobile / tablet play */}
      <div className="flex md:hidden items-center justify-between gap-4 pt-1">
        <div className="grid grid-cols-3 gap-1.5 w-[132px]">
          <div />
          <button
            type="button"
            aria-label="أعلى"
            onPointerDown={() => updateTouch({ dy: -1 })}
            onPointerUp={() => updateTouch({ dy: 0 })}
            onPointerLeave={() => updateTouch({ dy: 0 })}
            className="h-10 rounded bg-slate-800 active:bg-emerald-600 text-white font-bold"
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            aria-label="يسار"
            onPointerDown={() => updateTouch({ dx: -1 })}
            onPointerUp={() => updateTouch({ dx: 0 })}
            onPointerLeave={() => updateTouch({ dx: 0 })}
            className="h-10 rounded bg-slate-800 active:bg-emerald-600 text-white font-bold"
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="أسفل"
            onPointerDown={() => updateTouch({ dy: 1 })}
            onPointerUp={() => updateTouch({ dy: 0 })}
            onPointerLeave={() => updateTouch({ dy: 0 })}
            className="h-10 rounded bg-slate-800 active:bg-emerald-600 text-white font-bold"
          >
            ▼
          </button>
          <button
            type="button"
            aria-label="يمين"
            onPointerDown={() => updateTouch({ dx: 1 })}
            onPointerUp={() => updateTouch({ dx: 0 })}
            onPointerLeave={() => updateTouch({ dx: 0 })}
            className="h-10 rounded bg-slate-800 active:bg-emerald-600 text-white font-bold"
          >
            ▶
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSwitchPlayer}
            className="h-12 px-3 rounded-md bg-slate-800 active:bg-slate-700 text-xs font-semibold text-white"
          >
            تبديل
          </button>
          <button
            type="button"
            onPointerDown={() => updateTouch({ sprint: true })}
            onPointerUp={() => updateTouch({ sprint: false })}
            onPointerLeave={() => updateTouch({ sprint: false })}
            className="h-12 px-3 rounded-md bg-slate-700 active:bg-amber-500 text-xs font-semibold text-white"
          >
            سرعة
          </button>
          <button
            type="button"
            onPointerDown={() => updateTouch({ shoot: true })}
            onPointerUp={() => updateTouch({ shoot: false })}
            onPointerLeave={() => updateTouch({ shoot: false })}
            className="h-14 px-5 rounded-md bg-emerald-600 active:bg-emerald-400 text-sm font-bold text-white"
          >
            تسديد
          </button>
        </div>
      </div>
    </div>
  );
}
