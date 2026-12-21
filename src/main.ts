import './style.css';
import { ROSTER_3D } from './game/Roster3D';
import { Engine2D as Combat3D, HudSnapshot3D, StageId3D } from './game/Engine2D';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let selectedP1 = 'goku';
let selectedP2 = 'vegeta';
let selectedStage: StageId3D = 'tournament_of_power';
let selectedMode: 'combat' | 'training' = 'combat';

let lastFormKey = '';
let lastMoveKey = '';

const screenSelect = $('screen-select');
const hudEl = $('hud');
const touchUi = $('touch-ui');

const p1Name = $('p1-name');
const p1Form = $('p1-form');
const p1Hp = $('p1-hp');
const p1HpTrail = $('p1-hp-trail');
const p1HpTxt = $('p1-hp-txt');
const p1Ki = $('p1-ki');
const p1KiTrail = $('p1-ki-trail');
const p1KiTxt = $('p1-ki-txt');
const p1Stock = $('p1-stock');
const p1Spark = $('p1-spark');

const p2Name = $('p2-name');
const p2Form = $('p2-form');
const p2Hp = $('p2-hp');
const p2HpTrail = $('p2-hp-trail');
const p2HpTxt = $('p2-hp-txt');
const p2Ki = $('p2-ki');
const p2KiTrail = $('p2-ki-trail');
const p2KiTxt = $('p2-ki-txt');
const p2Stock = $('p2-stock');
const p2Spark = $('p2-spark');

const hudFps = $('hud-fps');
const hudTimer = $('hud-timer');
const comboEl = $('combo-p1');
const comboHits = $('combo-hits');
const comboDmg = $('combo-dmg');
const announcerEl = $('announcer');
const trainingLab = $('training-lab');

const cineCard = $('cine-card');
const cineTag = $('cine-tag');
const cineTitle = $('cine-title');
const cineQuote = $('cine-quote');

const lblSp1 = $('lbl-sp1');
const lblSp2 = $('lbl-sp2');
const lblUlt = $('lbl-ult');
const tfList = $('tf-list');

const combat = new Combat3D($<HTMLCanvasElement>('canvas3d'), (snap: HudSnapshot3D) => {
  p1Name.textContent = snap.p1.name;
  p1Form.textContent = snap.p1.formShort;
  p1Hp.style.width = `${(snap.p1.hp / snap.p1.maxHp) * 100}%`;
  p1HpTrail.style.width = `${(snap.p1.hpTrail / snap.p1.maxHp) * 100}%`;
  p1HpTxt.textContent = `${snap.p1.hp} / ${snap.p1.maxHp}`;
  p1Ki.style.width = `${snap.p1.ki}%`;
  p1KiTrail.style.width = `${snap.p1.kiTrail}%`;
  p1KiTxt.textContent = `${snap.p1.ki}%`;
  p1Stock.textContent = String(snap.p1.stock);
  p1Spark.classList.toggle('show', snap.p1.sparking);

  p2Name.textContent = snap.p2.name;
  p2Form.textContent = snap.p2.formShort;
  p2Hp.style.width = `${(snap.p2.hp / snap.p2.maxHp) * 100}%`;
  p2HpTrail.style.width = `${(snap.p2.hpTrail / snap.p2.maxHp) * 100}%`;
  p2HpTxt.textContent = `${snap.p2.hp} / ${snap.p2.maxHp}`;
  p2Ki.style.width = `${snap.p2.ki}%`;
  p2KiTrail.style.width = `${snap.p2.kiTrail}%`;
  p2KiTxt.textContent = `${snap.p2.ki}%`;
  p2Stock.textContent = String(snap.p2.stock);
  p2Spark.classList.toggle('show', snap.p2.sparking);

  hudFps.textContent = `${snap.fps} FPS`;
  hudTimer.textContent = selectedMode === 'training' ? '∞' : String(snap.timer);

  comboEl.classList.toggle('show', snap.comboHits >= 2);
  comboHits.textContent = String(snap.comboHits);
  comboDmg.textContent = `${snap.comboDmg} DAÑO`;

  if (snap.announcer) {
    announcerEl.textContent = snap.announcer;
    announcerEl.classList.add('show');
  } else {
    announcerEl.classList.remove('show');
  }

  cineCard.classList.toggle('show', snap.cineActive);
  if (snap.cineActive) {
    cineCard.style.borderLeftColor = snap.cineColor;
    cineTag.textContent = snap.cineTag;
    cineTitle.textContent = snap.cineTitle;
    cineTitle.style.color = snap.cineColor;
    cineQuote.textContent = snap.cineQuote;
  }

  const mKey = `${snap.movesP1.sp1.name}|${snap.movesP1.sp2.name}|${snap.movesP1.ult.name}`;
  if (mKey !== lastMoveKey) {
    lastMoveKey = mKey;
    lblSp1.textContent = `${snap.movesP1.sp1.name} (${snap.movesP1.sp1.ki})`;
    lblSp2.textContent = `${snap.movesP1.sp2.name} (${snap.movesP1.sp2.ki})`;
    lblUlt.textContent = `${snap.movesP1.ult.name} (${snap.movesP1.ult.ki})`;
  }

  const fKey = `${snap.p1.name}:${snap.p1FormIdx}:${snap.formsP1.length}`;
  if (fKey !== lastFormKey) {
    lastFormKey = fKey;
    tfList.innerHTML = '';
    snap.formsP1.forEach((fm, idx) => {
      const btn = document.createElement('button');
      btn.className = `tf-btn ${idx === snap.p1FormIdx ? 'active' : ''}`;
      btn.textContent = `${idx + 1}. ${fm.short}`;
      btn.onclick = () => combat.triggerAction('transform', idx);
      tfList.appendChild(btn);
    });
  }
});

// === CHARACTER SELECT ===
function renderGrids(): void {
  const p1Grid = $('p1-grid');
  const p2Grid = $('p2-grid');
  p1Grid.innerHTML = '';
  p2Grid.innerHTML = '';

  for (const f of ROSTER_3D) {
    const accent = '#' + f.forms[f.forms.length - 1].auraColor.toString(16).padStart(6, '0');
    const mkBtn = (isP1: boolean) => {
      const btn = document.createElement('button');
      const active = isP1 ? f.id === selectedP1 : f.id === selectedP2;
      btn.className = `char-card ${active ? (isP1 ? 'active-p1' : 'active-p2') : ''}`;
      btn.style.setProperty('--card-accent', accent);
      btn.innerHTML = `<b>${f.name}</b><small>${f.saga} • ${f.forms.length} Fases</small>`;
      btn.onclick = () => {
        if (isP1) selectedP1 = f.id;
        else selectedP2 = f.id;
        renderGrids();
        combat.startMatch(selectedP1, selectedP2, selectedStage, selectedMode, false);
      };
      return btn;
    };
    p1Grid.appendChild(mkBtn(true));
    p2Grid.appendChild(mkBtn(false));
  }
}

document.querySelectorAll<HTMLButtonElement>('.stg-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.stg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedStage = btn.dataset.stage as StageId3D;
    combat.startMatch(selectedP1, selectedP2, selectedStage, selectedMode, false);
  };
});

document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMode = btn.dataset.mode as 'combat' | 'training';
  };
});

$('btn-play').onclick = () => {
  screenSelect.classList.remove('active');
  hudEl.classList.add('active');
  trainingLab.classList.toggle('show', selectedMode === 'training');
  if (selectedMode === 'training' && window.innerHeight < 540) {
    trainingLab.classList.add('collapsed');
    $('lab-toggle').textContent = '+';
  }
  combat.startMatch(selectedP1, selectedP2, selectedStage, selectedMode, true);
};

$('btn-menu').onclick = () => {
  hudEl.classList.remove('active');
  trainingLab.classList.remove('show');
  screenSelect.classList.add('active');
  combat.setRunning(false);
};

// Training Lab controls
$('lab-toggle').onclick = () => {
  trainingLab.classList.toggle('collapsed');
  $('lab-toggle').textContent = trainingLab.classList.contains('collapsed') ? '+' : '−';
};
$<HTMLInputElement>('opt-heal').onchange = e => {
  combat.trainingOpts.autoHeal = (e.target as HTMLInputElement).checked;
};
$<HTMLInputElement>('opt-ki').onchange = e => {
  combat.trainingOpts.infKi = (e.target as HTMLInputElement).checked;
};
$<HTMLInputElement>('opt-tf').onchange = e => {
  combat.trainingOpts.freeTransform = (e.target as HTMLInputElement).checked;
};
$<HTMLSelectElement>('opt-dummy').onchange = e => {
  combat.trainingOpts.dummyBehavior = (e.target as HTMLSelectElement).value as 'idle' | 'guard' | 'jump' | 'ai';
};
$('btn-tf-rival').onclick = () => combat.transformRival();
$('btn-reset-pos').onclick = () => combat.resetPositions();
$('btn-swap-chars').onclick = () => {
  hudEl.classList.remove('active');
  trainingLab.classList.remove('show');
  screenSelect.classList.add('active');
  combat.setRunning(false);
};

function setTouchMode(enabled: boolean): void {
  touchUi.classList.toggle('active', enabled);
  document.body.classList.toggle('touch-mode', enabled);
}

$('btn-touch').onclick = () => {
  setTouchMode(!touchUi.classList.contains('active'));
};

if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
  setTouchMode(true);
}

document.querySelectorAll<HTMLButtonElement>('#action-dock button[data-act]').forEach(btn => {
  const act = btn.dataset.act!;
  if (act === 'charge') {
    btn.onpointerdown = () => (combat.input.charge = true);
    btn.onpointerup = btn.onpointerleave = () => (combat.input.charge = false);
  } else {
    btn.onclick = () =>
      combat.triggerAction(
        act as 'light' | 'heavy' | 'kiblast' | 'sp1' | 'sp2' | 'ult' | 'dash' | 'vanish' | 'transform'
      );
  }
});

// === FIGHTERZ 2.5D KEYBOARD CONTROLS ===
const keys = new Set<string>();

function syncKeys(): void {
  combat.input.moveX =
    (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
    (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  combat.input.crouch = keys.has('KeyS') || keys.has('ArrowDown');
  combat.input.charge = keys.has('KeyE');
  combat.input.guard = keys.has('ShiftLeft') || keys.has('ShiftRight');
}

let lastTapLeft = 0;
let lastTapRight = 0;

window.addEventListener('keydown', e => {
  if (e.repeat) return;
  const now = performance.now();
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
    if (now - lastTapLeft < 240) combat.triggerStepDash(-1);
    lastTapLeft = now;
  } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
    if (now - lastTapRight < 240) combat.triggerStepDash(1);
    lastTapRight = now;
  }
  keys.add(e.code);
  syncKeys();

  if (e.code === 'KeyW' || e.code === 'ArrowUp') combat.triggerJump();
  else if (e.code === 'KeyJ') combat.triggerAction('light');
  else if (e.code === 'KeyK') combat.triggerAction('heavy');
  else if (e.code === 'KeyL') combat.triggerAction('kiblast');
  else if (e.code === 'KeyU') combat.triggerAction('sp1');
  else if (e.code === 'KeyI') combat.triggerAction('sp2');
  else if (e.code === 'KeyO') combat.triggerAction('ult');
  else if (e.code === 'KeyQ') combat.triggerAction('dash');
  else if (e.code === 'Space') {
    e.preventDefault();
    combat.triggerAction('vanish');
  } else if (e.code === 'KeyT') combat.triggerAction('transform');
  else if (e.code.startsWith('Digit')) {
    const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
    if (!Number.isNaN(idx) && idx >= 0 && idx <= 7) {
      combat.triggerAction('transform', idx);
    }
  }
});

window.addEventListener('keyup', e => {
  keys.delete(e.code);
  syncKeys();
});

// === MOBILE VIRTUAL JOYSTICK & TOUCH BUTTONS ===
const joyZone = $('joy-zone');
const joyKnob = $('joy-knob');
let joyPointerId: number | null = null;

joyZone.addEventListener('pointerdown', e => {
  joyPointerId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  updateJoy(e.clientX, e.clientY);
});

joyZone.addEventListener('pointermove', e => {
  if (e.pointerId === joyPointerId) updateJoy(e.clientX, e.clientY);
});

const resetJoy = (e: PointerEvent) => {
  if (e.pointerId !== joyPointerId) return;
  joyPointerId = null;
  joyKnob.style.transform = 'translate(-50%, -50%)';
  combat.input.moveX = 0;
  combat.input.crouch = false;
};
joyZone.addEventListener('pointerup', resetJoy);
joyZone.addEventListener('pointercancel', resetJoy);

function updateJoy(cx: number, cy: number): void {
  const rect = joyZone.getBoundingClientRect();
  const dx = cx - (rect.left + rect.width / 2);
  const dy = cy - (rect.top + rect.height / 2);
  const maxR = rect.width * 0.36;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(dist, maxR);
  const ang = Math.atan2(dy, dx);
  const ox = Math.cos(ang) * clamped;
  const oy = Math.sin(ang) * clamped;
  joyKnob.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
  combat.input.moveX = ox / maxR;
  combat.input.crouch = oy / maxR > 0.55;
  if (oy / maxR < -0.65) combat.triggerJump();
}

document.querySelectorAll<HTMLButtonElement>('#touch-ui button[data-t]').forEach(btn => {
  const t = btn.dataset.t!;
  if (t === 'charge' || t === 'guard') {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      combat.input[t] = true;
    });
    const off = () => {
      combat.input[t] = false;
    };
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
  } else if (t === 'jump') {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      combat.triggerJump();
    });
  } else {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      combat.triggerAction(
        t as 'light' | 'heavy' | 'kiblast' | 'sp1' | 'sp2' | 'ult' | 'dash' | 'vanish' | 'transform'
      );
    });
  }
});

renderGrids();

// Optional URL preset params (e.g. ?p1=goku&p2=frieza&f1=2&stage=namek&play=1)
const params = new URLSearchParams(window.location.search);
if (params.has('p1')) selectedP1 = params.get('p1')!;
if (params.has('p2')) selectedP2 = params.get('p2')!;
if (params.has('stage')) selectedStage = params.get('stage') as StageId3D;
if (params.get('touch') === '1') setTouchMode(true);
if (params.get('play') === '1') {
  renderGrids();
  screenSelect.classList.remove('active');
  hudEl.classList.add('active');
  combat.startMatch(selectedP1, selectedP2, selectedStage, selectedMode, true);
  combat.setForms(Number(params.get('f1') || 0), Number(params.get('f2') || 0));
  const demo = params.get('demo');
  if (demo === 'beam') {
    setTimeout(() => combat.triggerAction('sp1'), 350);
  } else if (demo === 'combo') {
    setTimeout(() => combat.triggerAction('dash'), 180);
    setTimeout(() => combat.triggerAction('light'), 620);
    setTimeout(() => combat.triggerAction('light'), 820);
    setTimeout(() => combat.triggerAction('light'), 1020);
  }
}
