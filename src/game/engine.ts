import type {
  BallEntity,
  Difficulty,
  GameMode,
  GameState,
  GoalEvent,
  GoalType,
  MatchPeriod,
  MatchRecord,
  MatchSnapshot,
  MatchStats,
  Particle,
  PlayerEntity,
  TeamConfig,
  TeamSide,
} from '../types/game';
import { soundEngine } from '../utils/sound';
import { formatMatchMinute } from '../utils/storage';

const W = 1040;
const H = 640;
const PAD_X = 64;
const PAD_Y = 44;
const PITCH_L = PAD_X;
const PITCH_R = W - PAD_X;
const PITCH_T = PAD_Y;
const PITCH_B = H - PAD_Y;
const PITCH_W = PITCH_R - PITCH_L;
const PITCH_H = PITCH_B - PITCH_T;
const CX = W / 2;
const CY = H / 2;

const GOAL_H = 176;
const GOAL_T = CY - GOAL_H / 2;
const GOAL_B = CY + GOAL_H / 2;
const GOAL_DEPTH = 46;
const POST_R = 6.5;

const BOX_W = 148;
const BOX_H = 296;
const BOX_T = CY - BOX_H / 2;
const BOX_B = CY + BOX_H / 2;

const PLAYER_R = 17.5;
const BALL_R = 10.5;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function createEmptyStats(): MatchStats {
  return {
    home: { shots: 0, shotsOnTarget: 0, saves: 0, possessionSeconds: 0, passes: 0, postHits: 0 },
    away: { shots: 0, shotsOnTarget: 0, saves: 0, possessionSeconds: 0, passes: 0, postHits: 0 },
  };
}

export interface EngineCallbacks {
  onSnapshot: (snapshot: MatchSnapshot) => void;
  onMatchEnd: (record: MatchRecord) => void;
}

export class FootballEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private lastEmitTime = 0;

  private mode: GameMode = 'vs_ai';
  private difficulty: Difficulty = 'medium';
  private durationSeconds = 120;
  private homeTeam: TeamConfig;
  private awayTeam: TeamConfig;

  private gameState: GameState = 'TITLE_MENU';
  private period: MatchPeriod = 'FIRST_HALF';
  private elapsedSeconds = 0;
  private halfTimeTriggered = false;
  private stoppageActive = false;
  private stoppageExtraSeconds = 0;
  private goldenGoalMode = false;

  private homeScore = 0;
  private awayScore = 0;
  private goals: GoalEvent[] = [];
  private lastGoal: GoalEvent | null = null;
  private stats: MatchStats = createEmptyStats();

  private countdownTimer = 0;
  private countdownLastInt = 0;
  private celebrationTimer = 0;
  private shakeIntensity = 0;
  private netRippleHome = { amt: 0, y: CY };
  private netRippleAway = { amt: 0, y: CY };
  private timeAccum = 0;
  private matchRecorded = false;

  private players: PlayerEntity[] = [];
  private ball: BallEntity;
  private particles: Particle[] = [];

  private keys = new Set<string>();
  private p1Touch = { dx: 0, dy: 0, shoot: false, sprint: false };
  private p1ShootPrev = false;
  private p2ShootPrev = false;
  private lastGoalTeam: TeamSide | null = null;
  private lastPassFromTeam: TeamSide | null = null;
  private lastPassFromId: string | null = null;
  private possessionTeam: TeamSide | null = null;
  private counterAttackTimer = 0;
  private counterAttackTeam: TeamSide | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    homeTeam: TeamConfig,
    awayTeam: TeamConfig,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.homeTeam = homeTeam;
    this.awayTeam = awayTeam;
    this.callbacks = callbacks;

    this.ball = this.createBall();
    this.resetPositions('home');
    this.resize();
    this.emitSnapshot(true);
  }

  private createBall(): BallEntity {
    return {
      x: CX,
      y: CY,
      vx: 0,
      vy: 0,
      radius: BALL_R,
      spin: 0,
      rotation: 0,
      lastTouchedTeam: null,
      lastTouchedPlayer: null,
      lastTouchedRole: null,
      trail: [],
      z: 0,
      vz: 0,
    };
  }

  private makePlayer(
    id: string,
    team: TeamSide,
    role: 'gk' | 'def' | 'fwd',
    number: number,
    name: string,
    x: number,
    y: number,
    angle: number,
    isControlled: boolean
  ): PlayerEntity {
    return {
      id,
      team,
      role,
      number,
      name,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: role === 'gk' ? PLAYER_R + 1 : PLAYER_R,
      angle,
      stamina: 100,
      kickCooldown: 0,
      tackleCooldown: 0,
      charge: 0,
      homeX: x,
      homeY: y,
      isControlled,
      stridePhase: 0,
    };
  }

  private resetPositions(kickoffTeam: TeamSide) {
    const h = this.homeTeam.roster;
    const a = this.awayTeam.roster;

    this.players = [
      // Home team (Left, attacks Right)
      this.makePlayer('h-gk', 'home', 'gk', 1, h[0], PITCH_L + 44, CY, 0, false),
      this.makePlayer('h-def', 'home', 'def', 4, h[1], PITCH_L + 235, CY + 108, 0, false),
      this.makePlayer(
        'h-fwd',
        'home',
        'fwd',
        9,
        h[2],
        kickoffTeam === 'home' ? CX - 56 : CX - 135,
        kickoffTeam === 'home' ? CY : CY - 92,
        0,
        true
      ),

      // Away team (Right, attacks Left)
      this.makePlayer('a-gk', 'away', 'gk', 1, a[0], PITCH_R - 44, CY, Math.PI, false),
      this.makePlayer('a-def', 'away', 'def', 4, a[1], PITCH_R - 235, CY - 108, Math.PI, false),
      this.makePlayer(
        'a-fwd',
        'away',
        'fwd',
        9,
        a[2],
        kickoffTeam === 'away' ? CX + 56 : CX + 135,
        kickoffTeam === 'away' ? CY : CY + 92,
        Math.PI,
        this.mode === 'local_2p'
      ),
    ];

    this.ball = this.createBall();
    this.p1ShootPrev = false;
    this.p2ShootPrev = false;
    this.lastPassFromTeam = null;
    this.lastPassFromId = null;
    this.possessionTeam = null;
  }

  public startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.04); // Cap dt for physics stability
      this.update(dt);
      this.render();
      if (now - this.lastEmitTime >= 90) {
        this.emitSnapshot(false);
        this.lastEmitTime = now;
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public setTeams(home: TeamConfig, away: TeamConfig) {
    this.homeTeam = home;
    this.awayTeam = away;
    // Update active player names live
    this.players.forEach((p) => {
      const roster = p.team === 'home' ? home.roster : away.roster;
      p.name = p.role === 'gk' ? roster[0] : p.role === 'def' ? roster[1] : roster[2];
    });
    this.emitSnapshot(true);
  }

  public setOptions(opts: { mode?: GameMode; difficulty?: Difficulty; durationSeconds?: number }) {
    if (opts.mode !== undefined) {
      this.mode = opts.mode;
      // Ensure p2 control flag updates cleanly
      if (this.mode === 'vs_ai') {
        this.players.forEach((p) => {
          if (p.team === 'away') p.isControlled = false;
        });
      } else {
        const hasAwayCtrl = this.players.some((p) => p.team === 'away' && p.isControlled);
        if (!hasAwayCtrl) {
          const awayFwd = this.players.find((p) => p.team === 'away' && p.role === 'fwd');
          if (awayFwd) awayFwd.isControlled = true;
        }
      }
    }
    if (opts.difficulty !== undefined) this.difficulty = opts.difficulty;
    if (opts.durationSeconds !== undefined) {
      this.durationSeconds = opts.durationSeconds;
      if (this.gameState === 'TITLE_MENU') {
        this.elapsedSeconds = 0;
      }
    }
    this.emitSnapshot(true);
  }

  public startNewMatch() {
    soundEngine.unlock();
    this.homeScore = 0;
    this.awayScore = 0;
    this.goals = [];
    this.lastGoal = null;
    this.stats = createEmptyStats();
    this.elapsedSeconds = 0;
    this.period = 'FIRST_HALF';
    this.halfTimeTriggered = false;
    this.stoppageActive = false;
    this.stoppageExtraSeconds = 0;
    this.goldenGoalMode = false;
    this.matchRecorded = false;
    this.particles = [];
    this.lastGoalTeam = null;
    this.resetPositions('home');
    this.startCountdown();
  }

  public startSecondHalf() {
    soundEngine.unlock();
    if (this.gameState !== 'HALF_TIME') return;
    this.period = 'SECOND_HALF';
    this.stoppageActive = false;
    this.stoppageExtraSeconds = 0;
    this.resetPositions('away');
    this.startCountdown();
  }

  public startGoldenGoal() {
    soundEngine.unlock();
    this.period = 'EXTRA_TIME';
    this.goldenGoalMode = true;
    this.stoppageActive = false;
    this.stoppageExtraSeconds = 0;
    this.matchRecorded = false;
    this.resetPositions(Math.random() > 0.5 ? 'home' : 'away');
    this.startCountdown();
  }

  private startCountdown() {
    this.gameState = 'COUNTDOWN';
    this.countdownTimer = 2.4;
    this.countdownLastInt = 3;
    soundEngine.playTick(false);
    this.emitSnapshot(true);
  }

  public togglePause() {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.emitSnapshot(true);
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.emitSnapshot(true);
    }
  }

  public resetTimerOnly() {
    this.elapsedSeconds = 0;
    this.period = 'FIRST_HALF';
    this.halfTimeTriggered = false;
    this.stoppageActive = false;
    this.stoppageExtraSeconds = 0;
    this.goldenGoalMode = false;
    if (this.gameState === 'GAME_OVER' || this.gameState === 'HALF_TIME') {
      this.gameState = 'PAUSED';
    }
    this.emitSnapshot(true);
  }

  public returnToTitle() {
    this.gameState = 'TITLE_MENU';
    this.particles = [];
    this.resetPositions('home');
    this.emitSnapshot(true);
  }

  public adjustScore(team: TeamSide, delta: 1 | -1) {
    soundEngine.unlock();
    if (delta === 1) {
      if (team === 'home') this.homeScore += 1;
      else this.awayScore += 1;

      const teamCfg = team === 'home' ? this.homeTeam : this.awayTeam;
      const ev: GoalEvent = {
        id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        team,
        scorerName: teamCfg.roster[2],
        matchSeconds: Math.floor(this.elapsedSeconds),
        minuteLabel: formatMatchMinute(this.elapsedSeconds, this.durationSeconds),
        period: this.period,
        goalType: 'تسجيل يدوي',
        homeScoreAfter: this.homeScore,
        awayScoreAfter: this.awayScore,
        manual: true,
      };
      this.goals = [...this.goals, ev];
      this.lastGoal = ev;
      this.spawnGoalConfetti(team);
      soundEngine.playGoalCheer();
    } else {
      if (team === 'home' && this.homeScore > 0) {
        this.homeScore -= 1;
        this.removeLatestTeamGoal('home');
      } else if (team === 'away' && this.awayScore > 0) {
        this.awayScore -= 1;
        this.removeLatestTeamGoal('away');
      }
    }
    this.emitSnapshot(true);
  }

  private removeLatestTeamGoal(team: TeamSide) {
    for (let i = this.goals.length - 1; i >= 0; i--) {
      if (this.goals[i].team === team) {
        this.goals = [...this.goals.slice(0, i), ...this.goals.slice(i + 1)];
        break;
      }
    }
    this.lastGoal = this.goals.length > 0 ? this.goals[this.goals.length - 1] : null;
  }

  public undoLastGoal() {
    if (this.goals.length === 0) return;
    const removed = this.goals[this.goals.length - 1];
    this.goals = this.goals.slice(0, -1);
    if (removed.team === 'home' && this.homeScore > 0) this.homeScore -= 1;
    if (removed.team === 'away' && this.awayScore > 0) this.awayScore -= 1;
    this.lastGoal = this.goals.length > 0 ? this.goals[this.goals.length - 1] : null;
    this.emitSnapshot(true);
  }

  public handleKeyDown(e: KeyboardEvent) {
    const code = e.code;
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
      ].includes(code)
    ) {
      // Only prevent scroll if playing or actively focused on game
      if (
        this.gameState === 'PLAYING' ||
        this.gameState === 'COUNTDOWN' ||
        this.gameState === 'GOAL_CELEBRATION'
      ) {
        e.preventDefault();
      }
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'PLAYING' || this.gameState === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyE' || code === 'KeyQ') {
      this.switchActivePlayer('home');
    }
    if (this.mode === 'local_2p' && (code === 'KeyM' || code === 'Period')) {
      this.switchActivePlayer('away');
    }

    this.keys.add(code);
  }

  public handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  public clearKeys() {
    this.keys.clear();
    this.p1Touch = { dx: 0, dy: 0, shoot: false, sprint: false };
  }

  public setTouchInput(dx: number, dy: number, shoot: boolean, sprint: boolean) {
    this.p1Touch = { dx, dy, shoot, sprint };
  }

  public switchActivePlayer(team: TeamSide) {
    const outfield = this.players.filter((p) => p.team === team && p.role !== 'gk');
    if (outfield.length < 2) return;
    const currentIdx = outfield.findIndex((p) => p.isControlled);
    const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % outfield.length;
    outfield.forEach((p, idx) => {
      p.isControlled = idx === nextIdx;
      p.charge = 0;
    });
  }

  private getControlledPlayer(team: TeamSide): PlayerEntity | undefined {
    return (
      this.players.find((p) => p.team === team && p.isControlled) ||
      this.players.find((p) => p.team === team && p.role === 'fwd')
    );
  }

  private getWinner(): TeamSide | 'draw' | null {
    if (this.gameState !== 'GAME_OVER') return null;
    if (this.homeScore > this.awayScore) return 'home';
    if (this.awayScore > this.homeScore) return 'away';
    return 'draw';
  }

  private emitSnapshot(force: boolean) {
    const p1 = this.getControlledPlayer('home');
    const p2 = this.getControlledPlayer('away');
    if (!force && this.gameState === 'TITLE_MENU') return;

    this.callbacks.onSnapshot({
      gameState: this.gameState,
      period: this.period,
      elapsedSeconds: this.elapsedSeconds,
      durationSeconds: this.durationSeconds,
      stoppageActive: this.stoppageActive,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      goals: this.goals,
      stats: this.stats,
      lastGoal: this.lastGoal,
      countdownValue: Math.max(1, Math.ceil(this.countdownTimer)),
      winner: this.getWinner(),
      p1Stamina: p1 ? p1.stamina : 100,
      p2Stamina: p2 ? p2.stamina : 100,
      latestCommentary: null,
    });
  }

  private finishMatch() {
    this.gameState = 'GAME_OVER';
    this.period = 'FULL_TIME';
    this.stoppageActive = false;
    soundEngine.playWhistle('fulltime');

    if (!this.matchRecorded) {
      this.matchRecorded = true;
      const record: MatchRecord = {
        id: `match-${Date.now()}`,
        dateIso: new Date().toISOString(),
        mode: this.mode,
        difficulty: this.difficulty,
        durationSeconds: this.durationSeconds,
        homeName: this.homeTeam.name,
        awayName: this.awayTeam.name,
        homeColor: this.homeTeam.primaryColor,
        awayColor: this.awayTeam.primaryColor,
        homeScore: this.homeScore,
        awayScore: this.awayScore,
        goals: [...this.goals],
        stats: {
          home: { ...this.stats.home },
          away: { ...this.stats.away },
        },
      };
      this.callbacks.onMatchEnd(record);
    }
    this.emitSnapshot(true);
  }

  private update(dt: number) {
    this.timeAccum += dt;
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
    this.netRippleHome.amt = Math.max(0, this.netRippleHome.amt - dt * 2.4);
    this.netRippleAway.amt = Math.max(0, this.netRippleAway.amt - dt * 2.4);

    this.updateParticles(dt);

    if (this.gameState === 'TITLE_MENU') {
      // Gentle living attract scene: subtle player breathing & ball rotation
      this.players.forEach((p, idx) => {
        p.stridePhase = this.timeAccum * 2 + idx;
      });
      this.ball.rotation += dt * 0.4;
      return;
    }

    if (this.gameState === 'PAUSED' || this.gameState === 'HALF_TIME' || this.gameState === 'GAME_OVER') {
      return;
    }

    if (this.gameState === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      const curInt = Math.ceil(this.countdownTimer);
      if (curInt < this.countdownLastInt && curInt >= 1) {
        this.countdownLastInt = curInt;
        soundEngine.playTick(curInt === 1);
      }
      if (this.countdownTimer <= 0) {
        this.gameState = 'PLAYING';
        soundEngine.playWhistle('single');
        this.emitSnapshot(true);
      }
      return;
    }

    if (this.gameState === 'GOAL_CELEBRATION') {
      this.celebrationTimer -= dt;
      // Keep ball softly settling in the net
      this.ball.vx *= Math.pow(0.08, dt);
      this.ball.vy *= Math.pow(0.08, dt);
      this.ball.x += this.ball.vx * dt;
      this.ball.y += this.ball.vy * dt;
      this.keepBallInsideGoalPocket();
      if (this.celebrationTimer <= 0) {
        if (this.goldenGoalMode) {
          this.finishMatch();
          return;
        }
        const kickoff: TeamSide = this.lastGoalTeam === 'home' ? 'away' : 'home';
        this.resetPositions(kickoff);
        this.startCountdown();
      }
      return;
    }

    // Active PLAYING state
    if (!this.goldenGoalMode) {
      this.elapsedSeconds += dt;

      // Trigger half-time for matches >= 60s
      if (
        !this.halfTimeTriggered &&
        this.durationSeconds >= 60 &&
        this.elapsedSeconds >= this.durationSeconds / 2
      ) {
        this.halfTimeTriggered = true;
        this.elapsedSeconds = this.durationSeconds / 2;
        this.gameState = 'HALF_TIME';
        soundEngine.playWhistle('double');
        this.emitSnapshot(true);
        return;
      }

      // Check full time + dramatic stoppage time near goal box
      if (this.elapsedSeconds >= this.durationSeconds) {
        const ballInBox =
          (this.ball.x < PITCH_L + BOX_W + 40 || this.ball.x > PITCH_R - BOX_W - 40) &&
          this.ball.y > BOX_T - 20 &&
          this.ball.y < BOX_B + 20;

        if (ballInBox && this.stoppageExtraSeconds < 8) {
          this.stoppageActive = true;
          this.stoppageExtraSeconds += dt;
          this.elapsedSeconds = this.durationSeconds;
        } else {
          this.elapsedSeconds = this.durationSeconds;
          this.finishMatch();
          return;
        }
      }
    } else {
      // Golden goal clock keeps ticking upward
      this.elapsedSeconds += dt;
    }

    if (this.counterAttackTimer > 0) {
      this.counterAttackTimer -= dt;
      if (this.counterAttackTimer <= 0) this.counterAttackTeam = null;
    }

    this.updatePlayers(dt);
    this.updateBall(dt);
    this.resolveCollisions();
    this.updatePossessionStats(dt);
    this.checkGoalScored();
  }

  private updatePlayers(dt: number) {
    for (const p of this.players) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);

      if (p.team === 'home' && p.isControlled) {
        this.controlHumanPlayer(p, 'p1', dt);
      } else if (p.team === 'away' && this.mode === 'local_2p' && p.isControlled) {
        this.controlHumanPlayer(p, 'p2', dt);
      } else if (p.role === 'gk') {
        this.controlGoalkeeperAI(p, dt);
      } else {
        this.controlOutfieldAI(p, dt);
      }

      // Move & apply friction
      const maxSpd = this.getPlayerMaxSpeed(p);
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > maxSpd) {
        p.vx = (p.vx / speed) * maxSpd;
        p.vy = (p.vy / speed) * maxSpd;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Keep inside playable pitch + slight apron
      p.x = clamp(p.x, PITCH_L + p.radius - 2, PITCH_R - p.radius + 2);
      p.y = clamp(p.y, PITCH_T + p.radius - 2, PITCH_B - p.radius + 2);

      // Update facing angle & stride animation
      if (speed > 20) {
        p.angle = Math.atan2(p.vy, p.vx);
        p.stridePhase += dt * (speed / 28);
      }
    }
  }

  private getPlayerMaxSpeed(p: PlayerEntity): number {
    if (p.role === 'gk') return 225;
    if (p.isControlled) return 245;
    if (this.difficulty === 'easy') return p.team === 'away' ? 190 : 210;
    if (this.difficulty === 'hard') return p.team === 'away' ? 236 : 218;
    return p.team === 'away' ? 214 : 214;
  }

  private controlHumanPlayer(p: PlayerEntity, slot: 'p1' | 'p2', dt: number) {
    let dx = 0;
    let dy = 0;
    let sprint = false;
    let shoot = false;

    if (slot === 'p1') {
      if (this.keys.has('KeyW') || (this.mode === 'vs_ai' && this.keys.has('ArrowUp'))) dy -= 1;
      if (this.keys.has('KeyS') || (this.mode === 'vs_ai' && this.keys.has('ArrowDown'))) dy += 1;
      if (this.keys.has('KeyA') || (this.mode === 'vs_ai' && this.keys.has('ArrowLeft'))) dx -= 1;
      if (this.keys.has('KeyD') || (this.mode === 'vs_ai' && this.keys.has('ArrowRight'))) dx += 1;

      if (Math.hypot(this.p1Touch.dx, this.p1Touch.dy) > 0.1) {
        dx = this.p1Touch.dx;
        dy = this.p1Touch.dy;
      }

      sprint =
        this.keys.has('ShiftLeft') ||
        (this.mode === 'vs_ai' && this.keys.has('ShiftRight')) ||
        this.p1Touch.sprint;
      shoot = this.keys.has('Space') || this.p1Touch.shoot;
    } else {
      if (this.keys.has('ArrowUp')) dy -= 1;
      if (this.keys.has('ArrowDown')) dy += 1;
      if (this.keys.has('ArrowLeft')) dx -= 1;
      if (this.keys.has('ArrowRight')) dx += 1;
      sprint = this.keys.has('ShiftRight') || this.keys.has('Slash');
      shoot = this.keys.has('Enter') || this.keys.has('Numpad0') || this.keys.has('Period');
    }

    const mag = Math.hypot(dx, dy);
    if (mag > 0.05) {
      dx /= Math.max(1, mag);
      dy /= Math.max(1, mag);
    }

    const isSprinting = sprint && mag > 0.1 && p.stamina > 8;
    const speedBoost = isSprinting ? 1.38 : 1;
    if (isSprinting) {
      p.stamina = Math.max(0, p.stamina - 34 * dt);
      if (Math.random() < 0.28) {
        this.particles.push({
          x: p.x - dx * p.radius,
          y: p.y - dy * p.radius,
          vx: -dx * 35 + (Math.random() - 0.5) * 28,
          vy: -dy * 35 + (Math.random() - 0.5) * 28,
          size: 3 + Math.random() * 2.5,
          color: '#2E7D32',
          life: 0.28,
          maxLife: 0.28,
          shape: 'circle',
        });
      }
    } else {
      p.stamina = Math.min(100, p.stamina + 20 * dt);
    }

    const targetVx = dx * (isSprinting ? 318 : 235) * (p.charge > 0 ? 0.85 : 1);
    const targetVy = dy * (isSprinting ? 318 : 235) * (p.charge > 0 ? 0.85 : 1);
    const accel = 13.5 * speedBoost;
    p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
    p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);

    // Shooting & charge mechanic
    const prevShoot = slot === 'p1' ? this.p1ShootPrev : this.p2ShootPrev;
    if (shoot) {
      p.charge = Math.min(1, p.charge + dt * 1.9);
    } else if (prevShoot && p.charge > 0) {
      this.tryKickBall(p, p.charge, mag > 0.1 ? { dx, dy } : null);
      p.charge = 0;
    }

    if (slot === 'p1') this.p1ShootPrev = shoot;
    else this.p2ShootPrev = shoot;

    // Auto-cap high-power kick if ball is right there and player holds for a moment
    if (shoot && p.charge >= 1 && dist(p.x, p.y, this.ball.x, this.ball.y) < p.radius + this.ball.radius + 20) {
      // Allow holding full power intentionally until release
    }
  }

  private controlGoalkeeperAI(p: PlayerEntity, dt: number) {
    const isHome = p.team === 'home';
    const goalX = isHome ? PITCH_L + 38 : PITCH_R - 38;
    const attackDir = isHome ? 1 : -1;

    // Track ball Y along the goal line
    const targetY = clamp(this.ball.y, GOAL_T + 22, GOAL_B - 22);
    let targetX = goalX;

    const ballDistToGoal = isHome ? this.ball.x - PITCH_L : PITCH_R - this.ball.x;
    if (ballDistToGoal < 120 && Math.abs(this.ball.y - CY) < GOAL_H * 0.72) {
      targetX = goalX + attackDir * clamp((120 - ballDistToGoal) * 0.25, 0, 26);
    }

    const dx = targetX - p.x;
    const dy = targetY - p.y;
    const d = Math.hypot(dx, dy);
    const speed = this.difficulty === 'easy' ? 168 : this.difficulty === 'hard' ? 235 : 202;

    if (d > 4) {
      p.vx += ((dx / d) * speed - p.vx) * Math.min(1, 10 * dt);
      p.vy += ((dy / d) * speed - p.vy) * Math.min(1, 10 * dt);
    } else {
      p.vx *= 0.8;
      p.vy *= 0.8;
    }

    p.angle = Math.atan2(this.ball.y - p.y, this.ball.x - p.x);

    // Clear ball when goalkeeper gets close
    const bDist = dist(p.x, p.y, this.ball.x, this.ball.y);
    if (bDist < p.radius + this.ball.radius + 9 && p.kickCooldown <= 0) {
      const incomingDanger = isHome ? this.ball.vx < -90 : this.ball.vx > 90;
      if (incomingDanger) {
        this.stats[p.team].saves += 1;
      }
      // Aim clearance toward open flank / teammate
      const clearY = this.ball.y < CY ? CY + 120 : CY - 120;
      const aimAngle = Math.atan2(clearY - p.y, (CX + attackDir * 280) - p.x);
      this.performKick(p, Math.cos(aimAngle), Math.sin(aimAngle), 0.72, false);
    }
  }

  private controlOutfieldAI(p: PlayerEntity, dt: number) {
    const isHome = p.team === 'home';
    const attackGoalX = isHome ? PITCH_R : PITCH_L;
    const defendGoalX = isHome ? PITCH_L : PITCH_R;
    const attackDir = isHome ? 1 : -1;

    const teammates = this.players.filter((t) => t.team === p.team && t.id !== p.id && t.role !== 'gk');
    const ballDist = dist(p.x, p.y, this.ball.x, this.ball.y);

    // Should this AI chase the ball?
    let closestOutfield = true;
    if (p.team === 'home') {
      // Teammate AI supports human player without crowding them
      const controlled = this.getControlledPlayer('home');
      if (controlled) {
        const ctrlDist = dist(controlled.x, controlled.y, this.ball.x, this.ball.y);
        if (ctrlDist < ballDist + 85) {
          closestOutfield = false;
        }
      }
    } else {
      for (const t of teammates) {
        if (dist(t.x, t.y, this.ball.x, this.ball.y) < ballDist - 22) {
          closestOutfield = false;
        }
      }
      if (this.mode === 'local_2p') {
        const ctrl = this.getControlledPlayer('away');
        if (ctrl && dist(ctrl.x, ctrl.y, this.ball.x, this.ball.y) < ballDist + 85) {
          closestOutfield = false;
        }
      }
    }

    let targetX = p.homeX;
    let targetY = p.homeY;

    if (closestOutfield) {
      // Approach slightly behind ball relative to attacking goal so AI pushes toward target
      const behindOffset = -attackDir * 24;
      const onWrongSide = isHome ? p.x > this.ball.x + 8 : p.x < this.ball.x - 8;
      if (onWrongSide && ballDist < 120) {
        targetX = this.ball.x + behindOffset * 1.4;
        targetY = this.ball.y + (this.ball.y > CY ? -44 : 44);
      } else {
        targetX = this.ball.x + behindOffset * 0.65;
        targetY = this.ball.y;
      }
    } else {
      // Tactical positioning (support attack or track back)
      if (p.role === 'def') {
        targetX = defendGoalX + attackDir * clamp(Math.abs(this.ball.x - defendGoalX) * 0.44, 155, 390);
        targetY = CY + (this.ball.y - CY) * 0.48;
      } else {
        targetX = CX + (this.ball.x - CX) * 0.55 + attackDir * 125;
        targetY = this.ball.y > CY ? CY - 105 : CY + 105;
      }
    }

    const dx = targetX - p.x;
    const dy = targetY - p.y;
    const d = Math.hypot(dx, dy);
    const maxSpd = this.getPlayerMaxSpeed(p);

    if (d > 8) {
      p.vx += ((dx / d) * maxSpd - p.vx) * Math.min(1, 7.5 * dt);
      p.vy += ((dy / d) * maxSpd - p.vy) * Math.min(1, 7.5 * dt);
    } else {
      p.vx *= 0.85;
      p.vy *= 0.85;
    }

    // AI Shooting / Passing logic
    const bDistNow = dist(p.x, p.y, this.ball.x, this.ball.y);
    if (bDistNow < p.radius + this.ball.radius + 13 && p.kickCooldown <= 0) {
      const distToGoal = dist(p.x, p.y, attackGoalX, CY);
      const facingGoal = isHome ? this.ball.x >= p.x - 4 : this.ball.x <= p.x + 4;

      if (facingGoal && distToGoal < 355 && Math.random() < (this.difficulty === 'hard' ? 0.14 : 0.08)) {
        // Shoot toward top or bottom corner away from keeper
        const oppGk = this.players.find((pl) => pl.team !== p.team && pl.role === 'gk');
        const cornerY = oppGk && oppGk.y > CY ? GOAL_T + 30 : GOAL_B - 30;
        const spread = this.difficulty === 'easy' ? 75 : this.difficulty === 'hard' ? 22 : 44;
        const aimY = clamp(cornerY + (Math.random() - 0.5) * spread, GOAL_T + 14, GOAL_B - 14);
        const ang = Math.atan2(aimY - this.ball.y, attackGoalX - this.ball.x);
        const power = distToGoal > 210 ? 0.92 : 0.72;
        this.performKick(p, Math.cos(ang), Math.sin(ang), power, true);
      } else if (closestOutfield && facingGoal && distToGoal >= 355) {
        // Look for forward pass or nudge dribble
        const openMate = teammates.find(
          (m) => (isHome ? m.x > p.x + 90 : m.x < p.x - 90) && dist(p.x, p.y, m.x, m.y) < 340
        );
        if (openMate && Math.random() < 0.04) {
          const ang = Math.atan2(openMate.y - p.y, openMate.x - p.x);
          this.performKick(p, Math.cos(ang), Math.sin(ang), 0.45, false);
        } else if (Math.random() < 0.05) {
          const ang = Math.atan2(CY - p.y, attackGoalX - p.x);
          this.performKick(p, Math.cos(ang), Math.sin(ang), 0.25, false);
        }
      }
    }
  }

  private tryKickBall(p: PlayerEntity, charge: number, aimDir: { dx: number; dy: number } | null) {
    const reach = p.radius + this.ball.radius + 24;
    const bDist = dist(p.x, p.y, this.ball.x, this.ball.y);
    if (bDist > reach) {
      // Quick tackle lunge when pressing kick away from the ball
      if (p.tackleCooldown <= 0 && p.stamina >= 14) {
        const lx = aimDir ? aimDir.dx : Math.cos(p.angle);
        const ly = aimDir ? aimDir.dy : Math.sin(p.angle);
        p.vx += lx * 265;
        p.vy += ly * 265;
        p.stamina = Math.max(0, p.stamina - 14);
        p.tackleCooldown = 0.6;
        soundEngine.playKick(0.2);
      }
      return;
    }

    let kx = aimDir ? aimDir.dx : Math.cos(p.angle);
    let ky = aimDir ? aimDir.dy : Math.sin(p.angle);

    // Slight shot aim assist toward goal when facing enemy goal
    const isHome = p.team === 'home';
    const goalX = isHome ? PITCH_R : PITCH_L;
    const facingGoal = isHome ? kx > 0.2 : kx < -0.2;
    if (!aimDir && facingGoal && charge > 0.35) {
      const angToGoal = Math.atan2(CY - this.ball.y, goalX - this.ball.x);
      kx = Math.cos(angToGoal);
      ky = Math.sin(angToGoal);
    }

    const len = Math.hypot(kx, ky) || 1;
    this.performKick(p, kx / len, ky / len, Math.max(0.28, charge), charge > 0.45);
  }

  private performKick(
    p: PlayerEntity,
    dirX: number,
    dirY: number,
    power: number,
    isShotAttempt: boolean
  ) {
    const baseSpeed = 370 + power * 475;
    this.ball.vx = dirX * baseSpeed + p.vx * 0.22;
    this.ball.vy = dirY * baseSpeed + p.vy * 0.22;
    this.ball.vz = power > 0.5 ? 115 * power : 35;
    this.ball.spin = (p.vx * dirY - p.vy * dirX) * 0.008;

    // Detect pass completion setup
    if (this.lastPassFromTeam === p.team && this.lastPassFromId && this.lastPassFromId !== p.id) {
      this.stats[p.team].passes += 1;
    }
    this.lastPassFromTeam = p.team;
    this.lastPassFromId = p.id;

    // Detect counter attack when kicking from own half rapidly
    const inOwnHalf = p.team === 'home' ? p.x < CX - 60 : p.x > CX + 60;
    if (inOwnHalf && power > 0.5) {
      this.counterAttackTeam = p.team;
      this.counterAttackTimer = 5.5;
    }

    this.ball.lastTouchedTeam = p.team;
    this.ball.lastTouchedPlayer = p.name;
    this.ball.lastTouchedRole = p.role;
    p.kickCooldown = 0.22;

    // Count shots & shots on target
    const attacksRight = p.team === 'home';
    const headingToGoal = attacksRight ? dirX > 0.25 : dirX < -0.25;
    if (isShotAttempt && headingToGoal && p.role !== 'gk') {
      const distToGoal = dist(p.x, p.y, attacksRight ? PITCH_R : PITCH_L, CY);
      if (distToGoal < 560) {
        this.stats[p.team].shots += 1;
        // Project ray toward goal line
        const dxGoal = (attacksRight ? PITCH_R : PITCH_L) - this.ball.x;
        const t = dxGoal / (this.ball.vx || 1);
        const projectedY = this.ball.y + this.ball.vy * t;
        if (t > 0 && projectedY >= GOAL_T - 12 && projectedY <= GOAL_B + 12) {
          this.stats[p.team].shotsOnTarget += 1;
        }
      }
    }

    // Visual turf/impact burst
    for (let i = 0; i < 6 + Math.round(power * 6); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.particles.push({
        x: this.ball.x,
        y: this.ball.y,
        vx: Math.cos(a) * spd - dirX * 40,
        vy: Math.sin(a) * spd - dirY * 40,
        size: 2.5 + Math.random() * 2.5,
        color: power > 0.72 ? '#FEF08A' : '#E2E8F0',
        life: 0.24 + Math.random() * 0.14,
        maxLife: 0.38,
        shape: 'circle',
      });
    }

    soundEngine.playKick(power);
  }

  private updateBall(dt: number) {
    const b = this.ball;
    // Slight curve from spin
    const spd = Math.hypot(b.vx, b.vy);
    if (Math.abs(b.spin) > 0.05 && spd > 80) {
      const nx = -b.vy / spd;
      const ny = b.vx / spd;
      b.vx += nx * b.spin * 60 * dt;
      b.vy += ny * b.spin * 60 * dt;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Height arc illusion
    if (b.z > 0 || b.vz > 0) {
      b.vz -= 420 * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = Math.abs(b.vz) > 45 ? -b.vz * 0.38 : 0;
      }
    }

    // Grass friction
    const drag = Math.pow(0.41, dt);
    b.vx *= drag;
    b.vy *= drag;
    b.spin *= Math.pow(0.28, dt);

    b.rotation += (spd / Math.max(1, b.radius)) * dt * 0.45;

    // Top / Bottom touchline bounce
    if (b.y - b.radius < PITCH_T) {
      b.y = PITCH_T + b.radius;
      b.vy = Math.abs(b.vy) * 0.78;
      soundEngine.playKick(0.22);
    } else if (b.y + b.radius > PITCH_B) {
      b.y = PITCH_B - b.radius;
      b.vy = -Math.abs(b.vy) * 0.78;
      soundEngine.playKick(0.22);
    }

    // Left / Right endline bounce (only outside goal mouth!)
    const inGoalMouth = b.y > GOAL_T + 2 && b.y < GOAL_B - 2;
    if (!inGoalMouth) {
      if (b.x - b.radius < PITCH_L) {
        b.x = PITCH_L + b.radius;
        b.vx = Math.abs(b.vx) * 0.76;
        soundEngine.playKick(0.22);
      } else if (b.x + b.radius > PITCH_R) {
        b.x = PITCH_R - b.radius;
        b.vx = -Math.abs(b.vx) * 0.76;
        soundEngine.playKick(0.22);
      }
    }

    // Goal post collisions (metallic clang!)
    const posts = [
      { x: PITCH_L, y: GOAL_T, side: 'home' as TeamSide },
      { x: PITCH_L, y: GOAL_B, side: 'home' as TeamSide },
      { x: PITCH_R, y: GOAL_T, side: 'away' as TeamSide },
      { x: PITCH_R, y: GOAL_B, side: 'away' as TeamSide },
    ];
    for (const post of posts) {
      const dx = b.x - post.x;
      const dy = b.y - post.y;
      const d = Math.hypot(dx, dy);
      const minD = b.radius + POST_R;
      if (d < minD && d > 0.001) {
        const nx = dx / d;
        const ny = dy / d;
        b.x = post.x + nx * minD;
        b.y = post.y + ny * minD;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 1.85 * dot * nx;
          b.vy -= 1.85 * dot * ny;
          this.shakeIntensity = Math.max(this.shakeIntensity, 8);
          soundEngine.playPostHit();
          const attacker: TeamSide = post.side === 'home' ? 'away' : 'home';
          this.stats[attacker].postHits += 1;
          for (let i = 0; i < 12; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 70 + Math.random() * 140;
            this.particles.push({
              x: post.x + nx * POST_R,
              y: post.y + ny * POST_R,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp,
              size: 2.5 + Math.random() * 2,
              color: '#FDE68A',
              life: 0.35,
              maxLife: 0.35,
              shape: 'circle',
            });
          }
        }
      }
    }

    // Motion trail on high speed
    if (spd > 280) {
      b.trail.push({ x: b.x, y: b.y, alpha: Math.min(0.65, spd / 920), speed: spd });
      if (b.trail.length > 10) b.trail.shift();
    }
    b.trail.forEach((tr) => {
      tr.alpha *= Math.pow(0.06, dt);
    });
    b.trail = b.trail.filter((tr) => tr.alpha > 0.03);
  }

  private resolveCollisions() {
    // Player-to-Player collision
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.radius + b.radius;
        if (d < minD && d > 0.001) {
          const nx = dx / d;
          const ny = dy / d;
          const overlap = (minD - d) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const dvx = b.vx - a.vx;
          const dvy = b.vy - a.vy;
          const rel = dvx * nx + dvy * ny;
          if (rel < 0) {
            const imp = -rel * 0.55;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;
          }
        }
      }
    }

    // Player-to-Ball collision & dribbling touch
    for (const p of this.players) {
      const dx = this.ball.x - p.x;
      const dy = this.ball.y - p.y;
      const d = Math.hypot(dx, dy);
      const minD = p.radius + this.ball.radius;
      if (d < minD && d > 0.001) {
        const nx = dx / d;
        const ny = dy / d;
        this.ball.x = p.x + nx * (minD + 0.5);
        this.ball.y = p.y + ny * (minD + 0.5);

        const pSpd = Math.hypot(p.vx, p.vy);
        if (p.role === 'gk') {
          const incoming = Math.hypot(this.ball.vx, this.ball.vy);
          if (incoming > 140) {
            this.stats[p.team].saves += 1;
          }
        }

        // Smooth dribble forward with the player's run
        const pushSpd = Math.max(115, pSpd * 1.18);
        const dot = (this.ball.vx - p.vx) * nx + (this.ball.vy - p.vy) * ny;
        if (dot < 0) {
          this.ball.vx = nx * pushSpd + p.vx * 0.35;
          this.ball.vy = ny * pushSpd + p.vy * 0.35;
        } else {
          this.ball.vx += nx * 55;
          this.ball.vy += ny * 55;
        }

        // Track pass reception
        if (
          this.lastPassFromTeam === p.team &&
          this.lastPassFromId &&
          this.lastPassFromId !== p.id
        ) {
          this.stats[p.team].passes += 1;
          this.lastPassFromId = p.id;
          // Auto switch human control to receiving teammate for crisp passing!
          if (p.role !== 'gk' && (p.team === 'home' || this.mode === 'local_2p')) {
            this.players.forEach((other) => {
              if (other.team === p.team) other.isControlled = other.id === p.id;
            });
          }
        } else {
          this.lastPassFromTeam = p.team;
          this.lastPassFromId = p.id;
        }

        this.ball.lastTouchedTeam = p.team;
        this.ball.lastTouchedPlayer = p.name;
        this.ball.lastTouchedRole = p.role;
        this.possessionTeam = p.team;

        if (pSpd > 80 && p.kickCooldown <= 0) {
          soundEngine.playKick(0.16);
          p.kickCooldown = 0.16;
        }
      }
    }
  }

  private updatePossessionStats(dt: number) {
    if (this.possessionTeam) {
      this.stats[this.possessionTeam].possessionSeconds += dt;
    } else if (this.ball.lastTouchedTeam) {
      this.stats[this.ball.lastTouchedTeam].possessionSeconds += dt;
    }
  }

  private keepBallInsideGoalPocket() {
    const b = this.ball;
    if (b.x < PITCH_L) {
      b.x = clamp(b.x, PITCH_L - GOAL_DEPTH + b.radius + 3, PITCH_L);
      b.y = clamp(b.y, GOAL_T + b.radius + 4, GOAL_B - b.radius - 4);
    } else if (b.x > PITCH_R) {
      b.x = clamp(b.x, PITCH_R, PITCH_R + GOAL_DEPTH - b.radius - 3);
      b.y = clamp(b.y, GOAL_T + b.radius + 4, GOAL_B - b.radius - 4);
    }
  }

  private checkGoalScored() {
    const b = this.ball;
    const insideMouth = b.y > GOAL_T + 4 && b.y < GOAL_B - 4;
    if (!insideMouth) return;

    if (b.x < PITCH_L - b.radius * 0.4) {
      this.recordGoal('away', 'home');
    } else if (b.x > PITCH_R + b.radius * 0.4) {
      this.recordGoal('home', 'away');
    }
  }

  private recordGoal(scoringTeam: TeamSide, concededTeam: TeamSide) {
    if (scoringTeam === 'home') this.homeScore += 1;
    else this.awayScore += 1;

    const isOwnGoal = this.ball.lastTouchedTeam === concededTeam;
    const spd = Math.hypot(this.ball.vx, this.ball.vy);

    let goalType: GoalType = 'تسديدة قوية';
    if (isOwnGoal) {
      goalType = 'هدف عكسي';
    } else if (this.counterAttackTeam === scoringTeam) {
      goalType = 'هجمة مرتدة';
    } else if (spd > 560) {
      goalType = 'تسديدة قوية';
    } else if (spd < 280) {
      goalType = 'ركلة قريبة';
    } else {
      goalType = 'انفراد';
    }

    const scoringCfg = scoringTeam === 'home' ? this.homeTeam : this.awayTeam;
    const concededCfg = concededTeam === 'home' ? this.homeTeam : this.awayTeam;
    const scorerName = isOwnGoal
      ? `${this.ball.lastTouchedPlayer || concededCfg.roster[1]} (عكسي)`
      : this.ball.lastTouchedTeam === scoringTeam && this.ball.lastTouchedPlayer
        ? this.ball.lastTouchedPlayer
        : scoringCfg.roster[2];

    const ev: GoalEvent = {
      id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      team: scoringTeam,
      scorerName,
      matchSeconds: Math.floor(this.elapsedSeconds),
      minuteLabel: formatMatchMinute(this.elapsedSeconds, this.durationSeconds),
      period: this.period,
      goalType,
      homeScoreAfter: this.homeScore,
      awayScoreAfter: this.awayScore,
    };

    this.goals = [...this.goals, ev];
    this.lastGoal = ev;
    this.lastGoalTeam = scoringTeam;
    this.stoppageActive = false;

    if (concededTeam === 'home') {
      this.netRippleHome = { amt: 1, y: this.ball.y };
    } else {
      this.netRippleAway = { amt: 1, y: this.ball.y };
    }

    this.gameState = 'GOAL_CELEBRATION';
    this.celebrationTimer = 2.6;
    this.shakeIntensity = 14;
    this.spawnGoalConfetti(scoringTeam);

    soundEngine.playNetSwish();
    soundEngine.playGoalCheer();
    this.emitSnapshot(true);
  }

  private spawnGoalConfetti(team: TeamSide) {
    const cfg = team === 'home' ? this.homeTeam : this.awayTeam;
    const colors = [cfg.primaryColor, cfg.secondaryColor, '#FBBF24', '#FFFFFF'];
    const originX = team === 'home' ? PITCH_R - 10 : PITCH_L + 10;
    const originY = clamp(this.ball.y, GOAL_T, GOAL_B);

    for (let i = 0; i < 65; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * 290;
      this.particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 1.5 + Math.random() * 0.9,
        maxLife: 2.4,
        gravity: 220,
        shape: 'rect',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  private updateParticles(dt: number) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      if (pt.rotation !== undefined && pt.vRot !== undefined) {
        pt.rotation += pt.vRot * dt;
      }
      pt.vx *= Math.pow(0.45, dt);
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  // ==================== RENDERING ====================
  private render() {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    this.drawStadiumBackdrop(ctx);
    this.drawPitchSurface(ctx);
    this.drawGoalNets(ctx);
    this.drawParticles(ctx, 'back');
    this.drawPlayers(ctx);
    this.drawBall(ctx);
    this.drawGoalFrames(ctx);
    this.drawParticles(ctx, 'front');
    this.drawDirectionGuides(ctx);

    ctx.restore();
  }

  private drawStadiumBackdrop(ctx: CanvasRenderingContext2D) {
    // Deep stadium outer apron
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#0C171E');
    bgGrad.addColorStop(0.5, '#102026');
    bgGrad.addColorStop(1, '#0C171E');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle track border surrounding the pitch
    ctx.fillStyle = '#132B23';
    ctx.fillRect(PITCH_L - 28, PITCH_T - 20, PITCH_W + 56, PITCH_H + 40);

    // Subtle corner team endzone tint banners
    ctx.fillStyle = this.homeTeam.primaryColor + '33';
    ctx.fillRect(PITCH_L - 28, PITCH_T - 20, 6, PITCH_H + 40);
    ctx.fillStyle = this.awayTeam.primaryColor + '33';
    ctx.fillRect(PITCH_R + 22, PITCH_T - 20, 6, PITCH_H + 40);
  }

  private drawPitchSurface(ctx: CanvasRenderingContext2D) {
    // Alternating mown emerald grass stripes
    const stripes = 12;
    const stripeW = PITCH_W / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#166534' : '#155B30';
      ctx.fillRect(PITCH_L + i * stripeW, PITCH_T, stripeW + 0.5, PITCH_H);
    }

    // Subtle floodlight radial illumination across center
    const lightGrad = ctx.createRadialGradient(CX, CY, 40, CX, CY, 520);
    lightGrad.addColorStop(0, 'rgba(255, 255, 230, 0.08)');
    lightGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
    lightGrad.addColorStop(1, 'rgba(4, 15, 10, 0.28)');
    ctx.fillStyle = lightGrad;
    ctx.fillRect(PITCH_L, PITCH_T, PITCH_W, PITCH_H);

    // Crisp white pitch lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(PITCH_L, PITCH_T, PITCH_W, PITCH_H);

    // Halfway line
    ctx.beginPath();
    ctx.moveTo(CX, PITCH_T);
    ctx.lineTo(CX, PITCH_B);
    ctx.stroke();

    // Center circle & spot
    ctx.beginPath();
    ctx.arc(CX, CY, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(CX, CY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes
    ctx.strokeRect(PITCH_L, BOX_T, BOX_W, BOX_H);
    ctx.strokeRect(PITCH_R - BOX_W, BOX_T, BOX_W, BOX_H);

    // 6-yard goal boxes
    ctx.strokeRect(PITCH_L, CY - 108, 56, 216);
    ctx.strokeRect(PITCH_R - 56, CY - 108, 56, 216);

    // Penalty spots
    ctx.beginPath();
    ctx.arc(PITCH_L + 106, CY, 3.8, 0, Math.PI * 2);
    ctx.arc(PITCH_R - 106, CY, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Penalty arcs
    ctx.beginPath();
    ctx.arc(PITCH_L + 106, CY, 62, -0.78, 0.78);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_R - 106, CY, 62, Math.PI - 0.78, Math.PI + 0.78);
    ctx.stroke();

    // Corner arcs
    const corners: Array<[number, number, number, number]> = [
      [PITCH_L, PITCH_T, 0, Math.PI / 2],
      [PITCH_R, PITCH_T, Math.PI / 2, Math.PI],
      [PITCH_R, PITCH_B, Math.PI, Math.PI * 1.5],
      [PITCH_L, PITCH_B, Math.PI * 1.5, Math.PI * 2],
    ];
    corners.forEach(([x, y, s, e]) => {
      ctx.beginPath();
      ctx.arc(x, y, 16, s, e);
      ctx.stroke();
    });

    // Fluttering corner flags
    const flagWave = Math.sin(this.timeAccum * 5) * 3;
    const flagCoords = [
      [PITCH_L, PITCH_T],
      [PITCH_R, PITCH_T],
      [PITCH_L, PITCH_B],
      [PITCH_R, PITCH_B],
    ];
    flagCoords.forEach(([fx, fy]) => {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + (fx === PITCH_L ? 11 : -11), fy + 4 + flagWave * 0.4);
      ctx.lineTo(fx, fy + 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(fx, fy, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawGoalNets(ctx: CanvasRenderingContext2D) {
    // Left (Home) Goal Net
    this.drawSingleNet(ctx, PITCH_L - GOAL_DEPTH, PITCH_L, GOAL_T, GOAL_B, this.netRippleHome, -1);
    // Right (Away) Goal Net
    this.drawSingleNet(ctx, PITCH_R, PITCH_R + GOAL_DEPTH, GOAL_T, GOAL_B, this.netRippleAway, 1);
  }

  private drawSingleNet(
    ctx: CanvasRenderingContext2D,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    ripple: { amt: number; y: number },
    dir: number
  ) {
    const bulge = ripple.amt * 12 * dir;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.moveTo(dir < 0 ? x1 : x0, y0);
    ctx.quadraticCurveTo(
      (dir < 0 ? x0 : x1) + bulge,
      ripple.y,
      dir < 0 ? x0 : x1,
      y0
    );
    ctx.lineTo(dir < 0 ? x0 : x1, y1);
    ctx.lineTo(dir < 0 ? x1 : x0, y1);
    ctx.closePath();
    ctx.fill();

    // Mesh lines
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.28)';
    ctx.lineWidth = 1;
    const step = 11;
    for (let x = x0; x <= x1; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      const localBulge =
        ripple.amt > 0
          ? bulge * (1 - Math.abs(x - (dir < 0 ? x0 : x1)) / Math.max(1, x1 - x0))
          : 0;
      ctx.quadraticCurveTo(x + localBulge, ripple.y, x, y1);
      ctx.stroke();
    }
    for (let y = y0; y <= y1; y += step) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      const distRatio = 1 - Math.min(1, Math.abs(y - ripple.y) / 90);
      ctx.quadraticCurveTo((x0 + x1) / 2 + bulge * distRatio, y, x1, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGoalFrames(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';

    // Left frame
    ctx.beginPath();
    ctx.moveTo(PITCH_L, GOAL_T);
    ctx.lineTo(PITCH_L - GOAL_DEPTH, GOAL_T);
    ctx.lineTo(PITCH_L - GOAL_DEPTH, GOAL_B);
    ctx.lineTo(PITCH_L, GOAL_B);
    ctx.stroke();

    // Right frame
    ctx.beginPath();
    ctx.moveTo(PITCH_R, GOAL_T);
    ctx.lineTo(PITCH_R + GOAL_DEPTH, GOAL_T);
    ctx.lineTo(PITCH_R + GOAL_DEPTH, GOAL_B);
    ctx.lineTo(PITCH_R, GOAL_B);
    ctx.stroke();

    // Solid metallic posts
    const postPts = [
      [PITCH_L, GOAL_T],
      [PITCH_L, GOAL_B],
      [PITCH_R, GOAL_T],
      [PITCH_R, GOAL_B],
    ];
    postPts.forEach(([px, py]) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, POST_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });
    ctx.restore();
  }

  private drawDirectionGuides(ctx: CanvasRenderingContext2D) {
    if (this.gameState !== 'PLAYING' && this.gameState !== 'COUNTDOWN') return;
    // Subtle translucent colored edge triangles showing which goal each team attacks
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = this.homeTeam.primaryColor;
    ctx.beginPath();
    ctx.moveTo(PITCH_R - 14, GOAL_T - 12);
    ctx.lineTo(PITCH_R - 4, GOAL_T - 7);
    ctx.lineTo(PITCH_R - 14, GOAL_T - 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = this.awayTeam.primaryColor;
    ctx.beginPath();
    ctx.moveTo(PITCH_L + 14, GOAL_T - 12);
    ctx.lineTo(PITCH_L + 4, GOAL_T - 7);
    ctx.lineTo(PITCH_L + 14, GOAL_T - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawPlayers(ctx: CanvasRenderingContext2D) {
    for (const p of this.players) {
      const cfg = p.team === 'home' ? this.homeTeam : this.awayTeam;
      ctx.save();

      // Active controlled indicator ring + stamina arc
      if (p.isControlled) {
        const ringColor = p.team === 'home' ? '#FDE047' : '#38BDF8';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
        ctx.stroke();

        // Compact pointer triangle above controlled player
        ctx.fillStyle = ringColor;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.radius - 11);
        ctx.lineTo(p.x - 5.5, p.y - p.radius - 19);
        ctx.lineTo(p.x + 5.5, p.y - p.radius - 19);
        ctx.closePath();
        ctx.fill();

        // Shot power charge bar beneath feet
        if (p.charge > 0.02) {
          const bw = 42;
          const bh = 5;
          const bx = p.x - bw / 2;
          const by = p.y + p.radius + 11;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
          ctx.fillStyle =
            p.charge > 0.78 ? '#EF4444' : p.charge > 0.45 ? '#F59E0B' : '#10B981';
          ctx.fillRect(bx, by, bw * p.charge, bh);
        }
      }

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 6, p.radius * 0.95, p.radius * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotate torso for shoulders / stride feel
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);

      const stride = Math.sin(p.stridePhase) * 3.2;
      // Boots peeking out when running
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(stride + 5, -p.radius * 0.45, 4.5, 0, Math.PI * 2);
      ctx.arc(-stride + 5, p.radius * 0.45, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Torso shoulders accent
      ctx.fillStyle = p.role === 'gk' ? '#FACC15' : cfg.secondaryColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 0.78, p.radius * 1.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // Primary jersey body
      ctx.fillStyle = p.role === 'gk' ? '#0F172A' : cfg.primaryColor;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Goalkeeper gloves indicator
      if (p.role === 'gk') {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(p.radius * 0.72, -p.radius * 0.62, 4.5, 0, Math.PI * 2);
        ctx.arc(p.radius * 0.72, p.radius * 0.62, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Upright jersey number
      ctx.fillStyle = p.role === 'gk' ? '#FACC15' : cfg.numberColor;
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 0.5);

      ctx.restore();
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D) {
    const b = this.ball;

    // Power shot motion trail
    for (const tr of b.trail) {
      ctx.save();
      ctx.fillStyle = `rgba(254, 240, 138, ${tr.alpha * 0.45})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, b.radius * (0.45 + tr.alpha * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ground shadow separates dynamically with height z
    const scale = 1 + b.z * 0.008;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(
      b.x + 2 + b.z * 0.25,
      b.y + 4 + b.z * 0.35,
      b.radius * (0.95 - Math.min(0.3, b.z * 0.004)),
      b.radius * 0.7,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Ball body
    const drawY = b.y - b.z * 0.65;
    const drawR = b.radius * scale;
    ctx.save();
    ctx.translate(b.x, drawY);
    ctx.rotate(b.rotation);

    const ballGrad = ctx.createRadialGradient(-drawR * 0.3, -drawR * 0.3, 1.5, 0, 0, drawR);
    ballGrad.addColorStop(0, '#FFFFFF');
    ballGrad.addColorStop(0.75, '#E2E8F0');
    ballGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(0, 0, drawR, 0, Math.PI * 2);
    ctx.fill();

    // Classic dark pentagon panels
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const px = Math.cos(a) * drawR * 0.38;
      const py = Math.sin(a) * drawR * 0.38;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * drawR * 0.38, Math.sin(a) * drawR * 0.38);
      ctx.lineTo(Math.cos(a) * drawR * 0.92, Math.sin(a) * drawR * 0.92);
      ctx.stroke();
    }

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, drawR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, layer: 'back' | 'front') {
    for (const pt of this.particles) {
      const isConfetti = pt.shape === 'rect';
      if ((layer === 'back' && isConfetti) || (layer === 'front' && !isConfetti)) continue;
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'rect') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation || 0);
        ctx.fillRect(-pt.size / 2, -pt.size / 3, pt.size, pt.size * 0.66);
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
