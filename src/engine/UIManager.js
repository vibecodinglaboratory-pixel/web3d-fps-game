export class UIManager {
  constructor() {
    this.hpValEl = document.getElementById('hp-value');
    this.hpBarFillEl = document.getElementById('hp-bar-fill');

    this.slot1El = document.getElementById('slot-1');
    this.slot2El = document.getElementById('slot-2');
    this.slot3El = document.getElementById('slot-3');

    this.slot1NameEl = document.getElementById('slot-1-name');
    this.slot2NameEl = document.getElementById('slot-2-name');
    this.slot3NameEl = document.getElementById('slot-3-name');

    this.currentWeaponDisplayEl = document.getElementById('current-weapon-display');
    this.reloadIndicatorEl = document.getElementById('reload-indicator');
    this.ammoContainerEl = document.getElementById('ammo-container');
    this.magAmmoEl = document.getElementById('mag-ammo');
    this.reserveAmmoEl = document.getElementById('reserve-ammo');

    this.hitmarkerEl = document.getElementById('hitmarker');
    this.killFeedContainerEl = document.getElementById('kill-feed-container');
    this.killScoreCountEl = document.getElementById('kill-score-count');

    this.totalKills = 0;
  }

  updateHP(hp, maxHp = 300) {
    if (this.hpValEl) this.hpValEl.innerText = `${Math.max(0, Math.ceil(hp))}`;
    if (this.hpBarFillEl) {
      const pct = Math.max(0, (hp / maxHp) * 100);
      this.hpBarFillEl.style.width = `${pct}%`;
    }
  }

  setSlotName(slotNumber, name) {
    if (slotNumber === 1 && this.slot1NameEl) this.slot1NameEl.innerText = name.toUpperCase();
    if (slotNumber === 2 && this.slot2NameEl) this.slot2NameEl.innerText = name.toUpperCase();
  }

  updateWeaponSlotUI(activeSlot, weaponName, weaponData) {
    [this.slot1El, this.slot2El, this.slot3El].forEach((el, index) => {
      if (el) {
        if (index + 1 === activeSlot) el.classList.add('active');
        else el.classList.remove('active');
      }
    });

    if (this.currentWeaponDisplayEl) {
      this.currentWeaponDisplayEl.innerText = weaponName.toUpperCase();
    }

    if (weaponData && weaponData.type !== 'melee') {
      if (this.ammoContainerEl) this.ammoContainerEl.classList.remove('hidden');
      this.updateAmmoUI(weaponData.currentAmmo, weaponData.reserveAmmo);
    } else {
      if (this.ammoContainerEl) this.ammoContainerEl.classList.add('hidden');
    }

    this.showReloadingUI(false);
  }

  updateAmmoUI(current, reserve) {
    if (this.magAmmoEl) this.magAmmoEl.innerText = `${current}`;
    if (this.reserveAmmoEl) this.reserveAmmoEl.innerText = `${reserve}`;
  }

  showReloadingUI(show) {
    if (this.reloadIndicatorEl) {
      if (show) this.reloadIndicatorEl.classList.remove('hidden');
      else this.reloadIndicatorEl.classList.add('hidden');
    }
  }

  showHitmarker(isHeadshot = false) {
    if (!this.hitmarkerEl) return;

    if (isHeadshot) this.hitmarkerEl.classList.add('headshot');
    else this.hitmarkerEl.classList.remove('headshot');

    this.hitmarkerEl.classList.add('active');
    setTimeout(() => {
      this.hitmarkerEl.classList.remove('active');
    }, 100);
  }

  showKillFeed(weaponName, isHeadshot = false) {
    this.totalKills += 1;
    if (this.killScoreCountEl) {
      this.killScoreCountEl.innerText = `${this.totalKills}`;
    }

    if (!this.killFeedContainerEl) return;

    const banner = document.createElement('div');
    banner.className = 'kill-banner';
    if (isHeadshot) {
      banner.classList.add('headshot-kill');
      banner.innerText = `💥 HEADSHOT ELIMINATED! (${weaponName})`;
    } else {
      banner.innerText = `💀 BOT ELIMINATED! (${weaponName})`;
    }

    this.killFeedContainerEl.appendChild(banner);

    setTimeout(() => {
      if (banner.parentNode) {
        this.killFeedContainerEl.removeChild(banner);
      }
    }, 850);
  }
}
