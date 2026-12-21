import * as THREE from 'three';

export type StageId3D = 'tournament_of_power' | 'namek' | 'wasteland' | 'time_chamber';

function makeGridTexture(bg: string, line: string, tile = 64): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += tile) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  return tex;
}

export class Arena3D {
  public readonly group: THREE.Group;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private scene: THREE.Scene;
  private normalBg = new THREE.Color(0x0b1526);
  private normalSunIntensity = 1.5;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.hemiLight = new THREE.HemisphereLight(0xd8ecff, 0x334466, 0.95);
    this.scene.add(this.hemiLight);

    // Front-angled FighterZ key light (no heavy shadow-map pass for locked 60 FPS!)
    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.55);
    this.sunLight.position.set(10, 22, 18);
    this.scene.add(this.sunLight);
  }

  /** Darkens the background sky during FighterZ Level 3 Supers & Transformations */
  public setDramaticDarken(active: boolean): void {
    if (active) {
      this.scene.background = new THREE.Color(0x040710);
      this.sunLight.intensity = 2.1;
    } else {
      this.scene.background = this.normalBg;
      this.sunLight.intensity = this.normalSunIntensity;
    }
  }

  public loadStage(stage: StageId3D): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }

    if (stage === 'tournament_of_power') {
      this.normalBg = new THREE.Color(0x0c192e);
      this.normalSunIntensity = 1.55;
      this.scene.background = this.normalBg;
      this.scene.fog = new THREE.FogExp2(0x0d1b30, 0.008);
      this.hemiLight.color.setHex(0x88ddff);
      this.hemiLight.groundColor.setHex(0x1e2840);
      this.sunLight.color.setHex(0xe3f6ff);
      this.sunLight.intensity = this.normalSunIntensity;

      // FighterZ 2.5D Side-Scrolling Stage Floor
      const floorTex = makeGridTexture('#25344d', '#00d2ff', 64);
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(68, 2, 16),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65, metalness: 0.25 })
      );
      floor.position.set(0, -1, -2);
      floor.receiveShadow = true;
      this.group.add(floor);

      // Glowing cyan stage edge bar
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(68, 0.16, 0.35),
        new THREE.MeshBasicMaterial({ color: 0x00e5ff })
      );
      edge.position.set(0, 0.02, 4.2);
      this.group.add(edge);

      // Iconic Central Time Pillar in background
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 2.8, 44, 16),
        new THREE.MeshStandardMaterial({ color: 0x1b2538, roughness: 0.4, metalness: 0.5 })
      );
      pillar.position.set(0, 21, -18);
      this.group.add(pillar);

      for (let h = 4; h <= 34; h += 8) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(2.65, 0.16, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0x00e5ff })
        );
        band.rotation.x = Math.PI / 2;
        band.position.set(0, h, -18);
        this.group.add(band);
      }

      // Floating Null Realm rocks across parallax background
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c3852, roughness: 0.9 });
      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8 + (Math.abs(i) % 3) * 0.9, 0), rockMat);
        rock.position.set(i * 6.5, 4 + (Math.abs(i * 3) % 7) * 1.8, -14 - (Math.abs(i) % 3) * 6);
        rock.rotation.set(i, i * 0.7, 0);
        this.group.add(rock);
      }

      // Cosmic stars
      const starPos = new Float32Array(450 * 3);
      for (let i = 0; i < 450; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 120;
        starPos[i * 3 + 1] = 2 + Math.random() * 48;
        starPos[i * 3 + 2] = -25 - Math.random() * 45;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      this.group.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xb3e5fc, size: 0.65 })));
    } else if (stage === 'namek') {
      this.normalBg = new THREE.Color(0x52d6a8);
      this.normalSunIntensity = 1.5;
      this.scene.background = this.normalBg;
      this.scene.fog = new THREE.FogExp2(0x47c79b, 0.0085);
      this.hemiLight.color.setHex(0xb8ffe2);
      this.hemiLight.groundColor.setHex(0x1f6e5b);
      this.sunLight.color.setHex(0xeafff6);
      this.sunLight.intensity = this.normalSunIntensity;

      const floorTex = makeGridTexture('#2a9d7c', '#1f7a60', 128);
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(72, 2, 16),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 })
      );
      floor.position.set(0, -1, -2);
      floor.receiveShadow = true;
      this.group.add(floor);

      const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 120),
        new THREE.MeshStandardMaterial({ color: 0x0f5c63, roughness: 0.35 })
      );
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.set(0, -1.8, -50);
      this.group.add(ocean);

      // Namek hills & Ajisa trees in 2.5D background
      const hillMat = new THREE.MeshStandardMaterial({ color: 0x1b6e58, roughness: 0.9 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b8e78, roughness: 0.85 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x14528a, roughness: 0.75 });
      for (let i = -4; i <= 4; i++) {
        const hill = new THREE.Mesh(new THREE.ConeGeometry(6 + (Math.abs(i) % 2) * 3, 12 + (Math.abs(i) % 3) * 4, 8), hillMat);
        hill.position.set(i * 11, 4, -22 - (Math.abs(i) % 2) * 8);
        this.group.add(hill);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.65, 6.5, 8), trunkMat);
        trunk.position.set(i * 9 + 3, 3.2, -11);
        this.group.add(trunk);

        const crown = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 10), leafMat);
        crown.position.set(trunk.position.x, 7.2, -11);
        this.group.add(crown);
      }
    } else if (stage === 'wasteland') {
      this.normalBg = new THREE.Color(0x6bb6ff);
      this.normalSunIntensity = 1.65;
      this.scene.background = this.normalBg;
      this.scene.fog = new THREE.FogExp2(0xd6ad80, 0.007);
      this.hemiLight.color.setHex(0xffe8c7);
      this.hemiLight.groundColor.setHex(0x7a4822);
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = this.normalSunIntensity;

      const floorTex = makeGridTexture('#ba7e4d', '#8f5930', 128);
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(74, 2, 18),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92 })
      );
      floor.position.set(0, -1, -2);
      floor.receiveShadow = true;
      this.group.add(floor);

      // Iconic DBZ Wasteland Canyons in 2.5D backdrop
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x99582e, roughness: 0.92 });
      for (let i = -5; i <= 5; i++) {
        const h = 11 + (Math.abs(i * 2) % 4) * 5;
        const mesa = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 5.2, h, 7), rockMat);
        mesa.position.set(i * 9.5, h * 0.5 - 1, -15 - (Math.abs(i) % 3) * 6);
        this.group.add(mesa);
      }
    } else {
      // Habitación del Tiempo 2.5D
      this.normalBg = new THREE.Color(0xeef3fa);
      this.normalSunIntensity = 1.4;
      this.scene.background = this.normalBg;
      this.scene.fog = new THREE.FogExp2(0xeef3fa, 0.01);
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0xcbd5e8);
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = this.normalSunIntensity;

      const floorTex = makeGridTexture('#eef2f8', '#cbd5e8', 64);
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(80, 2, 20),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 })
      );
      floor.position.set(0, -1, -2);
      floor.receiveShadow = true;
      this.group.add(floor);

      const templeMat = new THREE.MeshStandardMaterial({ color: 0xdbe3f0, roughness: 0.5 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(20, 9, 6), templeMat);
      base.position.set(0, 4.5, -18);
      this.group.add(base);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(6.2, 20, 14), templeMat);
      dome.position.set(0, 9, -18);
      this.group.add(dome);
    }
  }
}
