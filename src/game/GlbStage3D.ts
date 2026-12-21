import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FighterDef3D, Form3D } from './Roster3D';
import { AnimState2D, StageId3D } from './Engine2D';

interface LoadedSlot {
  key: string;
  group: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  clips: Map<string, THREE.AnimationAction>;
  activeClip: string;
  bones: Record<string, THREE.Bone>;
  restQuat: Record<string, THREE.Quaternion>;
  parentWorldRest: Record<string, THREE.Quaternion>;
  rimUniforms: Array<{ uRimColor: { value: THREE.Color }; uRimStrength: { value: number } }>;
  auraMesh: THREE.Mesh;
}

export interface FighterSync3D {
  x: number;
  y: number;
  facing: 1 | -1;
  state: AnimState2D;
  stateTimer: number;
  actionDur: number;
  def: FighterDef3D;
  form: Form3D;
  sparking: boolean;
}

const PX_TO_WORLD = 0.01; // 100px in Engine2D = 1.0 world unit in 3D

/**
 * Modern 2.5D Three.js Stage + Real .GLB Dragon Ball FighterZ Cel-Shaded Renderer.
 * Automatically loads /models/<id>_<form>.glb or /models/<id>.glb with:
 *  - 3-band FighterZ Toon Cel Shading preserving original .glb textures
 *  - Dynamic Aura Rim Light injected into GLSL fragment shader
 *  - AnimationMixer clip playback + procedural humanoid Mixamo bone fallback
 *  - 4 modern 3D stages (Tournament of Power, Namek, Wasteland, Time Chamber)
 */
export class GlbStage3D {
  public readonly active: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private stageGroup!: THREE.Group;
  private particles!: THREE.Points;
  private gradTex!: THREE.DataTexture;
  private loader = new GLTFLoader();

  private sceneCache = new Map<string, Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] } | null>>();
  private failedUrls = new Set<string>();
  private manifestPromise: Promise<Record<string, string>>;
  private slots: [LoadedSlot | null, LoadedSlot | null] = [null, null];
  private pendingKeys: [string, string] = ['', ''];
  private currentStage: StageId3D | null = null;
  private clock = 0;

  constructor(hostCanvas2D: HTMLCanvasElement) {
    try {
      const parent = hostCanvas2D.parentElement || document.body;
      const glCanvas = document.createElement('canvas');
      glCanvas.id = 'gl-stage-canvas';
      glCanvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none;display:block;';
      hostCanvas2D.style.position = 'fixed';
      hostCanvas2D.style.zIndex = '1';
      parent.insertBefore(glCanvas, hostCanvas2D);

      this.renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(34, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 160);
      this.camera.position.set(0, 2.2, 13.5);

      // Sharp 3-step FighterZ anime cel-shading gradient map
      const gradData = new Uint8Array([72, 72, 72, 255, 200, 200, 200, 255, 255, 255, 255, 255]);
      this.gradTex = new THREE.DataTexture(gradData, 3, 1, THREE.RGBAFormat);
      this.gradTex.minFilter = THREE.NearestFilter;
      this.gradTex.magFilter = THREE.NearestFilter;
      this.gradTex.needsUpdate = true;

      // FighterZ 3-point dramatic lighting (high contrast, zero clay washout)
      this.scene.add(new THREE.AmbientLight(0xd8ecff, 0.50));
      const keyLight = new THREE.DirectionalLight(0xfff5dc, 2.15);
      keyLight.position.set(8, 14, 10);
      this.scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0x66e0ff, 1.15);
      rimLight.position.set(-10, 7, -8);
      this.scene.add(rimLight);

      this.stageGroup = new THREE.Group();
      this.scene.add(this.stageGroup);

      // Floating 3D Ki atmosphere particles
      const pGeo = new THREE.BufferGeometry();
      const verts: number[] = [];
      for (let i = 0; i < 200; i++) {
        verts.push((Math.random() - 0.5) * 32, Math.random() * 11, (Math.random() - 0.5) * 18 - 2);
      }
      pGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      this.particles = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: 0x80f0ff, size: 0.09, transparent: true, opacity: 0.72 })
      );
      this.scene.add(this.particles);

      this.manifestPromise = fetch('/models/manifest.json')
        .then(r => (r.ok ? (r.json() as Promise<Record<string, string>>) : {}))
        .catch(() => ({}));

      this.setStage('tournament_of_power');
      this.active = true;
    } catch {
      this.manifestPromise = Promise.resolve({});
      this.active = false;
    }
  }

  public resize(): void {
    if (!this.active) return;
    const W = window.innerWidth;
    const H = Math.max(1, window.innerHeight);
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(W, H);
  }

  public hasGlb(slotIdx: 0 | 1): boolean {
    return this.active && this.slots[slotIdx] !== null;
  }

  /**
   * Exact pixel projection of the 3D fighter plane (z = 0) onto the 2D VFX overlay canvas
   * so shadows, auras, hit sparks, beams & crescents lock 100% onto 3D models at any aspect ratio.
   */
  public projectWorldToScreen(xPx: number, yPx: number): { x: number; y: number; scale: number } {
    this.camera.updateMatrixWorld();
    const v0 = new THREE.Vector3(xPx * PX_TO_WORLD, yPx * PX_TO_WORLD, 0).project(this.camera);
    const v1 = new THREE.Vector3(xPx * PX_TO_WORLD, (yPx + 100) * PX_TO_WORLD, 0).project(this.camera);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const pxPer100 = Math.abs(v0.y - v1.y) * 0.5 * H;
    return {
      x: (v0.x * 0.5 + 0.5) * W,
      y: (-v0.y * 0.5 + 0.5) * H,
      scale: Math.max(0.25, pxPer100 / 100)
    };
  }

  private makeStageToon(hex: number, emissive = 0x000000, emissiveIntensity = 0): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({
      color: hex,
      gradientMap: this.gradTex,
      emissive,
      emissiveIntensity
    });
  }

  public setStage(stage: StageId3D): void {
    if (!this.active || this.currentStage === stage) return;
    this.currentStage = stage;

    while (this.stageGroup.children.length > 0) {
      this.stageGroup.remove(this.stageGroup.children[0]);
    }

    const pMat = this.particles.material as THREE.PointsMaterial;

    if (stage === 'tournament_of_power') {
      this.scene.background = new THREE.Color('#081329');
      this.scene.fog = new THREE.FogExp2('#0e1f40', 0.022);
      pMat.color.set('#66e8ff');

      // Glowing cylindrical arena floor
      const arena = new THREE.Mesh(
        new THREE.CylinderGeometry(16.5, 17.5, 0.9, 56),
        this.makeStageToon(0x1b2b4a)
      );
      arena.position.y = -0.45;
      this.stageGroup.add(arena);

      const grid = new THREE.GridHelper(32, 24, 0x00e5ff, 0x1e3c68);
      grid.position.y = 0.02;
      this.stageGroup.add(grid);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(16.55, 0.08, 12, 72),
        new THREE.MeshBasicMaterial({ color: 0x00e5ff })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.02;
      this.stageGroup.add(rim);

      // Central Time Pillar
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.05, 18, 24),
        this.makeStageToon(0x16223d)
      );
      pillar.position.set(0, 8.5, -10.5);
      this.stageGroup.add(pillar);

      for (let i = 0; i < 5; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.06, 0.06, 8, 32),
          new THREE.MeshBasicMaterial({ color: 0x00e5ff })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 1.8 + i * 2.6, -10.5);
        this.stageGroup.add(ring);
      }

      // Floating outer ruins
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const monolith = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 3.2 + Math.abs(i) * 0.9, 1.6),
          this.makeStageToon(0x13203b)
        );
        monolith.position.set(i * 4.8, 1.4, -12.5 - Math.abs(i) * 1.4);
        monolith.rotation.z = i * 0.06;
        this.stageGroup.add(monolith);
      }
    } else if (stage === 'namek') {
      this.scene.background = new THREE.Color('#2aa896');
      this.scene.fog = new THREE.Fog('#75e6c8', 16, 46);
      pMat.color.set('#b9f6ca');

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(70, 36),
        this.makeStageToon(0x1f8568)
      );
      floor.rotation.x = -Math.PI / 2;
      this.stageGroup.add(floor);

      const namekGrid = new THREE.GridHelper(64, 32, 0x34d399, 0x15654e);
      namekGrid.position.y = 0.015;
      (namekGrid.material as THREE.Material).transparent = true;
      (namekGrid.material as THREE.Material).opacity = 0.32;
      this.stageGroup.add(namekGrid);

      // Sculpted Namek green mountain domes & Ajisa trees
      for (let i = -4; i <= 4; i++) {
        const hill = new THREE.Mesh(
          new THREE.SphereGeometry(3.2 + (Math.abs(i) % 2) * 1.4, 18, 14),
          this.makeStageToon(0x18735b)
        );
        hill.position.set(i * 5.2, -0.8, -11 - (Math.abs(i) % 3) * 2.2);
        this.stageGroup.add(hill);
      }
    } else if (stage === 'wasteland') {
      this.scene.background = new THREE.Color('#478be0');
      this.scene.fog = new THREE.Fog('#f2c896', 18, 52);
      pMat.color.set('#ffd180');

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(70, 36),
        this.makeStageToon(0xb87b4b)
      );
      floor.rotation.x = -Math.PI / 2;
      this.stageGroup.add(floor);

      const wasteGrid = new THREE.GridHelper(64, 32, 0xfbbf24, 0x7c4a26);
      wasteGrid.position.y = 0.015;
      (wasteGrid.material as THREE.Material).transparent = true;
      (wasteGrid.material as THREE.Material).opacity = 0.28;
      this.stageGroup.add(wasteGrid);

      // Sculpted 3D Desert Canyon Mesas
      for (let i = -4; i <= 4; i++) {
        const h = 4.2 + (Math.abs(i) % 3) * 1.8;
        const mesa = new THREE.Mesh(
          new THREE.CylinderGeometry(1.5, 2.4, h, 7),
          this.makeStageToon(0x96532c)
        );
        mesa.position.set(i * 5.4, h * 0.5 - 0.1, -11.5 - (Math.abs(i) % 2) * 3.0);
        this.stageGroup.add(mesa);
      }
    } else {
      // Habitación del Tiempo
      this.scene.background = new THREE.Color('#eef4fc');
      this.scene.fog = new THREE.Fog('#eef4fc', 16, 44);
      pMat.color.set('#90caf9');

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(80, 44),
        this.makeStageToon(0xe3ebf7)
      );
      floor.rotation.x = -Math.PI / 2;
      this.stageGroup.add(floor);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(3.4, 20, 16),
        this.makeStageToon(0xd0dced)
      );
      dome.position.set(0, 1.5, -13);
      this.stageGroup.add(dome);

      for (const sx of [-5.2, 5.2]) {
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.7, 7.5, 16),
          this.makeStageToon(0xc8d6eb)
        );
        col.position.set(sx, 3.7, -11.5);
        this.stageGroup.add(col);
      }
    }
  }

  private loadModelUrl(url: string): Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] } | null> {
    if (this.failedUrls.has(url)) return Promise.resolve(null);
    if (this.sceneCache.has(url)) return this.sceneCache.get(url)!;

    const p = new Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] } | null>(resolve => {
      if (url.toLowerCase().endsWith('.fbx')) {
        const fbx = new FBXLoader();
        const dir = url.substring(0, url.lastIndexOf('/') + 1);
        fbx.setResourcePath(dir);
        fbx.load(
          url,
          group => resolve({ scene: group, animations: group.animations || [] }),
          undefined,
          () => {
            this.failedUrls.add(url);
            resolve(null);
          }
        );
      } else {
        this.loader.load(
          url,
          (gltf: GLTF) => resolve({ scene: gltf.scene, animations: gltf.animations || [] }),
          undefined,
          () => {
            this.failedUrls.add(url);
            resolve(null);
          }
        );
      }
    });
    this.sceneCache.set(url, p);
    return p;
  }

  /**
   * Converts any loaded .glb material into a crisp FighterZ Anime Cel-Shaded Material
   * preserving original textures while adding 3-step toon shading + dynamic aura rim light!
   */
  private applyFighterZCelShader(
    root: THREE.Object3D,
    def: FighterDef3D,
    form: Form3D,
    modelDir: string
  ): Array<{ uRimColor: { value: THREE.Color }; uRimStrength: { value: number } }> {
    const rimUniforms: Array<{ uRimColor: { value: THREE.Color }; uRimStrength: { value: number } }> = [];
    const texLoader = new THREE.TextureLoader();

    const pickByName = (label: string): { color: number; tex?: string } => {
      const s = label.toLowerCase();
      if (s.includes('hair')) return { color: form.hairColor, tex: 'Hair.png' };
      if (s.includes('face') || s.includes('head')) return { color: def.skin, tex: 'Face.png' };
      if (s.includes('eye')) return { color: 0xffffff, tex: 'Eyes.png' };
      if (s.includes('bust') || s.includes('skin') || s.includes('arm') || s.includes('neck')) return { color: def.skin, tex: 'Bust.png' };
      if (s.includes('pant')) return { color: def.giPrimary, tex: 'Pants.png' };
      if (s.includes('dougi') || s.includes('gi') || s.includes('shirt') || s.includes('torso') || s.includes('chest')) return { color: def.giPrimary, tex: 'Dougi.png' };
      if (s.includes('shoe') || s.includes('boot')) return { color: def.boots, tex: 'Shoes.png' };
      if (s.includes('wrist') || s.includes('belt') || s.includes('obi') || s.includes('cuff')) return { color: def.belt, tex: 'Wrists.png' };
      return { color: def.giPrimary };
    };

    root.traverse(obj => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;

      mesh.visible = true;
      mesh.frustumCulled = false;

      const convertMat = (orig: THREE.Material): THREE.Material => {
        const std = orig as THREE.MeshStandardMaterial;
        const guess = pickByName(`${mesh.name} ${orig.name}`);

        let mapTex: THREE.Texture | null = std.map || null;
        const mapName = (mapTex?.name || '').toLowerCase();
        if (mapTex && (mapName.includes('data00') || (mapTex.image && mapTex.image.complete && mapTex.image.naturalWidth === 0))) {
          mapTex = null;
        }
        if (!mapTex && guess.tex) {
          const candidate = texLoader.load(`${modelDir}${guess.tex}`, undefined, undefined, () => {
            toon.map = null;
            toon.color.setHex(guess.color);
            toon.needsUpdate = true;
          });
          candidate.colorSpace = THREE.SRGBColorSpace;
          mapTex = candidate;
        }

        const toon = new THREE.MeshToonMaterial({
          color: mapTex ? new THREE.Color(0xffffff) : new THREE.Color(guess.color),
          map: mapTex,
          gradientMap: this.gradTex,
          vertexColors: false,
          alphaTest: 0,
          transparent: false,
          opacity: 1,
          side: THREE.DoubleSide
        });

        if (mapTex && mapTex.image instanceof HTMLImageElement) {
          mapTex.image.addEventListener('error', () => {
            toon.map = null;
            toon.color.setHex(guess.color);
            toon.needsUpdate = true;
          });
        }

        const uniforms = {
          uRimColor: { value: new THREE.Color(form.auraColor) },
          uRimStrength: { value: 0.42 }
        };
        rimUniforms.push(uniforms);

        toon.onBeforeCompile = shader => {
          shader.uniforms.uRimColor = uniforms.uRimColor;
          shader.uniforms.uRimStrength = uniforms.uRimStrength;
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
              uniform vec3 uRimColor;
              uniform float uRimStrength;`
            )
            .replace(
              '#include <dithering_fragment>',
              `float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
              float fzRim = pow(1.0 - ndv, 2.5);
              gl_FragColor.rgb += uRimColor * smoothstep(0.32, 0.72, fzRim) * step(0.19, ndv) * uRimStrength;
              float inkEdge = smoothstep(0.11, 0.24, ndv);
              gl_FragColor.rgb = mix(vec3(0.05, 0.05, 0.09), gl_FragColor.rgb, inkEdge);
              #include <dithering_fragment>`
            );
        };
        return toon;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(convertMat);
      } else if (mesh.material) {
        mesh.material = convertMat(mesh.material);
      }
    });

    return rimUniforms;
  }

  public ensureFighterModel(slotIdx: 0 | 1, def: FighterDef3D, form: Form3D): void {
    if (!this.active) return;
    const key = `${def.id}_${form.id}`;
    if (this.pendingKeys[slotIdx] === key) return;
    this.pendingKeys[slotIdx] = key;

    const candidates = [`/models/${def.id}_${form.id}.glb`, `/models/${def.id}.glb`];

    (async () => {
      const manifest = await this.manifestPromise;
      const manifestCandidates: string[] = [];
      if (manifest[key]) manifestCandidates.push(manifest[key]);
      if (manifest[def.id]) manifestCandidates.push(manifest[def.id]);

      const allCandidates = [...manifestCandidates, ...candidates];
      let loaded: { scene: THREE.Object3D; animations: THREE.AnimationClip[] } | null = null;
      let loadedUrl = '';
      for (const url of allCandidates) {
        loaded = await this.loadModelUrl(url);
        if (loaded) {
          loadedUrl = url;
          break;
        }
      }

      if (this.pendingKeys[slotIdx] !== key) return;

      // Remove old slot model if any
      if (this.slots[slotIdx]) {
        this.scene.remove(this.slots[slotIdx]!.group);
        this.slots[slotIdx] = null;
      }
      if (!loaded) return;

      const cloned = SkeletonUtils.clone(loaded.scene);
      const modelDir = loadedUrl.substring(0, loadedUrl.lastIndexOf('/') + 1);
      const rimUniforms = this.applyFighterZCelShader(cloned, def, form, modelDir);

      // Normalize scale, auto-orient face/eyes toward +Z, & align feet to y = 0
      cloned.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(cloned);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Exact front-face detection using eye / face mesh center relative to body center
      let eyeCenter: THREE.Vector3 | null = null;
      let faceCenter: THREE.Vector3 | null = null;
      cloned.traverse(o => {
        if (!(o as THREE.Mesh).isMesh) return;
        const n = o.name.toLowerCase();
        if (!eyeCenter && n.includes('eye')) {
          const mb = new THREE.Box3().setFromObject(o);
          eyeCenter = new THREE.Vector3();
          mb.getCenter(eyeCenter);
        }
        if (!faceCenter && n.includes('face_base')) {
          const mb = new THREE.Box3().setFromObject(o);
          faceCenter = new THREE.Vector3();
          mb.getCenter(faceCenter);
        }
      });
      const frontRef = (eyeCenter || faceCenter) as THREE.Vector3 | null;
      if (frontRef) {
        const dx = frontRef.x - center.x;
        const dz = frontRef.z - center.z;
        if (Math.abs(dx) > Math.abs(dz)) {
          cloned.rotation.y = dx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        } else if (dz < 0) {
          cloned.rotation.y = Math.PI;
        }
        cloned.updateMatrixWorld(true);
        box.setFromObject(cloned);
        box.getSize(size);
        box.getCenter(center);
      } else if (size.z > size.x * 1.18) {
        cloned.rotation.y = -Math.PI * 0.5;
        cloned.updateMatrixWorld(true);
        box.setFromObject(cloned);
        box.getSize(size);
        box.getCenter(center);
      }
      const targetH = 2.45 * def.scale;
      const sc = size.y > 0.001 ? targetH / size.y : 1;
      cloned.scale.setScalar(sc);
      cloned.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);

      const group = new THREE.Group();
      group.add(cloned);

      // Grounded 3D Aura Halo Ring under 3D fighter
      const auraMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 0.92, 32),
        new THREE.MeshBasicMaterial({
          color: form.auraColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.45
        })
      );
      auraMesh.rotation.x = -Math.PI / 2;
      auraMesh.position.y = 0.03;
      group.add(auraMesh);

      // Collect humanoid bones (Mixamo, Budokai, Burst Limit, Xenoverse & standard naming)
      cloned.updateMatrixWorld(true);
      const bones: Record<string, THREE.Bone> = {};
      const restQuat: Record<string, THREE.Quaternion> = {};
      const parentWorldRest: Record<string, THREE.Quaternion> = {};
      const bindBone = (slotName: string, bone: THREE.Bone) => {
        if (!bones[slotName]) {
          bones[slotName] = bone;
          restQuat[slotName] = bone.quaternion.clone();
          const pw = new THREE.Quaternion();
          if (bone.parent) bone.parent.getWorldQuaternion(pw);
          parentWorldRest[slotName] = pw;
        }
      };
      cloned.traverse(o => {
        if ((o as THREE.Bone).isBone) {
          const n = o.name.toLowerCase();
          if (n.includes('hips') || n.includes('pelvis')) bindBone('hips', o as THREE.Bone);
          else if (n.includes('spine2') || n.includes('chest') || n.includes('spine1') || n.includes('spine')) bindBone('spine', o as THREE.Bone);
          else if (n.includes('head')) bindBone('head', o as THREE.Bone);
          else if (n.includes('b_l_arm1') || n.includes('leftarm') || n.includes('upperarm_l') || n.includes('upper_arm_l')) bindBone('lArm', o as THREE.Bone);
          else if (n.includes('b_r_arm1') || n.includes('rightarm') || n.includes('upperarm_r') || n.includes('upper_arm_r')) bindBone('rArm', o as THREE.Bone);
          else if (n.includes('b_l_arm2') || n.includes('leftforearm') || n.includes('forearm_l') || n.includes('l_forearm')) bindBone('lFore', o as THREE.Bone);
          else if (n.includes('b_r_arm2') || n.includes('rightforearm') || n.includes('forearm_r') || n.includes('r_forearm')) bindBone('rFore', o as THREE.Bone);
          else if (n.includes('b_l_leg1') || n.includes('leftupleg') || n.includes('thigh_l') || n.includes('l_thigh')) bindBone('lUpLeg', o as THREE.Bone);
          else if (n.includes('b_r_leg1') || n.includes('rightupleg') || n.includes('thigh_r') || n.includes('r_thigh')) bindBone('rUpLeg', o as THREE.Bone);
          else if (n.includes('b_l_leg2') || n.includes('leftleg') || n.includes('calf_l') || n.includes('shin_l') || n.includes('l_calf')) bindBone('lLeg', o as THREE.Bone);
          else if (n.includes('b_r_leg2') || n.includes('rightleg') || n.includes('calf_r') || n.includes('shin_r') || n.includes('r_calf')) bindBone('rLeg', o as THREE.Bone);
        }
      });

      // Setup AnimationMixer only if the model contains real multi-action clips (>= 3)
      let mixer: THREE.AnimationMixer | null = null;
      const clips = new Map<string, THREE.AnimationAction>();
      if (loaded.animations && loaded.animations.length >= 3) {
        mixer = new THREE.AnimationMixer(cloned);
        for (const clip of loaded.animations) {
          clips.set(clip.name.toLowerCase(), mixer.clipAction(clip));
        }
      }

      this.scene.add(group);
      this.slots[slotIdx] = {
        key,
        group,
        mixer,
        clips,
        activeClip: '',
        bones,
        restQuat,
        parentWorldRest,
        rimUniforms,
        auraMesh
      };
    })();
  }

  private findAction(clips: Map<string, THREE.AnimationAction>, state: AnimState2D): [string, THREE.AnimationAction] | null {
    const matchers: Record<string, string[]> = {
      idle: ['idle', 'stance', 'guard', 'wait'],
      walk: ['walk', 'run', 'dash', 'move'],
      light1: ['punch', 'jab', 'attack', 'combo'],
      light2: ['punch2', 'cross', 'attack', 'combo'],
      light3: ['kick', 'attack', 'combo'],
      light4: ['kick', 'smash', 'attack'],
      heavy: ['uppercut', 'heavy', 'launch', 'attack'],
      jump: ['jump', 'air', 'fall'],
      superdash: ['fly', 'dash', 'run'],
      charge: ['charge', 'power', 'roar'],
      beamCharge: ['cast', 'charge', 'beam', 'kame'],
      beamFire: ['fire', 'beam', 'kame', 'cast'],
      ultimate: ['ult', 'special', 'beam', 'cast'],
      hit: ['hit', 'damage', 'hurt'],
      knockdown: ['knock', 'death', 'fall', 'down'],
      guard: ['block', 'guard', 'defend']
    };
    const keys = matchers[state] || ['idle'];
    for (const k of keys) {
      for (const [name, act] of clips.entries()) {
        if (name.includes(k)) return [name, act];
      }
    }
    const first = clips.entries().next();
    return first.done ? null : first.value;
  }

  private updateSlot(slot: LoadedSlot, f: FighterSync3D, dt: number): void {
    const p = f.actionDur > 0 ? Math.sin(Math.min(1, f.stateTimer / f.actionDur) * Math.PI) : 0;
    const rawP = f.actionDur > 0 ? Math.min(1, f.stateTimer / f.actionDur) : 0;
    const breath = Math.sin(this.clock * 5.2);

    // Whole-body dynamic 3D combat choreography (helps both rigged & unrigged .fbx models look alive!)
    let bodyY = f.y * PX_TO_WORLD;
    let bodyTiltZ = 0; // forward/back lean in 2.5D side view (since group is rotated ±PI*0.46 around Y)
    let bodyScaleY = 1;

    if (f.state === 'walk') {
      bodyY += Math.abs(Math.sin(this.clock * 16)) * 0.08;
      bodyTiltZ = -0.18;
    } else if (f.state === 'crouch') {
      bodyScaleY = 0.84;
      bodyTiltZ = -0.1;
    } else if (f.state === 'superdash') {
      bodyY += 0.14;
      bodyTiltZ = -0.92; // streamlined horizontal air flight!
    } else if (f.state === 'light3' || f.state === 'light4') {
      bodyY += 0.22 * p;
      bodyTiltZ = 0.34 * p; // flying side-kick lean back
    } else if (f.state === 'heavy') {
      bodyY += 0.28 * p;
      bodyTiltZ = 0.22 * p;
    } else if (f.state === 'beamCharge') {
      bodyScaleY = 0.92;
      bodyTiltZ = 0.16;
    } else if (f.state === 'beamFire') {
      bodyTiltZ = -0.22;
    } else if (f.state === 'charge') {
      bodyScaleY = 0.92 + Math.sin(this.clock * 36) * 0.02;
      bodyTiltZ = 0.12;
    } else if (f.state === 'transform') {
      bodyScaleY = rawP < 0.48 ? 0.88 : 1.06;
      bodyTiltZ = rawP < 0.48 ? -0.14 : 0.24;
    } else if (f.state === 'hit') {
      bodyTiltZ = 0.32;
    } else if (f.state === 'knockdown') {
      bodyTiltZ = 1.25;
    }

    const dir = f.facing > 0 ? 1 : -1;
    slot.group.position.set(f.x * PX_TO_WORLD, bodyY, 0);
    slot.group.rotation.order = 'YXZ';
    slot.group.rotation.set(-bodyTiltZ, dir * Math.PI * 0.46, 0);
    slot.group.scale.set(1, bodyScaleY, 1);

    // Update dynamic FighterZ Aura Rim-Light color & intensity
    const isPower = f.state === 'charge' || f.state === 'transform' || f.sparking || f.state === 'ultimate' || f.state === 'superdash';
    const rimStr = isPower ? 1.15 : f.form.id !== 'base' ? 0.58 : 0.3;
    for (const u of slot.rimUniforms) {
      u.uRimColor.value.setHex(f.form.auraColor);
      u.uRimStrength.value = rimStr;
    }
    const aMat = slot.auraMesh.material as THREE.MeshBasicMaterial;
    aMat.color.setHex(f.form.auraColor);
    aMat.opacity = isPower ? 0.78 : f.form.id !== 'base' ? 0.38 : 0.16;
    const pulse = 1 + Math.sin(this.clock * 14) * 0.08;
    slot.auraMesh.scale.setScalar(isPower ? 1.28 * pulse : pulse);

    if (slot.mixer && slot.clips.size > 0) {
      const target = this.findAction(slot.clips, f.state);
      if (target && target[0] !== slot.activeClip) {
        const prev = slot.clips.get(slot.activeClip);
        if (prev) prev.fadeOut(0.1);
        target[1].reset().fadeIn(0.1).play();
        slot.activeClip = target[0];
      }
      slot.mixer.update(dt);
    } else {
      // Full 3D Character-Space Fighting Articulation (Idle Guard, Run, Jump, Flight, Punches, Kicks, Ki, Ultimates, Transform)
      const b = slot.bones;
      const rq = slot.restQuat;
      const pwr = slot.parentWorldRest;
      const smooth = f.state.startsWith('light') || f.state === 'heavy' || f.state === 'rush' || f.state === 'hit' || f.state === 'superdash' ? Math.min(1, dt * 42) : Math.min(1, dt * 24);
      const snap = Math.min(1, p * 1.35);
      // Character space: +Z = forward toward opponent, +Y = up, +X = character left
      const targets: Record<string, [number, number, number]> = {
        hips: [0.06, -0.22, 0],
        spine: [0.22 + breath * 0.03, -0.25, 0],
        head: [-0.14, 0.35, 0],
        lArm: [0, -0.95, -1.05],
        rArm: [0, 0.95, 1.05],
        lFore: [0, -1.45, 0.45],
        rFore: [0, 1.45, -0.45],
        lUpLeg: [-0.42, 0, 0.16],
        rUpLeg: [0.28, 0, -0.16],
        lLeg: [0.68, 0, 0],
        rLeg: [0.35, 0, 0]
      };

      switch (f.state) {
        case 'walk': {
          const w = Math.sin(this.clock * 16);
          targets.spine = [0.28, w * 0.16, 0];
          targets.lUpLeg = [-0.25 + w * 0.68, 0, 0.12];
          targets.rUpLeg = [-0.25 - w * 0.68, 0, -0.12];
          targets.lLeg = [Math.max(0.18, -w * 0.85), 0, 0];
          targets.rLeg = [Math.max(0.18, w * 0.85), 0, 0];
          targets.lArm = [0, -0.85 - w * 0.45, -1.08];
          targets.rArm = [0, 0.85 - w * 0.45, 1.08];
          break;
        }
        case 'jump': {
          targets.spine = [0.16, -0.18, 0];
          targets.rUpLeg = [-0.82, 0, -0.14];
          targets.rLeg = [1.22, 0, 0];
          targets.lUpLeg = [0.25, 0, 0.14];
          targets.lLeg = [0.58, 0, 0];
          targets.lArm = [-0.35, -0.75, -0.85];
          targets.rArm = [-0.35, 0.75, 0.85];
          break;
        }
        case 'crouch': {
          targets.hips = [0.18, -0.2, 0];
          targets.spine = [0.34, -0.22, 0];
          targets.lUpLeg = [-0.88, 0, 0.18];
          targets.lLeg = [1.42, 0, 0];
          targets.rUpLeg = [-0.65, 0, -0.18];
          targets.rLeg = [1.25, 0, 0];
          break;
        }
        case 'superdash': {
          // Streamlined Dragon Ball Air Flight!
          targets.spine = [0.35, 0, 0];
          targets.head = [-0.45, 0, 0];
          targets.rArm = [-0.35, 1.45, 0.25];
          targets.rFore = [0, 0.12, 0];
          targets.lArm = [0.25, 0.45, -1.15];
          targets.lFore = [0, -0.35, 0];
          targets.lUpLeg = [-0.28, 0, 0.08];
          targets.lLeg = [0.88, 0, 0];
          targets.rUpLeg = [0.22, 0, -0.08];
          targets.rLeg = [0.15, 0, 0];
          break;
        }
        case 'light1': {
          targets.hips = [0.08, 0.42 * snap, 0];
          targets.spine = [0.26 * snap, 0.52 * snap, 0];
          targets.lArm = [0, -1.52 * snap, -1.35];
          targets.lFore = [0, -0.12, 0];
          targets.rArm = [0, 0.75, 1.12];
          targets.rFore = [0, 1.65, -0.35];
          break;
        }
        case 'light2': {
          targets.hips = [0.08, -0.48 * snap, 0];
          targets.spine = [0.28 * snap, -0.62 * snap, 0];
          targets.rArm = [0, 1.54 * snap, 1.35];
          targets.rFore = [0, 0.12, 0];
          targets.lArm = [0, -0.75, -1.12];
          targets.lFore = [0, -1.65, 0.35];
          break;
        }
        case 'rush': {
          const fl = Math.sin(this.clock * 42);
          targets.spine = [0.28, fl * 0.42, 0];
          targets.lArm = [0, fl > 0 ? -1.52 : -0.65, -1.25];
          targets.lFore = [0, fl > 0 ? -0.12 : -1.45, 0.2];
          targets.rArm = [0, fl < 0 ? 1.52 : 0.65, 1.25];
          targets.rFore = [0, fl < 0 ? 0.12 : 1.45, -0.2];
          break;
        }
        case 'light3':
        case 'light4': {
          // Vegeta FighterZ Flying Side-Kick!
          targets.hips = [-0.20 * snap, 0.35 * snap, -0.25 * snap];
          targets.spine = [-0.35 * snap, 0.25 * snap, -0.22 * snap];
          targets.rUpLeg = [-1.45 * snap, 0, -0.22];
          targets.rLeg = [0.08, 0, 0];
          targets.lUpLeg = [0.35 * snap, 0, 0.18];
          targets.lLeg = [1.15 * snap, 0, 0];
          targets.lArm = [0, -0.65, -0.45];
          targets.rArm = [0, 0.85, 0.95];
          break;
        }
        case 'heavy': {
          // Explosive 2H Rising Uppercut!
          targets.hips = [-0.10 * snap, -0.35 * snap, 0];
          targets.spine = [-0.32 * snap, -0.42 * snap, 0];
          targets.rArm = [-0.65 * snap, 1.35 * snap, 0.55];
          targets.rFore = [0, 0.35, -0.45];
          break;
        }
        case 'kiblast': {
          targets.spine = [0.18, -0.35, 0];
          targets.rArm = [0, 1.48, 1.35];
          targets.rFore = [0, 0.08, 0];
          break;
        }
        case 'beamCharge': {
          targets.spine = [0.18, -0.58, 0];
          targets.lArm = [0.25, -0.45, -1.15];
          targets.rArm = [0.25, 0.65, 1.15];
          targets.lFore = [0, -1.25, 0.3];
          targets.rFore = [0, 1.25, -0.3];
          break;
        }
        case 'beamFire': {
          targets.spine = [0.28, 0, 0];
          targets.lArm = [0, -1.48, -1.42];
          targets.rArm = [0, 1.48, 1.42];
          targets.lFore = [0, -0.08, 0];
          targets.rFore = [0, 0.08, 0];
          break;
        }
        case 'ultimate': {
          if (rawP < 0.5) {
            targets.spine = [-0.18, 0, 0];
            targets.lArm = [-0.65, -0.45, 0.35];
            targets.rArm = [-0.65, 0.45, -0.35];
            targets.lFore = [0, -0.25, 0];
            targets.rFore = [0, 0.25, 0];
          } else {
            targets.spine = [0.28, 0, 0];
            targets.lArm = [0, -1.48, -1.42];
            targets.rArm = [0, 1.48, 1.42];
            targets.lFore = [0, -0.08, 0];
            targets.rFore = [0, 0.08, 0];
          }
          break;
        }
        case 'charge': {
          targets.spine = [-0.12, 0, 0];
          targets.head = [-0.18, 0, 0];
          targets.lArm = [0.2, -0.55, -0.95];
          targets.rArm = [0.2, 0.55, 0.95];
          targets.lFore = [0, -1.35, 0.35];
          targets.rFore = [0, 1.35, -0.35];
          targets.lUpLeg = [-0.48, 0, 0.24];
          targets.rUpLeg = [-0.48, 0, -0.24];
          targets.lLeg = [0.78, 0, 0];
          targets.rLeg = [0.78, 0, 0];
          break;
        }
        case 'transform': {
          if (rawP < 0.48) {
            targets.spine = [0.28, 0, 0];
            targets.lArm = [0.15, -0.65, -1.05];
            targets.rArm = [0.15, 0.65, 1.05];
          } else {
            targets.spine = [-0.28, 0, 0];
            targets.head = [-0.32, 0, 0];
            targets.lArm = [0.35, 0.45, -0.75];
            targets.rArm = [0.35, -0.45, 0.75];
            targets.lFore = [0, -0.45, 0];
            targets.rFore = [0, 0.45, 0];
          }
          break;
        }
        case 'guard': {
          targets.spine = [0.16, -0.15, 0];
          targets.lArm = [-0.35, -1.15, -1.10];
          targets.rArm = [-0.35, 1.15, 1.10];
          targets.lFore = [0, -1.75, 0.55];
          targets.rFore = [0, 1.75, -0.55];
          break;
        }
        case 'hit':
        case 'knockdown': {
          targets.spine = [f.state === 'knockdown' ? -1.15 : -0.42, 0, 0];
          targets.head = [-0.28, 0, 0];
          targets.lUpLeg = [-0.65, 0, 0.18];
          targets.rUpLeg = [-0.45, 0, -0.18];
          targets.lLeg = [1.05, 0, 0];
          targets.rLeg = [0.95, 0, 0];
          targets.lArm = [0.25, 0.45, -0.65];
          targets.rArm = [0.25, -0.45, 0.65];
          break;
        }
      }

      const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
      const tmpQChar = new THREE.Quaternion();
      const tmpTarget = new THREE.Quaternion();
      for (const [k, [dx, dy, dz]] of Object.entries(targets)) {
        const bone = b[k];
        const rQuat = rq[k];
        const pw = pwr[k];
        if (!bone || !rQuat || !pw) continue;
        // All rigged FBX models facing +Z have b_L_Arm1 on -X and b_R_Arm1 on +X, so flip Y/Z on arms
        const isArm = k === 'lArm' || k === 'rArm' || k === 'lFore' || k === 'rFore';
        tmpQChar.setFromEuler(tmpEuler.set(dx, isArm ? -dy : dy, isArm ? -dz : dz, 'XYZ'));
        tmpTarget.copy(pw).invert().multiply(tmpQChar).multiply(pw).multiply(rQuat);
        bone.quaternion.slerp(tmpTarget, smooth);
      }
    }
  }

  public render(
    dt: number,
    stage: StageId3D,
    camX: number,
    camY: number,
    camZoom: number,
    shakeX: number,
    shakeY: number,
    p1: FighterSync3D,
    p2: FighterSync3D
  ): void {
    if (!this.active) return;
    this.clock += dt;
    this.setStage(stage);

    this.ensureFighterModel(0, p1.def, p1.form);
    this.ensureFighterModel(1, p2.def, p2.form);

    if (this.slots[0]) this.updateSlot(this.slots[0]!, p1, dt);
    if (this.slots[1]) this.updateSlot(this.slots[1]!, p2, dt);

    // Sync 3D camera cleanly with Engine2D's dynamic zoom, pan & screen shake!
    const dist = Math.max(6.2, Math.min(20, 12.2 / Math.max(0.45, camZoom)));
    const cx = (camX + shakeX * 0.4) * PX_TO_WORLD;
    const cy = Math.max(1.2, (camY + 60 + shakeY * 0.4) * PX_TO_WORLD);
    this.camera.position.set(cx, cy + 0.55, dist);
    this.camera.lookAt(cx, cy, 0);

    // Gentle upward Ki particle drift
    this.particles.position.y = (this.clock * 0.4) % 3;
    this.renderer.render(this.scene, this.camera);
  }
}
