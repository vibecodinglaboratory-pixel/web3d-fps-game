import { io } from 'socket.io-client';
import * as THREE from 'three';

export class NetworkManager {
  constructor(scene, camera, playerController, uiManager) {
    this.scene = scene;
    this.camera = camera;
    this.playerController = playerController;
    this.uiManager = uiManager;

    this.socket = null;
    this.isMultiplayer = false;
    this.roomId = null;
    this.myRole = null; // 'P1' or 'P2'

    // Remote Peer Player State & 3D Character Mesh
    this.peerPlayer = null;
    this.targetTransform = {
      x: 0, y: 1.7, z: -28,
      rotY: Math.PI,
      rotX: 0,
      weapon: 'Pistol',
      hp: 300
    };

    this.initSocket();
  }

  initSocket() {
    // Robust connection handling for localhost, 127.0.0.1, IP, Netlify, and deployed production origin
    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    let serverUrl = isLocal ? `${window.location.protocol}//${window.location.hostname}:3005` : window.location.origin;

    // If deployed on Netlify, allow setting dedicated Socket.io server URL
    if (window.PRODUCTION_SOCKET_URL && window.PRODUCTION_SOCKET_URL.trim() !== "") {
      serverUrl = window.PRODUCTION_SOCKET_URL.trim();
    }

    this.socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10
    });

    this.socket.on('connect', () => {
      console.log(`[NetworkManager] Connected to Socket.io Server (ID: ${this.socket.id})`);
    });

    // 1. Waiting for Player 2
    this.socket.on('room-waiting', (data) => {
      this.roomId = data.roomId;
      this.myRole = data.role;

      const codeDisplay = document.getElementById('display-room-code');
      if (codeDisplay) codeDisplay.innerText = data.roomId;

      const modal = document.getElementById('room-code-modal');
      const createView = document.getElementById('create-room-view');
      const joinView = document.getElementById('join-room-view');

      if (modal) modal.classList.remove('hidden');
      if (createView) createView.classList.remove('hidden');
      if (joinView) joinView.classList.add('hidden');

      this.showNetworkStatus(`방 생성 완료 (${data.roomId}). 상대방 접속 대기 중...`);
    });

    // 2. Both Players Matched - Game Start!
    this.socket.on('game-start', (data) => {
      this.isMultiplayer = true;
      this.roomId = data.roomId;
      this.closeRoomModal();

      const myData = (data.p1.id === this.socket.id) ? data.p1 : data.p2;
      const peerData = (data.p1.id === this.socket.id) ? data.p2 : data.p1;

      this.myRole = myData.role;

      // Spawn Player at assigned team spawn position
      this.playerController.yawObject.position.set(myData.transform.x, myData.transform.y, myData.transform.z);
      this.playerController.yawObject.rotation.y = myData.transform.rotY;

      // Create Remote Peer Player 3D Character
      this.createPeerPlayerMesh(peerData);

      this.showNetworkStatus(`🎮 2인 멀티플레이 시작! (${myData.role} vs ${peerData.role})`);
      setTimeout(() => { this.hideNetworkStatus(); }, 3500);

      // Close Lobby UI and Start Game!
      const blocker = document.getElementById('blocker');
      if (blocker) blocker.classList.add('hidden');
    });

    // 3. Receive Peer Player Real-time Transform Update
    this.socket.on('peer-transform', (data) => {
      if (!this.peerPlayer) return;

      this.targetTransform.x = data.x;
      this.targetTransform.y = data.y;
      this.targetTransform.z = data.z;
      this.targetTransform.rotY = data.rotY;
      this.targetTransform.weapon = data.weapon;
      this.targetTransform.hp = data.hp;
    });

    // 4. Receive Peer Shoot Fire Event
    this.socket.on('peer-shoot', (data) => {
      this.spawnPeerLaserTracer(data.startPoint, data.endPoint);
    });

    // 5. Receive Damage Hit Event from Peer
    this.socket.on('peer-hit', (data) => {
      this.playerController.hp = Math.max(0, this.playerController.hp - data.damage);
      this.uiManager.updateHP(this.playerController.hp, 300);
      this.uiManager.showHitmarker(data.part === 'head');
    });

    // 6. Peer Player Disconnect
    this.socket.on('peer-left', () => {
      this.showNetworkStatus(`⚠️ 상대 플레이어가 연결을 끊었습니다.`);
      if (this.peerPlayer) {
        this.scene.remove(this.peerPlayer.group);
        this.peerPlayer = null;
      }
    });

    this.socket.on('room-error', (msg) => {
      alert(msg);
    });
  }

  // Find Automatic 2-Player Match
  findMatch() {
    if (!this.socket) return;
    this.showNetworkStatus('🔍 2인 멀티플레이어 매칭 검색 중...');
    this.socket.emit('find-match');
  }

  openCreateRoomModal() {
    if (!this.socket) return;
    this.socket.emit('create-custom-room');
  }

  openJoinRoomModal() {
    const modal = document.getElementById('room-code-modal');
    const createView = document.getElementById('create-room-view');
    const joinView = document.getElementById('join-room-view');

    if (modal) modal.classList.remove('hidden');
    if (createView) createView.classList.add('hidden');
    if (joinView) joinView.classList.remove('hidden');

    const input = document.getElementById('join-code-input');
    if (input) {
      input.value = '';
      input.focus();
    }
  }

  copyRoomCode() {
    if (!this.roomId) return;
    navigator.clipboard.writeText(this.roomId).then(() => {
      alert(`방 코드(${this.roomId})가 클립보드에 복사되었습니다! 친구에게 전달해 주세요.`);
    }).catch(err => {
      alert(`방 코드: ${this.roomId}`);
    });
  }

  submitJoinCode() {
    const input = document.getElementById('join-code-input');
    if (!input || !input.value.trim()) {
      alert('입장할 방 코드를 입력해 주세요 (예: ROOM_1234)');
      return;
    }
    const code = input.value.trim().toUpperCase();
    this.showNetworkStatus(`🔑 ${code} 방으로 입장 시도 중...`);
    this.socket.emit('join-custom-room', code);
  }

  closeRoomModal() {
    const modal = document.getElementById('room-code-modal');
    if (modal) modal.classList.add('hidden');
  }

  // Create 3D Remote Peer Player Cyber Character Mesh
  createPeerPlayerMesh(peerData) {
    if (this.peerPlayer) {
      this.scene.remove(this.peerPlayer.group);
    }

    const group = new THREE.Group();

    // Armor Material (Peer Player Red/Cyan Accent)
    const armorMat = new THREE.MeshStandardMaterial({
      color: (this.myRole === 'P1') ? 0xff4655 : 0x00f0ff,
      metalness: 0.7,
      roughness: 0.3
    });

    const jointMat = new THREE.MeshStandardMaterial({ color: 0x90a0b2, metalness: 0.8, roughness: 0.2 });
    const cyanGlowMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 1.5 });

    // Head
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.18, 0.28, 16), armorMat);
    head.position.set(0, 1.70, 0);

    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 16), cyanGlowMat);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(0, 1.72, -0.18);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.26), jointMat);
    torso.position.set(0, 1.15, 0);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.12), armorMat);
    chestPlate.position.set(0, 1.21, -0.09);

    // Peer Gun
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.18), new THREE.MeshStandardMaterial({ color: 0x222830 }));
    gun.position.set(0.18, 1.20, -0.36);

    // Legs
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.85, 0.24), armorMat);
    legs.position.set(0, 0.425, 0);

    group.add(head, eye, torso, chestPlate, gun, legs);
    group.position.set(peerData.transform.x, peerData.transform.y, peerData.transform.z);
    group.rotation.y = peerData.transform.rotY;

    this.scene.add(group);

    this.peerPlayer = {
      group,
      gun,
      hp: 300
    };
  }

  // Send Local Player Transform every frame
  sendTransform(weaponName, bhopSpeed) {
    if (!this.isMultiplayer || !this.socket) return;

    const pos = this.playerController.yawObject.position;
    const rotY = this.playerController.yawObject.rotation.y;
    const rotX = this.playerController.pitchObject.rotation.x;

    this.socket.emit('player-transform', {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      rotY,
      rotX,
      weapon: weaponName,
      speed: bhopSpeed,
      hp: this.playerController.hp
    });
  }

  sendShoot(startPoint, endPoint, weaponName) {
    if (!this.isMultiplayer || !this.socket) return;
    this.socket.emit('player-shoot', {
      startPoint,
      endPoint,
      weapon: weaponName
    });
  }

  sendHit(damage, part) {
    if (!this.isMultiplayer || !this.socket) return;
    this.socket.emit('player-hit', { damage, part });
  }

  spawnPeerLaserTracer(startPoint, endPoint) {
    const points = [new THREE.Vector3().copy(startPoint), new THREE.Vector3().copy(endPoint)];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color: 0xff4655, linewidth: 2 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    setTimeout(() => {
      this.scene.remove(line);
      geo.dispose();
      mat.dispose();
    }, 120);
  }

  showNetworkStatus(msg) {
    let el = document.getElementById('network-status-badge');
    if (!el) {
      el = document.createElement('div');
      el.id = 'network-status-badge';
      el.className = 'network-status-badge';
      document.body.appendChild(el);
    }
    el.innerText = msg;
    el.classList.remove('hidden');
  }

  hideNetworkStatus() {
    const el = document.getElementById('network-status-badge');
    if (el) el.classList.add('hidden');
  }

  update(delta) {
    if (this.peerPlayer && this.isMultiplayer) {
      // Smooth Lerp Remote Peer Transform
      this.peerPlayer.group.position.x = THREE.MathUtils.lerp(this.peerPlayer.group.position.x, this.targetTransform.x, delta * 18);
      this.peerPlayer.group.position.y = THREE.MathUtils.lerp(this.peerPlayer.group.position.y, this.targetTransform.y, delta * 18);
      this.peerPlayer.group.position.z = THREE.MathUtils.lerp(this.peerPlayer.group.position.z, this.targetTransform.z, delta * 18);
      this.peerPlayer.group.rotation.y = THREE.MathUtils.lerp(this.peerPlayer.group.rotation.y, this.targetTransform.rotY, delta * 18);
    }
  }
}
