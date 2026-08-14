export class ShopManager {
  constructor(weaponManager, playerController) {
    this.weaponManager = weaponManager;
    this.playerController = playerController;

    this.isOpen = false;
    this.modalEl = document.getElementById('shop-modal');
    this.closeBtn = document.getElementById('shop-close-btn');

    // Make shop accessible globally for inline HTML onclick buttons
    window.gameShop = this;

    this.initListeners();
  }

  initListeners() {
    // Key 'B' opens / closes shop
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyB') {
        this.toggleShop();
      }
    });

    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => {
        this.closeShop();
      });
    }
  }

  toggleShop() {
    if (this.isOpen) {
      this.closeShop();
    } else {
      this.openShop();
    }
  }

  openShop() {
    this.isOpen = true;
    if (this.modalEl) this.modalEl.classList.remove('hidden');

    // Exit pointer lock to release mouse cursor for shop interaction
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  closeShop() {
    this.isOpen = false;
    if (this.modalEl) this.modalEl.classList.add('hidden');

    // Smoothly restore control & pointer lock
    if (!document.pointerLockElement && this.playerController) {
      this.playerController.requestPointerLock();
    }
  }

  buyWeapon(weaponName) {
    if (!weaponName || weaponName === 'Knife') return;

    try {
      // Equip purchased weapon immediately with full ammo refill
      this.weaponManager.equipWeapon(weaponName);
    } catch (err) {
      console.error("Error equipping weapon from shop:", err);
    }

    // Close shop after purchase and return control
    this.closeShop();
  }
}
