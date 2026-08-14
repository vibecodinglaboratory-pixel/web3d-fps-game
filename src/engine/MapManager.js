import * as THREE from 'three';
import { audioManager } from './AudioManager.js';

export class MapManager {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.impactParticles = [];
    this.explosiveBarrels = [];
    this.dustParticles = null;

    this.initLighting();
    this.buildAscentMap();
    this.buildTacticalFPSAssets();
    this.initFloatingClouds();
  }

  initLighting() {
    // 1. Italian Daylight Sky & Ground Fill Light (Comfortable soft fill)
    const hemiLight = new THREE.HemisphereLight(0xfff0dd, 0x556677, 0.7);
    this.scene.add(hemiLight);

    // 2. Ambient Fill Light
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);

    // 3. Sun Light Positioned BEHIND Player (Shines ON ENEMIES instead of blinding player eyes!)
    const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.2);
    sunLight.position.set(-20, 90, 80);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 4096;
    sunLight.shadow.mapSize.height = 4096;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 300;
    const d = 90;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0003;
    this.scene.add(sunLight);

    // Site A & Site B Spotlights
    const spotA = new THREE.SpotLight(0x00f0ff, 1.8, 90, Math.PI / 4, 0.4, 1);
    spotA.position.set(38, 30, -20);
    spotA.target.position.set(38, 0, -20);
    this.scene.add(spotA, spotA.target);

    const spotB = new THREE.SpotLight(0x00f0ff, 1.8, 90, Math.PI / 4, 0.4, 1);
    spotB.position.set(-38, 30, -20);
    spotB.target.position.set(-38, 0, -20);
    this.scene.add(spotB, spotB.target);
  }

  generateRealisticGroundPBR() {
    const size = 2048;
    const colorCanvas = document.createElement('canvas'); colorCanvas.width = size; colorCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const bumpCanvas = document.createElement('canvas'); bumpCanvas.width = size; bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d');
    const roughCanvas = document.createElement('canvas'); roughCanvas.width = size; roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d');

    cCtx.fillStyle = '#7a8592'; cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#a0a0a0'; rCtx.fillRect(0, 0, size, size);

    const tileW = 128;
    const tileH = 64;
    const colors = ['#8c96a2', '#78828e', '#98a2ad', '#6b747f', '#838d99', '#909aa5'];

    for (let y = 0; y < size; y += tileH) {
      const row = Math.floor(y / tileH);
      const offsetX = (row % 2 === 0) ? 0 : tileW / 2;

      for (let x = -tileW; x < size + tileW; x += tileW) {
        const stoneX = x + offsetX;
        const stoneY = y;

        const colorIdx = Math.floor(Math.abs(Math.sin(stoneX * 12.9898 + stoneY * 78.233)) * colors.length);
        const stoneColor = colors[colorIdx];

        cCtx.fillStyle = stoneColor;
        cCtx.fillRect(stoneX + 3, stoneY + 3, tileW - 6, tileH - 6);

        cCtx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        cCtx.fillRect(stoneX + 4, stoneY + 4, tileW - 8, 4);
        cCtx.fillRect(stoneX + 4, stoneY + 4, 4, tileH - 8);

        cCtx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        cCtx.fillRect(stoneX + 4, stoneY + tileH - 8, tileW - 8, 4);
        cCtx.fillRect(stoneX + tileW - 8, stoneY + 4, 4, tileH - 8);

        bCtx.fillStyle = '#ffffff';
        bCtx.fillRect(stoneX + 3, stoneY + 3, tileW - 6, tileH - 6);
        bCtx.fillStyle = '#000000';
        bCtx.strokeRect(stoneX + 1.5, stoneY + 1.5, tileW - 3, tileH - 3);

        rCtx.fillStyle = '#707070';
        rCtx.fillRect(stoneX + 4, stoneY + 4, tileW - 8, tileH - 8);
      }
    }

    cCtx.strokeStyle = '#3e4650';
    cCtx.lineWidth = 6;
    for (let y = 0; y <= size; y += tileH) {
      const offsetX = (Math.floor(y / tileH) % 2 === 0) ? 0 : tileW / 2;
      cCtx.beginPath(); cCtx.moveTo(0, y); cCtx.lineTo(size, y); cCtx.stroke();
      for (let x = -tileW; x <= size + tileW; x += tileW) {
        cCtx.beginPath(); cCtx.moveTo(x + offsetX, y); cCtx.lineTo(x + offsetX, y + tileH); cCtx.stroke();
      }
    }

    cCtx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let i = 0; i < 25000; i++) {
      const rx = Math.random() * size;
      const ry = Math.random() * size;
      cCtx.fillRect(rx, ry, 2, 2);
      bCtx.fillStyle = (Math.random() > 0.5) ? '#ffffff' : '#333333';
      bCtx.fillRect(rx, ry, 2, 2);
    }

    rCtx.fillStyle = '#202020';
    for (let p = 0; p < 8; p++) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const pr = 40 + Math.random() * 80;
      rCtx.beginPath();
      rCtx.arc(px, py, pr, 0, Math.PI * 2);
      rCtx.fill();
    }

    const colorTex = new THREE.CanvasTexture(colorCanvas);
    colorTex.wrapS = THREE.RepeatWrapping; colorTex.wrapT = THREE.RepeatWrapping;
    colorTex.repeat.set(12, 14);

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = THREE.RepeatWrapping; bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(12, 14);

    const roughTex = new THREE.CanvasTexture(roughCanvas);
    roughTex.wrapS = THREE.RepeatWrapping; roughTex.wrapT = THREE.RepeatWrapping;
    roughTex.repeat.set(12, 14);

    return { colorTex, bumpTex, roughTex };
  }

  generatePlasterWallTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#d6c5b0';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#c4b29c';
    for (let i = 0; i < 4000; i++) {
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    return tex;
  }

  buildAscentMap() {
    const { colorTex, bumpTex, roughTex } = this.generateRealisticGroundPBR();
    const floorMat = new THREE.MeshStandardMaterial({
      map: colorTex,
      bumpMap: bumpTex,
      bumpScale: 0.05,
      roughnessMap: roughTex,
      roughness: 0.45,
      metalness: 0.25
    });

    const wallTex = this.generatePlasterWallTexture();
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.6, metalness: 0.1 });

    const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xaa4828, roughness: 0.5, metalness: 0.1 });
    const stoneBrickMat = new THREE.MeshStandardMaterial({ color: 0x7a848f, roughness: 0.6, metalness: 0.3 });
    const metalBoxMat = new THREE.MeshStandardMaterial({ color: 0x2e3844, roughness: 0.3, metalness: 0.8 });
    const siteZoneAMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.25, emissive: 0x00f0ff, emissiveIntensity: 0.4 });

    const mapWidth = 120;
    const mapDepth = 140;
    const wallH = 24;

    // Base Main Ground Slab
    const groundGeo = new THREE.PlaneGeometry(mapWidth, mapDepth);
    const groundMesh = new THREE.Mesh(groundGeo, floorMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, 0, 0);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    // Outer Perimeter Walls
    const halfW = mapWidth / 2;
    const halfD = mapDepth / 2;

    const outerWalls = [
      { pos: [0, wallH / 2, -halfD], size: [mapWidth, wallH, 3] },
      { pos: [0, wallH / 2, halfD], size: [mapWidth, wallH, 3] },
      { pos: [-halfW, wallH / 2, 0], size: [3, wallH, mapDepth] },
      { pos: [halfW, wallH / 2, 0], size: [3, wallH, mapDepth] },
    ];

    outerWalls.forEach(def => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...def.size), wallMat);
      mesh.position.set(...def.pos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      const box = new THREE.Box3().setFromObject(mesh);
      this.colliders.push({ box, mesh, isWall: true });
    });

    // Fountain & Campanile Bell Tower
    const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.0, 1.2, 16), stoneBrickMat);
    fountainBase.position.set(0, 0.6, 0);
    fountainBase.castShadow = true;
    this.scene.add(fountainBase);

    const fountainPool = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0x00aaff, roughness: 0.1, metalness: 0.9 }));
    fountainPool.position.set(0, 1.1, 0);
    this.scene.add(fountainPool);
    this.colliders.push({ box: new THREE.Box3().setFromObject(fountainBase), mesh: fountainBase, isWall: false });

    const towerMat = new THREE.MeshStandardMaterial({ color: 0xb88662, roughness: 0.5, metalness: 0.2 });
    const towerGeo = new THREE.BoxGeometry(7, 45, 7);
    const towerMesh = new THREE.Mesh(towerGeo, towerMat);
    towerMesh.position.set(5, 22.5, -16);
    towerMesh.castShadow = true;
    this.scene.add(towerMesh);

    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 12, 4), terracottaMat);
    towerRoof.rotation.y = Math.PI / 4;
    towerRoof.position.set(5, 51, -16);
    towerRoof.castShadow = true;
    this.scene.add(towerRoof);
    this.colliders.push({ box: new THREE.Box3().setFromObject(towerMesh), mesh: towerMesh, isWall: true });

    // Mid Archway & Buildings
    const midBldg1 = new THREE.Mesh(new THREE.BoxGeometry(16, wallH, 18), wallMat);
    midBldg1.position.set(-14, wallH / 2, -12);
    midBldg1.castShadow = true;
    this.scene.add(midBldg1);
    this.colliders.push({ box: new THREE.Box3().setFromObject(midBldg1), mesh: midBldg1, isWall: true });

    const midBldg2 = new THREE.Mesh(new THREE.BoxGeometry(14, wallH, 20), wallMat);
    midBldg2.position.set(16, wallH / 2, 8);
    midBldg2.castShadow = true;
    this.scene.add(midBldg2);
    this.colliders.push({ box: new THREE.Box3().setFromObject(midBldg2), mesh: midBldg2, isWall: true });

    // SITE A & B Zones
    const siteAZone = new THREE.Mesh(new THREE.BoxGeometry(22, 0.05, 26), siteZoneAMat);
    siteAZone.position.set(38, 0.03, -20);
    this.scene.add(siteAZone);

    const labelACanvas = document.createElement('canvas'); labelACanvas.width = 256; labelACanvas.height = 256;
    const aCtx = labelACanvas.getContext('2d'); aCtx.fillStyle = '#00f0ff'; aCtx.font = '900 160px Orbitron, sans-serif'; aCtx.fillText('A', 75, 180);
    const labelATex = new THREE.CanvasTexture(labelACanvas);
    const labelAMesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: labelATex, transparent: true }));
    labelAMesh.rotation.x = -Math.PI / 2; labelAMesh.position.set(38, 0.06, -20);
    this.scene.add(labelAMesh);

    const aHeavenBalcony = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 10), stoneBrickMat);
    aHeavenBalcony.position.set(38, 4.5, -34);
    aHeavenBalcony.castShadow = true;
    this.scene.add(aHeavenBalcony);

    const siteBZone = new THREE.Mesh(new THREE.BoxGeometry(24, 0.05, 26), siteZoneAMat);
    siteBZone.position.set(-38, 0.03, -20);
    this.scene.add(siteBZone);

    const labelBCanvas = document.createElement('canvas'); labelBCanvas.width = 256; labelBCanvas.height = 256;
    const bCtx = labelBCanvas.getContext('2d'); bCtx.fillStyle = '#00f0ff'; bCtx.font = '900 160px Orbitron, sans-serif'; bCtx.fillText('B', 75, 180);
    const labelBTex = new THREE.CanvasTexture(labelBCanvas);
    const labelBMesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: labelBTex, transparent: true }));
    labelBMesh.rotation.x = -Math.PI / 2; labelBMesh.position.set(-38, 0.06, -20);
    this.scene.add(labelBMesh);

    const bBoathouse = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 16), wallMat);
    bBoathouse.position.set(-42, 5.0, -28);
    bBoathouse.castShadow = true;
    this.scene.add(bBoathouse);
    this.colliders.push({ box: new THREE.Box3().setFromObject(bBoathouse), mesh: bBoathouse, isWall: true });

    // Connecting Corridors
    const corridors = [
      { pos: [-36, wallH / 2, 20], size: [14, wallH, 28] },
      { pos: [36, wallH / 2, 20], size: [14, wallH, 28] },
      { pos: [-24, wallH / 2, -45], size: [20, wallH, 16] },
      { pos: [24, wallH / 2, -45], size: [20, wallH, 16] },
    ];

    corridors.forEach(c => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...c.size), wallMat);
      mesh.position.set(...c.pos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.colliders.push({ box: new THREE.Box3().setFromObject(mesh), mesh, isWall: true });
    });
  }

  // BUILD COMPLETE TACTICAL FPS ASSETS & INTERACTIVE EXPLOSIVE BARRELS
  buildTacticalFPSAssets() {
    const wallH = 24;
    const stoneBrickMat = new THREE.MeshStandardMaterial({ color: 0x7a848f, roughness: 0.6, metalness: 0.3 });
    const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x2e3642, roughness: 0.3, metalness: 0.8 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x424f5e, roughness: 0.4, metalness: 0.6 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8a929a, roughness: 0.7, metalness: 0.1 });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xc2a678, roughness: 0.8, metalness: 0.05 });
    const vehicleMat = new THREE.MeshStandardMaterial({ color: 0x364038, roughness: 0.4, metalness: 0.5 });
    const yellowStripeMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
    const cyanLedMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 1.5 });
    const redBarrelMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.3, metalness: 0.7 });

    // -------------------------------------------------------------
    // 1. STANDING & CROUCH TACTICAL CRATES (1m Crouch Cover & 2m Standing Cover)
    // -------------------------------------------------------------
    const createTacticalCrate = (x, z, width, height, depth) => {
      const group = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), crateMat);
      body.position.set(0, height / 2, 0);
      body.castShadow = true; body.receiveShadow = true;

      // Cyan LED Corners
      const led1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, height + 0.04, 0.12), cyanLedMat);
      led1.position.set(-width / 2, height / 2, -depth / 2);
      const led2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, height + 0.04, 0.12), cyanLedMat);
      led2.position.set(width / 2, height / 2, depth / 2);

      group.add(body, led1, led2);
      group.position.set(x, 0, z);
      this.scene.add(group);

      const box = new THREE.Box3().setFromObject(body);
      this.colliders.push({ box, mesh: body, isWall: true });
    };

    // Crouch Cover Crates (Height 1.1m)
    createTacticalCrate(12, 5, 2.2, 1.1, 1.8);
    createTacticalCrate(-12, 5, 2.2, 1.1, 1.8);
    createTacticalCrate(32, -14, 2.0, 1.1, 2.0);

    // Standing Cover Crates (Height 2.2m)
    createTacticalCrate(26, -18, 2.2, 2.2, 2.2);
    createTacticalCrate(-26, -18, 2.2, 2.2, 2.2);
    createTacticalCrate(0, -22, 2.4, 2.2, 2.4);

    // -------------------------------------------------------------
    // 2. CONCRETE BARRIERS & SANDBAG BARRICADES
    // -------------------------------------------------------------
    const createJerseyBarrier = (x, z, rotY = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 0.8), concreteMat);
      mesh.rotation.y = rotY;
      mesh.position.set(x, 0.6, z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.colliders.push({ box: new THREE.Box3().setFromObject(mesh), mesh, isWall: true });
    };

    createJerseyBarrier(-18, 12, 0.3);
    createJerseyBarrier(18, 12, -0.3);

    const createSandbagStack = (x, z, rotY = 0) => {
      const group = new THREE.Group();
      for (let layer = 0; layer < 3; layer++) {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 1.1), sandbagMat);
        bag.position.set(0, 0.14 + layer * 0.28, 0);
        bag.castShadow = true;
        group.add(bag);
      }
      group.rotation.y = rotY;
      group.position.set(x, 0, z);
      this.scene.add(group);
      const box = new THREE.Box3().setFromObject(group);
      this.colliders.push({ box, mesh: group, isWall: true });
    };

    createSandbagStack(35, 16, 0.2);
    createSandbagStack(-35, 16, -0.2);

    // -------------------------------------------------------------
    // 3. DAMAGED TACTICAL ARMORED VEHICLE (Mid Cover)
    // -------------------------------------------------------------
    const vehicleGroup = new THREE.Group();

    const vChassis = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.4, 2.4), vehicleMat);
    vChassis.position.set(0, 0.8, 0);
    vChassis.castShadow = true;

    const vCabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 2.2), steelDarkMat);
    vCabin.position.set(-0.4, 2.0, 0);

    const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

    [-1.6, 1.6].forEach(wx => {
      [-1.3, 1.3].forEach(wz => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, 0.5, wz);
        vehicleGroup.add(wheel);
      });
    });

    vehicleGroup.add(vChassis, vCabin);
    vehicleGroup.position.set(-7, 0, 8);
    vehicleGroup.rotation.y = 0.4;
    this.scene.add(vehicleGroup);

    const vBox = new THREE.Box3().setFromObject(vehicleGroup);
    this.colliders.push({ box: vBox, mesh: vChassis, isWall: true });

    // -------------------------------------------------------------
    // 4. VERTICAL CATWALK BRIDGE & STEEL STAIRS & LADDERS
    // -------------------------------------------------------------
    const catwalkGroup = new THREE.Group();

    // Catwalk Deck (Elevated y = 4.2m)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(24, 0.3, 3.2), steelDarkMat);
    deck.position.set(0, 4.2, -12);
    deck.castShadow = true; deck.receiveShadow = true;

    // Safety Handrails
    const railL = new THREE.Mesh(new THREE.BoxGeometry(24, 1.0, 0.1), steelDarkMat);
    railL.position.set(0, 4.85, -13.5);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(24, 1.0, 0.1), steelDarkMat);
    railR.position.set(0, 4.85, -10.5);

    catwalkGroup.add(deck, railL, railR);
    this.scene.add(catwalkGroup);
    this.colliders.push({ box: new THREE.Box3().setFromObject(deck), mesh: deck, isWall: false });

    // Inclined Staircase Leading Up to Catwalk
    const stairsGroup = new THREE.Group();
    const stepCount = 14;
    for (let s = 0; s < stepCount; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 0.6), steelDarkMat);
      step.position.set(0, 0.15 + s * 0.3, s * 0.5);
      step.castShadow = true;
      stairsGroup.add(step);
    }
    stairsGroup.position.set(-12, 0, -18);
    stairsGroup.rotation.y = Math.PI / 2;
    this.scene.add(stairsGroup);
    this.colliders.push({ box: new THREE.Box3().setFromObject(stairsGroup), mesh: stairsGroup, isWall: false });

    // Tactical Vertical Steel Ladder
    const ladderGroup = new THREE.Group();
    const rail1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.5, 8), steelDarkMat);
    rail1.position.set(-0.35, 2.25, 0);
    const rail2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.5, 8), steelDarkMat);
    rail2.position.set(0.35, 2.25, 0);
    ladderGroup.add(rail1, rail2);

    for (let r = 0; r < 9; r++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), yellowStripeMat);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.4 + r * 0.45, 0);
      ladderGroup.add(rung);
    }

    ladderGroup.position.set(38, 0, -29);
    this.scene.add(ladderGroup);

    // -------------------------------------------------------------
    // 5. HEAVY PILLARS & SNIPER BUNKER WINDOW SLIT
    // -------------------------------------------------------------
    const pillarGeo = new THREE.CylinderGeometry(0.9, 0.9, wallH, 8);
    [-18, 18].forEach(px => {
      const pillar = new THREE.Mesh(pillarGeo, stoneBrickMat);
      pillar.position.set(px, wallH / 2, 0);
      pillar.castShadow = true;
      this.scene.add(pillar);
      this.colliders.push({ box: new THREE.Box3().setFromObject(pillar), mesh: pillar, isWall: true });
    });

    // Sniper Bunker Window Slit Wall (A Heaven)
    const bunkerWall = new THREE.Mesh(new THREE.BoxGeometry(8, 3.2, 0.8), concreteMat);
    bunkerWall.position.set(38, 6.1, -29);
    bunkerWall.castShadow = true;
    this.scene.add(bunkerWall);
    this.colliders.push({ box: new THREE.Box3().setFromObject(bunkerWall), mesh: bunkerWall, isWall: true });

    // -------------------------------------------------------------
    // 6. INTERACTIVE EXPLOSIVE HAZARD BARRELS!
    // -------------------------------------------------------------
    const barrelLocations = [
      { x: 10, z: -8 },
      { x: -10, z: -8 },
      { x: 32, z: -16 },
      { x: -32, z: -16 },
      { x: 0, z: 25 },
    ];

    barrelLocations.forEach(loc => {
      this.createExplosiveBarrel(loc.x, loc.z);
    });
  }

  createExplosiveBarrel(x, z) {
    const group = new THREE.Group();

    // Red Steel Cylinder Drum
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.3, metalness: 0.7 });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.25, 16), redMat);
    drum.position.set(0, 0.625, 0);
    drum.castShadow = true;

    // Yellow Hazard Warning Ring
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.25, 16), yellowMat);
    ring.position.set(0, 0.625, 0);

    group.add(drum, ring);
    group.position.set(x, 0, z);
    this.scene.add(group);

    const box = new THREE.Box3().setFromObject(drum);
    const barrelObj = {
      group,
      mesh: drum,
      box,
      isExplosive: true,
      isExploded: false,
      position: new THREE.Vector3(x, 0.625, z)
    };

    drum.userData.barrelObj = barrelObj;
    this.colliders.push({ box, mesh: drum, isWall: true, isExplosive: true, barrelObj });
    this.explosiveBarrels.push(barrelObj);
  }

  // Trigger Barrel Explosion on Bullet / Knife Hit!
  explodeBarrel(barrelObj, botManager, playerController) {
    if (!barrelObj || barrelObj.isExploded) return;
    barrelObj.isExploded = true;

    const pos = barrelObj.position;

    // 1. Fiery Explosion Flash Light
    const expLight = new THREE.PointLight(0xff5500, 30.0, 18.0);
    expLight.position.copy(pos);
    this.scene.add(expLight);

    setTimeout(() => {
      this.scene.remove(expLight);
    }, 250);

    // 2. Expanding Fire Spark Particle Cloud
    const particleCount = 60;
    const geo = new THREE.BufferGeometry();
    const positions = [];
    const vels = [];

    for (let i = 0; i < particleCount; i++) {
      positions.push(pos.x, pos.y, pos.z);
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 16,
        4 + Math.random() * 14,
        (Math.random() - 0.5) * 16
      );
      vels.push(v.x, v.y, v.z);
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffaa00,
      size: 0.6,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending
    });
    const fireSparks = new THREE.Points(geo, mat);
    this.scene.add(fireSparks);

    this.impactParticles.push({
      mesh: fireSparks,
      velocities: vels,
      life: 0.6
    });

    // 3. Audio Explosion Bang
    audioManager.playExplosion();

    // 4. Remove intact barrel, spawn charred wreckage base
    this.scene.remove(barrelObj.group);
    const charredBase = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }));
    charredBase.position.set(pos.x, 0.1, pos.z);
    this.scene.add(charredBase);

    // Remove from colliders
    const colIdx = this.colliders.findIndex(c => c.barrelObj === barrelObj);
    if (colIdx !== -1) this.colliders.splice(colIdx, 1);

    // 5. Deal 180 Explosive Damage to Bots within 6m radius!
    if (botManager && botManager.bots) {
      botManager.bots.forEach(bot => {
        if (!bot.isAlive) return;
        const dist = bot.group.position.distanceTo(pos);
        if (dist <= 6.5) {
          botManager.applyDamage(bot, 180, 'body', bot.group.position.clone().add(new THREE.Vector3(0, 1, 0)));
        }
      });
    }

    // 6. Camera Impulse Shake if player is near explosion
    if (playerController && playerController.addRecoilImpulse) {
      const playerPos = playerController.yawObject.position;
      const playerDist = playerPos.distanceTo(pos);
      if (playerDist <= 12.0) {
        playerController.addRecoilImpulse(0.08, 0.06);
      }
    }
  }

  initFloatingClouds() {
    const cloudCount = 18;
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xedf2f8,
      transparent: true,
      opacity: 0.65,
      roughness: 1.0,
    });

    for (let i = 0; i < cloudCount; i++) {
      const cloudGroup = new THREE.Group();
      const puffs = 5 + Math.floor(Math.random() * 4);

      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(8 + Math.random() * 6, 8, 8),
          cloudMat
        );
        puff.position.set(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 16
        );
        cloudGroup.add(puff);
      }

      const angle = (i / cloudCount) * Math.PI * 2;
      const radius = 90 + Math.random() * 30;
      cloudGroup.position.set(
        Math.cos(angle) * radius,
        -10 + Math.random() * 25,
        Math.sin(angle) * radius
      );
      this.scene.add(cloudGroup);
    }
  }

  spawnHitImpact(point, normal) {
    const particleCount = 20;
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const velocities = [];

    for (let i = 0; i < particleCount; i++) {
      positions.push(point.x, point.y, point.z);
      const vel = normal.clone().add(new THREE.Vector3(
        (Math.random() - 0.5) * 3.0,
        (Math.random() - 0.5) * 3.0,
        (Math.random() - 0.5) * 3.0
      )).normalize().multiplyScalar(8 + Math.random() * 8);
      velocities.push(vel.x, vel.y, vel.z);
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xffea00,
      size: 0.35,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending
    });

    const particles = new THREE.Points(geometry, material);
    this.scene.add(particles);

    this.impactParticles.push({
      mesh: particles,
      velocities,
      life: 0.3
    });
  }

  update(delta) {
    for (let i = this.impactParticles.length - 1; i >= 0; i--) {
      const p = this.impactParticles[i];
      p.life -= delta;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.impactParticles.splice(i, 1);
      } else {
        const pos = p.mesh.geometry.attributes.position.array;
        for (let j = 0; j < p.velocities.length / 3; j++) {
          p.velocities[j * 3 + 1] -= 9.8 * delta;
          pos[j * 3] += p.velocities[j * 3] * delta;
          pos[j * 3 + 1] += p.velocities[j * 3 + 1] * delta;
          pos[j * 3 + 2] += p.velocities[j * 3 + 2] * delta;
        }
        p.mesh.geometry.attributes.position.needsUpdate = true;
        p.mesh.material.opacity = p.life / 0.3;
      }
    }
  }
}
