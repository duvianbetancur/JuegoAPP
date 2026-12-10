import { FighterDef3D, Form3D, Move3D, getFighterDef3D } from './Roster3D';
import { SpriteEngine2D } from './SpriteEngine2D';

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

    // Preload sprites immediately
    this.sprites.getSprite(this.p1.def, this.p1.form);
    this.sprites.getSprite(this.p2.def, this.p2.form);

    if (active) this.showAnnouncer('¡FIGHT! • FIGHTERZ 2D HD', 1.2);
    this.emitHud();
  }

  public setRunning(active: boolean): void {
    this.running = active;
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
    this.sprites.getSprite(this.p2.def, this.p2.form);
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
    if (!this.p1.canAct() || this.p1.jumpsLeft <= 0) return;
    this.p1.vy = 860;
    this.p1.jumpsLeft--;
    this.p1.state = 'jump';
    this.spawnBurst(this.p1.x, this.p1.y + 10, '#80e5ff', 6);
  }

  public triggerAction(
    act: 'light' | 'heavy' | 'kiblast' | 'sp1' | 'sp2' | 'ult' | 'dash' | 'vanish' | 'transform',
    formIndex?: number
  ): void {
    if (!this.running || this.matchOver || this.cineActive) return;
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
      this.ghosts.push({ x: f.x, y: f.y, facing: f.facing, color: '#00e5ff', alpha: 0.85, def: f.def, form: f.form });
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

    if (!f.canAct()) return;

    if (act === 'light') {
      f.comboStep = (f.comboStep % 4) + 1;
      f.comboResetTimer = 0.95;
      f.state = `light${f.comboStep}` as AnimState2D;
      f.stateTimer = 0;
      f.actionDur = f.comboStep === 4 ? 0.32 : 0.2;
      f.hitApplied = false;
      f.vx = f.facing * 420;
      if (f.y > 10) f.vy = Math.max(f.vy, 240);
      return;
    }

    if (act === 'heavy') {
      f.state = 'heavy';
      f.stateTimer = 0;
      f.actionDur = 0.36;
      f.hitApplied = false;
      f.vx = f.facing * 280;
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

      // Preload target sprite immediately
      this.sprites.getSprite(f.def, targetForm);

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
    this.aiTimer = 0.24 + Math.random() * 0.3;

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
        const spd = 560 * f.form.spdMult;
        if (Math.abs(this.input.moveX) > 0.1) {
          f.vx += (this.input.moveX * spd - f.vx) * Math.min(1, dt * 16);
          f.state = f.y > 4 ? 'jump' : 'walk';
        } else {
          f.vx *= Math.pow(0.008, dt);
          if (f.y > 4) f.state = 'jump';
          else if (this.input.crouch) f.state = 'crouch';
          else f.state = 'idle';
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
          this.ghosts.push({ x: f.x, y: f.y, facing: f.facing, color: hexStr(f.form.auraColor), alpha: 0.5, def: f.def, form: f.form });
        }
        if (dist > 95) {
          const spd = 1350 * f.form.spdMult;
          f.vx = (dx / dist) * spd;
          f.vy = (dy / dist) * spd;
        } else {
          if (!f.hitApplied) {
            f.hitApplied = true;
            this.applyHit(f, opp, 46 * f.form.atkMult, 320, 380, false);
          }
          f.state = f.y > 4 ? 'jump' : 'idle';
          f.vx *= 0.25;
          f.vy = Math.max(f.vy, 240);
        }
      } else if (f.state === 'rush') {
        const dx = opp.x - f.x;
        const dy = opp.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (Math.random() < 0.5) {
          this.ghosts.push({ x: f.x, y: f.y, facing: f.facing, color: hexStr(f.form.auraColor), alpha: 0.55, def: f.def, form: f.form });
        }
        if (dist > 100) {
          f.vx = (dx / dist) * 1300;
          f.vy = (dy / dist) * 1000;
        } else if (!f.hitApplied && f.activeMove) {
          f.hitApplied = true;
          this.applyHit(f, opp, f.activeMove.dmg * f.form.atkMult, 760, 520, true);
        }
      } else if (f.state.startsWith('light') || f.state === 'heavy') {
        if (!f.hitApplied && p >= 0.36) {
          f.hitApplied = true;
          const dist = Math.hypot(opp.x - f.x, opp.y - f.y);
          if (dist < 160) {
            const isLauncher = f.state === 'heavy';
            const isFinisher = f.state === 'light4';
            const dmg = (isLauncher ? 72 : isFinisher ? 58 : 34) * f.form.atkMult;
            const kbX = isLauncher ? 320 : isFinisher ? 820 : 220;
            const kbY = isLauncher ? 860 : isFinisher ? 380 : f.y > 10 ? 320 : 60;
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

    const gravScale = f.state === 'superdash' || f.state === 'beamFire' || f.state === 'beamCharge' || f.state === 'ultimate' ? 0 : 1;
    f.vy += GRAVITY * gravScale * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.jumpsLeft = 2;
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
    if (Math.abs(sep) < 76 && Math.abs(f.y - opp.y) < 120) {
      const push = (76 - Math.abs(sep)) * 0.5 * (sep >= 0 ? 1 : -1);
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

  // === 2D HD FIGHTERZ RENDERER ===
  private render(): void {
    const ctx = this.ctx;
    const W = window.innerWidth;
    const H = window.innerHeight;

    // 1. Dynamic 2D Camera
    let targetX = (this.p1.x + this.p2.x) * 0.5;
    let targetY = 120 + (this.p1.y + this.p2.y) * 0.35;
    let targetZoom = 1.0;

    if (this.cineActive && this.cineFighter) {
      targetX = this.cineFighter.x;
      targetY = this.cineFighter.y + 120;
      targetZoom = 1.48;
    } else {
      const dist = Math.abs(this.p1.x - this.p2.x);
      targetZoom = Math.max(0.68, Math.min(1.12, 920 / (dist + 480)));
    }

    this.camX += (targetX - this.camX) * 0.14;
    this.camY += (targetY - this.camY) * 0.14;
    this.camZoom += (targetZoom - this.camZoom) * 0.12;

    const sx = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeAmp : 0;
    const sy = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeAmp : 0;

    // 2. Stage Background
    this.drawStage(ctx, W, H);

    // 3. Dramatic Anime Speed-Lines during Supers & Transformations!
    if (this.cineActive) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 7, 18, 0.58)';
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

    // 4. World-Space Transform (Ground at 79% screen height!)
    ctx.save();
    const groundScreenY = H * 0.79;
    ctx.translate(W * 0.5 + sx, groundScreenY + sy);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, this.camY - 120);

    // Draw Afterimage Ghosts
    for (const g of this.ghosts) {
      const sp = this.sprites.getSprite(g.def, g.form);
      if (!sp) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, g.alpha);
      ctx.translate(g.x, -g.y);
      ctx.scale(g.facing, 1);
      const h = 230 * g.def.scale;
      const w = h * (sp.w / sp.h);
      ctx.drawImage(sp.canvas, -w / 2, -h, w, h);
      ctx.restore();
    }

    // Draw Fighters
    this.drawFighter2D(ctx, this.p1);
    this.drawFighter2D(ctx, this.p2);

    // Draw Beams
    for (const b of this.beams) {
      const ratio = Math.max(0, b.life / b.maxLife);
      const rad = b.radius * (0.55 + ratio * 0.65);
      const len = 1500 * b.dirX;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // Outer colored beam
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(b.dirX > 0 ? b.x : b.x + len, -b.y - rad, Math.abs(len), rad * 2);
      // Blinding white inner core
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.95;
      ctx.fillRect(b.dirX > 0 ? b.x : b.x + len, -b.y - rad * 0.45, Math.abs(len), rad * 0.9);
      // Origin energy sphere
      ctx.beginPath();
      ctx.arc(b.x, -b.y, rad * 1.35, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(b.x, -b.y, rad * 0.75, 0, Math.PI * 2);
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

    // Draw Hit Sparks (Comic Anime Star Flash!)
    for (const sp of this.sparks) {
      const r = sp.size * (1.2 - sp.life / sp.maxLife);
      ctx.save();
      ctx.translate(sp.x, -sp.y);
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.35;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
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

      ctx.fillStyle = '#99582e';
      for (let i = -1; i <= 5; i++) {
        const mx = i * 260 - (this.camX * 0.22) % 260;
        ctx.fillRect(mx, gY - 170 - (i % 2) * 50, 110, 220);
      }
      ctx.fillStyle = '#ba7e4d';
      ctx.fillRect(0, gY, W, H - gY);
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
    const sp = this.sprites.getSprite(f.def, f.form);
    const auraCol = hexStr(f.form.auraColor);
    const isCharging = f.state === 'charge' || f.state === 'transform';
    const showAura = isCharging || f.sparking || f.formIdx > 0 || f.state === 'superdash' || f.state === 'ultimate';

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

    // 1. Layered 2D Anime Aura Flames behind fighter!
    if (showAura) {
      const t = this.clockTime;
      const mult = f.state === 'transform' ? 1.5 : isCharging || f.sparking ? 1.25 : 0.92;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let layer = 0; layer < 2; layer++) {
        ctx.fillStyle = layer === 0 ? auraCol : '#ffffff';
        ctx.globalAlpha = layer === 0 ? 0.52 : 0.3;
        const w = (layer === 0 ? 96 : 58) * mult;
        const h = (layer === 0 ? 275 : 225) * mult;
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        for (let i = -3; i <= 3; i++) {
          const px = (i / 3) * w;
          const flick = Math.sin(t * 26 + i * 2.1 + layer) * 24;
          const py = -h * (1 - Math.abs(i) * 0.16) + flick;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(w, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Dynamic FighterZ 2D Squash-Stretch, Lean & Vibration!
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let offX = 0;
    let offY = 0;

    if (f.state === 'idle') {
      const b = Math.sin(this.clockTime * 5.2) * 0.025;
      sy = 1 + b;
      sx = 1 - b * 0.6;
    } else if (f.state === 'walk') {
      rot = 0.12;
      offY = -Math.abs(Math.sin(this.clockTime * 16)) * 8;
    } else if (f.state === 'crouch') {
      sy = 0.78;
      sx = 1.12;
    } else if (f.state === 'superdash') {
      rot = 0.52;
      sx = 1.15;
      sy = 0.9;
    } else if (isCharging) {
      offX = (Math.random() - 0.5) * 7;
      sy = 0.94;
      sx = 1.07;
    } else if (f.state.startsWith('light') || f.state === 'heavy') {
      const p = f.actionDur > 0 ? Math.sin((f.stateTimer / f.actionDur) * Math.PI) : 0;
      offX = p * 36;
      rot = f.state === 'heavy' ? -0.18 * p : 0.22 * p;
      sx = 1 + 0.14 * p;
      sy = 1 - 0.06 * p;
    } else if (f.state === 'beamFire') {
      offX = -10;
      rot = 0.1;
    } else if (f.state === 'hit' || f.state === 'knockdown') {
      rot = -0.32;
      offX = -14;
    }

    ctx.scale(f.facing, 1);
    ctx.translate(offX, offY);
    ctx.rotate(rot);
    ctx.scale(sx, sy);

    const targetH = 235 * f.def.scale;
    if (sp) {
      const targetW = targetH * (sp.w / sp.h);
      ctx.drawImage(sp.canvas, -targetW / 2, -targetH, targetW, targetH);
    } else {
      // Brief loading silhouette before sprite arrives
      ctx.fillStyle = auraCol;
      ctx.fillRect(-35, -targetH, 70, targetH);
    }

    // Attack Slash Arc during combos / 2H launcher!
    if (f.state.startsWith('light') || f.state === 'heavy') {
      ctx.save();
      ctx.strokeStyle = f.state === 'heavy' ? '#ffea00' : '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(46, -125, 58, -0.9, 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Charging Energy Orb at hands
    if (f.state === 'beamCharge' || f.state === 'ultimate') {
      const orbR = (f.state === 'ultimate' ? 42 : 24) + Math.sin(this.clockTime * 35) * 6;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = f.activeMove ? hexStr(f.activeMove.color) : auraCol;
      ctx.beginPath();
      ctx.arc(44, -118, orbR * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(44, -118, orbR * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    // 3. Crisp 2D Jagged Anime Lightning (SSJ2, SSJ3, SSB, MUI, Ultra Ego, Beast, Sparking!)
    if (showAura && (f.form.lightning || f.sparking || f.state === 'transform')) {
      ctx.save();
      ctx.translate(f.x, -f.y);
      ctx.strokeStyle = f.form.id === 'ultra_ego' ? '#e080ff' : f.form.id === 'beast' ? '#ff4081' : '#80f0ff';
      ctx.lineWidth = 2.6;
      for (let b = 0; b < 4; b++) {
        let lx = (Math.random() - 0.5) * 120;
        let ly = -30 - Math.random() * 190;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        for (let s = 0; s < 4; s++) {
          lx += (Math.random() - 0.5) * 52;
          ly += (Math.random() - 0.5) * 52;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Guard Energy Barrier
    if (f.state === 'guard') {
      ctx.save();
      ctx.strokeStyle = '#00e5ff';
      ctx.fillStyle = 'rgba(0, 229, 255, 0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.x, -f.y - 115, 118, 0, Math.PI * 2);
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
      this.render();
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
    this.render();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.05) {
      this.hudTimer = 0;
      this.emitHud();
    }
  };
}
