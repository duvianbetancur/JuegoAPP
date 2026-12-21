import * as THREE from 'three';
import { FighterDef3D, Form3D } from './Roster3D';
import {
  createAnimeFaceTexture,
  createAnimeTorsoTexture,
  getAnimeHairBladeGeo
} from './AnimeTextures';

export type AnimState3D =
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

// Crisp 2-tone Arc System Works (Dragon Ball FighterZ) cel-shading ramp
let sharedToonGradient: THREE.DataTexture | null = null;
function getToonGradient(): THREE.DataTexture {
  if (sharedToonGradient) return sharedToonGradient;
  const data = new Uint8Array([
    112, 112, 134, 255,
    112, 112, 134, 255,
    255, 255, 255, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  sharedToonGradient = tex;
  return tex;
}

const outlineMat = new THREE.MeshBasicMaterial({
  color: 0x090b12,
  side: THREE.BackSide
});

export function createToonMat(color: number): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient()
  });
}

function makeAnimeMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  outlineScale = 1.075
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  const outline = new THREE.Mesh(geo, outlineMat);
  outline.scale.setScalar(outlineScale);
  mesh.add(outline);
  return mesh;
}

function lerpVal(cur: number, target: number, alpha: number): number {
  return cur + (target - cur) * Math.min(1, alpha);
}

export class Character3D {
  public readonly def: FighterDef3D;
  public currentForm: Form3D;
  public readonly root: THREE.Group;

  // Articulated 2.5D FighterZ skeleton
  public readonly hips: THREE.Group;
  public readonly spine: THREE.Group;
  public readonly chest: THREE.Group;
  public readonly neck: THREE.Group;
  public readonly head: THREE.Group;
  public readonly hairGroup: THREE.Group;

  public readonly lShoulder: THREE.Group;
  public readonly lElbow: THREE.Group;
  public readonly rShoulder: THREE.Group;
  public readonly rElbow: THREE.Group;

  public readonly lThigh: THREE.Group;
  public readonly lKnee: THREE.Group;
  public readonly rThigh: THREE.Group;
  public readonly rKnee: THREE.Group;
  public readonly tailGroup: THREE.Group;

  // Dynamic materials & cached anime face/torso textures
  private skinMat: THREE.MeshToonMaterial;
  private headMat: THREE.MeshToonMaterial;
  private chestMat: THREE.MeshToonMaterial;
  private giPrimaryMat: THREE.MeshToonMaterial;
  private giSecondaryMat: THREE.MeshToonMaterial;
  private beltMat: THREE.MeshToonMaterial;
  private bootMat: THREE.MeshToonMaterial;
  private hairMat: THREE.MeshToonMaterial;

  private faceTexNormal: THREE.CanvasTexture | null = null;
  private faceTexShout: THREE.CanvasTexture | null = null;
  private torsoTexClean: THREE.CanvasTexture | null = null;
  private torsoTexDamaged: THREE.CanvasTexture | null = null;
  private isDamaged = false;
  private isShouting = false;

  // Layered FighterZ 2.5D Aura, Lightning, Charge Orb & Guard VFX
  public readonly auraGroup: THREE.Group;
  private auraCones: THREE.Mesh[] = [];
  private auraMatOuter: THREE.MeshBasicMaterial;
  private auraMatInner: THREE.MeshBasicMaterial;
  private lightningLines: THREE.LineSegments;
  private lightningMat: THREE.LineBasicMaterial;
  private chargeRings: THREE.Mesh[] = [];
  private chargeRingMat: THREE.MeshBasicMaterial;
  public readonly handOrb: THREE.Mesh;
  private handOrbMat: THREE.MeshBasicMaterial;
  private guardSphere: THREE.Mesh;

  private lightningTimer = 0;

  constructor(def: FighterDef3D) {
    this.def = def;
    this.currentForm = def.forms[0];
    this.root = new THREE.Group();

    const s = def.scale;
    const b = def.bulk;

    this.skinMat = createToonMat(def.skin);
    this.headMat = createToonMat(0xffffff);
    this.giPrimaryMat = createToonMat(def.giPrimary);
    this.giSecondaryMat = createToonMat(def.giSecondary);
    this.chestMat = createToonMat(0xffffff);
    this.beltMat = createToonMat(def.belt);
    this.bootMat = createToonMat(def.boots);
    this.hairMat = createToonMat(this.currentForm.hairColor);

    // === HIPS ===
    this.hips = new THREE.Group();
    this.hips.position.y = 1.06;
    this.root.add(this.hips);

    const pelvisMesh = makeAnimeMesh(
      new THREE.CylinderGeometry(0.24 * b, 0.22 * b, 0.24, 10),
      this.giPrimaryMat
    );
    this.hips.add(pelvisMesh);

    const beltMesh = makeAnimeMesh(
      new THREE.CylinderGeometry(0.27 * b, 0.26 * b, 0.12, 12),
      this.beltMat
    );
    beltMesh.position.y = 0.08;
    this.hips.add(beltMesh);

    if (!def.armor && def.hairStyle !== 'frieza' && def.hairStyle !== 'jiren') {
      const sash = makeAnimeMesh(new THREE.BoxGeometry(0.085, 0.38, 0.03), this.beltMat, 1.12);
      sash.position.set(0.16 * b, -0.11, 0.22 * b);
      sash.rotation.z = 0.28;
      this.hips.add(sash);
    }

    // === SPINE & MUSCULAR FIGHTERZ CHEST ===
    this.spine = new THREE.Group();
    this.spine.position.y = 0.14;
    this.hips.add(this.spine);

    const absMesh = makeAnimeMesh(
      new THREE.CylinderGeometry(0.27 * b, 0.21 * b, 0.28, 10),
      this.chestMat
    );
    absMesh.position.y = 0.14;
    this.spine.add(absMesh);

    this.chest = new THREE.Group();
    this.chest.position.y = 0.28;
    this.spine.add(this.chest);

    // Heroic V-taper torso mapped with FighterZ anime torso texture (facing +Z)
    const torsoMesh = makeAnimeMesh(
      new THREE.CylinderGeometry(0.38 * b, 0.26 * b, 0.45, 12),
      this.chestMat
    );
    torsoMesh.position.y = 0.22;
    torsoMesh.scale.set(1.12, 1, 0.72);
    this.chest.add(torsoMesh);

    if (def.armor) {
      const padGeo = new THREE.BoxGeometry(0.26 * b, 0.085, 0.34 * b);
      const padMat = createToonMat(0xf0b83a);
      const lPad = makeAnimeMesh(padGeo, padMat);
      lPad.position.set(-0.38 * b, 0.44, 0);
      lPad.rotation.z = 0.22;
      this.chest.add(lPad);
      const rPad = makeAnimeMesh(padGeo, padMat);
      rPad.position.set(0.38 * b, 0.44, 0);
      rPad.rotation.z = -0.22;
      this.chest.add(rPad);
    } else if (def.hairStyle === 'frieza') {
      const gem = makeAnimeMesh(
        new THREE.SphereGeometry(0.16 * b, 10, 8),
        this.giSecondaryMat
      );
      gem.scale.set(1.2, 0.85, 0.6);
      gem.position.set(0, 0.24, 0.17 * b);
      this.chest.add(gem);
    }

    // === NECK & ANIME-TEXTURED HEAD (BOCETO A!) ===
    this.neck = new THREE.Group();
    this.neck.position.y = 0.46;
    this.chest.add(this.neck);

    const neckMesh = makeAnimeMesh(
      new THREE.CylinderGeometry(0.1 * b, 0.125 * b, 0.14, 8),
      this.skinMat
    );
    neckMesh.position.y = 0.05;
    this.neck.add(neckMesh);

    this.head = new THREE.Group();
    this.head.position.y = 0.12;
    this.neck.add(this.head);

    // Rotate head sphere by -PI/2 on Y so CanvasTexture center (u=0.5) faces directly +Z!
    const cranium = makeAnimeMesh(new THREE.SphereGeometry(0.225, 16, 14), this.headMat, 1.07);
    cranium.position.y = 0.18;
    cranium.rotation.y = -Math.PI / 2;
    cranium.scale.set(0.98, 1.06, 0.94);
    this.head.add(cranium);

    const jaw = makeAnimeMesh(new THREE.ConeGeometry(0.145, 0.17, 8), this.skinMat, 1.08);
    jaw.rotation.x = Math.PI;
    jaw.position.set(0, 0.045, 0.04);
    jaw.scale.set(0.95, 0.78, 0.88);
    this.head.add(jaw);

    const earGeo = new THREE.SphereGeometry(0.052, 8, 6);
    const lEar = makeAnimeMesh(earGeo, this.skinMat);
    lEar.position.set(-0.21, 0.16, -0.01);
    lEar.scale.set(0.48, 1.18, 0.8);
    this.head.add(lEar);
    const rEar = makeAnimeMesh(earGeo, this.skinMat);
    rEar.position.set(0.21, 0.16, -0.01);
    rEar.scale.set(0.48, 1.18, 0.8);
    this.head.add(rEar);

    this.hairGroup = new THREE.Group();
    this.head.add(this.hairGroup);

    // === MUSCULAR FIGHTERZ ARMS ===
    const buildArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.46 * b, 0.38, 0);
      this.chest.add(shoulder);

      const deltoid = makeAnimeMesh(
        new THREE.SphereGeometry(0.15 * b, 10, 8),
        def.armor ? this.giPrimaryMat : this.skinMat
      );
      shoulder.add(deltoid);

      const upperArm = makeAnimeMesh(
        new THREE.CylinderGeometry(0.118 * b, 0.098 * b, 0.35, 9),
        def.armor ? this.giPrimaryMat : this.skinMat
      );
      upperArm.position.y = -0.18;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.36;
      shoulder.add(elbow);

      const forearm = makeAnimeMesh(
        new THREE.CylinderGeometry(0.102 * b, 0.08 * b, 0.33, 9),
        def.armor ? this.giSecondaryMat : this.skinMat
      );
      forearm.position.y = -0.16;
      elbow.add(forearm);

      const wrist = makeAnimeMesh(
        new THREE.CylinderGeometry(0.092 * b, 0.088 * b, 0.12, 9),
        this.giSecondaryMat
      );
      wrist.position.y = -0.26;
      elbow.add(wrist);

      const fist = makeAnimeMesh(
        new THREE.SphereGeometry(0.098 * b, 9, 8),
        def.armor ? this.giSecondaryMat : this.skinMat
      );
      fist.position.y = -0.35;
      fist.scale.set(1.04, 1.08, 1.15);
      elbow.add(fist);

      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    this.lShoulder = leftArm.shoulder;
    this.lElbow = leftArm.elbow;

    const rightArm = buildArm(1);
    this.rShoulder = rightArm.shoulder;
    this.rElbow = rightArm.elbow;

    this.handOrbMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.handOrb = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), this.handOrbMat);
    this.handOrb.position.set(0, -0.38, 0.14);
    this.handOrb.visible = false;
    this.rElbow.add(this.handOrb);

    // === ATHLETIC FIGHTERZ LEGS ===
    const buildLeg = (side: -1 | 1): { thigh: THREE.Group; knee: THREE.Group } => {
      const thigh = new THREE.Group();
      thigh.position.set(side * 0.175 * b, -0.08, 0);
      this.hips.add(thigh);

      const upperLeg = makeAnimeMesh(
        new THREE.CylinderGeometry(0.162 * b, 0.125 * b, 0.49, 10),
        this.giPrimaryMat
      );
      upperLeg.position.y = -0.24;
      thigh.add(upperLeg);

      const knee = new THREE.Group();
      knee.position.y = -0.49;
      thigh.add(knee);

      const calf = makeAnimeMesh(
        new THREE.CylinderGeometry(0.12 * b, 0.088 * b, 0.44, 9),
        this.bootMat
      );
      calf.position.y = -0.22;
      knee.add(calf);

      const cuff = makeAnimeMesh(
        new THREE.CylinderGeometry(0.13 * b, 0.124 * b, 0.075, 9),
        createToonMat(0xf0b83a)
      );
      cuff.position.y = -0.05;
      knee.add(cuff);

      const foot = makeAnimeMesh(
        new THREE.BoxGeometry(0.16 * b, 0.115, 0.32),
        this.bootMat
      );
      foot.position.set(0, -0.44, 0.07);
      knee.add(foot);

      return { thigh, knee };
    };

    const leftLeg = buildLeg(-1);
    this.lThigh = leftLeg.thigh;
    this.lKnee = leftLeg.knee;

    const rightLeg = buildLeg(1);
    this.rThigh = rightLeg.thigh;
    this.rKnee = rightLeg.knee;

    // Tail
    this.tailGroup = new THREE.Group();
    this.tailGroup.position.set(0, -0.04, -0.2 * b);
    this.hips.add(this.tailGroup);
    if (def.hasTail) {
      const tailMat = createToonMat(def.hairStyle === 'frieza' ? def.skin : 0x8e2438);
      for (let i = 0; i < 5; i++) {
        const seg = makeAnimeMesh(
          new THREE.CylinderGeometry(0.045 - i * 0.005, 0.05 - i * 0.005, 0.24, 7),
          tailMat
        );
        seg.position.set(0, -0.05 + i * 0.06, -0.14 * (i + 1));
        seg.rotation.x = Math.PI * 0.45 - i * 0.15;
        this.tailGroup.add(seg);
      }
    }

    // === LAYERED 2.5D ANIME AURA, LIGHTNING & CONTACT SHADOW (BOCETO B!) ===
    this.auraGroup = new THREE.Group();
    this.root.add(this.auraGroup);

    this.auraMatOuter = new THREE.MeshBasicMaterial({
      color: this.currentForm.auraColor,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.auraMatInner = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Layered jagged anime aura flames
    for (let i = 0; i < 5; i++) {
      const isInner = i < 2;
      const radius = isInner ? 0.58 + i * 0.12 : 0.85 + (i - 2) * 0.18;
      const height = isInner ? 2.55 + i * 0.32 : 3.05 + (i - 2) * 0.38;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(radius, height, 6, 1, true),
        isInner ? this.auraMatInner : this.auraMatOuter
      );
      cone.position.y = height * 0.45;
      cone.rotation.y = (i * Math.PI) / 2.5;
      this.auraGroup.add(cone);
      this.auraCones.push(cone);
    }

    this.chargeRingMat = new THREE.MeshBasicMaterial({
      color: this.currentForm.auraColor,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.1, 20), this.chargeRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.auraGroup.add(ring);
      this.chargeRings.push(ring);
    }

    this.lightningMat = new THREE.LineBasicMaterial({
      color: 0x80f0ff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending
    });
    const maxVerts = 7 * 5 * 2;
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3));
    this.lightningLines = new THREE.LineSegments(lGeo, this.lightningMat);
    this.lightningLines.visible = false;
    this.auraGroup.add(this.lightningLines);

    // Lightweight FighterZ ground contact shadow
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.78, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    this.root.add(shadowDisc);

    this.guardSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.guardSphere.position.y = 1.2;
    this.guardSphere.visible = false;
    this.root.add(this.guardSphere);

    this.root.scale.setScalar(s);
    this.applyForm(this.currentForm);
  }

  private rebuildTextures(): void {
    const form = this.currentForm;
    const skinHex =
      this.def.id === 'frieza'
        ? form.id === 'golden'
          ? 0xf5c518
          : form.id === 'black'
            ? 0x1c1f2b
            : this.def.skin
        : this.def.id === 'piccolo' && form.id === 'orange'
          ? 0xff8a1f
          : this.def.skin;

    const alien =
      this.def.hairStyle === 'frieza'
        ? 'frieza'
        : this.def.hairStyle === 'piccolo'
          ? 'piccolo'
          : this.def.hairStyle === 'jiren'
            ? 'jiren'
            : undefined;

    this.faceTexNormal?.dispose();
    this.faceTexShout?.dispose();
    this.torsoTexClean?.dispose();
    this.torsoTexDamaged?.dispose();

    this.faceTexNormal = createAnimeFaceTexture(skinHex, form.eyeColor, form.hairColor, {
      shout: false,
      damaged: this.isDamaged,
      ssj3: form.hairMode === 'ssj3',
      alien
    });
    this.faceTexShout = createAnimeFaceTexture(skinHex, form.eyeColor, form.hairColor, {
      shout: true,
      damaged: this.isDamaged,
      ssj3: form.hairMode === 'ssj3',
      alien
    });

    this.torsoTexClean = createAnimeTorsoTexture(this.def, form, false);
    this.torsoTexDamaged = createAnimeTorsoTexture(this.def, form, true);

    this.headMat.map = this.isShouting ? this.faceTexShout : this.faceTexNormal;
    this.headMat.needsUpdate = true;

    this.chestMat.map = this.isDamaged ? this.torsoTexDamaged : this.torsoTexClean;
    this.chestMat.needsUpdate = true;
  }

  /** Triggers Boceto B Dynamic Battle Damage when HP < 50%! */
  public setBattleDamage(damaged: boolean): void {
    if (this.isDamaged === damaged) return;
    this.isDamaged = damaged;
    this.rebuildTextures();
  }

  public applyForm(form: Form3D): void {
    this.currentForm = form;
    this.hairMat.color.setHex(form.hairColor);
    this.auraMatOuter.color.setHex(form.auraColor);
    this.chargeRingMat.color.setHex(form.auraColor);

    // Subtle FighterZ aura rim-tint on hair when transformed!
    const isTransformed = form.id !== 'base' && form.id !== 'final' && form.id !== 'perfect';
    this.hairMat.emissive.setHex(isTransformed ? form.auraColor : 0x000000);
    this.hairMat.emissiveIntensity = isTransformed ? 0.22 : 0;

    if (form.id === 'ultra_ego' || form.id === 'black') this.lightningMat.color.setHex(0xd580ff);
    else if (form.id === 'beast' || form.id === 'rose') this.lightningMat.color.setHex(0xff4081);
    else if (form.id === 'lssj') this.lightningMat.color.setHex(0x69f0ae);
    else this.lightningMat.color.setHex(0x80f0ff);

    if (this.def.id === 'frieza') {
      const bodyCol = form.id === 'golden' ? 0xf5c518 : form.id === 'black' ? 0x1c1f2b : this.def.skin;
      const gemCol = form.id === 'black' ? 0x6a1b9a : this.def.giSecondary;
      this.skinMat.color.setHex(bodyCol);
      this.giPrimaryMat.color.setHex(bodyCol);
      this.bootMat.color.setHex(bodyCol);
      this.giSecondaryMat.color.setHex(gemCol);
    } else if (this.def.id === 'piccolo') {
      this.skinMat.color.setHex(form.id === 'orange' ? 0xff8a1f : this.def.skin);
    }

    this.rebuildTextures();
    this.rebuildBladeHair(form);
  }

  /** Sculpted curved flat-blade anime hair (Boceto A!) instead of plain cones */
  private rebuildBladeHair(form: Form3D): void {
    while (this.hairGroup.children.length > 0) {
      this.hairGroup.remove(this.hairGroup.children[0]);
    }

    const bladeGeo = getAnimeHairBladeGeo();

    const addBlade = (
      x: number, y: number, z: number,
      rx: number, ry: number, rz: number,
      sx: number, sy: number, sz = 1.0,
      mat: THREE.Material = this.hairMat
    ) => {
      const mesh = makeAnimeMesh(bladeGeo, mat, 1.09);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.scale.set(sx, sy, sz);
      this.hairGroup.add(mesh);
    };

    const mode = form.hairMode;
    if (mode === 'bald') return;

    if (mode === 'frieza') {
      const dome = makeAnimeMesh(
        new THREE.SphereGeometry(0.205, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        createToonMat(form.hairColor),
        1.06
      );
      dome.position.set(0, 0.21, -0.01);
      this.hairGroup.add(dome);
      return;
    }

    if (mode === 'piccolo') {
      addBlade(-0.07, 0.34, 0.14, 0.65, 0, 0.25, 0.25, 0.24, 0.3, this.skinMat);
      addBlade(0.07, 0.34, 0.14, 0.65, 0, -0.25, 0.25, 0.24, 0.3, this.skinMat);
      return;
    }

    const cap = makeAnimeMesh(
      new THREE.SphereGeometry(0.228, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.hairMat,
      1.06
    );
    cap.position.set(0, 0.19, -0.02);
    this.hairGroup.add(cap);

    if (mode === 'ssj3') {
      // Massive cascading golden blade-mane down the back!
      addBlade(0, 0.35, 0.02, -0.1, 0, 0, 1.0, 0.38);
      addBlade(-0.14, 0.32, -0.02, -0.18, 0, 0.45, 0.85, 0.34);
      addBlade(0.14, 0.32, -0.02, -0.18, 0, -0.45, 0.85, 0.34);
      addBlade(0.02, 0.29, 0.2, 2.72, 0, -0.06, 0.42, 0.24);
      for (let i = 0; i < 7; i++) {
        const ang = (i - 3) * 0.22;
        addBlade(Math.sin(ang) * 0.2, 0.24, -0.16, -2.55, 0, ang * 0.45, 1.05, 0.72);
      }
      for (let i = 0; i < 5; i++) {
        const ang = (i - 2) * 0.26;
        addBlade(Math.sin(ang) * 0.18, -0.16, -0.28, -2.9, 0, ang * 0.4, 1.0, 0.68);
      }
      return;
    }

    if (mode === 'beast') {
      // Gohan Beast / Broly Full Power huge sweeping anime hair blades!
      addBlade(0, 0.34, -0.04, -0.28, 0, 0, 1.25, 0.68);
      addBlade(-0.15, 0.32, -0.06, -0.32, 0, 0.38, 1.08, 0.6);
      addBlade(0.15, 0.32, -0.06, -0.32, 0, -0.38, 1.08, 0.6);
      addBlade(-0.22, 0.24, -0.06, -0.22, 0, 0.78, 0.9, 0.48);
      addBlade(0.22, 0.24, -0.06, -0.22, 0, -0.78, 0.9, 0.48);
      addBlade(0, 0.26, -0.18, -0.82, 0, 0, 1.15, 0.56);
      addBlade(0.03, 0.3, 0.21, 2.68, 0, -0.1, 0.45, 0.28);
      return;
    }

    if (mode === 'ssj4') {
      addBlade(0, 0.34, 0, -0.08, 0, 0, 1.1, 0.44);
      addBlade(-0.16, 0.3, -0.04, -0.18, 0, 0.52, 0.95, 0.42);
      addBlade(0.16, 0.3, -0.04, -0.18, 0, -0.52, 0.95, 0.42);
      addBlade(-0.22, 0.22, -0.1, -2.45, 0, -0.42, 0.88, 0.48);
      addBlade(0.22, 0.22, -0.1, -2.45, 0, 0.42, 0.88, 0.48);
      addBlade(0, 0.2, -0.18, -2.68, 0, 0, 1.1, 0.5);
      addBlade(-0.07, 0.3, 0.2, 2.55, 0, 0.2, 0.38, 0.21);
      addBlade(0.07, 0.3, 0.2, 2.55, 0, -0.2, 0.38, 0.21);
      return;
    }

    const isVegeta = this.def.hairStyle === 'vegeta';
    const isTall = mode === 'spiky' || mode === 'ssj2';
    const tallMult = mode === 'ssj2' ? 1.28 : isTall ? 1.15 : 1.0;

    if (isVegeta) {
      // Iconic Vegeta flame-shaped upright blade crown (Boceto B!)
      addBlade(0, 0.33, -0.02, -0.05, 0, 0, 1.18, 0.5 * tallMult);
      addBlade(-0.12, 0.3, -0.04, -0.1, 0, 0.24, 0.95, 0.42 * tallMult);
      addBlade(0.12, 0.3, -0.04, -0.1, 0, -0.24, 0.95, 0.42 * tallMult);
      addBlade(-0.19, 0.24, -0.08, -0.16, 0, 0.52, 0.82, 0.32);
      addBlade(0.19, 0.24, -0.08, -0.16, 0, -0.52, 0.82, 0.32);
      addBlade(0, 0.26, -0.16, -0.5, 0, 0, 1.0, 0.38);
    } else if (!isTall && this.def.hairStyle === 'goku') {
      // Iconic Goku Base asymmetrical swept anime blades!
      addBlade(0.02, 0.34, -0.04, -0.14, 0, -0.12, 0.95, 0.4);
      addBlade(-0.18, 0.3, -0.04, -0.1, 0, 0.95, 0.95, 0.45);
      addBlade(-0.2, 0.2, -0.08, -0.1, 0, 1.38, 0.85, 0.4);
      addBlade(0.18, 0.32, -0.04, -0.1, 0, -0.84, 1.0, 0.48);
      addBlade(0.21, 0.22, -0.08, -0.1, 0, -1.28, 0.85, 0.4);
      addBlade(0, 0.24, -0.18, -1.02, 0, 0, 1.0, 0.38);
      addBlade(-0.08, 0.31, 0.19, 2.52, 0, 0.25, 0.38, 0.17);
      addBlade(0.06, 0.31, 0.19, 2.56, 0, -0.15, 0.4, 0.18);
    } else {
      // Sharp SSJ / SSJ2 / SSB / MUI FighterZ upright hair blades (Boceto A!)
      addBlade(0, 0.34, -0.02, -0.1, 0, 0, 1.12, 0.48 * tallMult);
      addBlade(-0.14, 0.31, -0.04, -0.14, 0, 0.4, 0.96, 0.44 * tallMult);
      addBlade(0.14, 0.31, -0.04, -0.14, 0, -0.4, 0.96, 0.44 * tallMult);
      addBlade(-0.22, 0.24, -0.08, -0.2, 0, 0.84, 0.86, 0.38);
      addBlade(0.22, 0.24, -0.08, -0.2, 0, -0.84, 0.86, 0.38);
      addBlade(0, 0.26, -0.17, -0.72, 0, 0, 1.02, 0.42);
      if (mode === 'ssj2') {
        // Iconic SSJ2 single central sharp front bang!
        addBlade(0.01, 0.3, 0.2, 2.66, 0, -0.05, 0.42, 0.23);
      } else {
        addBlade(-0.08, 0.3, 0.19, 2.56, 0, 0.22, 0.38, 0.19);
        addBlade(0.08, 0.3, 0.19, 2.56, 0, -0.22, 0.38, 0.19);
      }
    }
  }

  private updateLightning(): void {
    const pos = this.lightningLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    let idx = 0;
    for (let b = 0; b < 7; b++) {
      const baseAngle = Math.random() * Math.PI * 2;
      let cx = Math.cos(baseAngle) * (0.55 + Math.random() * 0.48);
      let cy = 0.2 + Math.random() * 1.45;
      let cz = Math.sin(baseAngle) * (0.55 + Math.random() * 0.48);
      for (let s = 0; s < 5; s++) {
        const nx = cx + (Math.random() - 0.5) * 0.46;
        const ny = cy + (Math.random() - 0.35) * 0.48;
        const nz = cz + (Math.random() - 0.5) * 0.46;
        pos.setXYZ(idx++, cx, cy, cz);
        pos.setXYZ(idx++, nx, ny, nz);
        cx = nx;
        cy = ny;
        cz = nz;
      }
    }
    pos.needsUpdate = true;
  }

  public updateAnimation(
    state: AnimState3D,
    stateTimer: number,
    actionDur: number,
    time: number,
    dt: number,
    isSparking: boolean,
    isTransformed: boolean
  ): void {
    // Dynamic shouting face during attacks, charge, beams, transforms & hits!
    const shouldShout =
      state === 'charge' ||
      state === 'transform' ||
      state === 'beamFire' ||
      state === 'ultimate' ||
      state === 'heavy' ||
      state === 'hit';
    if (shouldShout !== this.isShouting) {
      this.isShouting = shouldShout;
      this.headMat.map = shouldShout ? this.faceTexShout : this.faceTexNormal;
      this.headMat.needsUpdate = true;
    }

    const k = Math.min(1, dt * 24);
    const p = actionDur > 0 ? Math.min(1, stateTimer / actionDur) : 0;

    let hipY = 1.05 + Math.sin(time * 4.4) * 0.03;
    let hipRotX = 0;
    let hipRotY = 0;
    let spineRotX = 0.1;
    let spineRotY = -0.38;
    let headRotX = 0;

    let lShX = -0.88, lShY = 0, lShZ = 0.26, lElX = -1.28;
    let rShX = -1.08, rShY = 0, rShZ = -0.22, rElX = -1.18;

    let lThX = -0.26, lThZ = 0.17, lKnX = 0.38;
    let rThX = 0.24, rThZ = -0.17, rKnX = 0.3;

    switch (state) {
      case 'idle': {
        lShX = -0.88 + Math.sin(time * 4.4) * 0.06;
        rShX = -1.08 - Math.sin(time * 4.4) * 0.06;
        break;
      }
      case 'walk': {
        const w = Math.sin(time * 15);
        hipY = 1.0 + Math.abs(w) * 0.05;
        spineRotX = 0.3;
        spineRotY = 0;
        lThX = w * 0.76;
        lKnX = Math.max(0.1, -w * 0.8);
        rThX = -w * 0.76;
        rKnX = Math.max(0.1, w * 0.8);
        lShX = -w * 0.58 - 0.38;
        rShX = w * 0.58 - 0.38;
        break;
      }
      case 'crouch': {
        hipY = 0.7;
        spineRotX = 0.32;
        lThX = -0.88;
        lKnX = 1.48;
        rThX = -0.78;
        rKnX = 1.38;
        lShX = -1.08;
        rShX = -1.12;
        break;
      }
      case 'jump': {
        hipY = 1.12;
        spineRotX = 0.2;
        lThX = -0.7;
        lKnX = 1.18;
        rThX = -0.26;
        rKnX = 0.58;
        lShZ = 0.58;
        rShZ = -0.58;
        break;
      }
      case 'superdash': {
        hipRotX = 1.28;
        headRotX = -0.98;
        spineRotY = 0;
        lShX = 0.52;
        lShZ = 0.24;
        lElX = -0.2;
        rShX = -2.8;
        rShZ = -0.12;
        rElX = -0.06;
        lThX = 0.24;
        lKnX = 0.72;
        rThX = 0.08;
        rKnX = 0.2;
        break;
      }
      case 'charge': {
        const vib = Math.sin(time * 54) * 0.045;
        hipY = 0.84 + vib;
        spineRotX = -0.16;
        spineRotY = 0;
        headRotX = -0.32;
        lShX = 0.4 + vib;
        lShZ = 0.72;
        lElX = -1.72;
        rShX = 0.4 - vib;
        rShZ = -0.72;
        rElX = -1.72;
        lThX = -0.58;
        lThZ = 0.36;
        lKnX = 0.96;
        rThX = -0.58;
        rThZ = -0.36;
        rKnX = 0.96;
        break;
      }
      case 'light1': {
        // Aggressive FighterZ extended lead jab!
        const hit = Math.sin(p * Math.PI);
        spineRotX = 0.22 * hit;
        spineRotY = 0.52 * hit;
        lShX = -1.72 * hit - 0.5 * (1 - hit);
        lElX = -0.05 * hit - 1.1 * (1 - hit);
        break;
      }
      case 'light2': {
        // Power cross with full shoulder twist!
        const hit = Math.sin(p * Math.PI);
        spineRotX = 0.24 * hit;
        spineRotY = -0.78 * hit;
        rShX = -1.76 * hit - 0.5 * (1 - hit);
        rElX = -0.05 * hit - 1.1 * (1 - hit);
        break;
      }
      case 'light3': {
        // High snap kick!
        const kick = Math.sin(p * Math.PI);
        spineRotX = -0.32 * kick;
        hipRotY = -0.48 * kick;
        rThX = -1.8 * kick;
        rKnX = 0.06;
        lShZ = 0.76;
        rShZ = -0.76;
        break;
      }
      case 'light4': {
        const kick = Math.sin(p * Math.PI);
        hipRotY = p * Math.PI * 2;
        lThX = -1.62 * kick;
        lKnX = 0.08;
        lShZ = 0.8;
        rShZ = -0.8;
        break;
      }
      case 'heavy': {
        // Soaring FighterZ 2H Uppercut Launcher (Boceto B!)
        const hit = Math.sin(p * Math.PI);
        hipY = 1.06 + hit * 0.48;
        spineRotY = -0.85 * hit;
        spineRotX = -0.34 * hit;
        rShX = -2.68 * hit;
        rElX = -0.2;
        lShX = 0.5;
        break;
      }
      case 'kiblast': {
        spineRotY = -0.38;
        rShX = -1.58;
        rElX = -0.08;
        lShX = -0.62;
        break;
      }
      case 'beamCharge': {
        const vib = Math.sin(time * 44) * 0.035;
        hipY = 0.88;
        spineRotY = -0.82;
        spineRotX = 0.2;
        lShX = -0.45 + vib;
        lShY = -0.58;
        lShZ = -0.25;
        lElX = -1.28;
        rShX = 0.2 + vib;
        rShZ = -0.48;
        rElX = -1.38;
        lThX = -0.5;
        lKnX = 0.84;
        rThX = 0.3;
        rKnX = 0.48;
        break;
      }
      case 'beamFire': {
        hipY = 0.94;
        spineRotX = 0.28;
        spineRotY = 0;
        lShX = -1.62;
        lShZ = -0.18;
        lElX = -0.06;
        rShX = -1.62;
        rShZ = 0.18;
        rElX = -0.06;
        lThX = -0.42;
        lKnX = 0.6;
        rThX = 0.34;
        rKnX = 0.38;
        break;
      }
      case 'rush': {
        const fl = Math.sin(time * 40);
        spineRotX = 0.34;
        spineRotY = fl * 0.58;
        lShX = fl > 0 ? -1.68 : -0.4;
        lElX = fl > 0 ? -0.08 : -1.3;
        rShX = fl < 0 ? -1.68 : -0.4;
        rElX = fl < 0 ? -0.08 : -1.3;
        break;
      }
      case 'ultimate': {
        spineRotY = 0;
        if (p < 0.48) {
          spineRotX = -0.22;
          headRotX = -0.34;
          lShX = -2.88;
          lShZ = 0.38;
          lElX = -0.14;
          rShX = -2.88;
          rShZ = -0.38;
          rElX = -0.14;
        } else {
          spineRotX = 0.28;
          lShX = -1.62;
          lShZ = -0.14;
          lElX = -0.06;
          rShX = -1.62;
          rShZ = 0.14;
          rElX = -0.06;
        }
        break;
      }
      case 'transform': {
        const vib = Math.sin(time * 60) * 0.065;
        spineRotY = 0;
        if (p < 0.48) {
          hipY = 0.82 + vib;
          spineRotX = 0.3;
          headRotX = 0.24;
          lShX = -0.62;
          lShZ = 0.38;
          lElX = -1.72;
          rShX = -0.62;
          rShZ = -0.38;
          rElX = -1.72;
          lThX = -0.64;
          lThZ = 0.36;
          lKnX = 1.04;
          rThX = -0.64;
          rThZ = -0.36;
          rKnX = 1.04;
        } else {
          hipY = 1.18 + vib;
          spineRotX = -0.28;
          headRotX = -0.44;
          lShX = 0.48;
          lShZ = 1.02;
          lElX = -1.08;
          rShX = 0.48;
          rShZ = -1.02;
          rElX = -1.08;
          lThX = -0.26;
          lThZ = 0.32;
          lKnX = 0.42;
          rThX = -0.26;
          rThZ = -0.32;
          rKnX = 0.42;
        }
        break;
      }
      case 'guard': {
        hipY = 0.92;
        spineRotX = 0.12;
        spineRotY = 0;
        lShX = -1.2;
        lShZ = -0.38;
        lElX = -1.5;
        rShX = -1.2;
        rShZ = 0.38;
        rElX = -1.5;
        lThX = -0.36;
        lKnX = 0.6;
        rThX = 0.24;
        rKnX = 0.38;
        break;
      }
      case 'hit': {
        spineRotX = -0.54;
        headRotX = -0.4;
        lShX = 0.34;
        lShZ = 0.78;
        rShX = 0.34;
        rShZ = -0.78;
        break;
      }
      case 'knockdown': {
        hipY = 0.42;
        hipRotX = -1.48;
        lShZ = 0.9;
        rShZ = -0.9;
        break;
      }
    }

    this.hips.position.y = lerpVal(this.hips.position.y, hipY, k);
    this.hips.rotation.x = lerpVal(this.hips.rotation.x, hipRotX, k);
    this.hips.rotation.y = lerpVal(this.hips.rotation.y, hipRotY, k);
    this.spine.rotation.x = lerpVal(this.spine.rotation.x, spineRotX, k);
    this.spine.rotation.y = lerpVal(this.spine.rotation.y, spineRotY, k);
    this.head.rotation.x = lerpVal(this.head.rotation.x, headRotX, k);

    this.lShoulder.rotation.x = lerpVal(this.lShoulder.rotation.x, lShX, k);
    this.lShoulder.rotation.y = lerpVal(this.lShoulder.rotation.y, lShY, k);
    this.lShoulder.rotation.z = lerpVal(this.lShoulder.rotation.z, lShZ, k);
    this.lElbow.rotation.x = lerpVal(this.lElbow.rotation.x, lElX, k);

    this.rShoulder.rotation.x = lerpVal(this.rShoulder.rotation.x, rShX, k);
    this.rShoulder.rotation.y = lerpVal(this.rShoulder.rotation.y, rShY, k);
    this.rShoulder.rotation.z = lerpVal(this.rShoulder.rotation.z, rShZ, k);
    this.rElbow.rotation.x = lerpVal(this.rElbow.rotation.x, rElX, k);

    this.lThigh.rotation.x = lerpVal(this.lThigh.rotation.x, lThX, k);
    this.lThigh.rotation.z = lerpVal(this.lThigh.rotation.z, lThZ, k);
    this.lKnee.rotation.x = lerpVal(this.lKnee.rotation.x, lKnX, k);

    this.rThigh.rotation.x = lerpVal(this.rThigh.rotation.x, rThX, k);
    this.rThigh.rotation.z = lerpVal(this.rThigh.rotation.z, rThZ, k);
    this.rKnee.rotation.x = lerpVal(this.rKnee.rotation.x, rKnX, k);

    if (this.def.hasTail) {
      this.tailGroup.rotation.y = Math.sin(time * 4.5) * 0.34;
    }

    // Aura, Rim Glow & Lightning (Boceto B!)
    const charging = state === 'charge' || state === 'transform';
    const showAura = charging || isSparking || isTransformed || state === 'superdash' || state === 'ultimate';
    this.auraGroup.visible = showAura;

    // Subtle rim emissive glow on torso during Sparking! or Charge
    this.chestMat.emissive.setHex(showAura ? this.currentForm.auraColor : 0x000000);
    this.chestMat.emissiveIntensity = charging || isSparking ? 0.2 : isTransformed ? 0.08 : 0;

    if (showAura) {
      const intensity = state === 'transform' ? 1.65 : charging || isSparking ? 1.35 : 0.8;
      this.auraMatOuter.opacity = Math.min(0.62, 0.28 * intensity + Math.sin(time * 24) * 0.06);
      this.auraMatInner.opacity = Math.min(0.48, 0.2 * intensity + Math.cos(time * 28) * 0.05);

      for (let i = 0; i < this.auraCones.length; i++) {
        const c = this.auraCones[i];
        c.rotation.y += dt * (i % 2 === 0 ? 3.6 : -2.9);
        const pulse = 1 + Math.sin(time * 22 + i * 1.4) * 0.14;
        c.scale.set(intensity * pulse, intensity * (0.95 + Math.cos(time * 20 + i) * 0.12), intensity * pulse);
      }

      for (let i = 0; i < this.chargeRings.length; i++) {
        const ring = this.chargeRings[i];
        ring.visible = charging || isSparking;
        if (ring.visible) {
          const cycle = (time * 2.0 + i * 0.33) % 1;
          ring.position.y = cycle * 2.85;
          const sc = 0.72 + cycle * 1.18;
          ring.scale.set(sc, sc, 1);
        }
      }

      const showLightning = Boolean(this.currentForm.lightning) || isSparking || state === 'transform';
      this.lightningLines.visible = showLightning;
      if (showLightning) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 0.048;
          this.updateLightning();
        }
      }
    }

    this.handOrb.visible = state === 'beamCharge' || (state === 'ultimate' && p < 0.48);
    if (this.handOrb.visible) {
      const orbPulse = 0.85 + Math.sin(time * 36) * 0.25;
      this.handOrb.scale.setScalar(state === 'ultimate' ? orbPulse * 1.9 : orbPulse);
    }

    this.guardSphere.visible = state === 'guard';
    if (this.guardSphere.visible) {
      this.guardSphere.rotation.y += dt * 3;
    }
  }

  public setHandOrbColor(hex: number): void {
    this.handOrbMat.color.setHex(hex);
  }
}
