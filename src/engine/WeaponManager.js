import * as THREE from 'three';
import { audioManager } from './AudioManager.js';

export class WeaponManager {
  constructor(camera, playerController, botManager, mapManager, uiManager) {
    this.camera = camera;
    this.playerController = playerController;
    this.botManager = botManager;
    this.mapManager = mapManager;
    this.uiManager = uiManager;

    // Camera Weapon Anchor Rig
    this.weaponRig = new THREE.Object3D();
    this.camera.add(this.weaponRig);

    // Dedicated weapon studio lighting (calibrated natural specular highlights)
    const rigAmbient = new THREE.AmbientLight(0xffffff, 1.2);
    this.weaponRig.add(rigAmbient);

    const rigDirLight = new THREE.DirectionalLight(0xffffff, 1.8);
    rigDirLight.position.set(-1.5, 2.5, 2.0);
    this.weaponRig.add(rigDirLight);

    const weaponLight1 = new THREE.PointLight(0xffffff, 1.5, 8);
    weaponLight1.position.set(0.4, 0.3, -0.1);
    this.weaponRig.add(weaponLight1);

    const weaponLight2 = new THREE.PointLight(0x00f0ff, 0.8, 6);
    weaponLight2.position.set(-0.4, -0.2, -0.3);
    this.weaponRig.add(weaponLight2);

    // Dynamic Muzzle Flash PointLight
    this.flashLight = new THREE.PointLight(0xffaa00, 0, 18);
    this.flashLight.position.set(0.2, 0, -0.5);
    this.weaponRig.add(this.flashLight);

    // Physical Shell Casings & Smoke Particles Arrays
    this.shellCasings = [];
    this.smokePuffs = [];

    // Weapon Sway & Recoil Physical Kickback State
    this.swayX = 0;
    this.swayY = 0;
    this.idleTime = 0;

    this.recoilKickZ = 0;      // Physical kickback along Z axis
    this.recoilKickRotX = 0;   // Physical pitch rotation

    // Bullet Tracers Array
    this.bulletTracers = [];

    // Inventory
    this.inventory = {
      primary: null,       // Slot 1: Vandal / Phantom / Shotgun
      secondary: 'Pistol', // Slot 2: Pistol / Shorty / Frenzy
      melee: 'Knife',      // Slot 3: Knife
    };

    this.activeSlot = 3;
    this.activeWeaponName = 'Knife';

    // Weapons Database
    this.weaponsData = {
      Knife: {
        type: 'melee',
        slot: 3,
        damageFront: 150,
        damageBackstab: 300,
        range: 2.8,
        fireRate: 0.5,
        hasADS: false,
        speedBoost: 0.25,
      },
      Pistol: {
        type: 'secondary',
        slot: 2,
        isAuto: false,
        magSize: 12,
        reserveAmmo: 36,
        currentAmmo: 12,
        damage: { head: 100, body: 50, leg: 35 },
        fireRate: 0.22,
        recoilPitchMax: 0.04,
        hasADS: true,
        adsFov: 55,
      },
      Shorty: {
        type: 'secondary',
        slot: 2,
        isAuto: false,
        magSize: 2,
        reserveAmmo: 6,
        currentAmmo: 2,
        pellets: 12,
        closeDamage: 15,
        longDamage: 3,
        spread: 0.08,
        fireRate: 0.35,
        recoilPitchMax: 0.08,
        hasADS: false,
      },
      Frenzy: {
        type: 'secondary',
        slot: 2,
        isAuto: true,
        magSize: 15,
        reserveAmmo: 45,
        currentAmmo: 15,
        damage: { head: 50, body: 30, leg: 20 },
        fireRate: 0.08,
        recoilPitchMax: 0.09,
        recoilYawMax: 0.04,
        hasADS: false,
      },
      Vandal: {
        type: 'primary',
        slot: 1,
        isAuto: true,
        magSize: 25,
        reserveAmmo: 50,
        currentAmmo: 25,
        damage: { head: 300, body: 70, leg: 30 },
        fireRate: 0.105,
        recoilPitchMax: 0.12,
        recoilYawMax: 0.05,
        hasADS: true,
        adsFov: 48,
      },
      Phantom: {
        type: 'primary',
        slot: 1,
        isAuto: true,
        magSize: 30,
        reserveAmmo: 60,
        currentAmmo: 30,
        damage: { head: 200, body: 50, leg: 25 },
        fireRate: 0.09,
        recoilPitchMax: 0.07,
        recoilYawMax: 0.03,
        hasADS: true,
        adsFov: 48,
      },
      Shotgun: {
        type: 'primary',
        slot: 1,
        isAuto: false,
        magSize: 5,
        reserveAmmo: 15,
        currentAmmo: 5,
        pellets: 25,
        closeDamage: 20,
        longDamage: 3,
        spread: 0.09,
        fireRate: 0.6,
        recoilPitchMax: 0,
        reloadDelayPerShell: 1.0,
        hasADS: false,
      }
    };

    this.isShooting = false;
    this.isADS = false;
    this.isReloading = false;
    this.lastFireTime = 0;
    this.currentRecoilPitch = 0;

    this.textures = this.generateProceduralTextures();
    this.weaponMeshes = {};
    this.initWeaponMeshes();
    this.initMuzzleFlash();
    this.initInputListeners();

    this.switchSlot(3);
  }

  generateProceduralTextures() {
    // 1:1 Glock 30S Left Slide Canvas Texture (Bright Gunmetal Steel)
    const glockLeftCanvas = document.createElement('canvas');
    glockLeftCanvas.width = 1024;
    glockLeftCanvas.height = 256;
    const lCtx = glockLeftCanvas.getContext('2d');

    // Metallic Gunmetal Gradient
    const gradL = lCtx.createLinearGradient(0, 0, 0, 256);
    gradL.addColorStop(0, '#687280');
    gradL.addColorStop(0.25, '#485260');
    gradL.addColorStop(0.75, '#343c48');
    gradL.addColorStop(1, '#242a34');
    lCtx.fillStyle = gradL;
    lCtx.fillRect(0, 0, 1024, 256);

    // Rear Vertical Slide Serrations (10 grooves matching photo)
    lCtx.fillStyle = '#12161f';
    for (let x = 810; x < 980; x += 17) {
      lCtx.fillRect(x, 15, 8, 226);
    }

    // Front slide bevel line
    lCtx.fillRect(50, 15, 6, 226);

    // Engraving Paint Color (Bright Crisp White Silver)
    lCtx.strokeStyle = '#ffffff';
    lCtx.fillStyle = '#ffffff';

    // 1. GLOCK Logo Box
    lCtx.lineWidth = 6;
    lCtx.strokeRect(90, 85, 95, 65);
    lCtx.font = 'bold 36px Arial, sans-serif';
    lCtx.fillText('GLOCK', 94, 130);

    // 2. 30S Engraving (Large)
    lCtx.font = '900 54px Arial, sans-serif';
    lCtx.fillText('30S', 215, 134);

    // 3. AUSTRIA Engraving
    lCtx.font = 'bold 32px Arial, sans-serif';
    lCtx.fillText('AUSTRIA', 365, 130);

    // 4. .45 Auto Engraving
    lCtx.font = 'bold 32px Arial, sans-serif';
    lCtx.fillText('.45 Auto', 575, 130);

    const glockSlideLeftTex = new THREE.CanvasTexture(glockLeftCanvas);

    // Glock 30S Right Slide Canvas Texture
    const glockRightCanvas = document.createElement('canvas');
    glockRightCanvas.width = 1024;
    glockRightCanvas.height = 256;
    const rCtx = glockRightCanvas.getContext('2d');
    rCtx.fillStyle = gradL;
    rCtx.fillRect(0, 0, 1024, 256);

    // Rear Serrations Right Side
    rCtx.fillStyle = '#12161f';
    for (let x = 810; x < 980; x += 17) {
      rCtx.fillRect(x, 15, 8, 226);
    }

    // Also place GLOCK 30S engravings on right slide so it's visible from all viewing angles
    rCtx.strokeStyle = '#ffffff';
    rCtx.fillStyle = '#ffffff';
    rCtx.lineWidth = 6;
    rCtx.strokeRect(90, 85, 95, 65);
    rCtx.font = 'bold 36px Arial, sans-serif';
    rCtx.fillText('GLOCK', 94, 130);
    rCtx.font = '900 54px Arial, sans-serif';
    rCtx.fillText('30S', 215, 134);
    rCtx.font = 'bold 32px Arial, sans-serif';
    rCtx.fillText('AUSTRIA', 365, 130);
    rCtx.font = 'bold 32px Arial, sans-serif';
    rCtx.fillText('.45 Auto', 575, 130);

    const glockSlideRightTex = new THREE.CanvasTexture(glockRightCanvas);

    // Stipple Grip Texture with Micro Pattern
    const stippleCanvas = document.createElement('canvas');
    stippleCanvas.width = 256;
    stippleCanvas.height = 256;
    const sCtx = stippleCanvas.getContext('2d');
    sCtx.fillStyle = '#808080';
    sCtx.fillRect(0, 0, 256, 256);
    sCtx.fillStyle = '#101010';
    for (let y = 0; y < 256; y += 6) {
      for (let x = 0; x < 256; x += 6) {
        if ((x + y) % 12 === 0) sCtx.fillRect(x, y, 3, 3);
      }
    }
    const stippleTex = new THREE.CanvasTexture(stippleCanvas);
    stippleTex.wrapS = THREE.RepeatWrapping;
    stippleTex.wrapT = THREE.RepeatWrapping;
    stippleTex.repeat.set(6, 6);

    return { glockSlideLeftTex, glockSlideRightTex, stippleTex };
  }

  initMuzzleFlash() {
    const flashGeo = new THREE.SphereGeometry(0.12, 8, 8);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffea00,
      transparent: true,
      opacity: 0,
    });
    this.muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
    this.weaponRig.add(this.muzzleFlash);
  }

  triggerMuzzleFlash() {
    if (!this.muzzleFlash) return;

    this.muzzleFlash.material.opacity = 1.0;
    if (this.flashLight) this.flashLight.intensity = 6.0;

    // Spawn Smoke Puff Particle from Muzzle
    this.spawnMuzzleSmokePuff();

    setTimeout(() => {
      if (this.muzzleFlash) this.muzzleFlash.material.opacity = 0;
      if (this.flashLight) this.flashLight.intensity = 0;
    }, 45);
  }

  spawnMuzzleSmokePuff() {
    const muzzlePos = this.camera.getWorldPosition(new THREE.Vector3())
      .add(new THREE.Vector3(0.18, -0.15, -0.6).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion())));

    const geo = new THREE.SphereGeometry(0.06 + Math.random() * 0.04, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xcccccc,
      transparent: true,
      opacity: 0.6,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(muzzlePos);

    this.playerController.mapManager.scene.add(mesh);

    this.smokePuffs.push({
      mesh,
      life: 0.4,
      maxLife: 0.4,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 0.4,
        0.6 + Math.random() * 0.4,
        (Math.random() - 0.5) * 0.4
      )
    });
  }

  // Physical 3D Brass Bullet Shell Casing Ejection Physics
  ejectShellCasing() {
    if (this.activeWeaponName === 'Knife') return;

    const ejectionPos = this.camera.getWorldPosition(new THREE.Vector3())
      .add(new THREE.Vector3(0.22, -0.12, -0.4).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion())));

    // Create 3D Brass Cylinder Shell Geometry
    const shellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.038, 8);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37, // Metallic Brass
      metalness: 0.9,
      roughness: 0.2
    });

    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.position.copy(ejectionPos);
    shellMesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    shellMesh.castShadow = true;

    this.playerController.mapManager.scene.add(shellMesh);

    // Initial Ejection Impulse Velocity (Right + Up + Back)
    const cameraQuaternion = this.camera.getWorldQuaternion(new THREE.Quaternion());
    const rightVector = new THREE.Vector3(1, 0, 0).applyQuaternion(cameraQuaternion);
    const upVector = new THREE.Vector3(0, 1, 0);

    const initialVel = rightVector.clone().multiplyScalar(2.2 + Math.random() * 0.8)
      .add(upVector.clone().multiplyScalar(1.5 + Math.random() * 0.5))
      .add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5));

    this.shellCasings.push({
      mesh: shellMesh,
      velocity: initialVel,
      angularVel: new THREE.Vector3((Math.random() - 0.5) * 15, (Math.random() - 0.5) * 15, (Math.random() - 0.5) * 15),
      life: 2.0,
      hasBounced: false
    });
  }

  // Create Glowing Laser Bullet Tracer Line
  spawnBulletTracer(startPoint, endPoint, colorHex = 0x00f0ff) {
    const points = [startPoint, endPoint];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      linewidth: 2
    });

    const tracer = new THREE.Line(geo, mat);
    this.playerController.mapManager.scene.add(tracer);

    this.bulletTracers.push({
      mesh: tracer,
      life: 0.12
    });
  }

  initWeaponMeshes() {
    const { glockSlideLeftTex, glockSlideRightTex, stippleTex } = this.textures;

    const steelDark = new THREE.MeshStandardMaterial({ color: 0x4d5664, metalness: 0.85, roughness: 0.3 });
    const chromeSteel = new THREE.MeshStandardMaterial({ color: 0xe0e6ed, metalness: 0.95, roughness: 0.1 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });
    const polymerFrameMat = new THREE.MeshStandardMaterial({ color: 0x343c48, metalness: 0.1, roughness: 0.65, bumpMap: stippleTex, bumpScale: 0.015 });
    const plainPolymerMat = new THREE.MeshStandardMaterial({ color: 0x343c48, metalness: 0.1, roughness: 0.65 });
    const chestnutWood = new THREE.MeshStandardMaterial({ color: 0x5a2d18, roughness: 0.55, metalness: 0.05 });
    const redAccent = new THREE.MeshStandardMaterial({ color: 0xff4655, metalness: 0.4, roughness: 0.4 });
    const cyanAccent = new THREE.MeshStandardMaterial({ color: 0x00f0ff, metalness: 0.6, roughness: 0.3 });
    const whiteDotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00f0ff, emissiveIntensity: 0.7, transparent: true, opacity: 0.75 });
    const redDotReticleMat = new THREE.MeshBasicMaterial({ color: 0xff0033 });

    const matSlideLeft = new THREE.MeshStandardMaterial({ map: glockSlideLeftTex, metalness: 0.85, roughness: 0.3 });
    const matSlideRight = new THREE.MeshStandardMaterial({ map: glockSlideRightTex, metalness: 0.85, roughness: 0.3 });

    const glockSlideMaterials = [
      matSlideRight, matSlideLeft, steelDark, steelDark, steelDark, steelDark
    ];

    // 1. PISTOL - 1:1 PHOTOREALISTIC GLOCK 30S (.45 AUTO)
    const pistolGroup = new THREE.Group();

    // Main Compact Polymer Grip
    const pGripMain = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.118, 0.052), polymerFrameMat);
    pGripMain.rotation.x = 0.22;
    pGripMain.position.set(0, -0.062, 0.032);

    // Front Finger Grooves (2 distinct finger ridges matching photo)
    const pFingerGroove1 = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.018, 0.012), plainPolymerMat);
    pFingerGroove1.rotation.x = 0.22;
    pFingerGroove1.position.set(0, -0.042, 0.006);

    const pFingerGroove2 = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.018, 0.012), plainPolymerMat);
    pFingerGroove2.rotation.x = 0.22;
    pFingerGroove2.position.set(0, -0.078, 0.014);

    // Backstrap Spine with Vertical Ribbing
    const pBackstrap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.105, 12, 1, false, -Math.PI / 2, Math.PI), plainPolymerMat);
    pBackstrap.rotation.x = 0.22;
    pBackstrap.position.set(0, -0.062, 0.056);

    // Extended Magazine Base Pad / Floorplate (Exact lip shape matching photo bottom!)
    const pMagFloor = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.064), plainPolymerMat);
    pMagFloor.rotation.x = 0.22;
    pMagFloor.position.set(0, -0.130, 0.048);

    const pMagLip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.015), plainPolymerMat);
    pMagLip.rotation.x = 0.22;
    pMagLip.position.set(0, -0.142, 0.018);

    // Trigger Guard Loop
    const pGuardLoop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0036, 8, 16, Math.PI * 1.1), plainPolymerMat);
    pGuardLoop.rotation.y = Math.PI / 2;
    pGuardLoop.position.set(0, -0.022, -0.018);

    // Trigger Body & Red Safety Blade
    const pTriggerBody = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.012), plainPolymerMat);
    pTriggerBody.rotation.x = -0.3;
    pTriggerBody.position.set(0, -0.02, -0.015);

    const pTriggerSafetyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.018, 0.006), redAccent);
    pTriggerSafetyBlade.rotation.x = -0.3;
    pTriggerSafetyBlade.position.set(0, -0.02, -0.014);

    // Dust Cover & Accessory Rail Notch
    const pDustCover = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.028, 0.078), plainPolymerMat);
    pDustCover.position.set(0, 0.008, -0.072);

    const pRailNotch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.004, 0.008), steelDark);
    pRailNotch.position.set(0, -0.002, -0.082);

    // Takedown Latch Pin
    const pTakedown = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.005, 0.008), steelDark);
    pTakedown.position.set(0, 0.012, -0.035);

    // Mag Release Button
    const pMagRelease = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.014), steelDark);
    pMagRelease.position.set(-0.02, -0.035, 0.022);

    // Glock 30S Metallic Slide with Left/Right Engravings Canvas
    const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.041, 0.042, 0.218), glockSlideMaterials);
    pSlide.position.set(0, 0.038, -0.052);

    const pSlideTopCurve = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.218, 16, 1, false, Math.PI, Math.PI), steelDark);
    pSlideTopCurve.rotation.x = Math.PI / 2;
    pSlideTopCurve.position.set(0, 0.058, -0.052);

    // Right Side Ejection Port & Extractor
    const pEjection = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.045), chromeSteel);
    pEjection.position.set(0.01, 0.045, -0.032);

    const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 16), chromeSteel);
    pBarrel.rotation.x = Math.PI / 2;
    pBarrel.position.set(0, 0.036, -0.062);

    // Rear Sight (White U notch)
    const pRearSight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.012), steelDark);
    pRearSight.position.set(0, 0.068, 0.044);
    const pDotR1 = new THREE.Mesh(new THREE.SphereGeometry(0.002, 8, 8), whiteDotMat);
    pDotR1.position.set(-0.005, 0.07, 0.049);
    const pDotR2 = new THREE.Mesh(new THREE.SphereGeometry(0.002, 8, 8), whiteDotMat);
    pDotR2.position.set(0.005, 0.07, 0.049);

    // Front Sight Post (White Dot)
    const pFrontSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.012), steelDark);
    pFrontSight.position.set(0, 0.068, -0.150);
    const pDotF = new THREE.Mesh(new THREE.SphereGeometry(0.002, 8, 8), whiteDotMat);
    pDotF.position.set(0, 0.07, -0.145);

    pistolGroup.add(
      pGripMain, pFingerGroove1, pFingerGroove2, pBackstrap, pMagFloor, pMagLip,
      pGuardLoop, pTriggerBody, pTriggerSafetyBlade, pDustCover, pRailNotch, pTakedown, pMagRelease,
      pSlide, pSlideTopCurve, pEjection, pBarrel, pRearSight, pDotR1, pDotR2, pFrontSight, pDotF
    );

    pistolGroup.position.set(0.16, -0.15, -0.34);
    pistolGroup.rotation.set(0.08, -0.32, 0.05);
    pistolGroup.visible = false;
    this.weaponRig.add(pistolGroup);
    this.weaponMeshes['Pistol'] = pistolGroup;

    // 2. VANDAL AK-47 TACTICAL RIFLE
    const vandalGroup = new THREE.Group();
    const vReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.076, 0.32), steelDark);
    vReceiver.position.set(0, 0.03, 0);

    const vHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.065, 0.24), chestnutWood);
    vHandguard.position.set(0, 0.022, -0.24);

    const vBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.48, 12), steelDark);
    vBarrel.rotation.x = Math.PI / 2;
    vBarrel.position.set(0, 0.032, -0.44);
    const vMuzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.07, 12), chromeSteel);
    vMuzzleBrake.rotation.x = Math.PI / 2;
    vMuzzleBrake.position.set(0, 0.032, -0.68);

    const vMag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.24, 0.075), redAccent);
    vMag.rotation.x = -0.34;
    vMag.position.set(0, -0.11, -0.06);

    const vGrip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.12, 0.05), plainPolymerMat);
    vGrip.rotation.x = 0.25;
    vGrip.position.set(0, -0.06, 0.08);
    const vStock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.095, 0.28), chestnutWood);
    vStock.rotation.x = -0.08;
    vStock.position.set(0, 0.01, 0.27);

    // Vandal Optics Scope Housing & Holographic Red Dot
    const vScopeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.048, 0.09), steelDark);
    vScopeFrame.position.set(0, 0.085, -0.04);
    const vScopeLens = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.005), glassMat);
    vScopeLens.position.set(0, 0.085, -0.02);
    const vRedDot = new THREE.Mesh(new THREE.SphereGeometry(0.003, 8, 8), redDotReticleMat);
    vRedDot.position.set(0, 0.085, -0.03);

    vandalGroup.add(vReceiver, vHandguard, vBarrel, vMuzzleBrake, vMag, vGrip, vStock, vScopeFrame, vScopeLens, vRedDot);
    vandalGroup.position.set(0.22, -0.20, -0.46);
    vandalGroup.rotation.set(0.02, -0.05, 0);
    vandalGroup.visible = false;
    this.weaponRig.add(vandalGroup);
    this.weaponMeshes['Vandal'] = vandalGroup;

    // 3. PHANTOM M4 SUPPRESSED RIFLE
    const phantomGroup = new THREE.Group();
    const phReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.082, 0.34), steelDark);
    phReceiver.position.set(0, 0.03, 0);

    const phHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.26), plainPolymerMat);
    phHandguard.position.set(0, 0.03, -0.25);

    const phSilencer = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 20), steelDark);
    phSilencer.rotation.x = Math.PI / 2;
    phSilencer.position.set(0, 0.03, -0.52);

    const phMag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.2, 0.065), plainPolymerMat);
    phMag.position.set(0, -0.095, -0.05);

    const phGrip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.12, 0.05), plainPolymerMat);
    phGrip.rotation.x = 0.25;
    phGrip.position.set(0, -0.06, 0.08);
    const phStock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.085, 0.26), plainPolymerMat);
    phStock.position.set(0, 0.02, 0.26);

    // Holographic Sight Frame & Illuminated Dot
    const phSightBody = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.05, 0.09), steelDark);
    phSightBody.position.set(0, 0.088, -0.04);
    const phLens = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.005), glassMat);
    phLens.position.set(0, 0.088, -0.02);
    const phRedDot = new THREE.Mesh(new THREE.SphereGeometry(0.003, 8, 8), redDotReticleMat);
    phRedDot.position.set(0, 0.088, -0.03);

    phantomGroup.add(phReceiver, phHandguard, phSilencer, phMag, phGrip, phStock, phSightBody, phLens, phRedDot);
    phantomGroup.position.set(0.22, -0.20, -0.46);
    phantomGroup.rotation.set(0.02, -0.05, 0);
    phantomGroup.visible = false;
    this.weaponRig.add(phantomGroup);
    this.weaponMeshes['Phantom'] = phantomGroup;

    // 4. SHORTY
    const shortyGroup = new THREE.Group();
    const sGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.12, 0.07), chestnutWood);
    sGrip.rotation.x = 0.35;
    sGrip.position.set(0, -0.06, 0.05);
    const sReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.12), steelDark);
    sReceiver.position.set(0, 0.02, -0.02);
    const sBarrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 12), chromeSteel);
    sBarrelL.rotation.x = Math.PI / 2;
    sBarrelL.position.set(-0.018, 0.025, -0.18);
    const sBarrelR = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 12), chromeSteel);
    sBarrelR.rotation.x = Math.PI / 2;
    sBarrelR.position.set(0.018, 0.025, -0.18);

    shortyGroup.add(sGrip, sReceiver, sBarrelL, sBarrelR);
    shortyGroup.position.set(0.2, -0.2, -0.42);
    shortyGroup.rotation.set(0.02, -0.05, 0);
    shortyGroup.visible = false;
    this.weaponRig.add(shortyGroup);
    this.weaponMeshes['Shorty'] = shortyGroup;

    // 5. FRENZY
    const frenzyGroup = new THREE.Group();
    const fGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.05), plainPolymerMat);
    fGrip.rotation.x = 0.15;
    fGrip.position.set(0, -0.06, 0.02);
    const fMag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.04), steelDark);
    fMag.rotation.x = 0.15;
    fMag.position.set(0, -0.1, 0.01);
    const fBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.08, 0.22), steelDark);
    fBody.position.set(0, 0.03, -0.05);
    const fBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 12), chromeSteel);
    fBarrel.rotation.x = Math.PI / 2;
    fBarrel.position.set(0, 0.03, -0.18);

    frenzyGroup.add(fGrip, fMag, fBody, fBarrel);
    frenzyGroup.position.set(0.2, -0.2, -0.4);
    frenzyGroup.rotation.set(0.02, -0.05, 0);
    frenzyGroup.visible = false;
    this.weaponRig.add(frenzyGroup);
    this.weaponMeshes['Frenzy'] = frenzyGroup;

    // 6. SHOTGUN
    const shotgunGroup = new THREE.Group();
    const shReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.085, 0.32), steelDark);
    shReceiver.position.set(0, 0.03, 0);
    const shMainBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 14), chromeSteel);
    shMainBarrel.rotation.x = Math.PI / 2;
    shMainBarrel.position.set(0, 0.045, -0.38);
    const shMagTube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 14), steelDark);
    shMagTube.rotation.x = Math.PI / 2;
    shMagTube.position.set(0, 0.015, -0.35);
    const shPump = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 12), plainPolymerMat);
    shPump.rotation.x = Math.PI / 2;
    shPump.position.set(0, 0.015, -0.32);

    shotgunGroup.add(shReceiver, shMainBarrel, shMagTube, shPump);
    shotgunGroup.position.set(0.22, -0.22, -0.48);
    shotgunGroup.rotation.set(0.02, -0.05, 0);
    shotgunGroup.visible = false;
    this.weaponRig.add(shotgunGroup);
    this.weaponMeshes['Shotgun'] = shotgunGroup;

    // 7. MELEE KNIFE
    const knifeGroup = new THREE.Group();
    const kGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.14, 8), plainPolymerMat);
    kGrip.position.set(0, -0.07, 0);
    const kGuard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.03), steelDark);
    kGuard.position.set(0, 0.005, 0);
    const kBlade = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.24, 4), chromeSteel);
    kBlade.rotation.x = Math.PI;
    kBlade.scale.set(0.3, 1.0, 1.0);
    kBlade.position.set(0, 0.125, 0);

    knifeGroup.add(kGrip, kGuard, kBlade);
    knifeGroup.position.set(0.24, -0.22, -0.38);
    knifeGroup.rotation.set(0.1, -0.1, 0.2);
    knifeGroup.visible = false;
    this.weaponRig.add(knifeGroup);
    this.weaponMeshes['Knife'] = knifeGroup;
  }

  initInputListeners() {
    window.addEventListener('mousedown', (e) => {
      if (!this.playerController.isLocked) return;

      if (e.button === 0) {
        this.isShooting = true;
        this.shoot();
      } else if (e.button === 2) {
        this.toggleADS();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.isShooting = false;
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Digit1') this.switchSlot(1);
      if (e.code === 'Digit2') this.switchSlot(2);
      if (e.code === 'Digit3') this.switchSlot(3);
      if (e.code === 'KeyR') this.reload();
    });
  }

  equipWeapon(weaponName) {
    const data = this.weaponsData[weaponName];
    if (!data) return;

    if (data.magSize) data.currentAmmo = data.magSize;
    if (weaponName === 'Pistol') data.reserveAmmo = 36;
    if (weaponName === 'Shorty') data.reserveAmmo = 6;
    if (weaponName === 'Frenzy') data.reserveAmmo = 45;
    if (weaponName === 'Vandal') data.reserveAmmo = 50;
    if (weaponName === 'Phantom') data.reserveAmmo = 60;
    if (weaponName === 'Shotgun') data.reserveAmmo = 15;

    if (data.type === 'primary') {
      this.inventory.primary = weaponName;
      this.uiManager.setSlotName(1, weaponName);
      this.switchSlot(1);
    } else if (data.type === 'secondary') {
      this.inventory.secondary = weaponName;
      this.uiManager.setSlotName(2, weaponName);
      this.switchSlot(2);
    }
  }

  switchSlot(slotNumber) {
    let weaponToEquip = null;
    if (slotNumber === 1) weaponToEquip = this.inventory.primary;
    if (slotNumber === 2) weaponToEquip = this.inventory.secondary;
    if (slotNumber === 3) weaponToEquip = this.inventory.melee;

    if (!weaponToEquip) return;

    if (this.isADS) this.cancelADS();

    this.isReloading = false;
    this.uiManager.showReloadingUI(false);

    Object.keys(this.weaponMeshes).forEach(name => {
      if (this.weaponMeshes[name]) {
        this.weaponMeshes[name].visible = (name === weaponToEquip);
      }
    });

    this.activeSlot = slotNumber;
    this.activeWeaponName = weaponToEquip;

    const newMesh = this.weaponMeshes[weaponToEquip];
    if (newMesh) {
      newMesh.position.y = -0.6;
    }

    if (weaponToEquip === 'Knife') {
      this.playerController.setKnifeSpeedBoost(true);
    } else {
      this.playerController.setKnifeSpeedBoost(false);
    }

    const data = this.weaponsData[weaponToEquip];
    this.uiManager.updateWeaponSlotUI(slotNumber, weaponToEquip, data);
  }

  toggleADS() {
    const data = this.weaponsData[this.activeWeaponName];
    if (!data || !data.hasADS || this.isReloading) return;

    this.isADS = !this.isADS;
    const blurOverlay = document.getElementById('ads-blur-overlay');

    if (this.isADS) {
      this.camera.fov = data.adsFov || 50;
      this.camera.updateProjectionMatrix();
      if (blurOverlay) blurOverlay.classList.add('active');
    } else {
      this.cancelADS();
    }
  }

  cancelADS() {
    this.isADS = false;
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    const blurOverlay = document.getElementById('ads-blur-overlay');
    if (blurOverlay) blurOverlay.classList.remove('active');
  }

  reload() {
    const weaponName = this.activeWeaponName;
    const data = this.weaponsData[weaponName];
    if (!data || data.type === 'melee' || this.isReloading) return;

    const needed = data.magSize - data.currentAmmo;
    if (needed <= 0 || data.reserveAmmo <= 0) return;

    this.cancelADS();
    this.isReloading = true;
    audioManager.playReload();

    this.uiManager.showReloadingUI(true);

    if (weaponName === 'Shotgun') {
      this.reloadShell();
    } else {
      setTimeout(() => {
        if (!this.isReloading || this.activeWeaponName !== weaponName) {
          return;
        }
        const reloadAmount = Math.min(needed, data.reserveAmmo);
        data.currentAmmo += reloadAmount;
        data.reserveAmmo = Math.max(0, data.reserveAmmo - reloadAmount);
        this.isReloading = false;
        this.uiManager.showReloadingUI(false);
        this.uiManager.updateAmmoUI(data.currentAmmo, data.reserveAmmo);
      }, 1500);
    }
  }

  reloadShell() {
    const data = this.weaponsData['Shotgun'];
    if (!this.isReloading || data.currentAmmo >= data.magSize || data.reserveAmmo <= 0) {
      this.isReloading = false;
      this.uiManager.showReloadingUI(false);
      return;
    }

    setTimeout(() => {
      if (this.isReloading && this.activeWeaponName === 'Shotgun') {
        data.currentAmmo += 1;
        data.reserveAmmo = Math.max(0, data.reserveAmmo - 1);
        this.uiManager.updateAmmoUI(data.currentAmmo, data.reserveAmmo);

        if (data.currentAmmo < data.magSize && data.reserveAmmo > 0) {
          this.reloadShell();
        } else {
          this.isReloading = false;
          this.uiManager.showReloadingUI(false);
        }
      }
    }, (data.reloadDelayPerShell || 1.0) * 1000);
  }

  shoot() {
    const now = performance.now() / 1000;
    const data = this.weaponsData[this.activeWeaponName];
    if (!data) return;

    if (now - this.lastFireTime < data.fireRate) return;
    if (this.isReloading) return;

    if (data.type === 'melee') {
      this.lastFireTime = now;
      this.performKnifeAttack(data);
      return;
    }

    if (data.currentAmmo <= 0) {
      this.reload();
      return;
    }

    this.lastFireTime = now;
    data.currentAmmo -= 1;
    this.uiManager.updateAmmoUI(data.currentAmmo, data.reserveAmmo);

    // Apply Physical Recoil Spring Kickback (-Z kick & +X pitch rotation)
    this.recoilKickZ = 0.08;
    this.recoilKickRotX = 0.12;

    if (this.playerController && this.playerController.addRecoilImpulse) {
      this.playerController.addRecoilImpulse(0.018, 0.012);
    }

    this.triggerMuzzleFlash();
    this.ejectShellCasing();
    audioManager.playGunshot(this.activeWeaponName);

    if (data.currentAmmo === 0) {
      this.reload();
    }

    let recoilPitchMult = 1.0;
    if (this.playerController.keys.Shift) {
      recoilPitchMult *= 0.7;
    }

    if (data.recoilPitchMax > 0) {
      this.currentRecoilPitch = Math.min(data.recoilPitchMax, this.currentRecoilPitch + 0.015 * recoilPitchMult);
      this.playerController.pitchObject.rotation.x += 0.015 * recoilPitchMult;

      if (this.currentRecoilPitch >= data.recoilPitchMax && data.recoilYawMax) {
        const yawSpread = (Math.random() - 0.5) * data.recoilYawMax;
        this.playerController.yawObject.rotation.y += yawSpread;
      }
    }

    if (data.pellets) {
      for (let i = 0; i < data.pellets; i++) {
        this.fireBulletRay(data, data.spread || 0.08);
      }
    } else {
      let spread = 0;
      if (this.playerController.isMoving()) {
        spread = 0.04;
      }
      this.fireBulletRay(data, spread);
    }
  }

  fireBulletRay(data, spreadAmount = 0) {
    const raycaster = new THREE.Raycaster();

    const dir = new THREE.Vector3(0, 0, -1);
    if (spreadAmount > 0) {
      dir.x += (Math.random() - 0.5) * spreadAmount;
      dir.y += (Math.random() - 0.5) * spreadAmount;
    }

    dir.applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion()));
    const origin = this.camera.getWorldPosition(new THREE.Vector3());

    raycaster.set(origin, dir);

    let tracerEndPoint = origin.clone().add(dir.clone().multiplyScalar(60));

    const botHit = this.botManager.checkRaycastHit(raycaster);
    if (botHit) {
      tracerEndPoint = botHit.point;
      let damage = 0;
      const distance = botHit.distance;

      if (data.pellets) {
        damage = (distance < 12) ? data.closeDamage : data.longDamage;
      } else {
        damage = data.damage[botHit.part] || 50;
      }

      this.botManager.applyDamage(botHit.bot, damage, botHit.part, botHit.point);
      this.uiManager.showHitmarker(botHit.part === 'head');

      if (botHit.bot.hp <= 0) {
        this.uiManager.showKillFeed(this.activeWeaponName, botHit.part === 'head');
      }

      audioManager.playHitmarker(botHit.part === 'head');

      // Spawn Glowing Laser Bullet Tracer Beam
      const startPoint = origin.clone().add(new THREE.Vector3(0.1, -0.1, -0.3).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion())));
      this.spawnBulletTracer(startPoint, tracerEndPoint, (botHit.part === 'head') ? 0xffea00 : 0x00f0ff);
      return;
    }

    const wallHit = raycaster.intersectObjects(this.playerController.mapManager.colliders.map(c => c.mesh));
    if (wallHit.length > 0) {
      const hit = wallHit[0];
      tracerEndPoint = hit.point;
      this.playerController.mapManager.spawnHitImpact(hit.point, hit.face.normal);

      // Check if shot hit an explosive hazard barrel!
      const barrelObj = hit.object.userData.barrelObj;
      if (barrelObj && !barrelObj.isExploded) {
        this.playerController.mapManager.explodeBarrel(barrelObj, this.botManager, this.playerController);
      }
    }

    // Spawn Laser Tracer Beam to Wall/Sky
    const startPoint = origin.clone().add(new THREE.Vector3(0.1, -0.1, -0.3).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion())));
    this.spawnBulletTracer(startPoint, tracerEndPoint, 0x00f0ff);
  }

  performKnifeAttack(knifeData) {
    audioManager.playKnifeSwing();

    const knifeMesh = this.weaponMeshes['Knife'];
    if (knifeMesh) {
      knifeMesh.rotation.z = -0.8;
      setTimeout(() => { knifeMesh.rotation.z = 0; }, 150);
    }

    const playerPos = this.playerController.yawObject.position;
    const playerDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion()));

    const hits = this.botManager.checkMeleeConeHit(playerPos, playerDir, knifeData.range);

    hits.forEach(hit => {
      const botFacingDir = hit.bot.getFacingDirection();
      const isBackstab = playerDir.dot(botFacingDir) > 0.4;
      const damage = isBackstab ? knifeData.damageBackstab : knifeData.damageFront;

      this.botManager.applyDamage(hit.bot, damage, isBackstab ? 'backstab' : 'body', hit.point);
      this.uiManager.showHitmarker(isBackstab);

      if (hit.bot.hp <= 0) {
        this.uiManager.showKillFeed('Knife', isBackstab);
      }

      audioManager.playHitmarker(isBackstab);
    });
  }

  update(delta) {
    // 1. Update Bullet Shell Casings Physics & Floor Bounce
    for (let i = this.shellCasings.length - 1; i >= 0; i--) {
      const shell = this.shellCasings[i];
      shell.life -= delta;

      if (shell.life <= 0) {
        this.playerController.mapManager.scene.remove(shell.mesh);
        shell.mesh.geometry.dispose();
        shell.mesh.material.dispose();
        this.shellCasings.splice(i, 1);
      } else {
        // Apply Gravity
        shell.velocity.y -= 9.8 * delta;
        shell.mesh.position.addScaledVector(shell.velocity, delta);

        shell.mesh.rotation.x += shell.angularVel.x * delta;
        shell.mesh.rotation.y += shell.angularVel.y * delta;
        shell.mesh.rotation.z += shell.angularVel.z * delta;

        // Bounce on floor (y = 0.02)
        if (shell.mesh.position.y <= 0.02) {
          shell.mesh.position.y = 0.02;
          if (!shell.hasBounced) {
            audioManager.playShellDrop();
            shell.hasBounced = true;
          }
          shell.velocity.y *= -0.3; // Dampened Bounce
          shell.velocity.x *= 0.5;
          shell.velocity.z *= 0.5;
          shell.angularVel.multiplyScalar(0.4);
        }

        // Fade out
        if (shell.life < 0.5) {
          shell.mesh.material.opacity = shell.life / 0.5;
          shell.mesh.material.transparent = true;
        }
      }
    }

    // 2. Update Smoke Puffs from Muzzle
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const puff = this.smokePuffs[i];
      puff.life -= delta;
      if (puff.life <= 0) {
        this.playerController.mapManager.scene.remove(puff.mesh);
        puff.mesh.geometry.dispose();
        puff.mesh.material.dispose();
        this.smokePuffs.splice(i, 1);
      } else {
        puff.mesh.position.addScaledVector(puff.velocity, delta);
        puff.mesh.scale.addScalar(delta * 1.5);
        puff.mesh.material.opacity = (puff.life / puff.maxLife) * 0.5;
      }
    }

    // 3. Update Bullet Tracers decay
    for (let i = this.bulletTracers.length - 1; i >= 0; i--) {
      const tracer = this.bulletTracers[i];
      tracer.life -= delta;
      if (tracer.life <= 0) {
        this.playerController.mapManager.scene.remove(tracer.mesh);
        tracer.mesh.geometry.dispose();
        tracer.mesh.material.dispose();
        this.bulletTracers.splice(i, 1);
      } else {
        tracer.mesh.material.opacity = tracer.life / 0.12;
      }
    }

    // Procedural Weapon Sway & Breathing Motion
    this.idleTime += delta * 2.5;

    let targetSwayX = 0;
    let targetSwayY = 0;

    if (this.playerController.isMoving()) {
      targetSwayX = Math.sin(this.idleTime * 4) * 0.015;
      targetSwayY = Math.cos(this.idleTime * 8) * 0.012;
    } else {
      targetSwayX = Math.sin(this.idleTime) * 0.003;
      targetSwayY = Math.cos(this.idleTime * 2) * 0.003;
    }

    this.swayX = THREE.MathUtils.lerp(this.swayX, targetSwayX, delta * 8);
    this.swayY = THREE.MathUtils.lerp(this.swayY, targetSwayY, delta * 8);

    // Spring Recoil Physical Kickback Recovery
    this.recoilKickZ = THREE.MathUtils.lerp(this.recoilKickZ, 0, delta * 14);
    this.recoilKickRotX = THREE.MathUtils.lerp(this.recoilKickRotX, 0, delta * 14);

    if (this.isShooting) {
      const data = this.weaponsData[this.activeWeaponName];
      if (data && data.isAuto) {
        this.shoot();
      }
    }

    if (!this.isShooting && this.currentRecoilPitch > 0) {
      const recovery = delta * 0.15;
      this.currentRecoilPitch = Math.max(0, this.currentRecoilPitch - recovery);
      this.playerController.pitchObject.rotation.x = Math.max(-Math.PI / 2 + 0.02, this.playerController.pitchObject.rotation.x - recovery);
    }

    const mesh = this.weaponMeshes[this.activeWeaponName];
    if (mesh) {
      if (mesh.position.y < (this.isADS ? -0.05 : -0.2)) {
        mesh.position.y += delta * 2.0;
      }
      if (this.isADS) {
        mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, 0, delta * 15);
        mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, -0.3 + this.recoilKickZ, delta * 15);
        mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, this.recoilKickRotX, delta * 15);
        mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, 0, delta * 15);
      } else {
        const baseX = (this.activeWeaponName === 'Knife') ? 0.24 : 0.18;
        mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, baseX + this.swayX, delta * 15);
        mesh.position.y = THREE.MathUtils.lerp(mesh.position.y, -0.18 + this.swayY, delta * 15);
        mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, -0.38 + this.recoilKickZ, delta * 15);
        mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, this.recoilKickRotX, delta * 15);
        if (this.activeWeaponName === 'Pistol') {
          mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, -0.32, delta * 15);
        }
      }
    }
  }
}
