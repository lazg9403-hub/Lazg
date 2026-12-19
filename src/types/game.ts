export type TeamSide = 'home' | 'away';

export type GameMode = 'vs_ai' | 'local_2p';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GameState =
  | 'TITLE_MENU'
  | 'COUNTDOWN'
  | 'PLAYING'
  | 'GOAL_CELEBRATION'
  | 'PAUSED'
  | 'HALF_TIME'
  | 'GAME_OVER';

export type MatchPeriod = 'FIRST_HALF' | 'SECOND_HALF' | 'EXTRA_TIME' | 'FULL_TIME';

export type TimerDisplayMode = 'countdown' | 'elapsed';

export type AppView = 'play' | 'log' | 'crest';

export type ShieldShape = 'classic' | 'crest' | 'hexagon' | 'circle';

export type CrestLayerId = 'shield' | 'stripes' | 'ball' | 'star' | 'border' | 'ribbon' | 'text';

export interface CrestLayerConfig {
  id: CrestLayerId;
  label: string;
  visible: boolean;
  color: string;
}

export interface CrestConfig {
  shape: ShieldShape;
  titleText: string;
  subtitleText: string;
  layers: CrestLayerConfig[];
}

export interface TeamConfig {
  id: TeamSide;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  numberColor: string;
  roster: [string, string, string]; // [GK, MID/DEF, FWD]
  crest: CrestConfig;
}

export type GoalType =
  | 'تسديدة قوية'
  | 'انفراد'
  | 'هجمة مرتدة'
  | 'ركلة قريبة'
  | 'هدف عكسي'
  | 'تسجيل يدوي';

export interface GoalEvent {
  id: string;
  team: TeamSide;
  scorerName: string;
  matchSeconds: number;
  minuteLabel: string;
  period: MatchPeriod;
  goalType: GoalType;
  homeScoreAfter: number;
  awayScoreAfter: number;
  manual?: boolean;
}

export interface TeamMatchStats {
  shots: number;
  shotsOnTarget: number;
  saves: number;
  possessionSeconds: number;
  passes: number;
  postHits: number;
}

export interface MatchStats {
  home: TeamMatchStats;
  away: TeamMatchStats;
}

export type CommentaryType = 'goal' | 'save' | 'post' | 'tactical' | 'milestone';

export interface CommentaryMessage {
  id: string;
  text: string;
  type: CommentaryType;
  team?: TeamSide;
  timestamp: number;
}

export interface MatchSnapshot {
  gameState: GameState;
  period: MatchPeriod;
  elapsedSeconds: number;
  durationSeconds: number;
  stoppageActive: boolean;
  homeScore: number;
  awayScore: number;
  goals: GoalEvent[];
  stats: MatchStats;
  lastGoal: GoalEvent | null;
  countdownValue: number;
  winner: TeamSide | 'draw' | null;
  p1Stamina: number;
  p2Stamina: number;
  latestCommentary: CommentaryMessage | null;
}

export interface MatchRecord {
  id: string;
  dateIso: string;
  mode: GameMode;
  difficulty: Difficulty;
  durationSeconds: number;
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  homeScore: number;
  awayScore: number;
  goals: GoalEvent[];
  stats: MatchStats;
}

export interface PlayerEntity {
  id: string;
  team: TeamSide;
  role: 'gk' | 'def' | 'fwd';
  number: number;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  stamina: number;
  kickCooldown: number;
  tackleCooldown: number;
  charge: number;
  homeX: number;
  homeY: number;
  isControlled: boolean;
  stridePhase: number;
}

export interface BallEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spin: number;
  rotation: number;
  lastTouchedTeam: TeamSide | null;
  lastTouchedPlayer: string | null;
  lastTouchedRole: 'gk' | 'def' | 'fwd' | null;
  trail: Array<{ x: number; y: number; alpha: number; speed: number }>;
  z: number;
  vz: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
  shape?: 'circle' | 'rect';
  rotation?: number;
  vRot?: number;
}

export type SetPieceType = 'none' | 'throw_in' | 'corner_kick' | 'goal_kick';

export interface OnlineRoom {
  id: string;
  name: string;
  hostName: string;
  guestName?: string;
  status: 'waiting' | 'in_match' | 'finished';
  homeTeamName: string;
  awayTeamName: string;
  scoreHome: number;
  scoreAway: number;
}
