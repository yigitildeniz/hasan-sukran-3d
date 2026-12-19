import type * as THREE from 'three';
import './styles.css';
import { Minimap } from './Minimap';
import type { MapFeature } from '../world/types';
import type { AuthorityNPC } from '../entities/AuthorityNPC';
import type { Vehicle } from '../entities/Vehicle';
import type { HeatSnapshot } from '../systems/HeatSystem';
import type { MissionHUDState } from '../systems/MissionSystem';
import type { ShopHUDState } from '../systems/ShopSystem';
import type { ScheduleSnapshot } from '../systems/SchoolSchedule';
import type { WeatherSnapshot } from '../systems/WeatherSystem';

export interface HUDUpdate {
  playerPos: THREE.Vector3;
  playerYaw: number;
  staminaRatio: number;
  hidden: boolean;
  zoneLabel: string;
  vehicle: Vehicle | null;
  thirdPerson: boolean;
  heat: HeatSnapshot;
  mission: MissionHUDState;
  shop: ShopHUDState;
  schedule: ScheduleSnapshot;
  weather: WeatherSnapshot;
  interactPrompt: string | null;
  vehiclePrompt: string | null;
  consumePrompt: string | null;
  npcs: AuthorityNPC[];
  vehicles: Vehicle[];
  time: number;
}

/**
 * Sleek GTA 6-inspired translucent HUD:
 * - Top-left: rotating radar minimap, zone name, stealth badge, stamina bar
 * - Top-right: 3-star discipline heat meter, score, vehicle speedometer
 * - Left: active mission tracker card
 * - Bottom-center: [E] / [F] contextual prompts
 * - Overlays: Start/Pause modal + Detention banner + Toast notifications
 */
export class HUD {
  readonly minimap: Minimap;

  private zoneNameEl: HTMLElement;
  private stealthEl: HTMLElement;
  private staminaFillEl: HTMLElement;
  private starsEls: HTMLElement[];
  private heatLabelEl: HTMLElement;
  private scoreValEl: HTMLElement;
  private speedCardEl: HTMLElement;
  private speedNumEl: HTMLElement;
  private vehicleNameEl: HTMLElement;
  private missionKickerEl: HTMLElement;
  private missionTitleEl: HTMLElement;
  private missionObjEl: HTMLElement;
  private missionHintEl: HTMLElement;
  private promptEEl: HTMLElement;
  private promptETextEl: HTMLElement;
  private promptFEl: HTMLElement;
  private promptFTextEl: HTMLElement;
  private promptQEl: HTMLElement;
  private promptQTextEl: HTMLElement;
  private moneyTagEl: HTMLElement;
  private bagTagEl: HTMLElement;
  private noodleStatusEl: HTMLElement;
  private noodleTextEl: HTMLElement;
  private boilTrackEl: HTMLElement;
  private boilFillEl: HTMLElement;
  private toastBoxEl: HTMLElement;
  private toastTitleEl: HTMLElement;
  private toastDetailEl: HTMLElement;
  private overlayEl: HTMLElement;
  private playBtnEl: HTMLButtonElement;
  private overlaySubEl: HTMLElement;
  private nameEntryBoxEl: HTMLElement;
  private nameEntryInputEl: HTMLInputElement;
  private nameEntryErrEl: HTMLElement;
  private lockedNameBadgeEl: HTMLElement;
  private lockedName: string | null = null;
  private detentionEl: HTMLElement;
  private detentionSubEl: HTMLElement;
  private muteBtnEl: HTMLButtonElement;
  private flashEl: HTMLElement;
  private photoCardEl: HTMLElement;
  private photoTitleEl: HTMLElement;
  private photoSubEl: HTMLElement;
  private schedTimeEl: HTMLElement;
  private schedScaleEl: HTMLElement;
  private schedLessonEl: HTMLElement;
  private schedTeacherEl: HTMLElement;
  private weatherPillEl: HTMLElement;

  private toastTimer = 0;
  private photoTimer = 0;
  private minimapAccum = 0;

  constructor(
    container: HTMLElement,
    mapFeatures: MapFeature[],
    onPlayClick: (playerName: string) => void,
    onMuteClick: () => void,
    onTimeScaleClick?: () => void,
    onPromptAction?: (code: 'KeyE' | 'KeyQ' | 'KeyF') => void,
    onWeatherClick?: () => void,
    onMapClick?: () => void,
  ) {
    this.minimap = new Minimap(mapFeatures);

    container.innerHTML = `
      <div class="hud-top-left">
        <div class="hud-panel radar-wrap">
          <span class="radar-cardinal n">K</span>
          <span class="radar-cardinal s">G</span>
          <span class="radar-cardinal w">B</span>
          <span class="radar-cardinal e">D</span>
        </div>
        <div class="hud-panel zone-strip">
          <div class="zone-row">
            <span class="zone-name">Atakent Caddesi</span>
            <span class="stealth-pill">GİZLENDİN</span>
          </div>
          <div class="stamina-track"><div class="stamina-fill"></div></div>
        </div>
      </div>

      <div class="hud-top-right">
        <div class="hud-panel status-card">
          <div class="heat-group">
            <div class="stars-row">
              <span class="star">★</span>
              <span class="star">★</span>
              <span class="star">★</span>
            </div>
            <span class="heat-label">Sakin</span>
          </div>
          <div class="score-box">
            <div class="score-val">0</div>
            <div class="score-sub">Puan</div>
          </div>
        </div>
        <div class="hud-panel schedule-card">
          <div class="schedule-top">
            <span class="sched-time">Pazartesi 08:30</span>
            <span class="weather-pill" title="Hava Durumunu Değiştir (H)">☀️</span>
            <span class="time-scale-pill">1x [T]</span>
          </div>
          <div class="schedule-lesson">Matematik</div>
          <div class="schedule-teacher">Mihrican</div>
        </div>
        <div class="hud-panel bag-card">
          <div class="bag-row">
            <span class="money-tag">₺150</span>
            <span class="bag-tag">Kırtasiye: 0/3</span>
          </div>
          <div class="noodle-status">
            <span class="noodle-text"></span>
            <div class="boil-track"><div class="boil-fill"></div></div>
          </div>
        </div>
        <div class="hud-panel speed-card">
          <span class="speed-num">0</span>
          <span class="speed-unit">km/s</span>
          <span class="vehicle-name">Scooter</span>
        </div>
      </div>

      <div class="hud-panel mission-card">
        <div class="mission-kicker">GÖREV 1 / 3</div>
        <div class="mission-title">Sabah Yoklaması: 6-G</div>
        <div class="mission-obj">Okulun ana giriş kapısından içeri gir</div>
        <div class="mission-hint"></div>
      </div>

      <div class="crosshair"></div>

      <div class="hud-panel toast-box gold">
        <div class="toast-title"></div>
        <div class="toast-detail"></div>
      </div>

      <div class="prompt-stack">
        <div class="hud-panel prompt-pill" data-prompt="e">
          <span class="keycap">E</span>
          <span class="prompt-text"></span>
        </div>
        <div class="hud-panel prompt-pill" data-prompt="q">
          <span class="keycap">Q</span>
          <span class="prompt-text"></span>
        </div>
        <div class="hud-panel prompt-pill" data-prompt="f">
          <span class="keycap">F</span>
          <span class="prompt-text"></span>
        </div>
      </div>

      <div class="hud-panel controls-bar">
        <span><b>WASD</b> Hareket</span>
        <span><b>Shift</b> Koş</span>
        <span><b>C</b> Eğil/Gizlen</span>
        <span><b>E</b> Al/Etkileş</span>
        <span><b>F</b> Araç</span>
        <span><b>H</b> Korna</span>
        <span><b>V</b> Kamera</span>
        <span><b>M</b> Harita</span>
      </div>

      <div class="camera-flash"></div>
      <div class="photo-card">
        <div class="photo-badge">📸 ANI YAKALANDI</div>
        <div class="photo-title"></div>
        <div class="photo-sub"></div>
      </div>

      <button type="button" class="hud-panel mute-btn" title="Sesi Aç / Kapat">🔊 Ses Açık</button>
      <button type="button" class="hud-panel map-btn" title="Kuş Bakışı Harita (M)">🗺️ Harita [M]</button>

      <div class="detention-banner">
        <div class="detention-title">YAKALANDIN!</div>
        <div class="detention-sub">Müdür Odası’nda kısa bir uyarı aldın...</div>
      </div>

      <div class="overlay">
        <div class="overlay-card">
          <div class="brand-tag">ETİMESGUT • ATAKENT MAHALLESİ</div>
          <h1>Atakent: Okul Hikâyesi</h1>
          <p class="overlay-sub">
            Hasan Şükran Saruhan Ortaokulu ve Ankara Etimesgut Atakent sokaklarında geçen 3D açık dünya okul simülasyonu.
            Müdür Mehmet Sait Bildirici, Bülent Hoca ve Ragıp Hoca’ya yakalanmadan görevleri tamamla; okul yanındaki dükkanlara uğra!
          </p>
          <div class="keys-grid">
            <div><span class="keycap">WASD</span> Yürü / Sür</div>
            <div><span class="keycap">Shift</span> Koş (Bahçede dikkat!)</div>
            <div><span class="keycap">Space</span> Zıpla / Fren</div>
            <div><span class="keycap">C</span> Eğil ve Çalıda Gizlen</div>
            <div><span class="keycap">E</span> Etkileşim / Görev</div>
            <div><span class="keycap">F</span> Araca Bin / İn</div>
            <div><span class="keycap">V</span> Araç Kamerası (1./3. Şahıs)</div>
            <div><span class="keycap">Esc</span> Duraklat</div>
          </div>
          <div class="locked-name-badge" hidden></div>
          <div class="name-entry-box">
            <label class="name-entry-label" for="player-name-input">👤 Oyuncu Adın (Tek Seferlik ve Kilitli)</label>
            <input
              id="player-name-input"
              class="name-entry-input"
              type="text"
              maxlength="24"
              autocomplete="off"
              placeholder="Adını yaz (ör. Lena, Sefa, Emir, Zümra...)"
            />
            <div class="name-entry-hint">Adın bir kez kaydedilip kilitlenir. 6-G’den bir isim girersen o karaktere dönüşür ve sırasına oturursun!</div>
            <div class="name-entry-err"></div>
          </div>
          <button class="play-btn" type="button" disabled>OYUNA BAŞLA</button>
        </div>
      </div>
    `;

    const radarWrap = container.querySelector('.radar-wrap')!;
    radarWrap.prepend(this.minimap.canvas);

    this.zoneNameEl = container.querySelector('.zone-name')!;
    this.stealthEl = container.querySelector('.stealth-pill')!;
    this.staminaFillEl = container.querySelector('.stamina-fill')!;
    this.starsEls = Array.from(container.querySelectorAll('.star'));
    this.heatLabelEl = container.querySelector('.heat-label')!;
    this.scoreValEl = container.querySelector('.score-val')!;
    this.speedCardEl = container.querySelector('.speed-card')!;
    this.speedNumEl = container.querySelector('.speed-num')!;
    this.vehicleNameEl = container.querySelector('.vehicle-name')!;
    this.missionKickerEl = container.querySelector('.mission-kicker')!;
    this.missionTitleEl = container.querySelector('.mission-title')!;
    this.missionObjEl = container.querySelector('.mission-obj')!;
    this.missionHintEl = container.querySelector('.mission-hint')!;
    this.promptEEl = container.querySelector('[data-prompt="e"]')!;
    this.promptETextEl = this.promptEEl.querySelector('.prompt-text')!;
    this.promptQEl = container.querySelector('[data-prompt="q"]')!;
    this.promptQTextEl = this.promptQEl.querySelector('.prompt-text')!;
    this.promptFEl = container.querySelector('[data-prompt="f"]')!;
    this.promptFTextEl = this.promptFEl.querySelector('.prompt-text')!;
    this.moneyTagEl = container.querySelector('.money-tag')!;
    this.bagTagEl = container.querySelector('.bag-tag')!;
    this.noodleStatusEl = container.querySelector('.noodle-status')!;
    this.noodleTextEl = container.querySelector('.noodle-text')!;
    this.boilTrackEl = container.querySelector('.boil-track')!;
    this.boilFillEl = container.querySelector('.boil-fill')!;
    this.toastBoxEl = container.querySelector('.toast-box')!;
    this.toastTitleEl = container.querySelector('.toast-title')!;
    this.toastDetailEl = container.querySelector('.toast-detail')!;
    this.overlayEl = container.querySelector('.overlay')!;
    this.playBtnEl = container.querySelector('.play-btn')!;
    this.overlaySubEl = container.querySelector('.overlay-sub')!;
    this.nameEntryBoxEl = container.querySelector('.name-entry-box')!;
    this.nameEntryInputEl = container.querySelector('.name-entry-input')!;
    this.nameEntryErrEl = container.querySelector('.name-entry-err')!;
    this.lockedNameBadgeEl = container.querySelector('.locked-name-badge')!;
    this.detentionEl = container.querySelector('.detention-banner')!;
    this.detentionSubEl = container.querySelector('.detention-sub')!;
    this.muteBtnEl = container.querySelector('.mute-btn')!;
    this.flashEl = container.querySelector('.camera-flash')!;
    this.photoCardEl = container.querySelector('.photo-card')!;
    this.photoTitleEl = container.querySelector('.photo-title')!;
    this.photoSubEl = container.querySelector('.photo-sub')!;
    this.schedTimeEl = container.querySelector('.sched-time')!;
    this.schedScaleEl = container.querySelector('.time-scale-pill')!;
    this.schedLessonEl = container.querySelector('.schedule-lesson')!;
    this.schedTeacherEl = container.querySelector('.schedule-teacher')!;
    this.weatherPillEl = container.querySelector('.weather-pill')!;

    const LOCKED_NAME_KEY = 'hasan_sukran_locked_name_v1';
    try {
      const saved = localStorage.getItem(LOCKED_NAME_KEY)?.trim();
      if (saved && saved.length >= 1) {
        this.lockedName = saved.slice(0, 24);
      }
    } catch {
      // ignore storage errors
    }

    if (this.lockedName) {
      this.nameEntryBoxEl.hidden = true;
      this.lockedNameBadgeEl.hidden = false;
      this.lockedNameBadgeEl.textContent = `🔒 Kayıtlı Karakterin: ${this.lockedName}`;
      this.playBtnEl.disabled = false;
    }

    const syncNameState = () => {
      if (this.lockedName) {
        this.playBtnEl.disabled = false;
        return;
      }
      const val = this.nameEntryInputEl.value.trim();
      const ok = val.length >= 1;
      if (!this.nameEntryBoxEl.hidden) {
        this.playBtnEl.disabled = !ok;
      }
      if (ok) this.nameEntryErrEl.textContent = '';
    };
    const submitPlay = () => {
      if (this.lockedName) {
        onPlayClick(this.lockedName);
        return;
      }
      const val = this.nameEntryInputEl.value.trim().slice(0, 24);
      if (!this.nameEntryBoxEl.hidden && val.length < 1) {
        this.nameEntryErrEl.textContent = 'Oyuna başlamak için lütfen bir isim gir!';
        this.nameEntryInputEl.focus();
        return;
      }
      this.lockedName = val;
      try {
        localStorage.setItem(LOCKED_NAME_KEY, val);
      } catch {
        // ignore storage errors
      }
      this.nameEntryBoxEl.hidden = true;
      this.lockedNameBadgeEl.hidden = false;
      this.lockedNameBadgeEl.textContent = `🔒 Kayıtlı Karakterin: ${val}`;
      onPlayClick(val);
    };
    this.nameEntryInputEl.addEventListener('input', syncNameState);
    this.nameEntryInputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        submitPlay();
      }
    });
    this.playBtnEl.addEventListener('click', submitPlay);
    syncNameState();
    this.muteBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      onMuteClick();
    });
    const mapBtn = container.querySelector('.map-btn');
    if (mapBtn && onMapClick) {
      mapBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onMapClick();
      });
    }
    const scheduleCard = container.querySelector('.schedule-card');
    if (scheduleCard && onTimeScaleClick) {
      scheduleCard.addEventListener('click', (e) => {
        e.stopPropagation();
        onTimeScaleClick();
      });
    }
    if (onWeatherClick) {
      this.weatherPillEl.addEventListener('click', (e) => {
        e.stopPropagation();
        onWeatherClick();
      });
    }
    if (onPromptAction) {
      const bindPromptTap = (el: HTMLElement, code: 'KeyE' | 'KeyQ' | 'KeyF') => {
        const fire = (e: Event) => {
          e.preventDefault();
          e.stopPropagation();
          onPromptAction(code);
        };
        el.addEventListener('touchstart', fire, { passive: false });
        el.addEventListener('click', fire);
      };
      bindPromptTap(this.promptEEl, 'KeyE');
      bindPromptTap(this.promptQEl, 'KeyQ');
      bindPromptTap(this.promptFEl, 'KeyF');
    }
  }

  setMuted(muted: boolean): void {
    this.muteBtnEl.classList.toggle('muted', muted);
    this.muteBtnEl.textContent = muted ? '🔇 Sessiz' : '🔊 Ses Açık';
  }

  /** Brief camera flash + Polaroid-style memory card notification. */
  triggerPhotoMemory(title: string, subtitle: string): void {
    this.flashEl.classList.add('flash');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => this.flashEl.classList.remove('flash'));
    });
    this.photoTitleEl.textContent = title;
    this.photoSubEl.textContent = subtitle;
    this.photoCardEl.classList.add('visible');
    this.photoTimer = 4.2;
  }

  setPaused(paused: boolean, startedOnce: boolean, highScore = 0): void {
    this.overlayEl.classList.toggle('hidden', !paused);
    if (startedOnce) {
      this.nameEntryBoxEl.hidden = true;
      this.playBtnEl.disabled = false;
      this.playBtnEl.textContent = 'DEVAM ET';
      if (highScore > 0) {
        this.overlaySubEl.textContent = `Oyun duraklatıldı. En yüksek skor: ${highScore} puan. Devam etmek için tıkla.`;
      }
    }
  }

  showToast(title: string, detail = '', tone: 'gold' | 'green' | 'red' = 'gold', seconds = 3.8): void {
    this.toastBoxEl.className = `hud-panel toast-box ${tone} visible`;
    this.toastTitleEl.textContent = title;
    this.toastDetailEl.textContent = detail;
    this.toastTimer = seconds;
  }

  showDetention(officerName: string, message: string): void {
    this.detentionSubEl.textContent = `${officerName}: "${message}" — Koridorda kısa bir uyarı aldın!`;
    this.detentionEl.classList.add('visible');
    setTimeout(() => this.detentionEl.classList.remove('visible'), 2500);
  }

  update(dt: number, state: HUDUpdate): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastBoxEl.classList.remove('visible');
    }
    if (this.photoTimer > 0) {
      this.photoTimer -= dt;
      if (this.photoTimer <= 0) this.photoCardEl.classList.remove('visible');
    }

    this.zoneNameEl.textContent = state.zoneLabel;
    this.stealthEl.classList.toggle('active', state.hidden);
    this.staminaFillEl.style.width = `${Math.round(state.staminaRatio * 100)}%`;

    // Heat stars
    const { stars, seen, reason } = state.heat;
    this.starsEls.forEach((el, idx) => {
      const lit = idx < stars;
      el.classList.toggle('lit', lit && !seen);
      el.classList.toggle('chased', lit && seen);
    });
    this.heatLabelEl.classList.toggle('alert', stars > 0);
    this.heatLabelEl.textContent =
      stars === 0
        ? 'Sakin'
        : seen
          ? reason || 'Takip Ediliyorsun!'
          : 'Gözden Kayboldun — Bekle';

    this.scoreValEl.textContent = String(state.mission.score);

    // School schedule, 24h clock, day phase & weather pill
    const sc = state.schedule;
    const phaseIcon =
      sc.dayPhase === 'Sabah'
        ? '🌅'
        : sc.dayPhase === 'Öğle'
          ? '☀️'
          : sc.dayPhase === 'İkindi'
            ? '🌤️'
            : sc.dayPhase === 'Akşam'
              ? '🌇'
              : '🌙';
    this.schedTimeEl.textContent = `${phaseIcon} ${sc.dayName} ${sc.timeText}`;
    this.schedScaleEl.textContent = sc.dayPhase;
    this.weatherPillEl.textContent = `${state.weather.icon} ${state.weather.label}`;
    this.schedLessonEl.classList.toggle('recess', sc.isRecess);
    if (!sc.isSchoolHours) {
      if (sc.eveningBusActive) {
        this.schedLessonEl.textContent = '🚌 AKŞAM SERVİSİ';
        this.schedTeacherEl.textContent = 'Kerem Ömer okul önünde!';
      } else {
        this.schedLessonEl.textContent = `${phaseIcon} ${sc.dayPhase} • Serbest Zaman`;
        this.schedTeacherEl.textContent = 'Okul 08:30’da açılır';
      }
    } else if (sc.isRecess) {
      this.schedLessonEl.textContent = `🔔 TENEFFÜS (${sc.minutesLeft} dk)`;
      this.schedTeacherEl.textContent = `Sonraki: ${sc.nextCourse.name}`;
    } else {
      this.schedLessonEl.textContent = sc.course.name;
      this.schedTeacherEl.textContent = `${sc.teacher.name} (${sc.minutesLeft} dk)`;
    }

    // Shop / pocket money / noodle kettle status
    this.moneyTagEl.textContent = `₺${state.shop.money}`;
    this.bagTagEl.textContent = `Kırtasiye: ${state.shop.stationeryCount}/${state.shop.stationeryTotal}`;
    if (state.shop.noodleState === 'none') {
      this.noodleStatusEl.classList.remove('visible');
    } else {
      this.noodleStatusEl.classList.add('visible');
      if (state.shop.noodleState === 'raw') {
        this.noodleTextEl.textContent = 'Noodle (Sıcak su ekle)';
        this.boilTrackEl.style.display = 'none';
      } else if (state.shop.noodleState === 'boiling') {
        this.noodleTextEl.textContent = `Su Kaynıyor… %${Math.round(state.shop.boilProgress * 100)}`;
        this.boilTrackEl.style.display = 'block';
        this.boilFillEl.style.width = `${Math.round(state.shop.boilProgress * 100)}%`;
      } else {
        this.noodleTextEl.textContent = 'Sıcak Noodle Hazır! [Q]';
        this.boilTrackEl.style.display = 'block';
        this.boilFillEl.style.width = '100%';
      }
    }

    // Vehicle HUD
    if (state.vehicle) {
      this.speedCardEl.classList.add('visible');
      this.speedNumEl.textContent = String(state.vehicle.kmh);
      this.vehicleNameEl.textContent = `${state.vehicle.name} · ${state.thirdPerson ? '3. Şahıs' : '1. Şahıs'}`;
    } else {
      this.speedCardEl.classList.remove('visible');
    }

    // Mission card
    this.missionKickerEl.textContent = state.mission.completedAll
      ? 'SERBEST MOD'
      : `GÖREV ${state.mission.index} / ${state.mission.total}`;
    this.missionTitleEl.textContent = state.mission.title;
    this.missionObjEl.textContent = state.mission.objective;
    this.missionHintEl.textContent = state.mission.hint;

    // Context prompts
    if (state.interactPrompt) {
      this.promptEEl.classList.add('visible');
      this.promptETextEl.textContent = state.interactPrompt;
    } else {
      this.promptEEl.classList.remove('visible');
    }

    if (state.consumePrompt) {
      this.promptQEl.classList.add('visible');
      this.promptQTextEl.textContent = state.consumePrompt;
    } else {
      this.promptQEl.classList.remove('visible');
    }

    if (state.vehiclePrompt) {
      this.promptFEl.classList.add('visible');
      this.promptFTextEl.textContent = state.vehiclePrompt;
    } else {
      this.promptFEl.classList.remove('visible');
    }

    // Minimap (throttled to ~20 Hz for smooth FPS without needless 60 Hz 2D canvas redraws)
    this.minimapAccum += dt;
    if (this.minimapAccum >= 0.05) {
      this.minimapAccum = 0;
      this.minimap.render(
        state.playerPos,
        state.playerYaw,
        !!state.vehicle,
        state.npcs,
        state.vehicles,
        state.mission.targetPos,
        state.mission.targetColor,
        state.time,
      );
    }
  }
}
