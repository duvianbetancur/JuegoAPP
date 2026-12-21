import * as THREE from 'three';
import { Character3D, AnimState3D } from './Character3D';
import { Arena3D, StageId3D } from './Arena3D';
import { FighterDef3D, Form3D, Move3D, getFighterDef3D } from './Roster3D';

export interface InputState3D {
  moveX: number; // -1..1 (left/right on 2.5D FighterZ plane)
  crouch: boolean;
  charge: boolean;
  guard: boolean;
}

export interface TrainingOptions {
  autoHeal: boolean;
  infKi: boolean;
  freeTransform: boolean;
  dummyBehavior: 'idle' | 'guard' | 'jump' | 'ai';
}

export interface HudSnapshot3D {
  p1: FighterHudData;
  p2: FighterHudData;
  timer: number;
  fps: number;
  comboHits: number;
  comboDmg: number;
  announcer: string;
  cineActive: boolean;
  cineTag: string;
  cineTitle: string;
  cineQuote: string;
  cineColor: string;
  movesP1: { sp1: Move3D; sp2: Move3D; ult: Move3D };
  formsP1: Form3D[];
  p1FormIdx: number;
}

export interface FighterHudData {
  name: string;
  formShort: string;
  hp: number;
  maxHp: number;
  hpTrail: number;
  ki: number;
  kiTrail: number;
  stock: number;
  sparking: boolean;
}

interface ActiveBeam {
  group: THREE.Group;
  owner: FighterEntity25D;
  target: FighterEntity25D;
  dirX: number;
  dmg: number;
  life: number;
  maxLife: number;
  hitDone: boolean;
}

interface ActiveOrb {
  mesh: THREE.Mesh;
  owner: FighterEntity25D;
  target: FighterEntity25D;
  vx: number;
  vy: number;
  dmg: number;
  life: number;
  radius: number;
  homing: boolean;
}

interface ActiveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  growSpeed: number;
}

const STAGE_HALF_W = 24;
const GRAVITY = -34;

class FighterEntity25D {
  public readonly char3d: Character3D;
  public readonly def: FighterDef3D;
  public readonly isPlayer: boolean;
  public formIdx = 0;

  public x = 0;
  public y = 0;
  public vx = 0;
  public vy = 0;
  public facing: 1 | -1 = 1; // +1 = facing right, -1 = facing left
  public jumpsLeft = 2;

  public maxHp: number;
  public hp: number;
  public hpTrail: number;
  public ki = 50;
  public kiTrail = 50;
  public stock = 2;
  public stockProg = 0;
  public sparking = false;
  public sparkingTimer = 0;

  public state: AnimState3D = 'idle';
  public stateTimer = 0;
  public actionDur = 0;
  public hitApplied = false;
  public comboStep = 0;
  public comboResetTimer = 0;
  public activeMove: Move3D | null = null;
  public pendingTransformIdx = -1;

  constructor(def: FighterDef3D, isPlayer: boolean) {
    this.def = def;
    this.isPlayer = isPlayer;
    this.char3d = new Character3D(def);
    this.maxHp = def.hp;
    this.hp = def.hp;
    this.hpTrail = def.hp;
  }

  public get form(): Form3D {
    return this.def.forms[this.formIdx] || this.def.forms[0];
  }

  public get moves(): { sp1: Move3D; sp2: Move3D; ult: Move3D } {
    return this.form.moves || this.def.moves;
  }

  public canAct(): boolean {
    return (
      this.state === 'idle' ||
      this.state === 'walk' ||
      this.state === 'crouch' ||
      this.state === 'jump' ||
      this.state === 'charge' ||
      this.state === 'guard'
    );
  }
}

class SoundFX {
  private ctx: AudioContext | null = null;
  private ensure(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  public play(type: 'hit' | 'heavy' | 'beam' | 'vanish' | 'transform' | 'charge' | 'kiblast'): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'hit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'heavy') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.24);
      gain.gain.setValueAtTime(0.34, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (type === 'kiblast') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.12);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === 'beam') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.48);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.start(now);
      osc.stop(now + 0.48);
    } else if (type === 'vanish') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === 'transform') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.36);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.78);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      osc.start(now);
      osc.stop(now + 0.78);
    } else if (type === 'charge') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(220, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }
}

export class Combat3D {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private arena: Arena3D;
  private sfx = new SoundFX();

  private p1!: FighterEntity25D;
  private p2!: FighterEntity25D;
  private mode: 'combat' | 'training' = 'combat';
  private running = false;
  private matchOver = false;
  private timer = 99;

  private beams: ActiveBeam[] = [];
  private orbs: ActiveOrb[] = [];
  private rings: ActiveRing[] = [];

  // FighterZ 2.5D Camera + Hit-Stop!
  private camPos = new THREE.Vector3(0, 2.5, 13.5);
  private camLook = new THREE.Vector3(0, 1.8, 0);
  private shakeTimer = 0;
  private shakeAmp = 0;
  private hitStopTimer = 0;
  private dramaticZoomTimer = 0;
  private dramaticZoomTarget: FighterEntity25D | null = null;

  // FighterZ Dramatic Close-Up Cinematic (Transformations & Level 3 Ultimates!)
  private cineActive = false;
  private cineMode: 'transform' | 'super' = 'transform';
  private cineTimer = 0;
  private cineDur = 1.45;
  private cineFighter: FighterEntity25D | null = null;
  private cineTag = '';
  private cineTitle = '';
  private cineQuote = '';
  private cineColor = '#ffd600';
  private cineSwapped = false;

  private comboHits = 0;
  private comboDmg = 0;
  private comboTimer = 0;
  private announcer = '';
  private announcerTimer = 0;
  private aiTimer = 0.4;
  private chargeSfxTimer = 0;
  private hudTimer = 0;

  public trainingOpts: TrainingOptions = {
    autoHeal: true,
    infKi: false,
    freeTransform: false,
    dummyBehavior: 'idle'
  };

  private clockTime = 0;
  private lastFrame = performance.now();
  private fps = 60;
  private fpsAccum = 0;
  private fpsFrames = 0;

  public input: InputState3D = {
    moveX: 0,
    crouch: false,
    charge: false,
    guard: false
  };

  private onHudUpdate: (snap: HudSnapshot3D) => void;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snap: HudSnapshot3D) => void) {
    this.onHudUpdate = onHudUpdate;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.2, 300);
    this.arena = new Arena3D(this.scene);

    window.addEventListener('resize', () => this.onResize());

    this.startMatch('goku', 'vegeta', 'tournament_of_power', 'combat', false);
    this.loop(performance.now());
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  public startMatch(
    p1Id: string,
    p2Id: string,
    stage: StageId3D,
    mode: 'combat' | 'training',
    active = true
  ): void {
    if (this.p1) this.scene.remove(this.p1.char3d.root);
    if (this.p2) this.scene.remove(this.p2.char3d.root);
    this.clearVfx();

    this.arena.loadStage(stage);
    this.arena.setDramaticDarken(false);
    this.mode = mode;
    this.running = active;
    this.matchOver = false;
    this.timer = 99;
    this.cineActive = false;
    this.comboHits = 0;

    this.p1 = new FighterEntity25D(getFighterDef3D(p1Id), true);
    this.p2 = new FighterEntity25D(getFighterDef3D(p2Id), false);

    // Classic FighterZ Left vs Right starting positions!
    this.p1.x = -4.8;
    this.p1.y = 0;
    this.p1.facing = 1;

    this.p2.x = 4.8;
    this.p2.y = 0;
    this.p2.facing = -1;

    this.scene.add(this.p1.char3d.root);
    this.scene.add(this.p2.char3d.root);

    this.camPos.set(0, 2.5, 13.5);
    this.camLook.set(0, 1.8, 0);

    if (active) {
      this.showAnnouncer('¡FIGHT! • FIGHTERZ 2.5D', 1.25);
    }
    this.emitHud();
  }

  public setRunning(active: boolean): void {
    this.running = active;
  }

  public resetPositions(): void {
    this.p1.x = -4.8;
    this.p1.y = 0;
    this.p1.vx = 0;
    this.p1.vy = 0;
    this.p1.hp = this.p1.maxHp;
    this.p1.state = 'idle';

    this.p2.x = 4.8;
    this.p2.y = 0;
    this.p2.vx = 0;
    this.p2.vy = 0;
    this.p2.hp = this.p2.maxHp;
    this.p2.state = 'idle';

    this.comboHits = 0;
    this.comboDmg = 0;
    this.showAnnouncer('🔄 POSICIONES REINICIADAS', 0.8);
  }

  public transformRival(): void {
    if (!this.running || this.cineActive) return;
    const nextIdx = (this.p2.formIdx + 1) % this.p2.def.forms.length;
    this.p2.formIdx = nextIdx;
    this.p2.char3d.applyForm(this.p2.form);
    this.spawnImpactRing(this.p2.x, this.p2.y, this.p2.form.auraColor, 0.55, 18);
    this.sfx.play('transform');
    this.showAnnouncer(`⚡ RIVAL: ${this.p2.form.name.toUpperCase()}`, 0.95);
  }

  private clearVfx(): void {
    for (const b of this.beams) this.scene.remove(b.group);
    for (const o of this.orbs) {
      this.scene.remove(o.mesh);
    }
    for (const r of this.rings) this.scene.remove(r.mesh);
    this.beams = [];
    this.orbs = [];
    this.rings = [];
  }

  private showAnnouncer(text: string, dur = 1.2): void {
    this.announcer = text;
    this.announcerTimer = dur;
  }

  private spawnImpactRing(x: number, y: number, color: number, maxLife = 0.35, growSpeed = 12): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.72, 28),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    mesh.position.set(x, y + 1.15, 0.3);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: maxLife, maxLife, growSpeed });
  }

  // === PLAYER ACTIONS ===
  public triggerJump(): void {
    if (!this.running || this.matchOver || this.cineActive) return;
    if (!this.p1.canAct() || this.p1.jumpsLeft <= 0) return;
    this.p1.vy = 16.5;
    this.p1.jumpsLeft--;
    this.p1.state = 'jump';
    this.spawnImpactRing(this.p1.x, this.p1.y, 0x90caf9, 0.25, 6);
  }

  public triggerAction(
    act: 'light' | 'heavy' | 'kiblast' | 'sp1' | 'sp2' | 'ult' | 'dash' | 'vanish' | 'transform',
    formIndex?: number
  ): void {
    if (!this.running || this.matchOver || this.cineActive) return;
    this.performAction(this.p1, this.p2, act, formIndex);
  }

  private performAction(
    f: FighterEntity25D,
    opp: FighterEntity25D,
    act: 'light' | 'heavy' | 'kiblast' | 'sp1' | 'sp2' | 'ult' | 'dash' | 'vanish' | 'transform',
    targetFormIdx?: number
  ): void {
    if (act === 'vanish') {
      // Iconic FighterZ Vanish behind opponent + kick with wall bounce!
      if (f.ki < 14) {
        if (f.isPlayer) this.showAnnouncer('¡KI INSUFICIENTE! (MANTÉN E)', 0.8);
        return;
      }
      f.ki = Math.max(0, f.ki - 14);
      this.spawnImpactRing(f.x, f.y, 0x00e5ff, 0.3, 12);
      const behindDir = opp.x >= f.x ? 1 : -1;
      f.x = THREE.MathUtils.clamp(opp.x + behindDir * 2.1, -STAGE_HALF_W, STAGE_HALF_W);
      f.y = opp.y;
      f.vx = 0;
      f.vy = 0;
      f.facing = opp.x >= f.x ? 1 : -1;
      f.state = 'light3';
      f.stateTimer = 0;
      f.actionDur = 0.28;
      f.hitApplied = false;
      this.spawnImpactRing(f.x, f.y, 0x00e5ff, 0.32, 12);
      this.sfx.play('vanish');
      if (f.isPlayer) this.showAnnouncer('⚡ VANISH!', 0.7);
      return;
    }

    if (!f.canAct()) return;

    if (act === 'light') {
      f.comboStep = (f.comboStep % 4) + 1;
      f.comboResetTimer = 0.95;
      f.state = `light${f.comboStep}` as AnimState3D;
      f.stateTimer = 0;
      f.actionDur = f.comboStep === 4 ? 0.34 : 0.21;
      f.hitApplied = false;
      // Forward FighterZ auto-combo step
      f.vx = f.facing * 9.5;
      if (f.y > 0.2) f.vy = Math.max(f.vy, 4.5); // Stay aloft during Air Combos!
      return;
    }

    if (act === 'heavy') {
      // FighterZ 2H / Heavy Launcher!
      f.state = 'heavy';
      f.stateTimer = 0;
      f.actionDur = 0.38;
      f.hitApplied = false;
      f.vx = f.facing * 6;
      return;
    }

    if (act === 'kiblast') {
      if (f.ki < 4) return;
      f.ki = Math.max(0, f.ki - 4);
      f.state = 'kiblast';
      f.stateTimer = 0;
      f.actionDur = 0.2;
      this.fireOrb25D(f, opp, f.form.auraColor, 26, 0.4, false, 32 * f.form.atkMult);
      this.sfx.play('kiblast');
      return;
    }

    if (act === 'dash') {
      // Iconic FighterZ Homing Super Dash!
      if (f.ki < 6) return;
      f.ki = Math.max(0, f.ki - 6);
      f.state = 'superdash';
      f.stateTimer = 0;
      f.actionDur = 0.52;
      f.hitApplied = false;
      this.spawnImpactRing(f.x, f.y, f.form.auraColor, 0.35, 14);
      this.sfx.play('vanish');
      return;
    }

    if (act === 'sp1' || act === 'sp2' || act === 'ult') {
      const move = f.moves[act];
      const cost = f.sparking && act === 'ult' ? 0 : move.ki;
      if (f.ki < cost) {
        if (f.isPlayer) this.showAnnouncer(`¡NECESITAS ${cost} KI! (MANTÉN E)`, 0.9);
        return;
      }
      f.ki = Math.max(0, f.ki - cost);
      if (f.sparking && act === 'ult') {
        f.sparking = false;
        f.sparkingTimer = 0;
      }
      f.activeMove = move;
      f.hitApplied = false;
      f.stateTimer = 0;
      f.char3d.setHandOrbColor(move.color);

      if (act === 'ult') {
        // Trigger FighterZ Level 3 Super Flash Dramatic Close-Up!
        f.state = 'ultimate';
        f.actionDur = 1.05;
        this.cineActive = true;
        this.cineMode = 'super';
        this.cineTimer = 0;
        this.cineDur = 0.78;
        this.cineFighter = f;
        this.cineSwapped = false;
        this.cineTag = `💥 SÚPER NIVEL 3 • ${f.def.name}`;
        this.cineTitle = move.name.toUpperCase();
        this.cineQuote = move.shout;
        this.cineColor = '#' + move.color.toString(16).padStart(6, '0');
        this.arena.setDramaticDarken(true);
        this.spawnImpactRing(f.x, f.y, move.color, 0.55, 18);
        this.sfx.play('transform');
      } else if (move.type === 'beam' || move.type === 'orb') {
        f.state = 'beamCharge';
        f.actionDur = 0.42;
        if (f.isPlayer) this.showAnnouncer(move.shout, 0.95);
      } else {
        f.state = 'rush';
        f.actionDur = 0.58;
        if (f.isPlayer) this.showAnnouncer(move.shout, 0.95);
      }
      return;
    }

    if (act === 'transform') {
      const nextIdx =
        targetFormIdx !== undefined
          ? targetFormIdx
          : f.formIdx < f.def.forms.length - 1
            ? f.formIdx + 1
            : 0;
      if (nextIdx === f.formIdx || nextIdx < 0 || nextIdx >= f.def.forms.length) return;
      const targetForm = f.def.forms[nextIdx];
      const freeTf = this.mode === 'training' && this.trainingOpts.freeTransform && f.isPlayer;
      const kiCost = nextIdx > f.formIdx && !freeTf ? targetForm.kiCost : 0;
      if (f.ki < kiCost) {
        if (f.isPlayer) this.showAnnouncer(`¡NECESITAS ${kiCost} KI! (MANTÉN E)`, 0.95);
        return;
      }
      f.ki = Math.max(0, f.ki - kiCost);
      f.pendingTransformIdx = nextIdx;
      f.state = 'transform';
      f.stateTimer = 0;
      f.actionDur = 1.45;

      // FighterZ Dramatic Front-3/4 Transformation Close-Up!
      this.cineActive = true;
      this.cineMode = 'transform';
      this.cineTimer = 0;
      this.cineDur = 1.45;
      this.cineFighter = f;
      this.cineSwapped = false;
      this.cineTag = `⚡ TRANSFORMACIÓN • ${f.def.name}`;
      this.cineTitle = targetForm.name.toUpperCase();
      this.cineQuote = targetForm.quote;
      this.cineColor = '#' + targetForm.auraColor.toString(16).padStart(6, '0');
      this.arena.setDramaticDarken(true);
      this.spawnImpactRing(f.x, f.y, targetForm.auraColor, 0.65, 20);
      this.sfx.play('transform');
    }
  }

  private fireBeam25D(f: FighterEntity25D, opp: FighterEntity25D, move: Move3D): void {
    const len = 38;
    const radius = move.isUlt ? 1.55 : 0.68;

    const group = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.15, len, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: move.color,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.5, radius * 0.52, len, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    const originSphere = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.55, 16, 14),
      new THREE.MeshBasicMaterial({
        color: move.color,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    // Align horizontal along +X or -X
    outer.rotation.z = -Math.PI / 2;
    outer.position.x = (len * 0.5) * f.facing;
    core.rotation.z = -Math.PI / 2;
    core.position.x = (len * 0.5) * f.facing;

    group.add(outer, core, originSphere);
    group.position.set(f.x + f.facing * 1.1, f.y + 1.35, 0);
    this.scene.add(group);

    this.beams.push({
      group,
      owner: f,
      target: opp,
      dirX: f.facing,
      dmg: move.dmg * f.form.atkMult,
      life: move.isUlt ? 0.85 : 0.5,
      maxLife: move.isUlt ? 0.85 : 0.5,
      hitDone: false
    });
    this.sfx.play('beam');
    this.shakeTimer = move.isUlt ? 0.45 : 0.28;
    this.shakeAmp = move.isUlt ? 0.6 : 0.3;
  }

  private fireOrb25D(
    f: FighterEntity25D,
    opp: FighterEntity25D,
    color: number,
    speed: number,
    radius: number,
    homing: boolean,
    dmg: number
  ): void {
    const startX = f.x + f.facing * 1.1;
    const startY = f.y + (radius > 1.2 ? 3.2 : 1.35);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 18, 14),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending
      })
    );
    mesh.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.55, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      )
    );
    mesh.position.set(startX, startY, 0);
    this.scene.add(mesh);

    const dx = opp.x - startX;
    const dy = opp.y + 1.2 - startY;
    const len = Math.hypot(dx, dy) || 1;

    this.orbs.push({
      mesh,
      owner: f,
      target: opp,
      vx: homing ? (dx / len) * speed : f.facing * speed,
      vy: homing ? (dy / len) * speed : 0,
      dmg,
      life: 2.0,
      radius,
      homing
    });
  }

  private applyHit(
    attacker: FighterEntity25D,
    defender: FighterEntity25D,
    rawDmg: number,
    kbX: number,
    kbY: number,
    isHeavy = false
  ): void {
    const blocking = defender.state === 'guard';
    const dmg = Math.round(blocking ? rawDmg * 0.2 : rawDmg);
    defender.hp = Math.max(0, defender.hp - dmg);

    if (!blocking) {
      defender.state = isHeavy && kbY > 10 ? 'knockdown' : 'hit';
      defender.stateTimer = 0;
      defender.actionDur = isHeavy ? 0.55 : 0.28;
      const pushDir = defender.x >= attacker.x ? 1 : -1;
      defender.vx = pushDir * kbX;
      defender.vy = kbY;

      if (attacker.isPlayer) {
        this.comboHits++;
        this.comboDmg += dmg;
        this.comboTimer = 2.0;
      }

      // FighterZ signature Hit-Stop freeze frames!
      this.hitStopTimer = isHeavy ? 0.095 : 0.035;
      this.shakeTimer = isHeavy ? 0.28 : 0.1;
      this.shakeAmp = isHeavy ? 0.38 : 0.14;
      if (isHeavy) {
        this.dramaticZoomTimer = 0.25;
        this.dramaticZoomTarget = defender;
      }
      this.sfx.play(isHeavy ? 'heavy' : 'hit');
    } else {
      defender.vx = (defender.x >= attacker.x ? 1 : -1) * 5;
      this.sfx.play('hit');
    }

    this.spawnImpactRing(defender.x, defender.y, blocking ? 0x00e5ff : attacker.form.auraColor, 0.28, isHeavy ? 16 : 10);

    if (defender.hp <= 0) {
      if (this.mode === 'training') {
        defender.hp = defender.maxHp;
      } else {
        this.matchOver = true;
        this.hitStopTimer = 0.25;
        this.showAnnouncer(attacker.isPlayer ? '💥 ¡DESTRUCTIVE FINISH! • K.O.' : '💀 K.O. • DERROTA', 99);
      }
    }
  }

  private updateAI(dt: number): void {
    if (this.matchOver) return;
    if (this.mode === 'training') {
      const beh = this.trainingOpts.dummyBehavior;
      if (beh === 'idle') {
        if (this.p2.state === 'guard') this.p2.state = 'idle';
        return;
      }
      if (beh === 'guard') {
        if (this.p2.canAct()) this.p2.state = 'guard';
        return;
      }
      if (beh === 'jump') {
        if (this.p2.canAct() && this.p2.y <= 0.05) {
          this.p2.vy = 16.5;
          this.p2.state = 'jump';
        }
        return;
      }
      // If beh === 'ai', fall through to active AI!
    }
    this.aiTimer -= dt;
    if (this.aiTimer > 0) return;
    this.aiTimer = 0.24 + Math.random() * 0.32;

    const dist = Math.abs(this.p2.x - this.p1.x);
    if (!this.p2.canAct()) return;

    if (this.p2.formIdx < this.p2.def.forms.length - 1) {
      const next = this.p2.def.forms[this.p2.formIdx + 1];
      if (this.p2.ki >= next.kiCost && Math.random() < 0.2) {
        this.performAction(this.p2, this.p1, 'transform', this.p2.formIdx + 1);
        return;
      }
    }

    if (this.p2.ki < 30 && dist > 8 && Math.random() < 0.5) {
      this.p2.state = 'charge';
      return;
    }
    if (this.p2.state === 'charge') this.p2.state = 'idle';

    if (dist > 9) {
      const r = Math.random();
      if (r < 0.42) this.performAction(this.p2, this.p1, 'dash');
      else if (r < 0.72 && this.p2.ki >= 25) this.performAction(this.p2, this.p1, 'sp1');
      else this.performAction(this.p2, this.p1, 'kiblast');
    } else if (dist < 3.1) {
      const r = Math.random();
      if (r < 0.52) this.performAction(this.p2, this.p1, 'light');
      else if (r < 0.75) this.performAction(this.p2, this.p1, 'heavy');
      else if (r < 0.88 && this.p2.ki >= 30) this.performAction(this.p2, this.p1, 'sp2');
      else this.performAction(this.p2, this.p1, 'vanish');
    } else {
      this.p2.vx = this.p2.facing * 10.5;
      if (this.p2.ki >= 75 && Math.random() < 0.22) {
        this.performAction(this.p2, this.p1, 'ult');
      }
    }
  }

  private updateFighter(f: FighterEntity25D, opp: FighterEntity25D, dt: number): void {
    if (f.hpTrail > f.hp) f.hpTrail = Math.max(f.hp, f.hpTrail - f.maxHp * 0.45 * dt);
    else f.hpTrail = f.hp;

    if (f.kiTrail > f.ki) f.kiTrail = Math.max(f.ki, f.kiTrail - 45 * dt);
    else f.kiTrail = f.ki;

    if (f.stock < 5) {
      f.stockProg += dt * 0.12;
      if (f.stockProg >= 1) {
        f.stockProg = 0;
        f.stock++;
      }
    }

    if (f.sparking) {
      f.sparkingTimer -= dt;
      if (f.sparkingTimer <= 0) f.sparking = false;
    }

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboStep = 0;
    }

    // Face opponent on 2.5D FighterZ plane (left or right, angled slightly 3/4 toward camera!)
    if (f.canAct()) {
      f.facing = opp.x >= f.x ? 1 : -1;
    }
    const targetYaw = f.facing === 1 ? Math.PI * 0.42 : -Math.PI * 0.42;
    f.char3d.root.rotation.y = THREE.MathUtils.lerp(f.char3d.root.rotation.y, targetYaw, Math.min(1, dt * 18));

    // Player movement, crouch, guard, and MANUAL Ki Charge (E)
    if (f.isPlayer && this.running && !this.matchOver && !this.cineActive) {
      if (this.input.charge && f.canAct() && f.y <= 0.05) {
        f.state = 'charge';
        f.vx *= 0.8;
        f.ki = Math.min(100, f.ki + 38 * dt);
        this.chargeSfxTimer -= dt;
        if (this.chargeSfxTimer <= 0) {
          this.chargeSfxTimer = 0.16;
          this.sfx.play('charge');
        }
        if (f.ki >= 100 && !f.sparking) {
          f.sparking = true;
          f.sparkingTimer = 10;
          this.spawnImpactRing(f.x, f.y, 0xff3d00, 0.55, 22);
          this.sfx.play('transform');
          this.showAnnouncer('🔥 ¡SPARKING! BLAST', 1.1);
        }
      } else if (this.input.guard && f.canAct()) {
        f.state = 'guard';
        f.vx *= 0.82;
      } else if (f.canAct()) {
        const spd = 12.2 * f.form.spdMult;
        if (Math.abs(this.input.moveX) > 0.1) {
          f.vx = THREE.MathUtils.lerp(f.vx, this.input.moveX * spd, Math.min(1, dt * 16));
          f.state = f.y > 0.1 ? 'jump' : 'walk';
        } else {
          f.vx *= Math.pow(0.008, dt);
          if (f.y > 0.1) f.state = 'jump';
          else if (this.input.crouch) f.state = 'crouch';
          else f.state = 'idle';
        }
      }
    } else if (!f.isPlayer && f.state === 'charge') {
      f.ki = Math.min(100, f.ki + 28 * dt);
    }

    // Active attack states
    if (!f.canAct()) {
      f.stateTimer += dt;
      const p = f.actionDur > 0 ? f.stateTimer / f.actionDur : 1;

      if (f.state === 'superdash') {
        const dx = opp.x - f.x;
        const dy = opp.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.9) {
          const spd = 30 * f.form.spdMult;
          f.vx = (dx / dist) * spd;
          f.vy = (dy / dist) * spd;
        } else {
          if (!f.hitApplied) {
            f.hitApplied = true;
            this.applyHit(f, opp, 46 * f.form.atkMult, 7, 8, false);
          }
          f.state = f.y > 0.1 ? 'jump' : 'idle';
          f.vx *= 0.25;
          f.vy = Math.max(f.vy, 5);
        }
      } else if (f.state === 'rush') {
        const dx = opp.x - f.x;
        const dy = opp.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2.0) {
          f.vx = (dx / dist) * 28;
          f.vy = (dy / dist) * 24;
        } else if (!f.hitApplied && f.activeMove) {
          f.hitApplied = true;
          this.applyHit(f, opp, f.activeMove.dmg * f.form.atkMult, 16, 11, true);
        }
      } else if (f.state.startsWith('light') || f.state === 'heavy') {
        if (!f.hitApplied && p >= 0.38) {
          f.hitApplied = true;
          const dist = Math.hypot(opp.x - f.x, opp.y - f.y);
          if (dist < 3.1) {
            const isLauncher = f.state === 'heavy';
            const isFinisher = f.state === 'light4';
            const dmg = (isLauncher ? 72 : isFinisher ? 58 : 34) * f.form.atkMult;
            const kbX = isLauncher ? 7 : isFinisher ? 18 : 5;
            const kbY = isLauncher ? 17.5 : isFinisher ? 8 : f.y > 0.2 ? 6.5 : 1.5;
            this.applyHit(f, opp, dmg, kbX, kbY, isLauncher || isFinisher);
          }
        }
      } else if ((f.state === 'beamCharge' || f.state === 'ultimate') && f.stateTimer >= f.actionDur) {
        if (f.activeMove) {
          if (f.activeMove.type === 'beam') {
            this.fireBeam25D(f, opp, f.activeMove);
            f.state = 'beamFire';
            f.stateTimer = 0;
            f.actionDur = f.activeMove.isUlt ? 0.78 : 0.45;
            f.activeMove = null;
            return;
          } else if (f.activeMove.type === 'orb') {
            this.fireOrb25D(
              f,
              opp,
              f.activeMove.color,
              f.activeMove.isUlt ? 24 : 28,
              f.activeMove.isUlt ? 1.85 : 0.78,
              true,
              f.activeMove.dmg * f.form.atkMult
            );
            this.sfx.play('beam');
            f.state = 'beamFire';
            f.stateTimer = 0;
            f.actionDur = 0.38;
            f.activeMove = null;
            return;
          }
        }
      }

      if (f.stateTimer >= f.actionDur) {
        f.state = f.y > 0.1 ? 'jump' : 'idle';
        f.stateTimer = 0;
        f.activeMove = null;
      }
    }

    // 2.5D Physics + Gravity + Wall Bounce!
    const gravityScale = f.state === 'superdash' || f.state === 'beamFire' || f.state === 'beamCharge' || f.state === 'ultimate' ? 0 : 1;
    f.vy += GRAVITY * gravityScale * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.jumpsLeft = 2;
    }
    if (f.y > 14) {
      f.y = 14;
      f.vy = Math.min(0, f.vy);
    }

    // Stage Walls + FighterZ Wall Bounce on heavy knockback!
    if (f.x < -STAGE_HALF_W) {
      f.x = -STAGE_HALF_W;
      if (f.state === 'hit' || f.state === 'knockdown') {
        f.vx = Math.abs(f.vx) * 0.55;
        this.spawnImpactRing(f.x, f.y, 0xffffff, 0.3, 12);
      } else {
        f.vx = 0;
      }
    } else if (f.x > STAGE_HALF_W) {
      f.x = STAGE_HALF_W;
      if (f.state === 'hit' || f.state === 'knockdown') {
        f.vx = -Math.abs(f.vx) * 0.55;
        this.spawnImpactRing(f.x, f.y, 0xffffff, 0.3, 12);
      } else {
        f.vx = 0;
      }
    }

    // Prevent characters overlapping
    const sep = f.x - opp.x;
    if (Math.abs(sep) < 1.35 && Math.abs(f.y - opp.y) < 1.8) {
      const push = (1.35 - Math.abs(sep)) * 0.5 * (sep >= 0 ? 1 : -1);
      f.x = THREE.MathUtils.clamp(f.x + push, -STAGE_HALF_W, STAGE_HALF_W);
    }

    f.char3d.setBattleDamage(f.hp < f.maxHp * 0.5);
    f.char3d.root.position.set(f.x, f.y, 0);
    f.char3d.updateAnimation(
      f.state,
      f.stateTimer,
      f.actionDur,
      this.clockTime,
      dt,
      f.sparking,
      f.formIdx > 0
    );
  }

  private updateVfx(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      const ratio = Math.max(0, b.life / b.maxLife);
      b.group.scale.set(1, 0.55 + ratio * 0.7, 0.55 + ratio * 0.7);

      if (!b.hitDone && ratio < 0.85) {
        const dx = (b.target.x - b.group.position.x) * b.dirX;
        const dy = Math.abs(b.target.y + 1.2 - b.group.position.y);
        if (dx > 0 && dx < 36 && dy < 2.6) {
          b.hitDone = true;
          this.applyHit(b.owner, b.target, b.dmg, 20, 7, true);
        }
      }

      if (b.life <= 0) {
        this.scene.remove(b.group);
        this.beams.splice(i, 1);
      }
    }

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.life -= dt;
      if (o.homing) {
        const dx = o.target.x - o.mesh.position.x;
        const dy = o.target.y + 1.2 - o.mesh.position.y;
        const d = Math.hypot(dx, dy) || 1;
        const spd = Math.hypot(o.vx, o.vy) || 24;
        o.vx = THREE.MathUtils.lerp(o.vx, (dx / d) * spd, Math.min(1, dt * 3.5));
        o.vy = THREE.MathUtils.lerp(o.vy, (dy / d) * spd, Math.min(1, dt * 3.5));
      }
      o.mesh.position.x += o.vx * dt;
      o.mesh.position.y += o.vy * dt;

      const dist = Math.hypot(o.target.x - o.mesh.position.x, o.target.y + 1.2 - o.mesh.position.y);
      if (dist < o.radius + 1.15) {
        this.applyHit(o.owner, o.target, o.dmg, o.radius > 1 ? 20 : 7, o.radius > 1 ? 9 : 2, o.radius > 0.9);
        o.life = 0;
      }

      if (o.life <= 0 || Math.abs(o.mesh.position.x) > 40) {
        this.scene.remove(o.mesh);
        this.orbs.splice(i, 1);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const sc = 1 + (1 - r.life / r.maxLife) * r.growSpeed;
      r.mesh.scale.set(sc, sc, 1);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.life / r.maxLife);
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        this.rings.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    const k = Math.min(1, dt * 9);

    if (this.cineActive && this.cineFighter) {
      // Iconic Dragon Ball FighterZ Front-3/4 Dramatic Close-Up Camera!
      const p = this.cineTimer / this.cineDur;
      const side = this.cineFighter.facing;
      const targetPos = new THREE.Vector3(
        this.cineFighter.x + side * (2.4 - p * 0.5),
        this.cineFighter.y + 1.85,
        4.6 - Math.sin(p * Math.PI) * 0.8
      );
      const targetLook = new THREE.Vector3(
        this.cineFighter.x,
        this.cineFighter.y + 1.55,
        0
      );
      this.camPos.lerp(targetPos, Math.min(1, dt * 14));
      this.camLook.lerp(targetLook, Math.min(1, dt * 14));
    } else if (this.dramaticZoomTimer > 0 && this.dramaticZoomTarget) {
      // Quick FighterZ Heavy Launcher zoom-in!
      this.dramaticZoomTimer -= dt;
      const t = this.dramaticZoomTarget;
      this.camPos.lerp(new THREE.Vector3(t.x, t.y + 2.1, 8.2), Math.min(1, dt * 16));
      this.camLook.lerp(new THREE.Vector3(t.x, t.y + 1.5, 0), Math.min(1, dt * 16));
    } else {
      // Classic Dragon Ball FighterZ 2.5D Side-View Camera!
      const midX = (this.p1.x + this.p2.x) * 0.5;
      const midY = (this.p1.y + this.p2.y) * 0.5;
      const spreadX = Math.abs(this.p1.x - this.p2.x);
      const spreadY = Math.abs(this.p1.y - this.p2.y);
      const zoomZ = THREE.MathUtils.clamp(9.8 + spreadX * 0.58 + spreadY * 0.45, 10.5, 19.5);

      const desiredPos = new THREE.Vector3(midX, 2.3 + midY * 0.65, zoomZ);
      const desiredLook = new THREE.Vector3(midX, 1.65 + midY * 0.72, 0);

      this.camPos.lerp(desiredPos, k);
      this.camLook.lerp(desiredLook, k);
    }

    const finalCam = this.camPos.clone();
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      finalCam.x += (Math.random() - 0.5) * this.shakeAmp;
      finalCam.y += (Math.random() - 0.5) * this.shakeAmp;
    }

    this.camera.position.copy(finalCam);
    this.camera.lookAt(this.camLook);
  }

  private emitHud(): void {
    const toHud = (f: FighterEntity25D): FighterHudData => ({
      name: f.def.name,
      formShort: f.form.short,
      hp: Math.ceil(f.hp),
      maxHp: f.maxHp,
      hpTrail: f.hpTrail,
      ki: Math.round(f.ki),
      kiTrail: f.kiTrail,
      stock: f.stock,
      sparking: f.sparking
    });

    this.onHudUpdate({
      p1: toHud(this.p1),
      p2: toHud(this.p2),
      timer: Math.ceil(this.timer),
      fps: this.fps,
      comboHits: this.comboHits,
      comboDmg: this.comboDmg,
      announcer: this.announcerTimer > 0 ? this.announcer : '',
      cineActive: this.cineActive,
      cineTag: this.cineTag,
      cineTitle: this.cineTitle,
      cineQuote: this.cineQuote,
      cineColor: this.cineColor,
      movesP1: this.p1.moves,
      formsP1: this.p1.def.forms,
      p1FormIdx: this.p1.formIdx
    });
  }

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.clockTime += dt;

    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.4) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.announcerTimer > 0) this.announcerTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboHits = 0;
        this.comboDmg = 0;
      }
    }

    // Training Mode optional auto-heal & infinite Ki
    if (this.mode === 'training' && this.running && !this.cineActive) {
      if (this.trainingOpts.autoHeal && this.comboTimer <= 0) {
        if (this.p1.hp < this.p1.maxHp) this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 260 * dt);
        if (this.p2.hp < this.p2.maxHp) this.p2.hp = Math.min(this.p2.maxHp, this.p2.hp + 260 * dt);
      }
      if (this.trainingOpts.infKi) {
        this.p1.ki = 100;
      }
    }

    // FighterZ Hit-Stop Freeze Frames!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.cineActive && this.cineFighter) {
      this.cineTimer += dt;
      if (this.cineMode === 'transform') {
        if (!this.cineSwapped && this.cineTimer >= this.cineDur * 0.48) {
          this.cineSwapped = true;
          this.cineFighter.formIdx = this.cineFighter.pendingTransformIdx;
          this.cineFighter.char3d.applyForm(this.cineFighter.form);
          this.spawnImpactRing(this.cineFighter.x, this.cineFighter.y, this.cineFighter.form.auraColor, 0.65, 24);
          this.shakeTimer = 0.4;
          this.shakeAmp = 0.45;
        }
        this.cineFighter.char3d.updateAnimation('transform', this.cineTimer, this.cineDur, this.clockTime, dt, true, true);
      } else {
        // Level 3 Super Flash pose!
        this.cineFighter.char3d.updateAnimation('ultimate', this.cineTimer * 0.5, this.cineDur, this.clockTime, dt, true, true);
      }

      if (this.cineTimer >= this.cineDur) {
        this.cineActive = false;
        this.arena.setDramaticDarken(false);
        if (this.cineMode === 'transform') {
          this.cineFighter.state = 'idle';
        } else if (this.cineFighter.activeMove) {
          // Immediately fire the Level 3 Ultimate after the Dramatic Flash!
          const opp = this.cineFighter.isPlayer ? this.p2 : this.p1;
          const mv = this.cineFighter.activeMove;
          if (mv.type === 'beam') {
            this.fireBeam25D(this.cineFighter, opp, mv);
          } else {
            this.fireOrb25D(this.cineFighter, opp, mv.color, 25, 1.9, true, mv.dmg * this.cineFighter.form.atkMult);
            this.sfx.play('beam');
          }
          this.cineFighter.state = 'beamFire';
          this.cineFighter.stateTimer = 0;
          this.cineFighter.actionDur = 0.72;
          this.cineFighter.activeMove = null;
        }
        this.cineFighter = null;
      }
    } else if (this.running && !this.matchOver) {
      if (this.mode === 'combat') {
        this.timer = Math.max(0, this.timer - dt);
        if (this.timer <= 0) {
          this.matchOver = true;
          this.showAnnouncer(this.p1.hp >= this.p2.hp ? '🏆 ¡TIEMPO • VICTORIA!' : '⏱️ TIEMPO • DERROTA', 99);
        }
      }
      this.updateAI(dt);
      this.updateFighter(this.p1, this.p2, dt);
      this.updateFighter(this.p2, this.p1, dt);
    } else {
      // Live FighterZ 2.5D versus showcase behind menu!
      this.p1.char3d.root.position.set(this.p1.x, 0, 0);
      this.p2.char3d.root.position.set(this.p2.x, 0, 0);
      this.p1.char3d.root.rotation.y = Math.PI * 0.42;
      this.p2.char3d.root.rotation.y = -Math.PI * 0.42;
      this.p1.char3d.updateAnimation('idle', 0, 0, this.clockTime, dt, false, this.p1.formIdx > 0);
      this.p2.char3d.updateAnimation('idle', 0, 0, this.clockTime, dt, false, this.p2.formIdx > 0);
    }

    this.updateVfx(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    // Throttle DOM HUD updates to ~20 Hz to prevent browser layout stutter!
    this.hudTimer += dt;
    if (this.hudTimer >= 0.05) {
      this.hudTimer = 0;
      this.emitHud();
    }
  };
}
