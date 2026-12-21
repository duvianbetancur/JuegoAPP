import { FighterDef3D, Form3D, Move3D, getFighterDef3D } from './Roster3D';
import { SpriteEngine2D } from './SpriteEngine2D';
import { GlbStage3D } from './GlbStage3D';
import { computePose, drawSlicedAnimeRig, drawAnimeVectorRig, PoseParams } from './Puppet2D';

export type StageId3D = 'tournament_of_power' | 'namek' | 'wasteland' | 'time_chamber';

export type AnimState2D =
  | 'idle'
  | 'walk'
  | 'crouch'
  | 'jump'
  | 'superdash'
  | 'charge'
  | 'light1'
  | 'light2'
  | 'light3'
  | 'light4'
  | 'heavy'
  | 'kiblast'
  | 'beamCharge'
  | 'beamFire'
  | 'rush'
  | 'ultimate'
  | 'transform'
  | 'guard'
  | 'hit'
  | 'knockdown';

export interface InputState3D {
  moveX: number;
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

interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  color: string;
  alpha: number;
  def: FighterDef3D;
  form: Form3D;
  pose: PoseParams;
}

interface Beam2D {
  x: number;
  y: number;
  dirX: number;
  color: string;
  radius: number;
  owner: Fighter2D;
  target: Fighter2D;
  dmg: number;
  life: number;
  maxLife: number;
  hitDone: boolean;
}

interface Orb2D {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
  owner: Fighter2D;
  target: Fighter2D;
  dmg: number;
  life: number;
  homing: boolean;
}

interface HitSpark {
  x: number;
  y: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

const WORLD_HALF_W = 860;
const GRAVITY = -1950;

function hexStr(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

class Fighter2D {
  public readonly def: FighterDef3D;
  public readonly isPlayer: boolean;
  public formIdx = 0;

  public x = 0;
  public y = 0;
  public vx = 0;
  public vy = 0;
  public facing: 1 | -1 = 1;
  public jumpsLeft = 2;
  public airDashesLeft = 1;
  public dashTimer = 0;
  public dashDir: 1 | -1 = 1;
  public bufferedAction: {
    act: 'light' | 'heavy' | 'kiblast' | 'sp1' | 'sp2' | 'ult' | 'dash' | 'vanish' | 'transform';
    formIdx?: number;
    ttl: number;
  } | null = null;

  public maxHp: number;
  public hp: number;
  public hpTrail: number;
  public ki = 50;
  public kiTrail = 50;
  public stock = 2;
  public stockProg = 0;
  public sparking = false;
  public sparkingTimer = 0;

  public state: AnimState2D = 'idle';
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

  public canCancelInto(act: string): boolean {
    if (this.canAct()) return true;
    const p = this.actionDur > 0 ? this.stateTimer / this.actionDur : 0;
    const ready = this.hitApplied || p >= 0.42;
    if (!ready) return false;
    if (this.state === 'light1' || this.state === 'light2' || this.state === 'light3') {
      return act === 'light' || act === 'heavy' || act === 'kiblast' || act === 'sp1' || act === 'sp2' || act === 'ult' || act === 'vanish';
    }
    if (this.state === 'light4') {
      return act === 'sp1' || act === 'sp2' || act === 'ult' || act === 'vanish';
    }
    if (this.state === 'heavy') {
      return act === 'dash' || act === 'sp1' || act === 'sp2' || act === 'ult' || act === 'vanish';
    }
    if (this.state === 'kiblast') {
      return act === 'dash' || act === 'sp1' || act === 'sp2' || act === 'ult' || act === 'vanish';
    }
    if (this.state === 'superdash' && this.hitApplied) {
      return act === 'light' || act === 'heavy' || act === 'kiblast' || act === 'sp1' || act === 'vanish';
    }
    return false;
  }
}

class SoundFX2D {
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
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now); osc.stop(now + 0.08);
    } else if (type === 'heavy') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.24);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now); osc.stop(now + 0.24);
    } else if (type === 'kiblast') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(700, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.11);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now); osc.stop(now + 0.11);
    } else if (type === 'beam') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.46);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      osc.start(now); osc.stop(now + 0.46);
    } else if (type === 'vanish') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.13);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now); osc.stop(now + 0.13);
    } else if (type === 'transform') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.35);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.78);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      osc.start(now); osc.stop(now + 0.78);
    } else if (type === 'charge') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(220, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now); osc.stop(now + 0.14);
    }
  }
}

export class Engine2D {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites = new SpriteEngine2D();
  private stage3D!: GlbStage3D;
  private sfx = new SoundFX2D();

  private p1!: Fighter2D;
  private p2!: Fighter2D;
  private stage: StageId3D = 'tournament_of_power';
  private mode: 'combat' | 'training' = 'combat';
  private running = false;
  private matchOver = false;
  private timer = 99;

  private beams: Beam2D[] = [];
  private orbs: Orb2D[] = [];
  private sparks: HitSpark[] = [];
  private particles: Particle[] = [];
  private ghosts: Afterimage[] = [];

  // Dynamic 2D FighterZ Camera
  private camX = 0;
  private camY = 120;
  private camZoom = 1.0;
  private shakeTimer = 0;
  private shakeAmp = 0;
  private hitStopTimer = 0;

  // Dramatic Cut-In Cinematic (Transformations & Level 3 Ultimates!)
  private cineActive = false;
  private cineMode: 'transform' | 'super' = 'transform';
  private cineTimer = 0;
  private cineDur = 1.35;
  private cineFighter: Fighter2D | null = null;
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

  public trainingOpts: TrainingOptions = {
    autoHeal: true,
    infKi: false,
    freeTransform: false,
    dummyBehavior: 'idle'
  };

  private onHudUpdate: (snap: HudSnapshot3D) => void;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snap: HudSnapshot3D) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.stage3D = new GlbStage3D(canvas);
    this.onHudUpdate = onHudUpdate;

    this.onResize();
    window.addEventListener('resize', () => this.onResize());

    this.startMatch('goku', 'vegeta', 'tournament_of_power', 'combat', false);
    this.loop(performance.now());
  }

  private onResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(window.innerWidth * dpr);
    this.canvas.height = Math.round(window.innerHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.stage3D) this.stage3D.resize();
  }

  public startMatch(
    p1Id: string,
    p2Id: string,
    stage: StageId3D,
    mode: 'combat' | 'training',
    active = true
  ): void {
    this.stage = stage;
    this.mode = mode;
    this.running = active;
    this.matchOver = false;
    this.timer = 99;
    this.cineActive = false;
    this.comboHits = 0;
    this.comboDmg = 0;
    this.beams = [];
    this.orbs = [];
    this.sparks = [];
    this.particles = [];
    this.ghosts = [];

    this.p1 = new Fighter2D(getFighterDef3D(p1Id), true);
    this.p2 = new Fighter2D(getFighterDef3D(p2Id), false);
    this.p1.x = -230;
    this.p1.y = 0;
    this.p1.facing = 1;
    this.p2.x = 230;
    this.p2.y = 0;
    this.p2.facing = -1;

    if (active) this.showAnnouncer('¡FIGHT! • FIGHTERZ 2D HD', 1.2);
    this.emitHud();
  }

  public setRunning(active: boolean): void {
    this.running = active;
  }

  public setForms(f1Idx: number, f2Idx: number): void {
    if (f1Idx >= 0 && f1Idx < this.p1.def.forms.length) this.p1.formIdx = f1Idx;
    if (f2Idx >= 0 && f2Idx < this.p2.def.forms.length) this.p2.formIdx = f2Idx;
    this.emitHud();
  }

  public resetPositions(): void {
    this.p1.x = -230; this.p1.y = 0; this.p1.vx = 0; this.p1.vy = 0;
    this.p1.hp = this.p1.maxHp; this.p1.state = 'idle';
    this.p2.x = 230; this.p2.y = 0; this.p2.vx = 0; this.p2.vy = 0;
    this.p2.hp = this.p2.maxHp; this.p2.state = 'idle';
    this.comboHits = 0;
    this.comboDmg = 0;
    this.showAnnouncer('🔄 POSICIONES REINICIADAS', 0.8);
  }

  public transformRival(): void {
    if (!this.running || this.cineActive) return;
    this.p2.formIdx = (this.p2.formIdx + 1) % this.p2.def.forms.length;
    this.spawnBurst(this.p2.x, this.p2.y + 110, hexStr(this.p2.form.auraColor), 22);
    this.sfx.play('transform');
    this.showAnnouncer(`⚡ RIVAL: ${this.p2.form.name.toUpperCase()}`, 0.95);
  }

  private showAnnouncer(text: string, dur = 1.2): void {
    this.announcer = text;
    this.announcerTimer = dur;
  }

  private spawnBurst(x: number, y: number, color: string, count = 12): void {
    this.sparks.push({ x, y, color, size: 75, life: 0.22, maxLife: 0.22 });
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 440;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i % 3 === 0 ? '#ffffff' : color,
        size: 3 + Math.random() * 5,
        life: 0.28 + Math.random() * 0.25,
        maxLife: 0.52
      });
    }
  }

  public triggerJump(): void {
    if (!this.running || this.matchOver || this.cineActive) return;
    const f = this.p1;
    // Air Tech / Recovery out of late hitstun!
    if (f.state === 'hit' && f.y > 15 && f.actionDur > 0 && f.stateTimer >= f.actionDur * 0.65) {
      f.state = 'jump';
      f.stateTimer = 0;
      f.vy = 460;
      f.vx = this.input.moveX * 360;
      this.spawnBurst(f.x, f.y + 90, '#ffffff', 10);
      return;
    }
    if (!f.canAct() || f.jumpsLeft <= 0) return;
    f.vy = 880;
    f.dashTimer = 0;
    f.jumpsLeft--;
    f.state = 'jump';
    this.spawnBurst(f.x, f.y + 10, '#80e5ff', 6);
  }

  public triggerStepDash(dir: 1 | -1): void {
    if (!this.running || this.matchOver || this.cineActive) return;
    const f = this.p1;
    if (!f.canAct()) return;
    if (f.y > 6) {
      if (f.airDashesLeft <= 0) return;
      f.airDashesLeft--;
      f.dashTimer = 0.20;
      f.dashDir = dir;
      f.vx = dir * 1260 * f.form.spdMult;
      f.vy = 70;
      f.state = 'jump';
    } else {
      f.dashTimer = 0.22;
      f.dashDir = dir;
      f.vx = dir * 1180 * f.form.spdMult;
      f.state = 'walk';
    }
    this.spawnBurst(f.x, f.y + 85, hexStr(f.form.auraColor), 8);
    this.sfx.play('vanish');
  }

  public triggerAction(
    act: 'light' | 'heavy' | 'kiblast' | 'sp1' | 'sp2' | 'ult' | 'dash' | 'vanish' | 'transform',
    formIndex?: number
  ): void {
    if (!this.running || this.matchOver || this.cineActive) return;
    // Air Tech on light attack in late hitstun
    if (act === 'light' && this.p1.state === 'hit' && this.p1.y > 15 && this.p1.actionDur > 0 && this.p1.stateTimer >= this.p1.actionDur * 0.65) {
      this.triggerJump();
      return;
    }
    if (!this.p1.canCancelInto(act)) {
      this.p1.bufferedAction = { act, formIdx: formIndex, ttl: 0.16 };
      return;
    }
    this.performAction(this.p1, this.p2, act, formIndex);
  }

  private performAction(
    f: Fighter2D,
    opp: Fighter2D,
    act: 'light' | 'heavy' | 'kiblast' | 'sp1' | 'sp2' | 'ult' | 'dash' | 'vanish' | 'transform',
    targetFormIdx?: number
  ): void {
    if (act === 'vanish') {
      if (f.ki < 14) {
        if (f.isPlayer) this.showAnnouncer('¡KI INSUFICIENTE! (MANTÉN E)', 0.8);
        return;
      }
      f.ki = Math.max(0, f.ki - 14);
      this.ghosts.push({
        x: f.x, y: f.y, facing: f.facing, color: '#00e5ff', alpha: 0.72, def: f.def, form: f.form,
        pose: computePose(f.state, f.stateTimer, f.actionDur, this.clockTime, f.def)
      });
      this.spawnBurst(f.x, f.y + 105, '#00e5ff', 10);
      const behind = opp.x >= f.x ? 1 : -1;
      f.x = Math.max(-WORLD_HALF_W, Math.min(WORLD_HALF_W, opp.x + behind * 105));
      f.y = opp.y;
      f.vx = 0; f.vy = 0;
      f.facing = opp.x >= f.x ? 1 : -1;
      f.state = 'light3';
      f.stateTimer = 0;
      f.actionDur = 0.26;
      f.hitApplied = false;
      this.spawnBurst(f.x, f.y + 105, '#00e5ff', 12);
      this.sfx.play('vanish');
      if (f.isPlayer) this.showAnnouncer('⚡ VANISH!', 0.65);
      return;
    }

    if (!f.canCancelInto(act)) return;
    f.dashTimer = 0;

    if (act === 'light') {
      f.facing = opp.x >= f.x ? 1 : -1;
      f.comboStep = (f.comboStep % 4) + 1;
      f.comboResetTimer = 0.95;
      f.state = `light${f.comboStep}` as AnimState2D;
      f.stateTimer = 0;
      f.actionDur = f.comboStep === 4 ? 0.30 : 0.19;
      f.hitApplied = false;
      const dist = Math.abs(opp.x - f.x);
      const lunge = dist < 240 ? Math.min(640, Math.max(360, dist * 2.8)) : 420;
      f.vx = f.facing * lunge;
      if (f.y > 10) {
        const dy = opp.y - f.y;
        f.vy = Math.max(150, Math.min(340, 180 + dy * 2.2));
      }
      return;
    }

    if (act === 'heavy') {
      f.facing = opp.x >= f.x ? 1 : -1;
      f.state = 'heavy';
      f.stateTimer = 0;
      f.actionDur = 0.34;
      f.hitApplied = false;
      const dist = Math.abs(opp.x - f.x);
      f.vx = f.facing * (dist < 220 ? Math.min(540, Math.max(280, dist * 2.2)) : 280);
      if (f.y > 10) f.vy = Math.max(f.vy, 180);
      return;
    }

    if (act === 'kiblast') {
      if (f.ki < 4) return;
      f.ki = Math.max(0, f.ki - 4);
      f.state = 'kiblast';
      f.stateTimer = 0;
      f.actionDur = 0.18;
      this.orbs.push({
        x: f.x + f.facing * 68,
        y: f.y + 115,
        vx: f.facing * 1250,
        vy: 0,
        color: hexStr(f.form.auraColor),
        radius: 18,
        owner: f,
        target: opp,
        dmg: 32 * f.form.atkMult,
        life: 1.5,
        homing: false
      });
      this.sfx.play('kiblast');
      return;
    }

    if (act === 'dash') {
      if (f.ki < 6) return;
      f.ki = Math.max(0, f.ki - 6);
      f.state = 'superdash';
      f.stateTimer = 0;
      f.actionDur = 0.5;
      f.hitApplied = false;
      this.spawnBurst(f.x, f.y + 95, hexStr(f.form.auraColor), 12);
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

      if (act === 'ult') {
        f.state = 'ultimate';
        f.actionDur = 0.95;
        this.cineActive = true;
        this.cineMode = 'super';
        this.cineTimer = 0;
        this.cineDur = 0.72;
        this.cineFighter = f;
        this.cineTag = `💥 SÚPER NIVEL 3 • ${f.def.name}`;
        this.cineTitle = move.name.toUpperCase();
        this.cineQuote = move.shout;
        this.cineColor = hexStr(move.color);
        this.sfx.play('transform');
      } else if (move.type === 'beam' || move.type === 'orb') {
        f.state = 'beamCharge';
        f.actionDur = 0.38;
        if (f.isPlayer) this.showAnnouncer(move.shout, 0.95);
      } else {
        f.state = 'rush';
        f.actionDur = 0.55;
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
      f.actionDur = 1.35;

      this.cineActive = true;
      this.cineMode = 'transform';
      this.cineTimer = 0;
      this.cineDur = 1.35;
      this.cineFighter = f;
      this.cineSwapped = false;
      this.cineTag = `⚡ TRANSFORMACIÓN • ${f.def.name}`;
      this.cineTitle = targetForm.name.toUpperCase();
      this.cineQuote = targetForm.quote;
      this.cineColor = hexStr(targetForm.auraColor);
      this.spawnBurst(f.x, f.y + 110, this.cineColor, 20);
      this.sfx.play('transform');
    }
  }

  private fireSpecial(f: Fighter2D, opp: Fighter2D, move: Move3D): void {
    const col = hexStr(move.color);
    if (move.type === 'beam') {
      this.beams.push({
        x: f.x + f.facing * 70,
        y: f.y + 112,
        dirX: f.facing,
        color: col,
        radius: move.isUlt ? 76 : 36,
        owner: f,
        target: opp,
        dmg: move.dmg * f.form.atkMult,
        life: move.isUlt ? 0.8 : 0.48,
        maxLife: move.isUlt ? 0.8 : 0.48,
        hitDone: false
      });
      this.sfx.play('beam');
      this.shakeTimer = move.isUlt ? 0.45 : 0.25;
      this.shakeAmp = move.isUlt ? 16 : 8;
    } else {
      const startX = f.x + f.facing * 65;
      const startY = f.y + (move.isUlt ? 240 : 120);
      const dx = opp.x - startX;
      const dy = opp.y + 100 - startY;
      const d = Math.hypot(dx, dy) || 1;
      const spd = move.isUlt ? 1050 : 1250;
      this.orbs.push({
        x: startX,
        y: startY,
        vx: (dx / d) * spd,
        vy: (dy / d) * spd,
        color: col,
        radius: move.isUlt ? 78 : 34,
        owner: f,
        target: opp,
        dmg: move.dmg * f.form.atkMult,
        life: 2.0,
        homing: true
      });
      this.sfx.play('beam');
    }
  }

  private applyHit(attacker: Fighter2D, defender: Fighter2D, rawDmg: number, kbX: number, kbY: number, heavy = false): void {
    const blocking = defender.state === 'guard';
    const dmg = Math.round(blocking ? rawDmg * 0.2 : rawDmg);
    defender.hp = Math.max(0, defender.hp - dmg);

    if (!blocking) {
      defender.state = heavy && kbY > 400 ? 'knockdown' : 'hit';
      defender.stateTimer = 0;
      defender.actionDur = heavy ? 0.5 : 0.26;
      const dir = defender.x >= attacker.x ? 1 : -1;
      defender.vx = dir * kbX;
      defender.vy = kbY;

      if (attacker.isPlayer) {
        this.comboHits++;
        this.comboDmg += dmg;
        this.comboTimer = 2.0;
      }

      this.hitStopTimer = heavy ? 0.085 : 0.032;
      this.shakeTimer = heavy ? 0.26 : 0.1;
      this.shakeAmp = heavy ? 14 : 6;
      this.sfx.play(heavy ? 'heavy' : 'hit');
    } else {
      defender.vx = (defender.x >= attacker.x ? 1 : -1) * 220;
      this.sfx.play('hit');
    }

    this.spawnBurst(defender.x, defender.y + 105, blocking ? '#00e5ff' : hexStr(attacker.form.auraColor), heavy ? 18 : 10);

    if (defender.hp <= 0) {
      if (this.mode === 'training') {
        defender.hp = defender.maxHp;
      } else {
        this.matchOver = true;
        this.hitStopTimer = 0.22;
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
        if (this.p2.canAct() && this.p2.y <= 1) {
          this.p2.vy = 860;
          this.p2.state = 'jump';
        }
        return;
      }
    }

    this.aiTimer -= dt;
    if (this.aiTimer > 0) return;
    this.aiTimer = 0.62 + Math.random() * 0.58;

    const dist = Math.abs(this.p2.x - this.p1.x);
    if (!this.p2.canAct()) return;

    if (this.p2.formIdx < this.p2.def.forms.length - 1) {
      const next = this.p2.def.forms[this.p2.formIdx + 1];
      if (this.p2.ki >= next.kiCost && Math.random() < 0.2) {
        this.performAction(this.p2, this.p1, 'transform', this.p2.formIdx + 1);
        return;
      }
    }

    if (this.p2.ki < 30 && dist > 380 && Math.random() < 0.5) {
      this.p2.state = 'charge';
      return;
    }
    if (this.p2.state === 'charge') this.p2.state = 'idle';

    if (dist > 400) {
      const r = Math.random();
      if (r < 0.4) this.performAction(this.p2, this.p1, 'dash');
      else if (r < 0.7 && this.p2.ki >= 25) this.performAction(this.p2, this.p1, 'sp1');
      else this.performAction(this.p2, this.p1, 'kiblast');
    } else if (dist < 155) {
      const r = Math.random();
      if (r < 0.52) this.performAction(this.p2, this.p1, 'light');
      else if (r < 0.75) this.performAction(this.p2, this.p1, 'heavy');
      else if (r < 0.88 && this.p2.ki >= 30) this.performAction(this.p2, this.p1, 'sp2');
      else this.performAction(this.p2, this.p1, 'vanish');
    } else {
      this.p2.vx = this.p2.facing * 480;
      if (this.p2.ki >= 75 && Math.random() < 0.22) {
        this.performAction(this.p2, this.p1, 'ult');
      }
    }
  }

  private updateFighter(f: Fighter2D, opp: Fighter2D, dt: number): void {
    if (f.hpTrail > f.hp) f.hpTrail = Math.max(f.hp, f.hpTrail - f.maxHp * 0.45 * dt);
    else f.hpTrail = f.hp;

    if (f.kiTrail > f.ki) f.kiTrail = Math.max(f.ki, f.kiTrail - 45 * dt);
    else f.kiTrail = f.ki;

    if (f.stock < 5) {
      f.stockProg += dt * 0.12;
      if (f.stockProg >= 1) { f.stockProg = 0; f.stock++; }
    }

    if (f.sparking) {
      f.sparkingTimer -= dt;
      if (f.sparkingTimer <= 0) f.sparking = false;
    }

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboStep = 0;
    }

    if (f.bufferedAction) {
      f.bufferedAction.ttl -= dt;
      if (f.canCancelInto(f.bufferedAction.act)) {
        const buf = f.bufferedAction;
        f.bufferedAction = null;
        this.performAction(f, opp, buf.act, buf.formIdx);
      } else if (f.bufferedAction.ttl <= 0) {
        f.bufferedAction = null;
      }
    }

    if (f.dashTimer > 0) {
      f.dashTimer -= dt;
      if (Math.random() < 0.55) {
        this.ghosts.push({
          x: f.x, y: f.y, facing: f.facing, color: hexStr(f.form.auraColor), alpha: 0.42, def: f.def, form: f.form,
          pose: computePose(f.state, f.stateTimer, f.actionDur, this.clockTime, f.def)
        });
      }
    }

    if (f.canAct()) f.facing = opp.x >= f.x ? 1 : -1;

    if (f.isPlayer && this.running && !this.matchOver && !this.cineActive) {
      if (this.input.charge && f.canAct() && f.y <= 1) {
        f.state = 'charge';
        f.vx *= 0.8;
        f.ki = Math.min(100, f.ki + 38 * dt);
        this.chargeSfxTimer -= dt;
        if (this.chargeSfxTimer <= 0) {
          this.chargeSfxTimer = 0.16;
          this.sfx.play('charge');
        }
        if (Math.random() < 0.45) {
          this.particles.push({
            x: f.x + (Math.random() - 0.5) * 120,
            y: 4,
            vx: (Math.random() - 0.5) * 40,
            vy: 260 + Math.random() * 260,
            color: hexStr(f.form.auraColor),
            size: 3 + Math.random() * 4,
            life: 0.45,
            maxLife: 0.45
          });
        }
        if (f.ki >= 100 && !f.sparking) {
          f.sparking = true;
          f.sparkingTimer = 10;
          this.spawnBurst(f.x, f.y + 100, '#ff3d00', 26);
          this.sfx.play('transform');
          this.showAnnouncer('🔥 ¡SPARKING! BLAST', 1.1);
        }
      } else if (this.input.guard && f.canAct()) {
        f.state = 'guard';
        f.vx *= 0.8;
      } else if (f.canAct()) {
        if (f.dashTimer > 0) {
          f.vx = f.dashDir * (f.y > 6 ? 1260 : 1180) * f.form.spdMult;
          f.state = f.y > 4 ? 'jump' : 'walk';
        } else {
          const spd = 610 * f.form.spdMult;
          if (Math.abs(this.input.moveX) > 0.1) {
            f.vx += (this.input.moveX * spd - f.vx) * Math.min(1, dt * 18);
            f.state = f.y > 4 ? 'jump' : 'walk';
          } else {
            f.vx *= Math.pow(0.008, dt);
            if (f.y > 4) f.state = 'jump';
            else if (this.input.crouch) f.state = 'crouch';
            else f.state = 'idle';
          }
        }
      }
    } else if (!f.isPlayer && f.state === 'charge') {
      f.ki = Math.min(100, f.ki + 28 * dt);
    }

    if (!f.canAct()) {
      f.stateTimer += dt;
      const p = f.actionDur > 0 ? f.stateTimer / f.actionDur : 1;

      if (f.state === 'superdash') {
        const dx = opp.x - f.x;
        const dy = opp.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (Math.random() < 0.45) {
          this.ghosts.push({
            x: f.x, y: f.y, facing: f.facing, color: hexStr(f.form.auraColor), alpha: 0.45, def: f.def, form: f.form,
            pose: computePose(f.state, f.stateTimer, f.actionDur, this.clockTime, f.def)
          });
        }
        if (dist > 95) {
          const spd = 1580 * f.form.spdMult;
          f.vx = (dx / dist) * spd;
          f.vy = (dy / dist) * spd;
        } else {
          if (!f.hitApplied) {
            f.hitApplied = true;
            f.airDashesLeft = 1;
            this.applyHit(f, opp, 46 * f.form.atkMult, 280, 400, false);
          }
          f.state = f.y > 4 ? 'jump' : 'idle';
          f.vx *= 0.25;
          f.vy = Math.max(f.vy, 300);
        }
      } else if (f.state === 'rush') {
        const dx = opp.x - f.x;
        const dy = opp.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (Math.random() < 0.5) {
          this.ghosts.push({
            x: f.x, y: f.y, facing: f.facing, color: hexStr(f.form.auraColor), alpha: 0.48, def: f.def, form: f.form,
            pose: computePose(f.state, f.stateTimer, f.actionDur, this.clockTime, f.def)
          });
        }
        if (dist > 100) {
          f.vx = (dx / dist) * 1300;
          f.vy = (dy / dist) * 1000;
        } else if (!f.hitApplied && f.activeMove) {
          f.hitApplied = true;
          this.applyHit(f, opp, f.activeMove.dmg * f.form.atkMult, 760, 520, true);
        }
      } else if (f.state.startsWith('light') || f.state === 'heavy') {
        if (!f.hitApplied && p >= 0.32) {
          f.hitApplied = true;
          const dx = Math.abs(opp.x - f.x);
          const dy = Math.abs(opp.y - f.y);
          if (dx < 178 && dy < 135) {
            const isLauncher = f.state === 'heavy';
            const isFinisher = f.state === 'light4';
            const dmg = (isLauncher ? 74 : isFinisher ? 60 : 35) * f.form.atkMult;
            const kbX = isLauncher ? 260 : isFinisher ? 840 : 200;
            const kbY = isLauncher ? 920 : isFinisher ? 380 : f.y > 10 ? 340 : 60;
            this.applyHit(f, opp, dmg, kbX, kbY, isLauncher || isFinisher);
          }
        }
      } else if ((f.state === 'beamCharge' || f.state === 'ultimate') && f.stateTimer >= f.actionDur) {
        if (f.activeMove) {
          this.fireSpecial(f, opp, f.activeMove);
          f.state = 'beamFire';
          f.stateTimer = 0;
          f.actionDur = f.activeMove.isUlt ? 0.74 : 0.42;
          f.activeMove = null;
          return;
        }
      }

      if (f.stateTimer >= f.actionDur) {
        f.state = f.y > 4 ? 'jump' : 'idle';
        f.stateTimer = 0;
        f.activeMove = null;
      }
    }

    const gravScale =
      f.state === 'superdash' || f.state === 'beamFire' || f.state === 'beamCharge' || f.state === 'ultimate' || (f.dashTimer > 0 && f.y > 6)
        ? 0
        : f.y > 10 && (f.state.startsWith('light') || f.state === 'heavy')
          ? 0.22
          : 1;
    f.vy += GRAVITY * gravScale * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.jumpsLeft = 2;
      f.airDashesLeft = 1;
    }
    if (f.y > 580) {
      f.y = 580;
      f.vy = Math.min(0, f.vy);
    }

    // Wall Bounce!
    if (f.x < -WORLD_HALF_W) {
      f.x = -WORLD_HALF_W;
      if (f.state === 'hit' || f.state === 'knockdown') {
        f.vx = Math.abs(f.vx) * 0.58;
        this.spawnBurst(f.x, f.y + 100, '#ffffff', 12);
      } else f.vx = 0;
    } else if (f.x > WORLD_HALF_W) {
      f.x = WORLD_HALF_W;
      if (f.state === 'hit' || f.state === 'knockdown') {
        f.vx = -Math.abs(f.vx) * 0.58;
        this.spawnBurst(f.x, f.y + 100, '#ffffff', 12);
      } else f.vx = 0;
    }

    const sep = f.x - opp.x;
    if (Math.abs(sep) < 112 && Math.abs(f.y - opp.y) < 130) {
      const push = (112 - Math.abs(sep)) * 0.5 * (sep >= 0 ? 1 : -1);
      f.x = Math.max(-WORLD_HALF_W, Math.min(WORLD_HALF_W, f.x + push));
    }
  }

  private updateVfx(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (!b.hitDone && b.life < b.maxLife * 0.85) {
        const dx = (b.target.x - b.x) * b.dirX;
        const dy = Math.abs(b.target.y + 105 - b.y);
        if (dx > 0 && dx < 1600 && dy < b.radius + 78) {
          b.hitDone = true;
          this.applyHit(b.owner, b.target, b.dmg, 880, 340, true);
        }
      }
      if (b.life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.life -= dt;
      if (o.homing) {
        const dx = o.target.x - o.x;
        const dy = o.target.y + 105 - o.y;
        const d = Math.hypot(dx, dy) || 1;
        const spd = Math.hypot(o.vx, o.vy) || 1100;
        o.vx += ((dx / d) * spd - o.vx) * Math.min(1, dt * 3.5);
        o.vy += ((dy / d) * spd - o.vy) * Math.min(1, dt * 3.5);
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (Math.hypot(o.target.x - o.x, o.target.y + 105 - o.y) < o.radius + 64) {
        this.applyHit(o.owner, o.target, o.dmg, o.radius > 40 ? 880 : 280, o.radius > 40 ? 400 : 80, o.radius > 35);
        o.life = 0;
      }
      if (o.life <= 0 || Math.abs(o.x) > 1600) this.orbs.splice(i, 1);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      this.sparks[i].life -= dt;
      if (this.sparks[i].life <= 0) this.sparks.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].alpha -= dt * 2.6;
      if (this.ghosts[i].alpha <= 0) this.ghosts.splice(i, 1);
    }
  }

  // === 2.5D FIGHTERZ RENDERER (3D GLB STAGE + CEL-SHADED VFX OVERLAY) ===
  private render(dt = 0.016): void {
    const ctx = this.ctx;
    const W = window.innerWidth;
    const H = window.innerHeight;
    ctx.clearRect(0, 0, W, H);

    // 1. Dynamic Responsive 2D Camera (adapts cleanly to portrait phones, landscape APK, tablets & desktop)
    const viewScale = Math.max(0.46, Math.min(1.3, Math.min(W / 960, H / 540)));
    let targetX = (this.p1.x + this.p2.x) * 0.5;
    let targetY = 120 + (this.p1.y + this.p2.y) * 0.35;
    let targetZoom = viewScale;

    if (this.cineActive && this.cineFighter) {
      targetX = this.cineFighter.x;
      targetY = this.cineFighter.y + 120;
      targetZoom = viewScale * 1.44;
    } else {
      const dist = Math.abs(this.p1.x - this.p2.x);
      const fitW = (W * 0.78) / (dist + 340);
      const hitZoom = this.hitStopTimer > 0 ? 1.09 : 1.0;
      targetZoom = Math.max(0.38, Math.min(viewScale * 1.18, fitW, viewScale * 1.1) * hitZoom);
    }

    this.camX += (targetX - this.camX) * 0.14;
    this.camY += (targetY - this.camY) * 0.14;
    this.camZoom += (targetZoom - this.camZoom) * 0.12;

    const sx = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeAmp : 0;
    const sy = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeAmp : 0;

    // 2. Stage Background (Modern 3D Three.js Stage + .GLB Cel-Shaded Fighters OR 2D fallback)
    if (this.stage3D.active) {
      this.stage3D.render(dt, this.stage, this.camX, this.camY, this.camZoom, sx, sy, this.p1, this.p2);
    } else {
      this.drawStage(ctx, W, H);
    }

    // 3. Dramatic Anime Speed-Lines during Supers & Transformations!
    if (this.cineActive) {
      ctx.save();
      ctx.fillStyle = this.stage3D.active ? 'rgba(4, 7, 18, 0.18)' : 'rgba(4, 7, 18, 0.58)';
      ctx.fillRect(0, 0, W, H);
      ctx.translate(W / 2, H / 2);
      ctx.strokeStyle = this.cineColor;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2 + this.clockTime * 3.5;
        const r1 = 160 + ((i * 37) % 120);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        ctx.lineTo(Math.cos(ang) * W, Math.sin(ang) * W);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. World-Space Transform (locked pixel-for-pixel to 3D WebGL plane when stage3D is active!)
    ctx.save();
    if (this.stage3D.active) {
      const p0 = this.stage3D.projectWorldToScreen(this.camX, 0);
      const px = this.stage3D.projectWorldToScreen(this.camX + 100, 0);
      const scaleX = Math.max(0.25, Math.abs(px.x - p0.x) / 100);
      ctx.translate(p0.x, p0.y);
      ctx.scale(scaleX, p0.scale);
      ctx.translate(-this.camX, 0);
    } else {
      const groundScreenY = H * (H < 480 ? 0.77 : 0.79);
      ctx.translate(W * 0.5 + sx, groundScreenY + sy);
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.camX, this.camY - 120);
    }

    // Draw Afterimage Ghosts / FighterZ Dash Speed-Streaks
    for (const g of this.ghosts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, g.alpha * 0.65);
      if (this.stage3D.active) {
        // Sleek DBFZ energy speed-streaks instead of flat 2D vector clones over 3D models
        ctx.strokeStyle = g.color;
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const sy = -g.y - 45 - i * 42;
          ctx.beginPath();
          ctx.moveTo(g.x - g.facing * (30 + i * 16), sy);
          ctx.lineTo(g.x + g.facing * 24, sy);
          ctx.stroke();
        }
      } else {
        ctx.translate(g.x, -g.y);
        ctx.scale(g.facing, 1);
        drawAnimeVectorRig(ctx, g.def, g.form, g.pose, false);
      }
      ctx.restore();
    }

    // Draw Fighters
    this.drawFighter2D(ctx, this.p1);
    this.drawFighter2D(ctx, this.p2);

    // Draw Beams (DBFZ Multi-Layered Energy Blast + Spiraling Shockwave Rings)
    for (const b of this.beams) {
      const ratio = Math.max(0, b.life / b.maxLife);
      const rad = b.radius * (0.58 + ratio * 0.7);
      const len = 1550 * b.dirX;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(b.dirX > 0 ? b.x : b.x + len, -b.y - rad, Math.abs(len), rad * 2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.96;
      ctx.fillRect(b.dirX > 0 ? b.x : b.x + len, -b.y - rad * 0.48, Math.abs(len), rad * 0.96);

      // Traveling DBFZ shockwave rings along the beam!
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      for (let r = 0; r < 4; r++) {
        const rx = b.x + b.dirX * (((this.clockTime * 1600 + r * 260) % 1040));
        ctx.globalAlpha = 0.72 * ratio;
        ctx.beginPath();
        ctx.ellipse(rx, -b.y, 16, rad * 1.38, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Origin energy flare
      ctx.beginPath();
      ctx.arc(b.x, -b.y, rad * 1.48, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(b.x, -b.y, rad * 0.82, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    // Draw Orbs
    for (const o of this.orbs) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.arc(o.x, -o.y, o.radius * 1.25, 0, Math.PI * 2);
      ctx.fillStyle = o.color;
      ctx.globalAlpha = 0.68;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(o.x, -o.y, o.radius * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.96;
      ctx.fill();
      ctx.restore();
    }

    // Draw Hit Sparks (DBFZ Tournament Cel-Shaded Starburst + Tilted Shockwave + Cross Slash!)
    for (const sp of this.sparks) {
      const prog = 1 - Math.max(0, sp.life / sp.maxLife);
      const alpha = Math.max(0, sp.life / sp.maxLife);
      const r = sp.size * (0.48 + prog * 1.28);
      ctx.save();
      ctx.translate(sp.x, -sp.y);
      ctx.globalAlpha = alpha;

      // Tilted DBFZ perspective shockwave ring
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = Math.max(2, 6.5 * alpha);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.32, r * 0.74, -0.35, 0, Math.PI * 2);
      ctx.stroke();

      // Bold gold/colored anime starburst with crisp dark orange outline
      ctx.fillStyle = sp.color === '#ffffff' ? '#ffea00' : sp.color;
      ctx.strokeStyle = '#ff6d00';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const spikes = 10;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes + 0.25;
        const rad = i % 2 === 0 ? r * (i % 4 === 0 ? 1.48 : 0.95) : r * 0.3;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Diagonal DBFZ anime cross-slash flash
      ctx.fillStyle = '#ffffff';
      for (const ang of [0.42, -1.15]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-r * 1.65, 0);
        ctx.quadraticCurveTo(0, -r * 0.18, r * 1.65, 0);
        ctx.quadraticCurveTo(0, r * 0.18, -r * 1.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Flying tapered impact sparks
      ctx.strokeStyle = '#ffe57f';
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.2;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + sp.x * 0.05;
        const d0 = r * (0.8 + prog * 0.65);
        const d1 = d0 + r * 0.62;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * d0, Math.sin(ang) * d0);
        ctx.lineTo(Math.cos(ang) * d1, Math.sin(ang) * d1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw Particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, -p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawStage(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const gY = H * 0.78;
    const grad = ctx.createLinearGradient(0, 0, 0, gY);

    if (this.stage === 'tournament_of_power') {
      grad.addColorStop(0, '#071022');
      grad.addColorStop(0.55, '#13284a');
      grad.addColorStop(1, '#1d3b5c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, gY);

      // Stars & Central Time Pillar
      ctx.fillStyle = '#b3e5fc';
      for (let i = 0; i < 48; i++) {
        const sx = ((i * 197 - this.camX * 0.08) % W + W) % W;
        const sy = (i * 89) % (gY * 0.85);
        ctx.fillRect(sx, sy, (i % 2) + 1.5, (i % 2) + 1.5);
      }
      const px = W * 0.5 - this.camX * 0.16;
      ctx.fillStyle = '#1b263b';
      ctx.fillRect(px - 44, 0, 88, gY);
      ctx.fillStyle = '#00e5ff';
      for (let y = 70; y < gY; y += 95) ctx.fillRect(px - 46, y, 92, 5);

      // Arena floor
      ctx.fillStyle = '#1d2b42';
      ctx.fillRect(0, gY, W, H - gY);
      ctx.fillStyle = '#00e5ff';
      ctx.fillRect(0, gY, W, 4);
    } else if (this.stage === 'namek') {
      grad.addColorStop(0, '#2bb88f');
      grad.addColorStop(1, '#9ef5d4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, gY);

      // Namek hills
      ctx.fillStyle = '#1b7a62';
      for (let i = -2; i <= 4; i++) {
        const hx = i * 280 - (this.camX * 0.2) % 280;
        ctx.beginPath();
        ctx.arc(hx, gY, 130, Math.PI, 0);
        ctx.fill();
      }
      ctx.fillStyle = '#249473';
      ctx.fillRect(0, gY, W, H - gY);
    } else if (this.stage === 'wasteland') {
      grad.addColorStop(0, '#3a86e8');
      grad.addColorStop(0.65, '#9ed0ff');
      grad.addColorStop(1, '#f2c794');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, gY);

      for (let i = -1; i <= 5; i++) {
        const mx = i * 260 - (this.camX * 0.22) % 260;
        const mh = 155 + (i % 2) * 55;
        // Stepped Canyon Mesa silhouette + cliff shadow face
        ctx.fillStyle = '#a35d32';
        ctx.beginPath();
        ctx.moveTo(mx - 12, gY);
        ctx.lineTo(mx + 14, gY - mh);
        ctx.lineTo(mx + 96, gY - mh);
        ctx.lineTo(mx + 122, gY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#753f1e';
        ctx.beginPath();
        ctx.moveTo(mx + 62, gY - mh);
        ctx.lineTo(mx + 96, gY - mh);
        ctx.lineTo(mx + 122, gY);
        ctx.lineTo(mx + 72, gY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ba7e4d';
      ctx.fillRect(0, gY, W, H - gY);
      ctx.fillStyle = '#995c30';
      ctx.fillRect(0, gY, W, 4);
    } else {
      // Habitación del Tiempo
      ctx.fillStyle = '#eef3fa';
      ctx.fillRect(0, 0, W, H);
      const px = W * 0.5 - this.camX * 0.14;
      ctx.fillStyle = '#d4deed';
      ctx.beginPath();
      ctx.arc(px, gY - 90, 95, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 150, gY - 90, 300, 90);
      ctx.strokeStyle = '#c2cfe3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, gY);
      ctx.lineTo(W, gY);
      ctx.stroke();
    }
  }

  private drawFighter2D(ctx: CanvasRenderingContext2D, f: Fighter2D): void {
    const auraCol = hexStr(f.form.auraColor);
    const isCharging = f.state === 'charge' || f.state === 'transform';
    const showAura = isCharging || f.sparking || f.formIdx > 0 || f.state === 'superdash' || f.state === 'ultimate';
    const damaged = f.hp < f.maxHp * 0.5;
    const pose = computePose(f.state, f.stateTimer, f.actionDur, this.clockTime, f.def);

    // Ground Contact Shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    const shScale = Math.max(0.4, 1 - f.y / 600);
    ctx.beginPath();
    ctx.ellipse(f.x, 4, 58 * shScale, 13 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(f.x, -f.y);

    // 1. Sleek FighterZ Anime Aura (soft ambient rim during combat, blazing flame burst on Charge/Transform/Sparking!)
    if (showAura) {
      const t = this.clockTime;
      const intenseAura = isCharging || f.sparking || f.state === 'ultimate' || f.state === 'beamCharge';
      const mult = f.state === 'transform' ? 1.32 : intenseAura ? 1.15 : 0.85;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Soft radial core glow behind character (never opaque blocky cones!)
      const radGlow = ctx.createRadialGradient(0, -118, 12, 0, -118, 138 * mult);
      radGlow.addColorStop(0, auraCol);
      radGlow.addColorStop(0.55, auraCol);
      radGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = intenseAura ? 0.36 : 0.16;
      ctx.fillStyle = radGlow;
      ctx.beginPath();
      ctx.ellipse(0, -118, 86 * mult, 136 * mult, 0, 0, Math.PI * 2);
      ctx.fill();

      if (intenseAura) {
        const maxH = 260 * mult;
        const auraGrad = ctx.createLinearGradient(0, 0, 0, -maxH);
        auraGrad.addColorStop(0, auraCol);
        auraGrad.addColorStop(0.65, auraCol);
        auraGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = auraGrad;
        ctx.globalAlpha = 0.28;
        for (let fIdx = -2; fIdx <= 2; fIdx++) {
          const bx = fIdx * 24 * mult;
          const fh = (245 - Math.abs(fIdx) * 32) * mult + Math.sin(t * 24 + fIdx * 1.9) * 16;
          const fw = (40 - Math.abs(fIdx) * 5) * mult;
          ctx.beginPath();
          ctx.moveTo(bx - fw, 4);
          ctx.quadraticCurveTo(bx - fw * 0.68, -fh * 0.55, bx + Math.sin(t * 18 + fIdx) * 8, -fh);
          ctx.quadraticCurveTo(bx + fw * 0.68, -fh * 0.55, bx + fw, 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = auraCol;
        ctx.lineWidth = 2.6;
        for (let r = 0; r < 3; r++) {
          const cyc = (t * 2.2 + r * 0.33) % 1;
          ctx.globalAlpha = (1 - cyc) * 0.68;
          ctx.beginPath();
          ctx.ellipse(0, -cyc * 210, 62 + cyc * 32, 13, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 2. Fighter Body: in 3D WebGL mode, NEVER show the ugly 2D geometric vector puppet while .fbx models load!
    ctx.scale(f.facing, 1);
    const slotIdx: 0 | 1 = f.isPlayer ? 0 : 1;
    if (!this.stage3D.hasGlb(slotIdx)) {
      const rig = this.sprites.getRig(f.def, f.form);
      if (rig) {
        drawSlicedAnimeRig(ctx, rig, f.def, pose, f.state, f.stateTimer, f.actionDur);
      } else if (!this.stage3D.active) {
        drawAnimeVectorRig(ctx, f.def, f.form, pose, damaged);
      } else {
        // Sleek pulsing Ki loading sphere while real 3D .fbx finishes loading
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const pr = 26 + Math.sin(this.clockTime * 12) * 5;
        ctx.fillStyle = auraCol;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(0, -110, pr * 1.1, pr * 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // DBFZ Tapered Crescent Slash / Kick Swoosh + Motion Speed-Lines
    if (f.state.startsWith('light') || f.state === 'heavy' || f.state === 'rush') {
      const isKick = f.state === 'light3' || f.state === 'light4';
      const isHeavy = f.state === 'heavy';
      const arcCol = isHeavy ? '#ffea00' : f.formIdx > 0 ? auraCol : '#7ce8ff';
      const cx = isKick ? 46 : isHeavy ? 34 : 50;
      const cy = isKick ? -102 : isHeavy ? -156 : -132;
      const rad = isKick ? 74 : isHeavy ? 82 : 58;
      const a0 = isKick ? -0.95 : isHeavy ? -1.75 : -0.75;
      const a1 = isKick ? 0.68 : isHeavy ? 0.15 : 0.72;
      const amid = (a0 + a1) * 0.5;
      const thick = isHeavy ? 18 : 13;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // Tapered polygon crescent (razor-sharp tips!)
      ctx.fillStyle = arcCol;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * rad, cy + Math.sin(a0) * rad);
      ctx.quadraticCurveTo(cx + Math.cos(amid) * (rad + thick), cy + Math.sin(amid) * (rad + thick), cx + Math.cos(a1) * rad, cy + Math.sin(a1) * rad);
      ctx.quadraticCurveTo(cx + Math.cos(amid) * (rad - thick * 0.45), cy + Math.sin(amid) * (rad - thick * 0.45), cx + Math.cos(a0) * rad, cy + Math.sin(a0) * rad);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0 + 0.1) * rad, cy + Math.sin(a0 + 0.1) * rad);
      ctx.quadraticCurveTo(cx + Math.cos(amid) * (rad + thick * 0.45), cy + Math.sin(amid) * (rad + thick * 0.45), cx + Math.cos(a1 - 0.1) * rad, cy + Math.sin(a1 - 0.1) * rad);
      ctx.quadraticCurveTo(cx + Math.cos(amid) * (rad - thick * 0.15), cy + Math.sin(amid) * (rad - thick * 0.15), cx + Math.cos(a0 + 0.1) * rad, cy + Math.sin(a0 + 0.1) * rad);
      ctx.closePath();
      ctx.fill();

      // Speed-lines behind striker
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 2.5;
      for (let s = 0; s < 3; s++) {
        const sy = -175 + s * 48;
        ctx.beginPath();
        ctx.moveTo(-92 - s * 10, sy);
        ctx.lineTo(-22 - s * 6, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Super Dash Conical Energy Aura Cone
    if (f.state === 'superdash') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sdGrad = ctx.createLinearGradient(85, -110, -135, -110);
      sdGrad.addColorStop(0, '#ffffff');
      sdGrad.addColorStop(0.35, auraCol);
      sdGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sdGrad;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(95, -115);
      ctx.lineTo(-135, -185);
      ctx.lineTo(-135, -45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Charging Energy Orb at hands
    if (f.state === 'beamCharge' || f.state === 'ultimate') {
      const orbR = (f.state === 'ultimate' ? 42 : 24) + Math.sin(this.clockTime * 35) * 6;
      const orbX = f.state === 'beamCharge' ? -24 : 38;
      const orbY = f.state === 'beamCharge' ? -102 : -158;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = f.activeMove ? hexStr(f.activeMove.color) : auraCol;
      ctx.beginPath();
      ctx.arc(orbX, orbY, orbR * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(orbX, orbY, orbR * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    // 3. Sleek Perimeter Anime Lightning (outer halo arcs with white core, never scribbling over face!)
    if (showAura && (f.form.lightning || f.sparking || f.state === 'transform')) {
      const lCol = f.form.id === 'ultra_ego' ? '#e080ff' : f.form.id === 'beast' ? '#ff4081' : '#70f0ff';
      const arcCount = f.state === 'charge' || f.state === 'transform' || f.sparking ? 4 : 2;
      ctx.save();
      ctx.translate(f.x, -f.y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let b = 0; b < arcCount; b++) {
        const side = b % 2 === 0 ? -1 : 1;
        let lx = side * (46 + Math.random() * 26);
        let ly = -35 - Math.random() * 145;
        const pts: [number, number][] = [[lx, ly]];
        for (let s = 0; s < 4; s++) {
          lx += (s % 2 === 0 ? 1 : -1) * (14 + Math.random() * 22);
          ly += (Math.random() - 0.52) * 34;
          pts.push([lx, ly]);
        }
        ctx.strokeStyle = lCol;
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. DBFZ Hexagonal Ki Guard Barrier
    if (f.state === 'guard') {
      ctx.save();
      ctx.translate(f.x, -f.y - 115);
      ctx.strokeStyle = '#00e5ff';
      ctx.fillStyle = 'rgba(0, 229, 255, 0.18)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * 116;
        const py = Math.sin(a) * 116;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private emitHud(): void {
    const toHud = (f: Fighter2D): FighterHudData => ({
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
    if (this.shakeTimer > 0) this.shakeTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboHits = 0;
        this.comboDmg = 0;
      }
    }

    if (this.mode === 'training' && this.running && !this.cineActive) {
      if (this.trainingOpts.autoHeal && this.comboTimer <= 0) {
        if (this.p1.hp < this.p1.maxHp) this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 260 * dt);
        if (this.p2.hp < this.p2.maxHp) this.p2.hp = Math.min(this.p2.maxHp, this.p2.hp + 260 * dt);
      }
      if (this.trainingOpts.infKi) this.p1.ki = 100;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.render(dt);
      return;
    }

    if (this.cineActive && this.cineFighter) {
      this.cineTimer += dt;
      if (this.cineMode === 'transform' && !this.cineSwapped && this.cineTimer >= this.cineDur * 0.48) {
        this.cineSwapped = true;
        this.cineFighter.formIdx = this.cineFighter.pendingTransformIdx;
        this.spawnBurst(this.cineFighter.x, this.cineFighter.y + 115, hexStr(this.cineFighter.form.auraColor), 28);
        this.shakeTimer = 0.35;
        this.shakeAmp = 14;
      }
      if (this.cineTimer >= this.cineDur) {
        this.cineActive = false;
        if (this.cineMode === 'transform') {
          this.cineFighter.state = 'idle';
        } else if (this.cineFighter.activeMove) {
          const opp = this.cineFighter.isPlayer ? this.p2 : this.p1;
          this.fireSpecial(this.cineFighter, opp, this.cineFighter.activeMove);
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
    }

    this.updateVfx(dt);
    this.render(dt);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.05) {
      this.hudTimer = 0;
      this.emitHud();
    }
  };
}
