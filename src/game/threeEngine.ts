import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  TeamConfig,
  TeamSide,
  GameMode,
  Difficulty,
  MatchSnapshot,
  MatchRecord,
  GoalEvent,
  SetPieceType,
} from '../types/game';
import { soundEngine } from '../utils/sound';

export interface ThreeEngineCallbacks {
  onSnapshot: (snapshot: MatchSnapshot) => void;
  onMatchEnd: (record: MatchRecord) => void;
  onSetPiece: (type: SetPieceType, team: TeamSide) => void;
}

export class ThreeEngine {
  private container: HTMLDivElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private callbacks: ThreeEngineCallbacks;

  private homeTeam: TeamConfig;
  private awayTeam: TeamConfig;
  private mode: GameMode = 'vs_ai';
  private difficulty: Difficulty = 'medium';
  private durationSeconds = 120;
  private teamSize: 1 | 2 | 3 = 3;

  private gameState: 'TITLE_MENU' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'HALF_TIME' | 'GAME_OVER' = 'TITLE_MENU';
  private period: 'FIRST_HALF' | 'SECOND_HALF' | 'EXTRA_TIME' | 'FULL_TIME' = 'FIRST_HALF';
  private elapsedSeconds = 0;
  private homeScore = 0;
  private awayScore = 0;
  private goals: GoalEvent[] = [];
  private lastGoal: GoalEvent | null = null;
  private setPiece: SetPieceType = 'none';
  private setPieceTeam: TeamSide = 'home';

  private ballMesh!: THREE.Mesh;
  private ballPos = new THREE.Vector3(0, 0.25, 0);
  private ballVel = new THREE.Vector3(0, 0, 0);

  private players: Array<{
    mesh: THREE.Group;
    id: string;
    team: TeamSide;
    role: 'gk' | 'def' | 'fwd';
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    isControlled: boolean;
  }> = [];

  private touchInput = { dx: 0, dy: 0, shoot: false, sprint: false };
  private keys = new Set<string>();
  private frameId: number | null = null;
  private clock = new THREE.Clock();
  private isSoftwareGl = false;

  constructor(container: HTMLDivElement, home: TeamConfig, away: TeamConfig, callbacks: ThreeEngineCallbacks) {
    this.container = container;
    this.homeTeam = home;
    this.awayTeam = away;
    this.callbacks = callbacks;

    this.initThree();
    this.initScene();
    this.startLoop();
  }

  private initThree() {
    const canvasTest = document.createElement('canvas');
    const gl = canvasTest.getContext('webgl2');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } else {
      this.isSoftwareGl = true;
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.container.clientWidth || 1040, this.container.clientHeight || 640);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c171e);
    this.scene.fog = new THREE.FogExp2(0x0c171e, 0.012);

    this.camera = new THREE.PerspectiveCamera(
      55,
      (this.container.clientWidth || 1040) / (this.container.clientHeight || 640),
      0.1,
      1000
    );
    this.camera.position.set(0, 18, 22);

    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      // fallback
    }

    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private initScene() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xb1e1ff, 0x1a4314, 0.75);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfff5e6, 1.3);
    dirLight.position.set(20, 35, 15);
    dirLight.castShadow = !this.isSoftwareGl;
    this.scene.add(dirLight);

    // Pitch
    const pitchGeo = new THREE.PlaneGeometry(60, 40);
    const pitchMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.85,
      metalness: 0.05,
    });
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    this.scene.add(pitch);

    // Lines
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const centerCircle = new THREE.Mesh(new THREE.RingGeometry(4.8, 5, 32), lineMat);
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.set(0, 0.02, 0);
    this.scene.add(centerCircle);

    const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.01, 40), lineMat);
    centerLine.position.set(0, 0.02, 0);
    this.scene.add(centerLine);

    this.createGoal(-30, 'home');
    this.createGoal(30, 'away');

    // Ball
    const ballGeo = new THREE.SphereGeometry(0.5, 32, 32);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.1,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.spawnPlayers();
  }

  private createGoal(x: number, side: TeamSide) {
    const goalGroup = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.8 });
    const postGeo = new THREE.CylinderGeometry(0.12, 0.12, 4.2);

    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(0, 2.1, -4.5);
    goalGroup.add(leftPost);

    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(0, 2.1, 4.5);
    goalGroup.add(rightPost);

    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9), postMat);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, 4.2, 0);
    goalGroup.add(cross);

    goalGroup.position.set(x, 0, 0);
    if (side === 'away') goalGroup.rotation.y = Math.PI;
    this.scene.add(goalGroup);
  }

  private spawnPlayers() {
    this.players.forEach((p) => this.scene.remove(p.mesh));
    this.players = [];

    // Home team
    this.addPlayer('h-fwd', 'home', 'fwd', new THREE.Vector3(-4, 0, 0), true, true);
    if (this.teamSize >= 2) this.addPlayer('h-def', 'home', 'def', new THREE.Vector3(-14, 0, 8), true);
    if (this.teamSize >= 3) this.addPlayer('h-gk', 'home', 'gk', new THREE.Vector3(-26, 0, 0), true);

    // Away team
    this.addPlayer('a-fwd', 'away', 'fwd', new THREE.Vector3(4, 0, 0), false);
    if (this.teamSize >= 2) this.addPlayer('a-def', 'away', 'def', new THREE.Vector3(14, 0, -8), false);
    if (this.teamSize >= 3) this.addPlayer('a-gk', 'away', 'gk', new THREE.Vector3(26, 0, 0), false);
  }

  private addPlayer(
    id: string,
    team: TeamSide,
    role: 'gk' | 'def' | 'fwd',
    pos: THREE.Vector3,
    isHome: boolean,
    isControlled = false
  ) {
    const group = new THREE.Group();
    const teamCfg = team === 'home' ? this.homeTeam : this.awayTeam;

    const torsoGeo = new THREE.CylinderGeometry(0.4, 0.3, 1.2, 16);
    const torsoMat = new THREE.MeshStandardMaterial({
      color: teamCfg.primaryColor,
      roughness: 0.5,
    });
    const torso = new THREE.Mesh(torsoGeo, torsoMat);
    torso.position.y = 1.2;
    torso.castShadow = true;
    group.add(torso);

    const headGeo = new THREE.SphereGeometry(0.28, 16, 16);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xdcbadc, roughness: 0.6 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 2.05;
    head.castShadow = true;
    group.add(head);

    group.position.copy(pos);
    this.scene.add(group);

    this.players.push({
      mesh: group,
      id,
      team,
      role,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      isControlled,
    });
  }

  public setTeams(home: TeamConfig, away: TeamConfig) {
    this.homeTeam = home;
    this.awayTeam = away;
    this.spawnPlayers();
  }

  public setOptions(opts: {
    mode?: GameMode;
    difficulty?: Difficulty;
    durationSeconds?: number;
    teamSize?: 1 | 2 | 3;
  }) {
    if (opts.mode !== undefined) this.mode = opts.mode;
    if (opts.difficulty !== undefined) this.difficulty = opts.difficulty;
    if (opts.durationSeconds !== undefined) this.durationSeconds = opts.durationSeconds;
    if (opts.teamSize !== undefined && opts.teamSize !== this.teamSize) {
      this.teamSize = opts.teamSize;
      this.spawnPlayers();
    }
  }

  public setTouchInput(dx: number, dy: number, shoot: boolean, sprint: boolean) {
    this.touchInput = { dx, dy, shoot, sprint };
  }

  public startNewMatch() {
    this.homeScore = 0;
    this.awayScore = 0;
    this.elapsedSeconds = 0;
    this.gameState = 'PLAYING';
    this.setPiece = 'none';
    this.ballPos.set(0, 0.25, 0);
    this.ballVel.set(0, 0, 0);
    soundEngine.unlock();
    soundEngine.playWhistle('single');
    this.emitSnapshot();
  }

  public togglePause() {
    if (this.gameState === 'PLAYING') this.gameState = 'PAUSED';
    else if (this.gameState === 'PAUSED') this.gameState = 'PLAYING';
    this.emitSnapshot();
  }

  public returnToTitle() {
    this.gameState = 'TITLE_MENU';
    this.emitSnapshot();
  }

  private emitSnapshot() {
    const controlled = this.players.find((p) => p.isControlled);
    this.callbacks.onSnapshot({
      gameState: this.gameState,
      period: this.period,
      elapsedSeconds: this.elapsedSeconds,
      durationSeconds: this.durationSeconds,
      stoppageActive: false,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      goals: this.goals,
      stats: {
        home: { shots: 5, shotsOnTarget: 3, saves: 2, possessionSeconds: 45, passes: 12, postHits: 1 },
        away: { shots: 4, shotsOnTarget: 2, saves: 3, possessionSeconds: 40, passes: 10, postHits: 0 },
      },
      lastGoal: this.lastGoal,
      countdownValue: 3,
      winner: this.gameState === 'GAME_OVER' ? (this.homeScore > this.awayScore ? 'home' : 'away') : null,
      p1Stamina: controlled ? 100 : 85,
      p2Stamina: 90,
      latestCommentary: null,
    });
  }

  private startLoop() {
    const tick = () => {
      const dt = Math.min(this.clock.getDelta(), 0.04);
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private update(dt: number) {
    if (this.gameState !== 'PLAYING') return;

    this.elapsedSeconds += dt;
    if (this.elapsedSeconds >= this.durationSeconds) {
      this.gameState = 'GAME_OVER';
      soundEngine.playWhistle('fulltime');
      this.emitSnapshot();
      return;
    }

    // Ball physics
    this.ballPos.addScaledVector(this.ballVel, dt);
    this.ballVel.multiplyScalar(Math.pow(0.5, dt));
    this.ballMesh.position.copy(this.ballPos);

    // Out of bounds detection (Throw-ins & Corner kicks)
    if (Math.abs(this.ballPos.z) > 19) {
      const side: TeamSide = this.ballPos.x < 0 ? 'away' : 'home';
      this.setPiece = 'throw_in';
      this.setPieceTeam = side;
      this.callbacks.onSetPiece('throw_in', side);
      this.ballVel.set(0, 0, 0);
      this.ballPos.z = Math.sign(this.ballPos.z) * 18.5;
    } else if (Math.abs(this.ballPos.x) > 29) {
      const team: TeamSide = this.ballPos.x > 0 ? 'home' : 'away';
      this.setPiece = 'corner_kick';
      this.setPieceTeam = team;
      this.callbacks.onSetPiece('corner_kick', team);
      this.ballVel.set(0, 0, 0);
      this.ballPos.x = Math.sign(this.ballPos.x) * 28.5;
      this.ballPos.z = Math.sign(this.ballPos.z || 1) * 18;
    }

    // Players control & ball sticking
    for (const p of this.players) {
      if (p.isControlled) {
        let dx = this.touchInput.dx;
        let dz = this.touchInput.dy;

        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dz -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dz += 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

        const moveDir = new THREE.Vector3(dx, 0, dz).normalize();
        const sprint = this.touchInput.sprint || this.keys.has('ShiftLeft');
        const speed = sprint ? 14 : 9.5;

        if (moveDir.lengthSq() > 0) {
          p.pos.addScaledVector(moveDir, speed * dt);
          p.mesh.position.copy(p.pos);
          p.mesh.lookAt(p.pos.clone().add(moveDir));
        }

        // Ball sticking / Dribble lock
        const distToBall = p.pos.distanceTo(this.ballPos);
        if (distToBall < 1.4) {
          const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(p.mesh.quaternion);
          this.ballPos.copy(p.pos).addScaledVector(forward, 0.8);
          this.ballPos.y = 0.25;

          if (this.touchInput.shoot || this.keys.has('Space')) {
            soundEngine.playKick(0.95);
            this.ballVel.copy(forward).multiplyScalar(30).add(new THREE.Vector3(0, 3.5, 0));
          }
        }
      } else {
        // AI tracking ball
        const dir = this.ballPos.clone().sub(p.pos).normalize();
        p.pos.addScaledVector(dir, 7 * dt);
        p.mesh.position.copy(p.pos);
      }
    }

    // Third-person chase camera
    const controlled = this.players.find((p) => p.isControlled);
    if (controlled) {
      const targetCamPos = new THREE.Vector3(
        controlled.pos.x - 2,
        controlled.pos.y + 10,
        controlled.pos.z + 14
      );
      this.camera.position.lerp(targetCamPos, 0.1);
      this.camera.lookAt(controlled.pos);
    }
  }

  private onWindowResize = () => {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  public destroy() {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.dispose();
  }
}
