import { Trash2, Trophy } from 'lucide-react';
import type { MatchRecord, MatchSnapshot, TeamConfig } from '../types/game';
import { formatClock } from '../utils/storage';
import { TeamCrest } from './TeamCrest';

interface MatchLogViewProps {
  snapshot: MatchSnapshot;
  homeTeam: TeamConfig;
  awayTeam: TeamConfig;
  history: MatchRecord[];
  onClearHistory: () => void;
  onUndoLastGoal: () => void;
}

export function MatchLogView({
  snapshot,
  homeTeam,
  awayTeam,
  history,
  onClearHistory,
  onUndoLastGoal,
}: MatchLogViewProps) {
  const totalPoss =
    snapshot.stats.home.possessionSeconds + snapshot.stats.away.possessionSeconds;
  const homePossPct =
    totalPoss > 0 ? Math.round((snapshot.stats.home.possessionSeconds / totalPoss) * 100) : 50;
  const awayPossPct = 100 - homePossPct;

  const statRows: Array<{ label: string; home: number | string; away: number | string; pct?: [number, number] }> = [
    {
      label: 'الاستحواذ على الكرة',
      home: `${homePossPct}%`,
      away: `${awayPossPct}%`,
      pct: [homePossPct, awayPossPct],
    },
    {
      label: 'إجمالي التسديدات',
      home: snapshot.stats.home.shots,
      away: snapshot.stats.away.shots,
    },
    {
      label: 'التسديدات على المرمى',
      home: snapshot.stats.home.shotsOnTarget,
      away: snapshot.stats.away.shotsOnTarget,
    },
    {
      label: 'تصديات حارس المرمى',
      home: snapshot.stats.home.saves,
      away: snapshot.stats.away.saves,
    },
    {
      label: 'التمريرات المكتملة',
      home: snapshot.stats.home.passes,
      away: snapshot.stats.away.passes,
    },
    {
      label: 'ضربات القائم والعارضة',
      home: snapshot.stats.home.postHits,
      away: snapshot.stats.away.postHits,
    },
  ];

  const totalWinsHome = history.filter((m) => m.homeScore > m.awayScore).length;
  const totalGoalsAll = history.reduce((sum, m) => sum + m.homeScore + m.awayScore, 0);

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            سجل الأهداف وإحصائيات المباراة
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            متابعة زمنية دقيقة لكل هدف مسجل مع مقارنة أداء الفريقين وتاريخ المباريات المحفوظة.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span>
            مباريات محفوظة:{' '}
            <strong className="font-mono-tabular text-slate-100">{history.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            انتصارات المضيف:{' '}
            <strong className="font-mono-tabular text-slate-100">{totalWinsHome}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            مجموع الأهداف:{' '}
            <strong className="font-mono-tabular text-amber-400">{totalGoalsAll}</strong>
          </span>
        </div>
      </div>

      {/* Current Match Stats & Goal Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Match Statistics */}
        <section className="rounded-lg border border-slate-800 bg-[#121B24] p-5 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamCrest crest={homeTeam.crest} size={32} />
              <span className="font-display font-bold text-white truncate">{homeTeam.name}</span>
            </div>
            <div className="font-mono-tabular text-xl font-bold text-white shrink-0">
              {snapshot.homeScore} — {snapshot.awayScore}
            </div>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display font-bold text-white truncate">{awayTeam.name}</span>
              <TeamCrest crest={awayTeam.crest} size={32} />
            </div>
          </div>

          <div className="space-y-4">
            {statRows.map((row) => {
              const hNum = typeof row.home === 'number' ? row.home : row.pct?.[0] ?? 50;
              const aNum = typeof row.away === 'number' ? row.away : row.pct?.[1] ?? 50;
              const sum = Math.max(1, hNum + aNum);
              const hW = row.pct ? row.pct[0] : (hNum / sum) * 100;
              const aW = row.pct ? row.pct[1] : (aNum / sum) * 100;

              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center text-sm gap-2">
                    <span className="font-mono-tabular font-bold text-slate-100 text-right">
                      {row.home}
                    </span>
                    <span className="text-xs text-slate-400 text-center">{row.label}</span>
                    <span className="font-mono-tabular font-bold text-slate-100 text-left">
                      {row.away}
                    </span>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-800 gap-0.5">
                    <div
                      className="h-full transition-[width] duration-300"
                      style={{ width: `${hW}%`, backgroundColor: homeTeam.primaryColor }}
                    />
                    <div
                      className="h-full transition-[width] duration-300"
                      style={{ width: `${aW}%`, backgroundColor: awayTeam.primaryColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Goal Timeline */}
        <section className="rounded-lg border border-slate-800 bg-[#121B24] p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
            <h2 className="font-display text-lg font-bold text-white">
              التسلسل الزمني للأهداف ({snapshot.goals.length})
            </h2>
            {snapshot.goals.length > 0 && (
              <button
                type="button"
                onClick={onUndoLastGoal}
                className="text-xs text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
              >
                حذف آخر هدف
              </button>
            )}
          </div>

          {snapshot.goals.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-slate-500 text-sm">
              لم تُسجل أهداف في المباراة الحالية بعد.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/70 mt-1">
              {snapshot.goals.map((g) => {
                const isHome = g.team === 'home';
                const tName = isHome ? homeTeam.name : awayTeam.name;
                const tColor = isHome ? homeTeam.primaryColor : awayTeam.primaryColor;
                return (
                  <div key={g.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-tabular text-xs font-bold text-amber-400 w-9 shrink-0">
                        {g.minuteLabel}
                      </span>
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: tColor }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{g.scorerName}</div>
                        <div className="text-xs text-slate-400 flex items-center gap-1.5">
                          <span>{tName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{g.goalType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{formatClock(g.matchSeconds)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="font-mono-tabular text-sm font-bold text-slate-200 shrink-0">
                      {g.homeScoreAfter} — {g.awayScoreAfter}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Persistent Match History Table */}
      <section className="rounded-lg border border-slate-800 bg-[#121B24] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">أرشيف المباريات السابقة</h2>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              مسح السجل
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            تُحفظ المباريات المنتهية تلقائياً هنا للمقارنة والعودة إليها لاحقاً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#0E161E] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-5 font-medium">التاريخ</th>
                  <th className="py-3 px-4 font-medium">المباراة</th>
                  <th className="py-3 px-4 font-medium text-center">النتيجة</th>
                  <th className="py-3 px-4 font-medium">النمط</th>
                  <th className="py-3 px-5 font-medium text-left">التسديدات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {history.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-5 font-mono-tabular text-xs text-slate-400 whitespace-nowrap">
                      {new Date(m.dateIso).toLocaleDateString('ar-EG', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold text-white">{m.homeName}</span>
                      <span className="text-slate-500 mx-2">ضد</span>
                      <span className="font-semibold text-white">{m.awayName}</span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular font-bold text-emerald-400 whitespace-nowrap">
                      {m.homeScore} — {m.awayScore}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {m.mode === 'vs_ai' ? 'ضد الكمبيوتر' : 'لاعبان'} ·{' '}
                      <span className="font-mono-tabular">{m.durationSeconds / 60}د</span>
                    </td>
                    <td className="py-3 px-5 font-mono-tabular text-xs text-slate-300 text-left whitespace-nowrap">
                      {m.stats.home.shots} — {m.stats.away.shots}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
