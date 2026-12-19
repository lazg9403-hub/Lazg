import React, { useEffect, useRef, useState } from 'react';
import { ThreeEngine } from '../game/threeEngine';
import type {
  MatchSnapshot,
  TeamConfig,
  GameMode,
  Difficulty,
  SetPieceType,
  TeamSide,
} from '../types/game';
import { Play, Trophy, Users, Zap, Move, Flame, Target } from 'lucide-react';
import { CommentaryBanner } from './CommentaryBanner';

interface Football3DCanvasProps {
  snapshot: MatchSnapshot;
  homeTeam: TeamConfig;
  awayTeam: TeamConfig;
  mode: GameMode;
  difficulty: Difficulty;
  durationSeconds: number;
  onModeChange: (m: GameMode) => void;
  onDifficultyChange: (d: Difficulty) => void;
  onDurationChange: (sec: number) => void;
  onStartMatch: () => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onOpenOnlineLobby: () => void;
}

export const Football3DCanvas: React.FC<Football3DCanvasProps> = ({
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
  onReturnTitle,
  onOpenOnlineLobby,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreeEngine | null>(null);
  const [activeSetPiece, setActiveSetPiece] = useState<{ type: SetPieceType; team: TeamSide } | null>(null);
  const [teamSize, setTeamSize] = useState<1 | 2 | 3>(3);
  const [isShooting, setIsShooting] = useState(false);
  const [isSprinting, setIsSprinting] = useState(false);
  const joystickRef = useRef<HTMLDivElement | null>(null);
  const [touchPos, setTouchPos] = useState({ dx: 0, dy: 0 });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new ThreeEngine(container, homeTeam, awayTeam, {
      onSnapshot: () => {},
      onMatchEnd: () => {},
      onSetPiece: (type, team) => setActiveSetPiece({ type, team }),
    });
    engineRef.current = engine;
    engine.setOptions({ mode, difficulty, durationSeconds, teamSize });

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTeams(homeTeam, awayTeam);
  }, [homeTeam, awayTeam]);

  useEffect(() => {
    engineRef.current?.setOptions({ mode, difficulty, durationSeconds, teamSize });
  }, [mode, difficulty, durationSeconds, teamSize]);

  useEffect(() => {
    engineRef.current?.setTouchInput(touchPos.dx, touchPos.dy, isShooting, isSprinting);
  }, [touchPos, isShooting, isSprinting]);

  const handleJoystickMove = (e: React.TouchEvent | React.MouseEvent) => {
    const rect = joystickRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = Math.max(-1, Math.min(1, (clientX - cx) / 45));
    const dy = Math.max(-1, Math.min(1, (clientY - cy) / 45));
    setTouchPos({ dx, dy });
  };

  const handleJoystickEnd = () => {
    setTouchPos({ dx: 0, dy: 0 });
  };

  return (
    <div className="relative w-full aspect-[16/9] bg-[#0B1218] rounded-2xl overflow-hidden border border-emerald-500/20 shadow-2xl flex flex-col" dir="rtl">
      {/* 3D WebGL Canvas Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Banner Commentary Overlay */}
      <div className="relative z-20 pt-2">
        <CommentaryBanner commentary={snapshot.latestCommentary} />
      </div>

      {/* Set Piece Alert Banner */}
      {activeSetPiece && activeSetPiece.type !== 'none' && (
        <div className="absolute top-16 left-1/2 transform -translate-x-1/2 z-30 bg-amber-500/90 text-slate-950 font-bold px-6 py-2 rounded-xl shadow-xl flex items-center gap-2 animate-bounce">
          <Zap className="w-5 h-5" />
          <span>
            {activeSetPiece.type === 'throw_in' ? 'رمية تماس لصالح' : 'ركنية لصالح'} {activeSetPiece.team === 'home' ? homeTeam.name : awayTeam.name}
          </span>
          <button
            onClick={() => setActiveSetPiece(null)}
            className="ml-3 text-xs bg-black/20 hover:bg-black/40 px-2 py-1 rounded text-white"
          >
            استئناف
          </button>
        </div>
      )}

      {/* In-Game Touch Controls Overlay (Joystick Left, Actions Right) */}
      {snapshot.gameState === 'PLAYING' && (
        <div className="absolute inset-0 z-30 pointer-events-none flex justify-between items-end p-6">
          {/* Left: Virtual Joystick */}
          <div
            ref={joystickRef}
            onTouchStart={handleJoystickMove}
            onTouchMove={handleJoystickMove}
            onTouchEnd={handleJoystickEnd}
            onMouseDown={handleJoystickMove}
            onMouseMove={(e) => e.buttons === 1 && handleJoystickMove(e)}
            onMouseUp={handleJoystickEnd}
            className="pointer-events-auto w-28 h-28 rounded-full bg-slate-900/40 border-2 border-emerald-500/40 backdrop-blur-md flex items-center justify-center relative select-none shadow-2xl"
          >
            <div className="absolute w-12 h-12 rounded-full bg-emerald-500/80 shadow-lg flex items-center justify-center transition-transform"
                 style={{ transform: `translate(${touchPos.dx * 25}px, ${touchPos.dy * 25}px)` }}>
              <Move className="w-6 h-6 text-white" />
            </div>
            <span className="absolute bottom-2 text-[10px] text-emerald-300 font-mono">عصا التحكم (اليسار)</span>
          </div>

          {/* Right: Action Buttons (Shoot & Sprint) */}
          <div className="pointer-events-auto flex items-center gap-4 select-none">
            {/* Sprint Button */}
            <button
              onTouchStart={() => setIsSprinting(true)}
              onTouchEnd={() => setIsSprinting(false)}
              onMouseDown={() => setIsSprinting(true)}
              onMouseUp={() => setIsSprinting(false)}
              className="w-16 h-16 rounded-2xl bg-amber-500/80 hover:bg-amber-500 text-slate-950 font-bold shadow-xl border border-amber-400 flex flex-col items-center justify-center transition-transform active:scale-95"
            >
              <Flame className="w-6 h-6" />
              <span className="text-[10px] font-mono mt-0.5">ركض</span>
            </button>

            {/* Shoot Button */}
            <button
              onTouchStart={() => setIsShooting(true)}
              onTouchEnd={() => setIsShooting(false)}
              onMouseDown={() => setIsShooting(true)}
              onMouseUp={() => setIsShooting(false)}
              className="w-20 h-20 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold shadow-2xl border-2 border-emerald-400 flex flex-col items-center justify-center transition-transform active:scale-95"
            >
              <Target className="w-7 h-7" />
              <span className="text-xs font-mono mt-0.5">تسديد</span>
            </button>
          </div>
        </div>
      )}

      {/* Title Menu & Horizontal Setup Overlay */}
      {snapshot.gameState === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-30 bg-[#0B1218]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mb-1">
              <Trophy className="w-9 h-9 animate-bounce" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white font-display tracking-tight">
              لعبة كرة القدم 3D (المنظور الثالث)
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              اختر وضع اللعب (1 ضد 1، 2 ضد 2، أو 3 ضد 3)، مع رميات التماس، الركنيات، والتحكم الأفقي (عصا التحكم يسار والأزرار يمين).
            </p>

            {/* Horizontal Team Size Selector */}
            <div className="bg-[#121E28] border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-xs font-bold text-slate-300 font-mono">اختيار عدد اللاعبين لكل فريق:</span>
              <div className="flex items-center gap-2">
                {[
                  { size: 1, label: '1 ضد 1' },
                  { size: 2, label: '2 ضد 2' },
                  { size: 3, label: '3 ضد 3' },
                ].map((item) => (
                  <button
                    key={item.size}
                    onClick={() => setTeamSize(item.size as 1 | 2 | 3)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      teamSize === item.size
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <button
                onClick={() => {
                  onStartMatch();
                  engineRef.current?.startNewMatch();
                }}
                className="w-full sm:w-auto px-8 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl shadow-xl shadow-emerald-600/30 transition-all transform hover:scale-105 flex items-center justify-center gap-3 text-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>بدء المباراة الآن</span>
              </button>

              <button
                onClick={onOpenOnlineLobby}
                className="w-full sm:w-auto px-8 py-3.5 bg-[#121E28] hover:bg-slate-800 text-emerald-400 font-bold rounded-2xl border border-emerald-500/30 shadow-xl transition-all flex items-center justify-center gap-3 text-sm"
              >
                <Users className="w-4 h-4" />
                <span>ردهة الأونلاين (المتعددة)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
