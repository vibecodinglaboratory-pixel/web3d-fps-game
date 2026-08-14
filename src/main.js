import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import { UIManager } from './engine/UIManager.js';
import { MapManager } from './engine/MapManager.js';
import { PlayerController } from './engine/PlayerController.js';
import { BotManager } from './engine/BotManager.js';
import { WeaponManager } from './engine/WeaponManager.js';
import { ShopManager } from './engine/ShopManager.js';
import { NetworkManager } from './engine/NetworkManager.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');

    // 1. AAA Renderer & Tone Mapping Setup
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Cinematic Color Grading & ACES Filmic Tone Mapping (Crystal Clear & Non-Glaring)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;

    // 2. Three.js Clear Sky Atmosphere & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7a8c9e);
    this.scene.fog = new THREE.FogExp2(0x7a8c9e, 0.002);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);

    // 3. Engine Managers Initialization
    this.uiManager = new UIManager();
    this.mapManager = new MapManager(this.scene);
    this.playerController = new PlayerController(this.camera, this.canvas, this.mapManager);
    this.scene.add(this.playerController.getObject());

    this.botManager = new BotManager(this.scene, this.camera);
    this.weaponManager = new WeaponManager(this.camera, this.playerController, this.botManager, this.mapManager, this.uiManager);
    this.shopManager = new ShopManager(this.weaponManager, this.playerController);

    // 4. 2-Player Socket.io Multiplayer Network Manager
    this.networkManager = new NetworkManager(this.scene, this.camera, this.playerController, this.uiManager);
    window.gameNetwork = this.networkManager;

    // 4. High-End AAA Post-Processing Pipeline
    this.initPostProcessing();

    // 5. Clock & Animation Loop
    this.clock = new THREE.Clock();

    window.addEventListener('resize', () => this.onWindowResize());

    this.animate();
  }

  initPostProcessing() {
    this.composer = new EffectComposer(this.renderer);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // Subtle Unreal Bloom Pass (subtle optic glare, zero blinding overexposure)
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.15, // strength
      0.2,  // radius
      0.92  // threshold
    );
    this.composer.addPass(bloomPass);

    // Bright Cinematic Vignette & Color Grading Shader
    const CinematicShader = {
      uniforms: {
        tDiffuse: { value: null },
        darkness: { value: 0.4 },
        offset: { value: 0.95 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float darkness;
        uniform float offset;
        varying vec2 vUv;
        void main() {
          vec4 texel = texture2D(tDiffuse, vUv);
          vec2 uv = (vUv - vec2(0.5)) * vec2(offset);
          float vecDist = dot(uv, uv);
          float vignette = smoothstep(0.9, 0.4, vecDist * darkness);
          vec3 col = texel.rgb * vignette;
          gl_FragColor = vec4(col, texel.a);
        }
      `
    };

    const vignettePass = new ShaderPass(CinematicShader);
    this.composer.addPass(vignettePass);
  }

  onWindowResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const delta = Math.min(this.clock.getDelta(), 0.1);

    // Update Game Systems
    this.playerController.update(delta);
    this.weaponManager.update(delta);
    this.botManager.update(delta);
    this.mapManager.update(delta);

    // Update 2-Player Network Synchronization
    if (this.networkManager) {
      this.networkManager.update(delta);
      const bhopSpeed = Math.hypot(this.playerController.velocity.x, this.playerController.velocity.z);
      this.networkManager.sendTransform(this.weaponManager.activeWeaponName, bhopSpeed);
    }

    // Render Scene with Post-Processing Pipeline
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

// Start Game Engine when DOM is ready
window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
