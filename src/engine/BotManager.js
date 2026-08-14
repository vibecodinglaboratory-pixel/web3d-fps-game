import * as THREE from 'three';

export class BotManager {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    this.bots = [];
    this.targetBotCount = 15;

    // 1:1 Photo 1 Match - Valorant Style Cyber Android Robot Materials
    this.armorMat = new THREE.MeshStandardMaterial({
      color: 0x54687d, // Slate Blue-Grey Armor
      roughness: 0.35,
      metalness: 0.65
    });

    this.jointMat = new THREE.MeshStandardMaterial({
      color: 0x90a0b2, // Metallic Silver Mechanical Joints
      roughness: 0.25,
      metalness: 0.85
    });

    this.chestPlateMat = new THREE.MeshStandardMaterial({
      color: 0x788aa0,
      roughness: 0.3,
      metalness: 0.5
    });

    // Single Glowing Optic Eye & Chest Emblem
    this.cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 1.6
    });

    // Photo 1 Yellow Edge Aura Outline Highlight
    this.yellowOutlineMat = new THREE.MeshStandardMaterial({
      color: 0xd4ff00,
      emissive: 0xd4ff00,
      emissiveIntensity: 1.2
    });

    this.gunMat = new THREE.MeshStandardMaterial({
      color: 0x222830,
      roughness: 0.3,
      metalness: 0.8
    });

    this.flashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 2.0
    });

    this.initSpawnPoints();
    this.spawnInitialBots();
  }

  initSpawnPoints() {
    // Spawns across Ascent map (Mid Fountain, A Site, B Site, A Main, B Main, A Heaven)
    // pos.y set to ground level (feet touch floor, Eye Lens center = y + 1.70m EXACTLY!)
    this.spawnPoints = [
      // Mid Plaza
      { x: 0,   y: 0, z: 6 },
      { x: -6,  y: 0, z: -4 },
      { x: 6,   y: 0, z: -4 },

      // Site A
      { x: 35,  y: 0, z: -18 },
      { x: 42,  y: 0, z: -22 },
      { x: 32,  y: 0, z: -26 },
      { x: 38,  y: 4.5, z: -34 }, // A Heaven Balcony

      // Site B
      { x: -35, y: 0, z: -18 },
      { x: -44, y: 0, z: -22 },
      { x: -30, y: 0, z: -26 },
      { x: -42, y: 0, z: -32 }, // B Boathouse

      // A Main & B Main Chokes
      { x: 36,  y: 0, z: 12 },
      { x: -36, y: 0, z: 12 },

      // Defender Spawn
      { x: -8,  y: 0, z: -38 },
      { x: 8,   y: 0, z: -38 },
    ];
  }

  spawnInitialBots() {
    for (let i = 0; i < this.targetBotCount; i++) {
      this.spawnBot(this.spawnPoints[i % this.spawnPoints.length]);
    }
  }

  spawnBot(pos) {
    const botGroup = new THREE.Group();

    // Robot Geometry Heights Calibrated so Eye Lens = EXACTLY 1.70m (Player Eye Height):
    // Feet bottom: y = 0
    // Ankle/Shin/Thigh: y = 0 to 0.76m
    // Pelvis/Torso: y = 0.76m to 1.34m
    // Neck: y = 1.34m to 1.48m
    // Head Center: y = 1.70m (Single Cyan Optic Eye at y = 1.70m)

    // ==========================================
    // 1. HEAD UNIT - Eye Center at y = 1.70m (1:1 Player Eye Height Match!)
    // ==========================================
    const headGroup = new THREE.Group();

    const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.18, 0.28, 16), this.armorMat.clone());
    headMesh.castShadow = true;

    // Single Centered Circular Optic Eye Lens
    const eyeHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16), this.jointMat);
    eyeHousing.rotation.x = Math.PI / 2;
    eyeHousing.position.set(0, 0.02, -0.17);

    const eyeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 16), this.cyanGlowMat.clone());
    eyeLens.rotation.x = Math.PI / 2;
    eyeLens.position.set(0, 0.02, -0.18);

    // Head Yellow Highlight Trim Ring
    const headYellowRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.012, 8, 16), this.yellowOutlineMat);
    headYellowRing.rotation.x = Math.PI / 2;
    headYellowRing.position.set(0, 0.12, 0);

    headGroup.add(headMesh, eyeHousing, eyeLens, headYellowRing);
    headGroup.position.set(0, 1.70, 0); // Eye center = 1.70m EXACTLY!
    headGroup.userData = { part: 'head' };
    headMesh.userData = { part: 'head' };

    // Neck Joint
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12), this.jointMat);
    neck.position.set(0, 1.48, 0);

    // ==========================================
    // 2. TORSO & ARMS HOLDING PISTOL - 1:1 Photo 1 Match
    // ==========================================
    const torsoGroup = new THREE.Group();

    const torsoChassis = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.26), this.jointMat);
    torsoChassis.castShadow = true;

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.12), this.chestPlateMat);
    chestPlate.position.set(0, 0.06, -0.09);

    const chestCore = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.08, 3), this.cyanGlowMat.clone());
    chestCore.rotation.x = Math.PI;
    chestCore.position.set(0, 0.10, -0.15);

    const yellowTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.28), this.yellowOutlineMat);
    yellowTrimL.position.set(-0.24, 0.06, 0);

    const yellowTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.28), this.yellowOutlineMat);
    yellowTrimR.position.set(0.24, 0.06, 0);

    torsoGroup.add(torsoChassis, chestPlate, chestCore, yellowTrimL, yellowTrimR);
    torsoGroup.position.set(0, 1.15, 0);
    torsoGroup.userData = { part: 'body' };
    torsoChassis.userData = { part: 'body' };
    chestPlate.userData = { part: 'body' };

    // Shoulders
    const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), this.jointMat);
    shoulderL.position.set(-0.28, 1.34, 0);

    const shoulderR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), this.jointMat);
    shoulderR.position.set(0.28, 1.34, 0);

    // 2-Handed Pistol Arms Pose
    const armGroup = new THREE.Group();

    const upperArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 10), this.armorMat.clone());
    upperArmL.rotation.set(0.8, 0.4, -0.3);
    upperArmL.position.set(-0.22, 1.24, -0.16);

    const upperArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 10), this.armorMat.clone());
    upperArmR.rotation.set(0.8, -0.4, 0.3);
    upperArmR.position.set(0.22, 1.24, -0.16);

    const botPistol = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.18), this.gunMat);
    botPistol.position.set(0, 1.20, -0.36);

    armGroup.add(upperArmL, upperArmR, botPistol);

    // ==========================================
    // 3. LEGS & FEET - Bottom of feet rests EXACTLY at y = 0
    // ==========================================
    const legsGroup = new THREE.Group();

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.24), this.jointMat);
    pelvis.position.set(0, 0.78, 0);

    const thighL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.36, 10), this.armorMat.clone());
    thighL.position.set(-0.14, 0.54, 0);

    const kneeL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), this.jointMat);
    kneeL.position.set(-0.14, 0.34, 0);

    const shinL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 10), this.armorMat.clone());
    shinL.position.set(-0.14, 0.18, 0);

    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.24), this.jointMat);
    footL.position.set(-0.14, 0.03, -0.04); // Bottom rests at y = 0

    const thighR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.36, 10), this.armorMat.clone());
    thighR.position.set(0.14, 0.54, 0);

    const kneeR = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), this.jointMat);
    kneeR.position.set(0.14, 0.34, 0);

    const shinR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 10), this.armorMat.clone());
    shinR.position.set(0.14, 0.18, 0);

    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.24), this.jointMat);
    footR.position.set(0.14, 0.03, -0.04);

    legsGroup.add(pelvis, thighL, kneeL, shinL, footL, thighR, kneeR, shinR, footR);
    legsGroup.userData = { part: 'leg' };

    // Assemble Bot Group
    botGroup.add(headGroup, neck, torsoGroup, shoulderL, shoulderR, armGroup, legsGroup);

    // Position Bot Group at spawn point (feet touch floor y = pos.y)
    botGroup.position.set(pos.x, pos.y, pos.z);
    botGroup.lookAt(pos.x, pos.y, 0);

    const botObj = {
      group: botGroup,
      head: headMesh,
      eye: eyeLens,
      body: chestPlate,
      core: chestCore,
      legs: legsGroup,
      hp: 300,
      maxHp: 300,
      isAlive: true,
      flashTimer: 0,
      originalPosition: new THREE.Vector3(pos.x, pos.y, pos.z),
      getFacingDirection: () => {
        const dir = new THREE.Vector3();
        botGroup.getWorldDirection(dir);
        return dir;
      }
    };

    headMesh.userData.botObj = botObj;
    chestPlate.userData.botObj = botObj;
    thighL.userData.botObj = botObj;
    thighR.userData.botObj = botObj;

    this.scene.add(botGroup);
    this.bots.push(botObj);

    this.updateBotCountUI();
  }

  checkRaycastHit(raycaster) {
    const meshesToCheck = [];
    this.bots.forEach(b => {
      if (b.isAlive) {
        b.group.traverse(child => {
          if (child.isMesh) meshesToCheck.push(child);
        });
      }
    });

    const intersects = raycaster.intersectObjects(meshesToCheck);
    if (intersects.length > 0) {
      const hit = intersects[0];
      let botObj = hit.object.userData.botObj;

      if (!botObj) {
        let parent = hit.object.parent;
        while (parent && !botObj) {
          if (parent.userData && parent.userData.botObj) botObj = parent.userData.botObj;
          parent = parent.parent;
        }
      }

      const part = hit.object.userData.part || 'body';
      return {
        bot: botObj,
        part: part,
        point: hit.point,
        distance: hit.distance
      };
    }
    return null;
  }

  checkMeleeConeHit(playerPos, playerDir, range) {
    const hits = [];
    this.bots.forEach(b => {
      if (!b.isAlive) return;

      const botPos = b.group.position.clone();
      const dist = playerPos.distanceTo(botPos);

      if (dist <= range + 0.5) {
        const toBotDir = botPos.clone().sub(playerPos).normalize();
        const angle = playerDir.angleTo(toBotDir);
        if (angle < Math.PI / 4) {
          hits.push({
            bot: b,
            point: botPos.clone().add(new THREE.Vector3(0, 1, 0))
          });
        }
      }
    });
    return hits;
  }

  applyDamage(bot, damage, part, hitPoint) {
    if (!bot || !bot.isAlive) return;

    bot.hp -= damage;
    this.triggerFlash(bot);
    this.spawnFloatingDamageText(damage, part, hitPoint);

    if (bot.core && bot.core.material) {
      const ratio = Math.max(0, bot.hp / bot.maxHp);
      if (ratio < 0.3) {
        bot.core.material.color.setHex(0xff4655);
        bot.core.material.emissive.setHex(0xff4655);
      } else if (ratio < 0.6) {
        bot.core.material.color.setHex(0xffdf00);
        bot.core.material.emissive.setHex(0xffdf00);
      }
    }

    if (bot.hp <= 0) {
      bot.isAlive = false;
      this.onBotDeath(bot);
    }
  }

  triggerFlash(bot) {
    bot.group.traverse(child => {
      if (child.isMesh && child.material) {
        child.userData.origMat = child.material;
        child.material = this.flashMat;
      }
    });
    bot.flashTimer = 0.08;
  }

  spawnFloatingDamageText(damage, part, hitPoint) {
    const container = document.getElementById('damage-container');
    if (!container) return;

    const el = document.createElement('div');
    el.className = 'damage-text';
    if (part === 'head') el.classList.add('headshot');
    if (part === 'backstab') el.classList.add('backstab');

    el.innerText = `${damage}`;
    container.appendChild(el);

    const updatePosition = () => {
      const p = hitPoint.clone().project(this.camera);
      const x = (p.x * .5 + .5) * window.innerWidth;
      const y = (-(p.y * .5) + .5) * window.innerHeight;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    };

    updatePosition();

    setTimeout(() => {
      if (el.parentNode) container.removeChild(el);
    }, 750);
  }

  onBotDeath(bot) {
    const index = this.bots.indexOf(bot);
    if (index !== -1) {
      this.bots.splice(index, 1);
    }

    let scale = 1.0;
    const interval = setInterval(() => {
      scale -= 0.1;
      if (scale <= 0) {
        clearInterval(interval);
        this.scene.remove(bot.group);

        bot.group.traverse(child => {
          if (child.geometry) child.geometry.dispose();
        });

        const randomSpawn = this.spawnPoints[Math.floor(Math.random() * this.spawnPoints.length)];
        this.spawnBot(randomSpawn);
      } else {
        bot.group.scale.set(scale, scale, scale);
      }
    }, 20);
  }

  updateBotCountUI() {
    const botCountEl = document.getElementById('active-bot-count');
    if (botCountEl) {
      botCountEl.innerText = `${this.bots.filter(b => b.isAlive).length}`;
    }
  }

  update(delta) {
    this.bots.forEach(bot => {
      if (bot.flashTimer > 0) {
        bot.flashTimer -= delta;
        if (bot.flashTimer <= 0) {
          bot.group.traverse(child => {
            if (child.isMesh && child.userData.origMat) {
              child.material = child.userData.origMat;
            }
          });
        }
      }
    });
  }
}
