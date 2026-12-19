import { useCallback, useEffect, useRef, useState } from 'react';
import { CrestStudio } from './components/CrestStudio';
import { Football3DCanvas } from './components/Football3DCanvas';
import { Header } from './components/Header';
import { MatchLogView } from './components/MatchLogView';
import { Scoreboard } from './components/Scoreboard';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import type {
  AppView,
  Difficulty,
  GameMode,
  MatchRecord,
  MatchSnapshot,
  TeamConfig,
  TeamSide,
  TimerDisplayMode,
  OnlineRoom,
} from './types/game';
import { soundEngine } from './utils/sound';
import {
  loadMatchHistory,
  loadTeamsConfig,
  saveMatchHistory,
  saveTeamsConfig,
} from './utils/storage';

const INITIAL_SNAPSHOT: MatchSnapshot = {
  gameState: 'TITLE_MENU',
  period: 'FIRST_HALF',
  elapsedSeconds: 0,
  durationSeconds: 120,
  stoppageActive: false,
  homeScore: 0,
  awayScore: 0,
  goals: [],
  stats: {
    home: { shots: 0, shotsOnTarget: 0, saves: 0, possessionSeconds: 0, passes: 0, postHits: 0 },
    away: { shots: 0, shotsOnTarget: 0, saves: 0, possessionSeconds: 0, passes: 0, postHits: 0 },
  },
  lastGoal: null,
  countdownValue: 3,
  winner: null,
  p1Stamina: 100,
  p2Stamina: 100,
  latestCommentary: null,
};

export default function App() {
  const initialTeams = useRef(loadTeamsConfig());
  const [homeTeam, setHomeTeam] = useState<TeamConfig>(initialTeams.current.home);
  const [awayTeam, setAwayTeam] = useState<TeamConfig>(initialTeams.current.away);
  const [activeView, setActiveView] = useState<AppView>('play');
  const [mode, setMode] = useState<GameMode>('vs_ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [durationSeconds, setDurationSeconds] = useState<number>(120);
  const [timerDisplay, setTimerDisplay] = useState<TimerDisplayMode>('countdown');
  const [muted, setMuted] = useState(false);
  const [snapshot, setSnapshot] = useState<MatchSnapshot>(INITIAL_SNAPSHOT);
  const [history, setHistory] = useState<MatchRecord[]>(() => loadMatchHistory());
  const [isOnlineModalOpen, setIsOnlineModalOpen] = useState(false);
  const [activeOnlineRoom, setActiveOnlineRoom] = useState<OnlineRoom | null>(null);

  // Sync teams & save to localStorage
  useEffect(() => {
    saveTeamsConfig(homeTeam, awayTeam);
  }, [homeTeam, awayTeam]);

  // Sync sound mute
  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  const handleUpdateTeam = useCallback((side: TeamSide, updated: TeamConfig) => {
    if (side === 'home') setHomeTeam(updated);
    else setAwayTeam(updated);
  }, []);

  const handleStartMatch = useCallback(() => {
    setActiveView('play');
    setSnapshot((prev) => ({
      ...prev,
      gameState: 'PLAYING',
      elapsedSeconds: 0,
      homeScore: 0,
      awayScore: 0,
    }));
  }, []);

  const handleSelectView = useCallback((view: AppView) => {
    setActiveView(view);
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    saveMatchHistory([]);
  }, []);

  const handleStartOnlineMatch = useCallback((room: OnlineRoom) => {
    setActiveOnlineRoom(room);
    setIsOnlineModalOpen(false);
    setActiveView('play');
    setSnapshot((prev) => ({
      ...prev,
      gameState: 'PLAYING',
      elapsedSeconds: 0,
      homeScore: 0,
      awayScore: 0,
    }));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1218] text-slate-100">
      <Header
        activeView={activeView}
        onSelectView={handleSelectView}
        onNewMatch={handleStartMatch}
      />

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 py-5 sm:px-6 space-y-4">
        {/* Persistent Interactive Scoreboard across the match view */}
        <div className={activeView === 'play' ? 'space-y-4' : 'hidden'}>
          <Scoreboard
            snapshot={snapshot}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
            timerDisplay={timerDisplay}
            muted={muted}
            onToggleTimerDisplay={() =>
              setTimerDisplay((m) => (m === 'countdown' ? 'elapsed' : 'countdown'))
            }
            onToggleMute={() => setMuted((m) => !m)}
            onTogglePause={() =>
              setSnapshot((prev) => ({
                ...prev,
                gameState: prev.gameState === 'PLAYING' ? 'PAUSED' : 'PLAYING',
              }))
            }
            onResetTimer={() =>
              setSnapshot((prev) => ({ ...prev, elapsedSeconds: 0 }))
            }
            onAdjustScore={(team, delta) =>
              setSnapshot((prev) => ({
                ...prev,
                homeScore: team === 'home' ? Math.max(0, prev.homeScore + delta) : prev.homeScore,
                awayScore: team === 'away' ? Math.max(0, prev.awayScore + delta) : prev.awayScore,
              }))
            }
            onUndoLastGoal={() => {}}
            onUpdateTeam={handleUpdateTeam}
            onDurationChange={(sec) => setDurationSeconds(sec)}
            onOpenFullLog={() => setActiveView('log')}
          />

          <Football3DCanvas
            snapshot={snapshot}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
            mode={mode}
            difficulty={difficulty}
            durationSeconds={durationSeconds}
            onModeChange={setMode}
            onDifficultyChange={setDifficulty}
            onDurationChange={setDurationSeconds}
            onStartMatch={handleStartMatch}
            onResume={() => {}}
            onReturnTitle={() =>
              setSnapshot((prev) => ({ ...prev, gameState: 'TITLE_MENU' }))
            }
            onOpenOnlineLobby={() => setIsOnlineModalOpen(true)}
          />
        </div>

        {activeView === 'log' && (
          <MatchLogView
            snapshot={snapshot}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
            history={history}
            onClearHistory={handleClearHistory}
            onUndoLastGoal={() => {}}
          />
        )}

        {activeView === 'crest' && (
          <CrestStudio
            homeTeam={homeTeam}
            awayTeam={awayTeam}
            onUpdateTeam={handleUpdateTeam}
          />
        )}
      </main>

      <OnlineLobbyModal
        isOpen={isOnlineModalOpen}
        onClose={() => setIsOnlineModalOpen(false)}
        homeTeam={homeTeam}
        onStartOnlineMatch={handleStartOnlineMatch}
      />
    </div>
  );
}
