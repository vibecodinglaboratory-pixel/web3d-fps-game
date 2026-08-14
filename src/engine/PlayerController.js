import * as THREE from 'three';

export class PlayerController {
  constructor(camera, domElement, mapManager) {
    this.camera = camera;
    this.domElement = domElement;
    this.mapManager = mapManager;

    // Player stats
    this.hp = 300;
    this.maxHp = 300;

    // Camera Rig & Rotation
    this.pitchObject = new THREE.Object3D();
    this.pitchObject.add(this.camera);

    this.yawObject = new THREE.Object3D();
    this.yawObject.position.set(0, 1.7, 28); // Clear Open Spawn Position
    this.yawObject.add(this.pitchObject);

    // Dynamic Camera Motion Physics
    this.cameraTiltZ = 0;     // Strafe Roll tilt angle
    this.headBobTimer = 0;     // Head Bobbing Timer
    this.cameraShakeRotX = 0; // Recoil impulse shake X
    this.cameraShakeRotZ = 0; // Recoil impulse shake Z

    // Movement Physics
    this.velocity = new THREE.Vector3();
    this.baseSpeed = 10.0;
    this.isGrounded = false;
    this.wasGroundedLastFrame = true;
    this.isWalking = false;
    this.hasKnifeSpeedBoost = false;

    // Source Engine B-Hop & Air Strafing Physics Settings (Calibrated Balanced Controls)
    this.airAccelerate = 18.0; // Air strafe acceleration rate (Smooth & Controllable)
    this.airMaxSpeed = 12.0;   // Air strafe max projection limit
    this.bhopMaxSpeed = 14.5;  // Balanced B-Hop speed cap (14.5 m/s)
    this.bhopChain = 0;        // Consecutive successful B-Hops chain counter
    this.lastJumpTime = 0;     // Timestamp of last jump queue input

    // Key states
    this.keys = {
      W: false,
      A: false,
      S: false,
      D: false,
      Space: false,
      Shift: false,
    };

    // Pointer Lock
    this.isLocked = false;
    this.initPointerLock();
    this.initKeyListeners();
  }

  getObject() {
    return this.yawObject;
  }

  requestPointerLock() {
    try {
      this.domElement.requestPointerLock();
    } catch (e) {
      console.warn("Pointer lock request failed", e);
      const blocker = document.getElementById('blocker');
      if (blocker) blocker.classList.remove('hidden');
    }
  }

  initPointerLock() {
    const blocker = document.getElementById('blocker');

    blocker.addEventListener('click', () => {
      this.requestPointerLock();
    });

    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === this.domElement) {
        this.isLocked = true;
        if (blocker) blocker.classList.add('hidden');
      } else {
        this.isLocked = false;
        const shop = document.getElementById('shop-modal');
        if (!shop || shop.classList.contains('hidden')) {
          if (blocker) blocker.classList.remove('hidden');
        }
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked) return;

      const movementX = e.movementX || 0;
      const movementY = e.movementY || 0;

      const sensitivity = 0.0022;

      // Rotate yaw (left/right)
      this.yawObject.rotation.y -= movementX * sensitivity;

      // Rotate pitch (up/down) with clamp (-89 to 89 deg)
      this.pitchObject.rotation.x -= movementY * sensitivity;

      const maxPitch = Math.PI / 2 - 0.02;
      this.pitchObject.rotation.x = Math.max(-maxPitch, Math.min(maxPitch, this.pitchObject.rotation.x));
    });
  }

  initKeyListeners() {
    window.addEventListener('keydown', (e) => {
      switch (e.code) {
        case 'KeyW': this.keys.W = true; break;
        case 'KeyA': this.keys.A = true; break;
        case 'KeyS': this.keys.S = true; break;
        case 'KeyD': this.keys.D = true; break;
        case 'Space':
          this.keys.Space = true;
          this.lastJumpTime = performance.now() / 1000;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.keys.Shift = true;
          this.isWalking = true;
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'KeyW': this.keys.W = false; break;
        case 'KeyA': this.keys.A = false; break;
        case 'KeyS': this.keys.S = false; break;
        case 'KeyD': this.keys.D = false; break;
        case 'Space': this.keys.Space = false; break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.keys.Shift = false;
          this.isWalking = false;
          break;
      }
    });

    // Mouse Wheel Scroll Down for B-Hop Queueing (Source FPS B-Hop Bind!)
    window.addEventListener('wheel', (e) => {
      if (e.deltaY > 0 && this.isLocked) {
        this.lastJumpTime = performance.now() / 1000;
        this.keys.Space = true;
        setTimeout(() => { this.keys.Space = false; }, 90);
      }
    });
  }

  setKnifeSpeedBoost(enabled) {
    this.hasKnifeSpeedBoost = enabled;
    const badge = document.getElementById('speed-buff-badge');
    if (badge) {
      if (enabled) badge.classList.remove('hidden');
      else badge.classList.add('hidden');
    }
  }

  addRecoilImpulse(pitchAmount = 0.02, rollAmount = 0.015) {
    this.cameraShakeRotX += pitchAmount;
    this.cameraShakeRotZ += (Math.random() - 0.5) * rollAmount;
  }

  isMoving() {
    return this.keys.W || this.keys.A || this.keys.S || this.keys.D;
  }

  update(delta) {
    if (!this.isLocked) return;

    const now = performance.now() / 1000;

    // Movement speed calculations
    let currentSpeed = this.baseSpeed;
    if (this.hasKnifeSpeedBoost) currentSpeed *= 1.25;
    if (this.keys.Shift) currentSpeed *= 0.5;

    const walkBadge = document.getElementById('walk-badge');
    if (walkBadge) {
      if (this.keys.Shift) walkBadge.classList.remove('hidden');
      else walkBadge.classList.add('hidden');
    }

    // Input Wish Direction
    const wishDir = new THREE.Vector3();
    if (this.keys.W) wishDir.z -= 1;
    if (this.keys.S) wishDir.z += 1;
    if (this.keys.A) wishDir.x -= 1;
    if (this.keys.D) wishDir.x += 1;

    if (wishDir.lengthSq() > 0) {
      wishDir.normalize();
      wishDir.applyQuaternion(this.yawObject.quaternion);
    }

    // ==========================================
    // SOURCE ENGINE MOVEMENT PHYSICS (B-Hop & Air Strafing)
    // ==========================================
    if (this.isGrounded) {
      // Check B-Hop Landing Window Timing
      const timeSinceJumpReq = now - this.lastJumpTime;
      const justLanded = !this.wasGroundedLastFrame;
      const isBhopTiming = (this.keys.Space || timeSinceJumpReq < 0.14);

      if (justLanded && isBhopTiming) {
        // SUCCESSFUL B-HOP LANDING! (Friction Bypassed & Speed Boost Applied)
        this.bhopChain += 1;
        const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);

        if (horizSpeed > 0) {
          // Gradual, realistic speed boost per b-hop up to 14.5 m/s cap
          const boostTarget = Math.min(horizSpeed * 1.025 + 0.2, this.bhopMaxSpeed);
          const dirX = this.velocity.x / horizSpeed;
          const dirZ = this.velocity.z / horizSpeed;
          this.velocity.x = dirX * boostTarget;
          this.velocity.z = dirZ * boostTarget;
        }

        // Launch immediately back into air!
        this.velocity.y = 7.8;
        this.isGrounded = false;
      } else if (this.keys.Space) {
        // Standard Jump
        this.velocity.y = 7.5;
        this.isGrounded = false;
        this.bhopChain = 0;
      } else {
        // Normal Ground Friction Deceleration
        this.bhopChain = 0;
        const accel = 60.0;
        const damping = 14.0;

        if (wishDir.lengthSq() > 0) {
          this.velocity.x += wishDir.x * accel * delta;
          this.velocity.z += wishDir.z * accel * delta;

          const horizVel = new THREE.Vector2(this.velocity.x, this.velocity.z);
          if (horizVel.length() > currentSpeed) {
            horizVel.normalize().multiplyScalar(currentSpeed);
            this.velocity.x = horizVel.x;
            this.velocity.z = horizVel.y;
          }
        } else {
          this.velocity.x -= this.velocity.x * damping * delta;
          this.velocity.z -= this.velocity.z * damping * delta;
        }
      }
    } else {
      // MID-AIR STRAFING ACCELERATION (Source Engine Air Accelerate Math)
      if (wishDir.lengthSq() > 0) {
        const wishSpeed = currentSpeed;
        const currentSpeedProj = (this.velocity.x * wishDir.x) + (this.velocity.z * wishDir.z);
        const addSpeed = Math.min(wishSpeed, this.airMaxSpeed) - currentSpeedProj;

        if (addSpeed > 0) {
          let accelSpeed = this.airAccelerate * wishSpeed * delta;
          if (accelSpeed > addSpeed) accelSpeed = addSpeed;

          this.velocity.x += accelSpeed * wishDir.x;
          this.velocity.z += accelSpeed * wishDir.z;
        }
      }

      // Air Gravity
      const gravity = 24.0;
      this.velocity.y -= gravity * delta;
    }

    this.wasGroundedLastFrame = this.isGrounded;

    // Apply movement with collision resolution
    this.moveWithCollision(delta);

    // Update Live Speedometer & B-Hop Chain Counter on HUD
    const realTimeSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const speedEl = document.getElementById('speedometer-val');
    if (speedEl) speedEl.innerText = realTimeSpeed.toFixed(1);

    const chainEl = document.getElementById('bhop-chain-val');
    if (chainEl) {
      if (this.bhopChain > 0) {
        chainEl.classList.remove('hidden');
        chainEl.innerText = `| BHOP x${this.bhopChain}`;
      } else {
        chainEl.classList.add('hidden');
      }
    }

    // Dynamic Camera Motion (Strafe Roll Tilt & Head Bobbing)
    let targetTiltZ = 0;
    if (this.keys.A) targetTiltZ = 0.03;  // Lean Left on A
    if (this.keys.D) targetTiltZ = -0.03; // Lean Right on D
    this.cameraTiltZ = THREE.MathUtils.lerp(this.cameraTiltZ, targetTiltZ, delta * 10);

    // Head Bobbing
    let headBobY = 0;
    if (this.isMoving() && this.isGrounded) {
      this.headBobTimer += delta * (this.keys.Shift ? 8.0 : 13.0);
      headBobY = Math.sin(this.headBobTimer) * 0.04;
    } else {
      this.headBobTimer = 0;
    }

    // Recoil Camera Shake Recovery
    this.cameraShakeRotX = THREE.MathUtils.lerp(this.cameraShakeRotX, 0, delta * 15);
    this.cameraShakeRotZ = THREE.MathUtils.lerp(this.cameraShakeRotZ, 0, delta * 15);

    // Apply Camera Rig Rotations & Position
    this.camera.position.y = headBobY;
    this.camera.rotation.z = this.cameraTiltZ + this.cameraShakeRotZ;
    this.pitchObject.rotation.x += this.cameraShakeRotX * delta * 5.0;
  }

  moveWithCollision(delta) {
    const playerRadius = 0.6;
    const playerHeight = 1.7;

    const moveStep = this.velocity.clone().multiplyScalar(delta);
    const newPos = this.yawObject.position.clone().add(moveStep);

    // Ground check (Floor y = 0)
    if (newPos.y <= playerHeight) {
      newPos.y = playerHeight;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Collision check against walls
    const playerBox = new THREE.Box3();

    // Check X move
    playerBox.setFromCenterAndSize(
      new THREE.Vector3(newPos.x, this.yawObject.position.y, this.yawObject.position.z),
      new THREE.Vector3(playerRadius * 2, playerHeight, playerRadius * 2)
    );
    for (const collider of this.mapManager.colliders) {
      if (playerBox.intersectsBox(collider.box)) {
        newPos.x = this.yawObject.position.x;
        this.velocity.x = 0;
        break;
      }
    }

    // Check Z move
    playerBox.setFromCenterAndSize(
      new THREE.Vector3(newPos.x, this.yawObject.position.y, newPos.z),
      new THREE.Vector3(playerRadius * 2, playerHeight, playerRadius * 2)
    );
    for (const collider of this.mapManager.colliders) {
      if (playerBox.intersectsBox(collider.box)) {
        newPos.z = this.yawObject.position.z;
        this.velocity.z = 0;
        break;
      }
    }

    this.yawObject.position.copy(newPos);
  }
}
