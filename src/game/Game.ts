import * as THREE from 'three';
import { CONFIG } from './config';
import { Input } from './Input';
import { CollisionWorld } from '../systems/Collision';
import { HeatSystem } from '../systems/HeatSystem';
import { MissionSystem } from '../systems/MissionSystem';
import { ShopSystem } from '../systems/ShopSystem';
import {
  SchoolSchedule,
  TEACHERS,
  describeStudentScheduleForAi,
  describeTeacherScheduleForAi,
  getClassScheduleInfo,
  getTeacherScheduleInfo,
  type ScheduleSnapshot,
  type TeacherId,
} from '../systems/SchoolSchedule';
import { StreetLifeSystem } from '../systems/StreetLife';
import { WeatherSystem } from '../systems/WeatherSystem';
import { EmergencyServices } from '../systems/EmergencyServices';
import { MultiplayerSystem } from '../systems/Multiplayer';
import { WorldStateSync } from '../systems/WorldStateSync';
import { SoundEngine } from '../systems/Audio';
import { SaveManager, type PlayerSaveData } from '../systems/SaveManager';
import { InventorySystem } from '../systems/InventorySystem';
import { WorldPickups } from '../systems/WorldPickups';
import { Environment } from '../world/Environment';
import { PropField } from '../world/Props';
import { buildSchool, type SchoolSpots } from '../world/School';
import { buildAtakent, type AtakentSpots } from '../world/Atakent';
import { surfaceAt } from '../world/surfaces';
import type { WorldContext, Zone } from '../world/types';
import { Player } from '../entities/Player';
import { Vehicle } from '../entities/Vehicle';
import { AuthorityNPC } from '../entities/AuthorityNPC';
import { FriendlyNPC } from '../entities/FriendlyNPC';
import { MarketDuo } from '../entities/MarketDuo';
import { Classroom6G } from '../entities/Classroom6G';
import { Classroom8N } from '../entities/Classroom8N';
import { CommunityStudents } from '../entities/CommunityStudents';
import { SchoolFaculty } from '../entities/SchoolFaculty';
import { CampusBots } from '../entities/CampusBots';
import { ManifestGroup } from '../entities/ManifestGroup';
import { Football } from '../entities/Football';
import { StreetCats } from '../entities/StreetCats';
import { CharacterModel, LOOKS } from '../entities/Character';
import { HUD } from '../ui/HUD';
import { ModMenu } from '../ui/ModMenu';
import { ChessGameModal } from '../ui/ChessGame';
import { KantinMenuModal } from '../ui/KantinMenu';
import { KomageneMenuModal } from '../ui/KomageneMenu';
import { PideMenuModal } from '../ui/PideMenu';
import { MarketMenuModal } from '../ui/MarketMenu';
import { BagModal } from '../ui/BagModal';
import { ElevatorModal } from '../ui/ElevatorModal';
import { NpcChatModal, type ActiveNpcChatTarget } from '../ui/NpcChatModal';
import { FullMapModal } from '../ui/FullMap';
import { getNpcProfile, type NpcTimePhase } from '../data/npcProfiles.js';
import { ChatUI } from '../ui/ChatUI';
import { TouchControls } from '../ui/TouchControls';

/**
 * Main game coordinator tying together the Three.js renderer, GTA 6-inspired
 * daylight environment, Hasan Şükran Saruhan Ortaokulu + Atakent world, player,
 * vehicles, patrolling authority NPCs, heat, missions, audio, HUD and persistence.
 */
export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private input: Input;
  private env: Environment;
  private world: WorldContext;
  private schoolSpots: SchoolSpots;
  private atakentSpots: AtakentSpots;
  private player: Player;
  private vehicles: Vehicle[] = [];
  private authorities: AuthorityNPC[] = [];
  private friendlies: FriendlyNPC[] = [];
  private marketDuo: MarketDuo;
  private classroom6G: Classroom6G;
  private classroom8N: Classroom8N;
  private communityStudents: CommunityStudents;
  private schoolFaculty: SchoolFaculty;
  private campusBots: CampusBots;
  private manifestGroup: ManifestGroup;
  private worldPickups: WorldPickups;
  private football: Football;
  private streetCats: StreetCats;
  private streetLife: StreetLifeSystem;
  private weather: WeatherSystem;
  private emergency: EmergencyServices;
  private multiplayer: MultiplayerSystem;
  private worldState: WorldStateSync;
  private save = new SaveManager();
  private inventory: InventorySystem;
  private heat = new HeatSystem();
  private missions: MissionSystem;
  private shops: ShopSystem;
  private schedule = new SchoolSchedule();
  private audio = new SoundEngine();
  private hud: HUD;
  private modMenu: ModMenu;
  private chessModal: ChessGameModal;
  private kantinMenu: KantinMenuModal;
  private komageneMenu: KomageneMenuModal;
  private pideMenu: PideMenuModal;
  private marketMenu: MarketMenuModal;
  private bagModal: BagModal;
  private elevatorModal: ElevatorModal;
  private npcChatModal: NpcChatModal;
  private fullMap: FullMapModal;
  private chatUI: ChatUI;
  private touchControls: TouchControls;
  private speedMultiplier = 1;
  private itemSpeedBoostTimer = 0;
  private enesCrashTriggered = false;

  private clock = new THREE.Clock();
  private elapsed = 0;
  private startedOnce = false;
  private freeCursorResume = false;
  private thirdPersonVehicle = true;
  private detentionLockTimer = 0;
  private trafficHitCooldown = 0;
  private highScore = 0;
  private rafId = 0;
  private lastEnvMinute = -999;
  private shadowFrameTick = 0;
  private readonly enesGatherPos = new THREE.Vector3(-9.5, 0, 4.5);

  constructor(canvasHost: HTMLElement, hudHost: HTMLElement) {
    // Renderer (direct hardware rendering — zero EffectComposer / Bloom multi-pass overhead!)
    this.renderer = new THREE.WebGLRenderer({ antialias: !CONFIG.graphics.isMobile, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.graphics.maxPixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = !CONFIG.graphics.isMobile;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    canvasHost.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // near = 0.08 prevents near-plane frustum from EVER clipping through walls when leaning against them!
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 620);
    // Layer 0 = world + vehicles + NPCs; layer 1 = first-person body (only seen by sun shadows & mirror)
    this.camera.layers.set(0);

    this.input = new Input(this.renderer.domElement);
    this.env = new Environment(this.scene, this.renderer);

    // Build World
    const root = new THREE.Group();
    this.scene.add(root);
    const collision = new CollisionWorld();
    const props = new PropField(root, collision);
    this.world = {
      root,
      collision,
      map: [],
      hideSpots: [],
      zones: [],
      props,
      updaters: [],
      viewer: new THREE.Vector3(),
    };

    this.schoolSpots = buildSchool(this.world);
    this.atakentSpots = buildAtakent(this.world);
    this.world.props.build();
    // Disable all 26+ expensive local PointLights globally so PBR shaders compile with 0 PointLights (5x faster GPU!)
    this.scene.traverse((obj) => {
      if ((obj as THREE.PointLight).isPointLight) {
        obj.visible = false;
      }
    });

    // Entities
    this.player = new Player(this.scene);
    this.player.teleport(this.atakentSpots.spawn, this.atakentSpots.spawnYaw);

    for (const vSpawn of this.atakentSpots.vehicles) {
      this.vehicles.push(new Vehicle(vSpawn, this.scene));
    }

    this.authorities = [
      new AuthorityNPC(
        {
          id: 'principal',
          name: 'Mehmet Sait Bildirici',
          role: 'Okul Müdürü',
          color: '#ff4757',
          modelKey: 'principal',
          look: LOOKS.principal,
          waypoints: this.schoolSpots.patrolPrincipal,
          sharpness: 1.35,
          barks: ['Dur bakalım evladım!', 'Bahçede koşmak yasak!', 'Doğru odama gel!'],
        },
        this.scene,
      ),
      new AuthorityNPC(
        {
          id: 'bulent',
          name: 'Bülent Hoca',
          role: 'Müdür Yardımcısı',
          color: '#f5c542',
          modelKey: 'bulent',
          look: LOOKS.bulent,
          waypoints: this.schoolSpots.patrolBulent,
          sharpness: 1.15,
          barks: ['Koridorda koşma!', 'Sınıfına dön bakalım!', 'Seni gördüm!'],
        },
        this.scene,
      ),
      new AuthorityNPC(
        {
          id: 'ragip',
          name: 'Ragıp Hoca',
          role: 'Müdür Yardımcısı',
          color: '#ff7b54',
          modelKey: 'ragip',
          look: LOOKS.ragip,
          waypoints: this.schoolSpots.patrolRagip,
          sharpness: 1.1,
          barks: ['Nereye kaçıyorsun!', 'Okul sınırları içinde dikkatli ol!', 'Yaklaşıyorum!'],
        },
        this.scene,
      ),
    ];

    this.friendlies = [
      new FriendlyNPC(
        {
          id: 'mert',
          name: 'Mert',
          role: '6-G • Atakent Parkı',
          color: '#34d399',
          modelKey: 'mert',
          look: LOOKS.mert,
          pos: this.atakentSpots.parkFriend,
          heading: -Math.PI * 0.75,
        },
        this.scene,
      ),
      new FriendlyNPC(
        {
          id: 'simitci',
          name: 'Simitçi Amca',
          role: 'Atakent Caddesi',
          color: '#f5c542',
          modelKey: 'simitci',
          look: LOOKS.simitci,
          pos: this.atakentSpots.simitCart.clone().add(new THREE.Vector3(1.5, 0, 0.2)),
          heading: 0,
        },
        this.scene,
      ),
      new FriendlyNPC(
        {
          id: 'sadik_abi',
          name: 'Sadık Abi',
          role: 'Okul Kantini • [E]',
          color: '#f5c542',
          modelKey: 'sadik_abi',
          look: LOOKS.sadikAbi,
          pos: new THREE.Vector3(30.35, 0.6, -15.5),
          heading: Math.PI / 2,
        },
        this.scene,
      ),
      new FriendlyNPC(
        {
          id: 'komagene_usta',
          name: 'Komagene Ustası',
          role: 'Etsiz Çiğ Köfte • [E]',
          color: '#dc1e25',
          modelKey: 'komagene_usta',
          look: LOOKS.komageneStaff,
          pos: this.atakentSpots.commercial.komagene.staffPos.clone(),
          heading: Math.PI / 2,
        },
        this.scene,
      ),
      new FriendlyNPC(
        {
          id: 'hatice_abla',
          name: 'Hatice Abla',
          role: 'Has Atakent Pide Kebab • [E]',
          color: '#f59e0b',
          modelKey: 'hatice_abla',
          look: LOOKS.haticeAbla,
          pos: this.atakentSpots.commercial.pideKebab.staffPos.clone(),
          heading: Math.PI / 2,
        },
        this.scene,
      ),
      new FriendlyNPC(
        {
          id: 'eylul',
          name: 'Eylül',
          role: 'Okul Güvenliği • [E]',
          color: '#38bdf8',
          modelKey: 'eylul',
          look: LOOKS.eylulSecurity,
          pos: this.schoolSpots.eylulSpot.clone(),
          heading: 0.32,
        },
        this.scene,
      ),
      new FriendlyNPC(
        {
          id: 'abla_fatma',
          name: 'Abla Fatma',
          role: 'Aktaş Kırtasiye • 🐾 [E]',
          color: '#fb923c',
          modelKey: 'abla_fatma',
          look: LOOKS.ablaFatma,
          pos: this.atakentSpots.commercial.ablaFatmaSpot.clone(),
          heading: 0,
        },
        this.scene,
      ),
    ];

    this.classroom6G = new Classroom6G(this.scene, this.schoolSpots.teacherSpot);
    this.classroom8N = new Classroom8N(this.scene);
    this.communityStudents = new CommunityStudents(this.scene, this.schoolSpots.classrooms);
    this.schoolFaculty = new SchoolFaculty(this.scene);
    this.manifestGroup = new ManifestGroup(this.scene, {
      onCountdownStart: () => {
        this.audio.schoolBell();
        this.hud.showToast(
          '🎤 Manifest Konseri 30 sn Sonra Başlıyor!',
          'Özel konser sahnesi kuruldu — hemen okul bahçesinde toplan!',
          'gold',
          5.0,
        );
      },
      onConcertStart: () => {
        this.audio.missionComplete();
        this.hud.showToast(
          '🎶 Manifest Konseri Başladı!',
          'Mina, Esin, Lidya, Hilal, Sueda ve Zeynep okul bahçesinde sahnede!',
          'green',
          5.2,
        );
      },
      onConcertEnd: () => {
        this.hud.showToast(
          '✨ Manifest Konseri Sona Erdi',
          'Sahne toplandı — harika bir konserdi!',
          'gold',
          3.6,
        );
      },
      onSongEnded: () => {
        this.worldState.stopManifestConcert();
      },
    });
    this.worldPickups = new WorldPickups(this.scene);
    this.campusBots = new CampusBots(this.scene, {
      onBusArrived: () => {
        this.audio.schoolBell();
        this.hud.showToast(
          '🚌 Akşam Okul Servisi Geldi!',
          'Ali Kerem okul önünde ön koltuğu kapmaya çalışıyor — [E] ile servise binebilirsin!',
          'gold',
          4.8,
        );
      },
      onEnesEventStart: () => {
        this.audio.schoolBell();
        this.hud.showToast(
          '⭐ SÜRPRİZ! Enes Batur Okula Geldi!',
          'Herkes okul bahçesine toplanıyor — yanına gidip [E] ile fotoğraf çekil!',
          'green',
          5.5,
        );
      },
      onEnesEventEnd: () => {
        this.hud.showToast('Enes Batur Okuldan Ayrıldı', 'Bir sonraki sürpriz ziyarette görüşmek üzere!', 'gold', 3.2);
      },
    });
    this.football = new Football(this.scene, this.schoolSpots.footballCenter);
    this.syncScheduleVisuals(this.schedule.snapshot());
    this.streetCats = new StreetCats(this.scene);
    this.streetLife = new StreetLifeSystem(this.scene, this.world.collision);
    this.weather = new WeatherSystem(this.scene, this.env);
    this.emergency = new EmergencyServices(this.scene, this.world.collision);
    // Ensure entity-spawned PointLights (vehicles, Manifest stage, police) are also disabled for 0-PointLight PBR shaders
    this.scene.traverse((obj) => {
      if ((obj as THREE.PointLight).isPointLight) {
        obj.visible = false;
      }
    });

    this.marketDuo = new MarketDuo(this.scene, this.world.collision, {
      onEnesSpotted: () => {
        this.hud.showToast('Kardeş Payı Market Önü', 'Bir dakika... Enes Batur mu geçiyor?!', 'gold', 2.4);
      },
      onNisaFreakout: () => {
        this.audio.pickup();
        this.hud.showToast('Nisa: "Aha inanamıyorum!!"', 'Enes Batur tam önlerinden geçiyor!', 'gold', 2.6);
      },
      onPhotoSnap: () => {
        this.audio.cameraShutter();
        this.hud.triggerPhotoMemory(
          'Nisa & Enes Batur Hatırası',
          'Fotoğraf çekildi! Kardeş Payı Market önünde unutulmaz anı.',
        );
      },
      onSequenceComplete: () => {
        this.hud.showToast('Enes Batur Uzaklaştı', 'Artık Zümra ve Nisa ile [E] tuşuyla konuşabilirsin.', 'green', 3.2);
      },
    });

    // HUD + Audio auto-unlock + Missions
    this.audio.attachAutoUnlock();
    this.hud = new HUD(
      hudHost,
      this.world.map,
      (enteredName) => {
        this.audio.unlock();
        if (!this.startedOnce) {
          const cleanName = enteredName.trim();
          if (!cleanName) return;
          const appliedName = this.multiplayer.setPlayerName(cleanName);
          this.chatUI.setPlayerName(appliedName);
          const claimed6G = this.classroom6G.claimStudentByName(appliedName);
          if (claimed6G) {
            this.player.setLook(claimed6G.look);
            this.schoolSpots.desk6G.copy(claimed6G.seatPos);
            this.hud.showToast(
              `✨ ${claimed6G.name} Olarak Başladın!`,
              `6-G sınıfındaki sıran hazır (${claimed6G.colLabel}) — sınıfta [E] ile oturabilirsin!`,
              'green',
              5.0,
            );
          } else {
            const claimed8N = this.classroom8N.claimStudentByName(appliedName);
            if (claimed8N) {
              this.player.setLook(claimed8N.look);
              this.schoolSpots.desk6G.copy(claimed8N.seatPos);
              this.hud.showToast(
                `✨ ${claimed8N.name} Olarak Başladın!`,
                `8/N sınıfındaki sıran hazır (${claimed8N.colLabel}) — sınıfta [E] ile oturabilirsin!`,
                'green',
                5.0,
              );
            } else {
              const claimedComm = this.communityStudents.claimStudentByName(appliedName);
              if (claimedComm) {
                this.player.setLook(claimedComm.look);
                if (claimedComm.seatPos) {
                  this.schoolSpots.desk6G.copy(claimedComm.seatPos);
                }
                this.hud.showToast(
                  `✨ ${claimedComm.name} (${claimedComm.className}) Olarak Başladın!`,
                  claimedComm.seatPos
                    ? `${claimedComm.className} sınıfındaki sıran hazır — asansör/koridorla sınıfına gidip [E] ile oturabilirsin!`
                    : 'Hasan Şükran 3D dünyasında keşfe hazırsın!',
                  'green',
                  5.0,
                );
              } else {
                this.hud.showToast(
                  `👋 Hoş Geldin, ${appliedName}!`,
                  'Hasan Şükran 3D dünyasında keşfe hazırsın!',
                  'gold',
                  4.2,
                );
              }
            }
          }
        }
        this.startedOnce = true;
        this.input.requestLock();
      },
      () => {
        this.audio.unlock();
        const muted = this.audio.toggleMute();
        this.hud.showToast(muted ? 'Ses Kapatıldı' : 'Ses Açıldı', '', 'gold', 1.5);
      },
      () => {
        const scale = this.schedule.cycleTimeScale();
        this.hud.showToast('Zaman Hızı', `${scale}x`, 'gold', 1.5);
      },
      (code) => {
        this.input.triggerVirtualPress(code);
      },
      () => {
        const w = this.weather.cycleWeather();
        this.hud.showToast(`Hava Durumu: ${w.icon} ${w.label}`, 'Değiştirmek için [H] veya saat kartındaki simgeye tıkla', 'gold', 2.0);
      },
      () => {
        this.fullMap.setOpen(!this.fullMap.open);
      },
      () => {
        this.bagModal.setOpen(!this.bagModal.open);
      },
    );
    this.hud.setMuted(this.audio.muted);
    this.manifestGroup.setMuted(this.audio.muted);
    this.audio.onMuteChange = (muted) => {
      this.hud.setMuted(muted);
      this.manifestGroup.setMuted(muted);
    };
    window.addEventListener('blur', () => this.audio.silenceLoops());

    this.touchControls = new TouchControls(hudHost, this.input, () => {
      this.input.setTouchLocked(false);
    });

    this.inventory = new InventorySystem(this.save, {
      isNearMemorial: () => this.isNearMemorial(this.player.pos),
      onPlaceMemorialFlower: () => this.placeFlowerOnMemorial(),
      onApplyEffect: (def) => {
        this.player.stamina = Math.min(
          CONFIG.player.staminaMax,
          this.player.stamina + (def.energyPct / 100) * CONFIG.player.staminaMax,
        );
        this.missions.score += def.scoreBonus;
        if (def.speedBoostSec) {
          this.itemSpeedBoostTimer = Math.max(this.itemSpeedBoostTimer, def.speedBoostSec);
          this.syncEffectivePlayerSpeed();
        }
        this.audio.pickup();
        this.persistProgress();
      },
      onItemUsedQuestHook: () => {
        this.missions.notifyBagItemUsed();
      },
    });

    this.missions = new MissionSystem(this.scene, this.schoolSpots, this.atakentSpots, {
      onToast: (title, detail, tone) => this.hud.showToast(title, detail, tone),
      onMissionComplete: (title, reward) => {
        this.audio.missionComplete();
        this.shops.addMoney(50);
        this.hud.showToast(`GÖREV TAMAMLANDI: ${title}`, `+${reward} Puan ve +₺50 Harçlık kazandın!`, 'gold', 4.5);
        this.persistProgress();
      },
      onPickup: () => this.audio.pickup(),
      onStateChange: () => this.persistProgress(),
      locateStudent: (name) => this.classroom6G.getStudentPos(name),
      hasBagItems: () => this.inventory.getTotalCount() > 0,
      hasMemorialFlower: () => this.inventory.getCount('cicek') > 0,
    });

    this.shops = new ShopSystem(this.atakentSpots.commercial, this.save, {
      onToast: (title, detail, tone) => this.hud.showToast(title, detail, tone),
      onPickup: () => this.audio.pickup(),
      onInteract: () => this.audio.interact(),
      onKettleStart: () => this.audio.kettleClick(),
      onNoodleReady: () => this.audio.noodleReady(),
      onAddScore: (pts) => {
        this.missions.score += pts;
        this.persistProgress();
      },
      onRestoreStamina: () => {
        this.player.stamina = CONFIG.player.staminaMax;
      },
      onOpenMarketMenu: () => {
        this.marketMenu.setOpen(true);
      },
      onAddInventoryItem: (itemId, count = 1) => {
        this.inventory.addItem(itemId, count);
        this.bagModal?.refreshIfOpen();
      },
    });

    this.chessModal = new ChessGameModal(
      hudHost,
      (open) => {
        if (open) {
          if (document.pointerLockElement) document.exitPointerLock();
          this.input.setTouchLocked(false);
          this.hud.setPaused(false, this.startedOnce, this.highScore);
          this.audio.silenceLoops();
        } else {
          if (this.startedOnce) {
            this.input.requestLock();
          } else {
            this.hud.setPaused(true, false, this.highScore);
          }
        }
      },
      () => this.audio.interact(),
    );

    const handleShopModalToggle = (open: boolean) => {
      if (open) {
        this.freeCursorResume = false;
        if (document.pointerLockElement) document.exitPointerLock();
        this.input.setTouchLocked(false);
        this.hud.setPaused(false, this.startedOnce, this.highScore);
        this.audio.silenceLoops();
      } else {
        if (this.startedOnce) {
          this.resumeGameplayFromModal();
        } else {
          this.hud.setPaused(true, false, this.highScore);
        }
      }
    };

    this.kantinMenu = new KantinMenuModal(hudHost, {
      getBalance: () => this.shops.money,
      getScore: () => this.missions.score,
      onToggleOpen: handleShopModalToggle,
      onPurchase: (item) => {
        if (this.shops.money < item.price) {
          this.audio.interact();
          return {
            ok: false,
            message: `Yetersiz harçlık! ${item.name} için ₺${item.price} gerekiyor (Mevcut: ₺${this.shops.money}).`,
          };
        }
        this.shops.addMoney(-item.price);
        this.inventory.addItem(item.id, 1);
        this.bagModal?.refreshIfOpen();
        this.audio.pickup();
        this.persistProgress();
        return {
          ok: true,
          message: `${item.icon} ${item.name} 🎒 Çantana eklendi! (-₺${item.price} · Çantadan [B / I] kullanabilirsin)`,
        };
      },
    });

    this.komageneMenu = new KomageneMenuModal(hudHost, {
      getBalance: () => this.shops.money,
      getScore: () => this.missions.score,
      onToggleOpen: handleShopModalToggle,
      onPurchase: (item) => {
        if (this.shops.money < item.price) {
          this.audio.interact();
          return {
            ok: false,
            message: `Yetersiz harçlık! ${item.name} için ₺${item.price} gerekiyor (Mevcut: ₺${this.shops.money}).`,
          };
        }
        this.shops.addMoney(-item.price);
        this.inventory.addItem(item.id, 1);
        this.bagModal?.refreshIfOpen();
        this.audio.pickup();
        this.persistProgress();
        return {
          ok: true,
          message: `${item.icon} ${item.name} 🎒 Çantana eklendi! (-₺${item.price} · Çantadan [B / I] kullanabilirsin)`,
        };
      },
    });

    this.pideMenu = new PideMenuModal(hudHost, {
      getBalance: () => this.shops.money,
      getScore: () => this.missions.score,
      onToggleOpen: handleShopModalToggle,
      onPurchase: (item) => {
        if (this.shops.money < item.price) {
          this.audio.interact();
          return {
            ok: false,
            message: `Hatice Abla: "Kuzum ${item.name} için ${item.price} TL gerekiyor (Cüzdan: ₺${this.shops.money})."`,
          };
        }
        this.shops.addMoney(-item.price);
        this.inventory.addItem(item.id, 1);
        this.bagModal?.refreshIfOpen();
        this.audio.pickup();
        this.persistProgress();
        return {
          ok: true,
          message: `Hatice Abla: "Paketledim kuzum! ${item.icon} ${item.name} 🎒 Çantana eklendi!" (-₺${item.price})`,
        };
      },
    });

    this.marketMenu = new MarketMenuModal(hudHost, {
      getBalance: () => this.shops.money,
      getScore: () => this.missions.score,
      onToggleOpen: handleShopModalToggle,
      onPurchase: (item) => {
        if (this.shops.money < item.price) {
          this.audio.interact();
          return {
            ok: false,
            message: `Yetersiz harçlık! ${item.name} için ₺${item.price} gerekiyor (Mevcut: ₺${this.shops.money}).`,
          };
        }
        this.shops.addMoney(-item.price);
        this.inventory.addItem(item.id, 1);
        this.bagModal?.refreshIfOpen();
        this.audio.pickup();
        this.persistProgress();
        return {
          ok: true,
          message: `${item.icon} ${item.name} 🎒 Çantana eklendi! (-₺${item.price} · Çantadan [B / I] kullan)`,
        };
      },
    });

    this.bagModal = new BagModal(hudHost, {
      getStacks: () => this.inventory.getStacks(),
      getBalance: () => this.shops.money,
      isNearMemorial: () => this.isNearMemorial(this.player.pos),
      onToggleOpen: handleShopModalToggle,
      onUseItem: (itemId) => {
        const res = this.inventory.useItem(itemId);
        if (res.ok) {
          this.hud.showToast(
            res.placedOnMemorial ? '💐 Serap Güner Anıtı' : '🎒 Çanta',
            res.message,
            res.placedOnMemorial ? 'gold' : 'green',
            3.2,
          );
        } else {
          this.audio.interact();
        }
        return { ok: res.ok, message: res.message };
      },
    });

    this.elevatorModal = new ElevatorModal(hudHost, {
      getCurrentFloor: () => this.schoolSpots.elevator.currentFloor,
      onSelectFloor: (floor) => {
        const elev = this.schoolSpots.elevator;
        elev.selectFloor(floor);
        this.audio.interact();
        const floorDescriptions: Record<0 | 1 | 2 | 3, string> = {
          0: '0. Kat (Zemin • 6/G, 7/F, 8/A, 8/N, Kantin & İdare)',
          1: '1. Kat (6. Sınıflar • 6/A – 6/N)',
          2: '2. Kat (7. Sınıflar • 7/A – 7/N)',
          3: '3. Kat (8. Sınıflar • 8/B – 8/M)',
        };
        this.hud.showToast(`🛗 Asansör Hareket Ediyor → ${floor}. Kat`, floorDescriptions[floor], 'green', 2.8);
      },
      onToggleOpen: (open) => {
        if (open) {
          // Keep gameplay alive (no Pause menu!), block all game keys, and release Pointer Lock cleanly
          this.freeCursorResume = true;
          this.input.setBlocked(true);
          if (document.pointerLockElement) document.exitPointerLock();
          if (this.input.touchMode) this.input.setTouchLocked(false);
          this.hud.setPaused(false, this.startedOnce, this.highScore);
          this.audio.silenceLoops();
        } else {
          this.input.setBlocked(false);
          if (this.startedOnce) {
            this.resumeGameplayFromModal();
          } else {
            this.hud.setPaused(true, false, this.highScore);
          }
        }
      },
    });

    this.npcChatModal = new NpcChatModal(hudHost, {
      onToggleOpen: (open) => {
        if (open) {
          // Keep gameplay alive (no Pause menu!), block all game keys, and release Pointer Lock cleanly
          this.freeCursorResume = true;
          this.input.setBlocked(true);
          if (document.pointerLockElement) document.exitPointerLock();
          if (this.input.touchMode) this.input.setTouchLocked(false);
          this.hud.setPaused(false, this.startedOnce, this.highScore);
          this.audio.silenceLoops();
        } else {
          this.input.setBlocked(false);
          if (this.startedOnce) {
            this.resumeGameplayFromModal();
          } else {
            this.hud.setPaused(true, false, this.highScore);
          }
        }
      },
      onReplyReceived: () => {
        this.audio.interact();
      },
    });

    this.fullMap = new FullMapModal(hudHost, this.world.map, (open) => {
      if (open) {
        this.freeCursorResume = false;
        if (document.pointerLockElement) document.exitPointerLock();
        this.input.setTouchLocked(false);
        this.hud.setPaused(false, this.startedOnce, this.highScore);
        this.audio.silenceLoops();
      } else {
        if (this.startedOnce) {
          this.resumeGameplayFromModal();
        } else {
          this.hud.setPaused(true, false, this.highScore);
        }
      }
    });

    this.multiplayer = new MultiplayerSystem(this.scene, {
      onChatMessage: (msg) => {
        this.chatUI?.addMessage(msg);
      },
      onOnlineCountChange: (count) => {
        this.chatUI?.setOnlineCount(count);
      },
    });
    this.worldState = new WorldStateSync(this.multiplayer.selfId, (remoteWeather) => {
      this.weather.setWeather(remoteWeather);
    });
    this.chatUI = new ChatUI(hudHost, {
      initialName: this.multiplayer.getPlayerName(),
      onSend: (text) => {
        if (this.multiplayer.sendChat(text)) {
          this.audio.interact();
        }
      },
      onBanned: (banSec) => {
        this.audio.alert();
        this.hud.showToast('🚫 Sohbet Banı', `Küfür nedeniyle ${banSec} saniye geçici sohbet banı aldın!`, 'red', 3.8);
      },
      onToggleOpen: (open) => {
        if (open) {
          // Keep gameplay alive (no Pause menu!), block all game keys, and release Pointer Lock cleanly
          this.freeCursorResume = true;
          this.input.setBlocked(true);
          if (document.pointerLockElement) document.exitPointerLock();
          if (this.input.touchMode) this.input.setTouchLocked(false);
          this.hud.setPaused(false, this.startedOnce, this.highScore);
          this.audio.silenceLoops();
        } else {
          this.input.setBlocked(false);
          if (this.startedOnce) {
            this.resumeGameplayFromModal();
          } else {
            this.hud.setPaused(true, false, this.highScore);
          }
        }
      },
    });
    this.chatUI.setOnlineCount(this.multiplayer.getOnlineCount());

    this.modMenu = new ModMenu(
      hudHost,
      [
        { id: 'school-front', label: 'Okul Önü' },
        { id: 'security-eylul', label: 'Güvenlik Eylül (Kapı)' },
        { id: 'memorial', label: 'Serap Güner Anıtı' },
        { id: 'manifest', label: 'Manifest Sahnesi 🎤' },
        { id: 'kirtasiye', label: 'Aktaş Kırtasiye (Abla Fatma)' },
        { id: 'market', label: 'Kardeş Payı Market' },
        { id: 'shops-parking', label: 'Dükkanlar / Otopark' },
        { id: 'komagene', label: 'Komagene Çiğ Köfte' },
        { id: 'ataturk', label: 'Atatürk Köşesi' },
        { id: 'class-6g', label: '6-G Sınıfı' },
        { id: 'class-8n', label: '8/N Sınıfı' },
        { id: 'teachers-room', label: 'Öğretmenler Odası' },
        { id: 'mind-games', label: 'Akıl Oyunları (Satranç)' },
        { id: 'kantin', label: 'Okul Kantini' },
        { id: 'mosque', label: 'Atakent Camii' },
        { id: 'police', label: 'Polis Noktası (155)' },
        { id: 'fire', label: 'İtfaiye 112' },
        { id: 'park', label: 'Atakent Parkı' },
      ],
      {
        onToggleOpen: (open) => {
          if (open) {
            if (document.pointerLockElement) document.exitPointerLock();
            this.hud.setPaused(false, this.startedOnce, this.highScore);
            this.audio.silenceLoops();
          } else {
            if (this.startedOnce) {
              this.input.requestLock();
            } else {
              this.hud.setPaused(true, false, this.highScore);
            }
          }
        },
        onSpeedChange: (mult) => {
          this.speedMultiplier = mult;
          this.syncEffectivePlayerSpeed();
        },
        onTimeScaleChange: (scale) => {
          this.schedule.setTimeScale(scale);
          this.hud.showToast('Zaman Hızı', `${scale}x olarak ayarlandı`, 'gold', 1.8);
        },
        onSkipNextBell: () => {
          this.worldState.shiftMinutes(this.schedule.minutesToNextBell());
          const c = this.worldState.getClock();
          this.handleScheduleTick(this.schedule.syncExternal(c.dayIndex, c.minutesOfDay));
        },
        onStartManifestConcert: () => {
          this.worldState.triggerManifestConcert(30);
        },
        onStartEnesEvent: () => {
          this.worldState.triggerEnesEvent(45);
        },
        onWeatherChange: (kind) => {
          const w = this.weather.setWeather(kind);
          this.worldState.setWeather(kind);
          this.hud.showToast(`Hava Durumu: ${w.icon} ${w.label}`, '', 'gold', 1.8);
        },
        onTeleport: (id) => this.teleportToPreset(id),
        onCompleteCurrentMission: () => {
          if (!this.missions.completeCurrentMission()) {
            this.hud.showToast('Mod Menü', 'Tüm görevler zaten tamamlanmış.', 'gold');
          }
        },
        onCompleteAllMissions: () => {
          this.missions.completeAllMissions();
          this.hud.showToast('Mod Menü', 'Tüm görevler tamamlandı!', 'green');
        },
        onResetMissions: () => {
          this.missions.restartCampaign();
          this.hud.showToast('Mod Menü', 'Görevler baştan başlatıldı.', 'gold');
        },
        onClearHeat: () => {
          this.heat.clear();
          this.emergency.stopChase();
          for (const npc of this.authorities) npc.resetToPatrol();
          this.hud.showToast('Mod Menü', 'Alarm ve takip sıfırlandı.', 'green');
        },
        onGrantPoints: (pts) => {
          this.missions.score += pts;
          this.audio.pickup();
          this.persistProgress();
          this.hud.showToast('Mod Menü', `+${pts} Puan eklendi!`, 'green');
        },
        onGrantMoney: (amount) => {
          this.shops.addMoney(amount);
          this.audio.pickup();
          this.hud.showToast('Mod Menü', `+₺${amount} Harçlık eklendi!`, 'gold');
        },
        onGrantStationery: () => this.shops.grantAllStationery(),
        onGrantHotNoodle: () => this.shops.grantHotNoodle(),
        onRefillStamina: () => {
          this.player.stamina = CONFIG.player.staminaMax;
          this.audio.pickup();
          this.hud.showToast('Mod Menü', 'Enerji %100 dolduruldu!', 'green');
        },
      },
    );

    this.input.onLockChange = (locked) => {
      if (locked) {
        this.freeCursorResume = false;
        this.hud.setPaused(false, this.startedOnce, this.highScore);
        return;
      }
      if (this.isAnyModalOpen() || this.freeCursorResume) {
        this.hud.setPaused(false, this.startedOnce, this.highScore);
      } else {
        this.hud.setPaused(true, this.startedOnce, this.highScore);
      }
      this.audio.silenceLoops();
    };

    // Capture-phase PC chat & bag shortcuts (runs BEFORE Input.ts so 'T'/'Enter' never leaks into gameplay
    // and never triggers the Pause screen when exiting Pointer Lock!)
    window.addEventListener(
      'keydown',
      (e) => {
        const ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || (ae as HTMLElement).isContentEditable)) {
          return;
        }
        if (!this.startedOnce || this.isAnyModalOpen() || this.hud.isOverlayOpen()) return;
        if (e.code === 'F8') {
          e.preventDefault();
          e.stopPropagation();
          this.worldState.triggerManifestConcert(30);
          return;
        }
        if (e.code === 'F9') {
          e.preventDefault();
          e.stopPropagation();
          this.worldState.triggerEnesEvent(45);
          return;
        }
        if (e.code === 'KeyB' || e.code === 'KeyI') {
          e.preventDefault();
          e.stopPropagation();
          this.bagModal.setOpen(true);
          return;
        }
        if (e.code === 'Enter' || e.code === 'KeyT') {
          e.preventDefault();
          e.stopPropagation();
          this.chatUI.setOpen(true);
          return;
        }
        if (e.code === 'Escape' && this.freeCursorResume && !this.input.locked) {
          e.preventDefault();
          this.freeCursorResume = false;
          this.hud.setPaused(true, this.startedOnce, this.highScore);
        }
      },
      true,
    );

    this.renderer.domElement.addEventListener('mousedown', () => {
      if (this.startedOnce && !this.isAnyModalOpen() && !this.hud.isOverlayOpen() && !this.input.locked) {
        this.freeCursorResume = false;
        this.input.requestLock();
      }
    });

    window.addEventListener('resize', () => this.onResize());

    // Convenient dev/test console triggers for Manifest Concert & Enes Batur Events
    const win = window as unknown as Record<string, unknown>;
    win.startManifestConcert = (countdownSec = 30) => this.worldState.triggerManifestConcert(countdownSec);
    win.startManifestConcertNow = () => this.worldState.triggerManifestConcert(3);
    win.stopManifestConcert = () => this.worldState.stopManifestConcert();
    win.startEnesEvent = (durationSec = 45) => this.worldState.triggerEnesEvent(durationSec);
    win.callAmbulance = () => this.emergency.triggerAmbulanceVisit();

    // Frame-0 synchronous hydration from localStorage + async Firebase RTDB reconciliation (race-condition safe)
    this.applyLoadedSave(this.save.snapshot);
    this.save.initFromCloud().then((cloudSnap) => {
      this.applyLoadedSave(cloudSnap);
    });

    // Initial render so the player sees the vibrant Atakent world behind the start screen
    this.player.update(0.016, this.input, this.world.collision, this.world.hideSpots, this.camera, false);
    this.env.update(this.player.pos);

    // Optional clean close-up screenshot studio mode (?npcShot=all) for capturing community NPCs with readable name tags!
    const npcShot = new URLSearchParams(window.location.search).get('npcShot');
    if (npcShot) {
      hudHost.style.display = 'none';
      this.env.setTimeOfDay(10 * 60 + 15);
      this.multiplayer.dispose();
      this.worldPickups.root.visible = false;
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();

      const focusNpc = (id: string) => {
        this.communityStudents.setRecess(true);
        const s = this.communityStudents.getById(id);
        if (!s) return null;
        // Pick a clear front-facing camera direction (corridor NPCs shoot along corridor / away from north door wall)
        const inCorridor = s.pos.y > 0.3 && s.pos.z < -16 && s.pos.z > -21;
        const dx = inCorridor ? (s.pos.x > 18 ? -1.4 : 0.65) : 0.45;
        const dz = inCorridor ? 2.15 : 2.55;
        const camPos = new THREE.Vector3(s.pos.x + dx, s.pos.y + 1.56, s.pos.z + dz);
        const lookAt = new THREE.Vector3(s.pos.x, s.pos.y + 1.48, s.pos.z);

        // Hide all other nameplates so ONLY the target NPC's name & class badge is crisp and readable!
        this.scene.traverse((obj) => {
          if ((obj as THREE.Sprite).isSprite) obj.visible = false;
        });
        s.model.root.visible = true;
        s.model.root.rotation.y = Math.atan2(-(camPos.x - s.pos.x), -(camPos.z - s.pos.z));
        s.model.update(0.16, 0, { wave: true });
        s.tag.visible = true;
        s.tag.scale.set(1.68, 0.44, 1);
        s.tag.position.set(0, 2.04, 0);

        this.camera.position.copy(camPos);
        this.camera.lookAt(lookAt);
        this.player.pos.copy(camPos);
        this.env.update(this.player.pos);
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.render(this.scene, this.camera);
        return { id: s.def.id, fileSlug: s.def.fileSlug, name: s.def.name, className: s.def.className };
      };

      const focusScene = (
        mode:
          | '7f-ders'
          | '8a-ders'
          | 'teneffus-bahce'
          | '6g-sablon'
          | '2kat-5a'
          | '3kat-6m'
          | '4kat-7g'
          | '5kat-8g'
          | 'asansor-5kat'
          | 'beden-sahada',
      ) => {
        this.scene.traverse((obj) => {
          if ((obj as THREE.Sprite).isSprite) obj.visible = false;
        });

        const showClassInterior = (className: string, dayIdx = 0, minOfDay = 9 * 60) => {
          const room = this.schoolSpots.classrooms.get(className);
          if (!room) return;
          this.schedule.syncExternal(dayIdx, minOfDay);
          this.syncScheduleVisuals(this.schedule.snapshot());
          this.schoolSpots.classrooms.setVisibleFloor(room.floor);
          this.schoolSpots.classrooms.syncSmartBoards(dayIdx, minOfDay, room.floor);

          if (room.facing === 'north') {
            const cx = (room.bounds.minX + room.bounds.maxX) / 2;
            this.camera.position.set(cx + 0.55, room.floorY + 2.02, room.bounds.maxZ - 0.55);
            this.camera.lookAt(cx - 0.15, room.floorY + 1.38, room.bounds.minZ + 0.2);
          } else {
            const cz = (room.bounds.minZ + room.bounds.maxZ) / 2;
            this.camera.position.set(room.bounds.minX + 0.75, room.floorY + 2.02, cz + 0.65);
            this.camera.lookAt(room.bounds.maxX - 0.2, room.floorY + 1.38, cz - 0.15);
          }
          this.player.pos.copy(this.camera.position);
          this.player.pos.y = room.floorY;
          this.player.currentFloor = room.floor;
          this.world.viewer.copy(this.camera.position);
          this.classroom6G.update(0.016, this.player.pos);
          this.classroom8N.update(0.016, this.player.pos);
          this.communityStudents.update(0.016, this.player.pos);
          // Show readable nameplates on up to 3 seated students clear of the center blackboard
          let shownTags = 0;
          for (const s of this.communityStudents.list) {
            if (s.inClass && s.def.className === className) {
              s.tag.visible = shownTags < 3;
              if (s.tag.visible) shownTags += 1;
            }
          }
        };

        if (mode === '7f-ders') {
          showClassInterior('7/F', 0, 9 * 60);
        } else if (mode === '8a-ders') {
          showClassInterior('8/A', 0, 9 * 60);
        } else if (mode === '6g-sablon') {
          showClassInterior('6/G', 0, 9 * 60);
        } else if (mode === '2kat-5a') {
          this.schedule.syncExternal(0, 9 * 60);
          this.syncScheduleVisuals(this.schedule.snapshot());
          this.schoolSpots.classrooms.setVisibleFloor(1);
          this.schoolSpots.classrooms.syncSmartBoards(0, 9 * 60, 1);
          const fy = this.schoolSpots.elevatorSpots[1].y;
          this.camera.position.set(-37.8, fy + 1.85, -18.2);
          this.camera.lookAt(-18.0, fy + 1.75, -21.2);
          this.player.pos.set(-37.8, fy, -18.2);
          this.player.currentFloor = 1;
          this.world.viewer.copy(this.camera.position);
        } else if (mode === '3kat-6m') {
          showClassInterior('6/M', 0, 9 * 60);
        } else if (mode === '4kat-7g') {
          showClassInterior('7/G', 0, 9 * 60);
        } else if (mode === '5kat-8g') {
          showClassInterior('8/G', 0, 9 * 60);
        } else if (mode === 'asansor-5kat') {
          this.schoolSpots.classrooms.setVisibleFloor(0);
          this.camera.position.set(11.4, 2.15, -19.8);
          this.camera.lookAt(12.6, 2.05, -16.4);
          this.player.pos.set(11.4, 0.6, -19.8);
          this.world.viewer.copy(this.camera.position);
        } else if (mode === 'beden-sahada') {
          this.schedule.syncExternal(0, 11 * 60);
          this.syncScheduleVisuals(this.schedule.snapshot());
          this.schoolSpots.classrooms.setVisibleFloor(0);
          this.player.pos.set(-2.0, 0, 18.0);
          this.classroom6G.update(0.016, this.player.pos);
          this.classroom8N.update(0.016, this.player.pos);
          this.communityStudents.update(0.016, this.player.pos);
          this.camera.position.set(-2.5, 4.2, 20.5);
          this.camera.lookAt(6.5, 1.2, 4.5);
          this.world.viewer.copy(this.camera.position);
        } else {
          this.communityStudents.setRecess(true);
          this.player.pos.set(-10.0, 0, 22.0);
          this.communityStudents.update(0.016, this.player.pos);
          this.camera.position.set(-10.0, 4.5, 24.0);
          this.camera.lookAt(-12.0, 1.2, 6.0);
          this.world.viewer.copy(this.camera.position);
        }
        this.env.update(this.player.pos);
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.render(this.scene, this.camera);
        return { mode };
      };

      const w = window as unknown as Record<string, unknown>;
      w.__npcShotList = this.communityStudents.list.map((s) => ({
        id: s.def.id,
        fileSlug: s.def.fileSlug,
        name: s.def.name,
        className: s.def.className,
      }));
      w.__showNpcShot = focusNpc;
      w.__showSceneShot = focusScene;
      if (npcShot !== 'all') {
        focusNpc(npcShot);
      } else if (this.communityStudents.list[0]) {
        focusNpc(this.communityStudents.list[0].def.id);
      }
      return;
    }

    // Optional clean camera-shot mode (?reelShot=1..5) for capturing promo visuals without HUD
    const reelShot = new URLSearchParams(window.location.search).get('reelShot');
    if (reelShot) {
      hudHost.style.display = 'none';
      const nyTree = this.world.root.getObjectByName('newyear-tree');
      if (nyTree) nyTree.visible = false;
      const shots: Record<string, { pos: [number, number, number]; look: [number, number, number]; fov?: number }> = {
        '1': { pos: [-1.5, 4.1, 14.2], look: [-9.2, 4.4, -14.0], fov: 62 },
        '2': { pos: [74.5, 3.2, 23.4], look: [86.8, 2.3, 17.5], fov: 60 },
        '3': { pos: [80.2, 2.0, 16.5], look: [84.3, 1.5, 13.7], fov: 56 },
        '4': { pos: [-8.6, 2.1, 1.6], look: [-9.6, 1.8, -11.5], fov: 62 },
        '5': { pos: [21.5, 13.5, 29.0], look: [-6.0, 2.5, -6.5], fov: 64 },
        ai1: { pos: [-11.5, 2.2, 24.5], look: [-19.5, 1.6, 27.8], fov: 62 },
        ai2: { pos: [-15.2, 1.85, 29.8], look: [-18.5, 1.5, 27.7], fov: 56 },
        ai3: { pos: [88.6, 1.75, -33.8], look: [92.6, 1.5, -33.8], fov: 58 },
        ai4: { pos: [-2.0, 3.8, 16.5], look: [-10.0, 2.6, -8.5], fov: 64 },
        npc_hook_yard: { pos: [-4.2, 2.5, 19.5], look: [-10.0, 3.3, -14.0], fov: 62 },
        npc_hook_corr: { pos: [-22.5, 2.05, -18.5], look: [12.0, 1.85, -19.1], fov: 62 },
        npc_bot_yard: { pos: [-28.4, 1.78, 14.5], look: [-32.0, 1.45, 10.5], fov: 52 },
        npc_bot_corr: { pos: [-2.2, 1.8, -18.2], look: [2.6, 1.48, -19.3], fov: 52 },
        npc_bot_class: { pos: [-30.8, 2.05, -28.3], look: [-34.6, 1.25, -23.6], fov: 56 },
        npc_chat: { pos: [-8.1, 1.68, 8.2], look: [-9.2, 1.46, 5.6], fov: 50 },
        npc_outro: { pos: [8.8, 4.3, 25.4], look: [-9.5, 3.6, -12.0], fov: 62 },
      };
      const cfg = shots[reelShot] ?? shots['1'];
      if (reelShot.startsWith('npc_')) {
        // Crisp sunny morning daylight, zero Zümra, zero pickups, zero live Firebase photo-bombs!
        this.env.setTimeOfDay(10 * 60 + 15);
        this.marketDuo.root.visible = false;
        this.worldPickups.root.visible = false;
        this.multiplayer.dispose();
        this.classroom6G.claimStudentByName('Zümra');

        const faceCam = (x: number, z: number, offset = 0) =>
          Math.atan2(-(cfg.pos[0] - x), -(cfg.pos[2] - z)) + offset;

        // Place anonymous showcase NPC bots facing TOWARD the camera so their expressive faces & props shine!
        const showcaseSpecs = [
          // Yard group (visible in npc_hook_yard & npc_bot_yard)
          { x: -31.7, y: 0, z: 10.9, yaw: faceCam(-31.7, 10.9, -0.15), wave: true, look: { skin: '#e5ba97', hair: '#1f1916', hairStyle: 'curly' as const, top: '#2563eb', topStyle: 'hoodie' as const, accent: '#93c5fd', bottom: '#1e293b', shoes: '#f8fafc', scale: 0.9, build: 'athletic' as const, expression: 'cheerful' as const, accessory: 'basketball' as const } },
          { x: -32.9, y: 0, z: 10.3, yaw: faceCam(-32.9, 10.3, 0.22), wave: false, look: { skin: '#ecd0b8', hair: '#4a2e1c', hairStyle: 'ponytail' as const, top: '#ec4899', topStyle: 'jacket' as const, shirt: '#ffffff', bottom: '#273142', shoes: '#f8fafc', scale: 0.87, build: 'slim' as const, expression: 'excited' as const, accessory: 'phone' as const } },
          { x: -30.5, y: 0, z: 11.4, yaw: faceCam(-30.5, 11.4, -0.28), wave: false, look: { skin: '#e2b490', hair: '#2a1d14', hairStyle: 'cap' as const, capColor: '#111827', top: '#10b981', topStyle: 'hoodie' as const, accent: '#fef08a', bottom: '#1f2937', shoes: '#ffffff', backpack: '#f97316', scale: 0.89, build: 'regular' as const, expression: 'cool' as const } },
          { x: -7.6, y: 0, z: 12.6, yaw: faceCam(-7.6, 12.6, 0.18), wave: true, look: { skin: '#e8c1a0', hair: '#3b2416', hairStyle: 'parted' as const, top: '#7c3aed', topStyle: 'hoodie' as const, accent: '#fde047', bottom: '#1e293b', shoes: '#ffffff', scale: 0.88, build: 'regular' as const, expression: 'cheerful' as const, accessory: 'book' as const } },
          // Corridor bots facing toward camera (visible in npc_hook_corr & npc_bot_corr)
          { x: 1.5, y: 0.6, z: -19.1, yaw: faceCam(1.5, -19.1, 0.15), wave: true, look: { skin: '#e6ba9c', hair: '#231915', hairStyle: 'parted' as const, top: '#0ea5e9', topStyle: 'jacket' as const, shirt: '#f8fafc', bottom: '#1e293b', shoes: '#ffffff', scale: 0.89, build: 'regular' as const, expression: 'cheerful' as const, accessory: 'book' as const } },
          { x: 2.7, y: 0.6, z: -19.5, yaw: faceCam(2.7, -19.5, -0.22), wave: false, look: { skin: '#ecc5a7', hair: '#523420', hairStyle: 'wavy_long' as const, top: '#f59e0b', topStyle: 'sweater' as const, shirt: '#ffffff', bottom: '#2b3445', shoes: '#f8fafc', scale: 0.86, build: 'slim' as const, expression: 'warm' as const, accessory: 'coffee' as const } },
          { x: -11.5, y: 0.6, z: -19.1, yaw: faceCam(-11.5, -19.1, -0.15), wave: false, look: { skin: '#e4b896', hair: '#1d1916', hairStyle: 'curly' as const, top: '#ef4444', topStyle: 'hoodie' as const, accent: '#ffffff', bottom: '#252f3f', shoes: '#f8fafc', scale: 0.88, build: 'athletic' as const, expression: 'cool' as const } },
          // Scene 3 AI chat anonymous target bot in sunny yard facing straight at camera & waving!
          ...(reelShot === 'npc_chat'
            ? [{ x: -9.2, y: 0, z: 5.7, yaw: faceCam(-9.2, 5.7, 0), wave: true, look: { skin: '#e6b998', hair: '#2b1e16', hairStyle: 'parted' as const, top: '#0284c7', topStyle: 'hoodie' as const, accent: '#38bdf8', bottom: '#1e293b', shoes: '#f8fafc', scale: 0.92, build: 'regular' as const, expression: 'cheerful' as const, accessory: 'book' as const } }]
            : []),
        ];
        for (const sp of showcaseSpecs) {
          const cm = new CharacterModel(sp.look);
          cm.root.position.set(sp.x, sp.y, sp.z);
          cm.root.rotation.y = sp.yaw;
          cm.update(0.16, 0, { wave: sp.wave });
          this.scene.add(cm.root);
        }
      }
      if (reelShot === '3') {
        this.marketDuo.poseEnesPromo();
      } else if (reelShot === '4' && this.authorities[0]) {
        const principal = this.authorities[0];
        principal.pos.set(-9.5, 0, -4.4);
        principal.model.root.position.set(-9.5, 0, -4.4);
        principal.model.root.rotation.y = Math.PI;
        principal.model.update(0.25, 5.2, {});
      }
      this.camera.fov = cfg.fov ?? 62;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(...cfg.pos);
      this.camera.lookAt(...cfg.look);
      this.player.pos.set(...cfg.pos);
      this.env.update(this.player.pos);
      this.classroom6G.update(0.016, this.player.pos);
      this.schoolFaculty.update(0.016, this.player.pos);
      const showBusInShot = reelShot === 'ai1' || reelShot === 'ai2';
      if (!reelShot.startsWith('npc_')) {
        this.campusBots.update(showBusInShot ? 3.0 : 0.016, this.player.pos, showBusInShot, false);
      }
      if (showBusInShot) {
        // Settle evening bus smoothly at curb for Ali Kerem shots
        for (let k = 0; k < 25; k++) this.campusBots.update(0.15, this.player.pos, true, false);
      }
      this.football.update(0.016, this.player.pos, new THREE.Vector3(), 0, false, this.world.collision);
      if (reelShot.startsWith('npc_')) {
        this.classroom8N.update(0.016, this.player.pos);
        this.streetLife.update(0.016, this.player.pos);
        // Hide ALL floating 3D nameplates & speech bubbles so no individual's name is highlighted!
        this.scene.traverse((obj) => {
          if ((obj as THREE.Sprite).isSprite) {
            obj.visible = false;
          }
        });
      }
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.render(this.scene, this.camera);
      const shotLoop = () => {
        this.rafId = requestAnimationFrame(shotLoop);
        const dt = Math.min(this.clock.getDelta(), 0.05);
        this.elapsed += dt;
        this.world.viewer.copy(this.camera.position);
        for (const up of this.world.updaters) up(this.elapsed, dt);
        if (reelShot.startsWith('npc_')) {
          this.scene.traverse((obj) => {
            if ((obj as THREE.Sprite).isSprite) obj.visible = false;
          });
        }
        this.renderer.render(this.scene, this.camera);
      };
      shotLoop();
      return;
    }

    this.startLoop();
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop(): void {
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.step(dt);
    };
    tick();
  }

  private currentZone(): Zone | null {
    const { x, y, z } = this.player.pos;
    for (const zone of this.world.zones) {
      if (
        x >= zone.minX &&
        x <= zone.maxX &&
        z >= zone.minZ &&
        z <= zone.maxZ &&
        (zone.minY === undefined || y >= zone.minY) &&
        (zone.maxY === undefined || y <= zone.maxY)
      ) {
        return zone;
      }
    }
    return null;
  }

  private nearestVehicle(): Vehicle | null {
    let best: Vehicle | null = null;
    let bestD = 3.4;
    for (const v of this.vehicles) {
      if (v.occupied) continue;
      const d = Math.hypot(v.pos.x - this.player.pos.x, v.pos.z - this.player.pos.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private triggerDetention(officer: AuthorityNPC): void {
    this.detentionLockTimer = 2.4;
    this.audio.whistle();
    this.heat.recordDetention();
    if (this.player.vehicle) {
      this.player.exitVehicle(this.world.collision);
    }
    const bark = officer.barks[Math.floor(Math.random() * officer.barks.length)];
    this.hud.showDetention(officer.name, bark);
    this.player.teleport(this.schoolSpots.detention, 0);
    for (const npc of this.authorities) npc.resetToPatrol();
    this.persistProgress();
  }

  private triggerPoliceArrest(): void {
    const stars = Math.max(1, this.heat.stars);
    const fine = stars >= 3 ? 100 : stars === 2 ? 50 : 25;
    this.detentionLockTimer = 2.6;
    this.audio.whistle();
    this.shops.addMoney(-fine); // clamped >= 0 and persisted immediately to localStorage + Firebase RTDB
    this.heat.clear();
    if (this.player.vehicle) {
      this.player.exitVehicle(this.world.collision);
    }
    this.emergency.resetAfterArrest();
    for (const npc of this.authorities) npc.resetToPatrol();
    this.player.teleport(new THREE.Vector3(-8, 0, 26.8), Math.PI);
    this.hud.showArrest(fine, this.shops.money);
    this.persistProgress();
  }

  private teleportToPreset(id: string): void {
    if (this.player.vehicle) {
      this.player.exitVehicle(this.world.collision);
    }
    const targets: Record<string, { pos: THREE.Vector3; yaw: number; label: string }> = {
      'school-front': { pos: new THREE.Vector3(-8, 0, 29.2), yaw: 0, label: 'Okul Önü' },
      'security-eylul': { pos: new THREE.Vector3(-4.0, 0, 25.2), yaw: -Math.PI * 0.35, label: 'Güvenlik Eylül (Ana Kapı)' },
      memorial: { pos: new THREE.Vector3(-6.0, 0, -33.6), yaw: 0, label: 'Serap Güner Anıtı (Arka Bahçe)' },
      manifest: { pos: new THREE.Vector3(-29.5, 0, 2.2), yaw: 0, label: 'Manifest Okul Sahnesi 🎤' },
      kirtasiye: { pos: new THREE.Vector3(89.0, 0, -21.8), yaw: -Math.PI / 2, label: 'Aktaş Kırtasiye (Abla Fatma)' },
      market: { pos: new THREE.Vector3(87.2, 0, 5.2), yaw: -Math.PI / 2, label: 'Kardeş Payı Market & Çiçek Reyonu' },
      'shops-parking': { pos: new THREE.Vector3(73, 0, -4), yaw: -Math.PI / 2, label: 'Dükkanlar / Otopark' },
      komagene: { pos: this.atakentSpots.commercial.komagene.entrance.clone(), yaw: -Math.PI / 2, label: 'Komagene Çiğ Köfte' },
      ataturk: { pos: new THREE.Vector3(-22.2, 0, -6.2), yaw: 0, label: 'Atatürk Köşesi' },
      'class-6g': { pos: new THREE.Vector3(5.5, 0.6, -21.6), yaw: 0, label: '6-G Sınıfı' },
      'class-8n': { pos: new THREE.Vector3(-34.0, 0.6, -21.8), yaw: 0, label: '8/N Sınıfı' },
      'teachers-room': { pos: new THREE.Vector3(10.4, 0.6, -22.2), yaw: 0, label: 'Öğretmenler Odası' },
      'mind-games': { pos: new THREE.Vector3(-25.6, 0.6, -22.2), yaw: -Math.PI / 4, label: 'Akıl Oyunları (Satranç)' },
      kantin: { pos: new THREE.Vector3(23.5, 0.6, -15.5), yaw: -Math.PI / 2, label: 'Okul Kantini' },
      mosque: { pos: this.atakentSpots.mosqueEntrance.clone(), yaw: Math.PI, label: 'Atakent Camii' },
      police: { pos: new THREE.Vector3(36.5, 0, 42.4), yaw: -Math.PI / 2, label: 'Polis Noktası (155)' },
      fire: { pos: new THREE.Vector3(66.5, 0, 46.8), yaw: Math.PI / 2, label: 'İtfaiye 112' },
      park: { pos: new THREE.Vector3(92, 0, 78), yaw: -Math.PI / 4, label: 'Atakent Parkı' },
    };
    const dest = targets[id];
    if (!dest) return;
    this.player.teleport(dest.pos, dest.yaw);
    // Sync camera immediately so the destination is visible right behind the Mod Menu
    this.camera.position.set(dest.pos.x, dest.pos.y + CONFIG.player.eye, dest.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(0, dest.yaw, 0);
    this.hud.showToast('Işınlanıldı', dest.label, 'gold', 2.2);
  }

  private syncScheduleVisuals(snap: ScheduleSnapshot): void {
    this.classroom6G.applySchedule(snap);
    this.classroom8N.applySchedule(this.schedule.dayIndex, this.schedule.minutesOfDay);
    this.communityStudents.applySchedule(this.schedule.dayIndex, this.schedule.minutesOfDay);
    this.schoolSpots.classrooms.syncSmartBoards(
      this.schedule.dayIndex,
      this.schedule.minutesOfDay,
      this.player?.currentFloor ?? 0,
    );
    if (snap.isLunchBreak) {
      this.schoolSpots.blackboard.draw(
        '6-G  •  🍽️ ÖĞLE ARASI',
        `${snap.dayName} ${snap.timeText} (12:10–13:00)`,
        [
          'Öğrenciler öğle arasında bahçe, koridor ve kantinde!',
          `5. Ders (13:00): ${snap.nextCourse.name}`,
          'Sınıf Öğretmeni: Mehrican Kırçiçek Karlıdağ',
        ],
      );
    } else if (snap.isRecess) {
      this.schoolSpots.blackboard.draw(
        '6-G  •  🔔 TENEFFÜS',
        `${snap.dayName} ${snap.timeText}`,
        [
          'Öğrenciler bahçe, koridor ve kantinde teneffüste!',
          `Sonraki Ders: ${snap.nextCourse.name}`,
          'Zil çalınca herkes sınıfına dönecek.',
        ],
      );
    } else if (snap.isPE) {
      this.schoolSpots.blackboard.draw(
        `6-G  •  🏃 ${snap.course.name}`,
        `${snap.teacher.name} (Bahçede / Sahada)`,
        [
          '6-G sınıfı Beden Eğitimi dersi için okul bahçesinde!',
          ...snap.course.boardLines.slice(0, 2),
        ] as [string, string, string],
      );
    } else {
      this.schoolSpots.blackboard.draw(
        `6-G  •  ${snap.course.name}`,
        snap.teacher.name,
        snap.course.boardLines,
      );
    }
  }

  private handleScheduleTick(tick: { bellRang: 'recess' | 'lesson' | null; changed: boolean }): void {
    if (!tick.changed) return;
    const snap = this.schedule.snapshot();
    this.syncScheduleVisuals(snap);
    if (tick.bellRang === 'recess') {
      this.audio.schoolBell();
      if (!snap.isSchoolHours) {
        this.hud.showToast(
          '🔔 Son Ders Zili Çaldı (15:30)!',
          'Dersler bitti · Öğrenciler bahçeye ve okul çıkışına dağılıyor!',
          'green',
          4.2,
        );
      } else if (snap.isLunchBreak) {
        this.hud.showToast(
          '🍽️ Öğle Arası Başladı (12:10–13:00)!',
          `Tüm sınıflar bahçe ve kantine çıkıyor · 13:00'te 5. ders: ${snap.nextCourse.name}`,
          'green',
          4.4,
        );
      } else {
        this.hud.showToast(
          '🔔 Teneffüs Zili Çaldı!',
          `Tüm sınıflar bahçe ve koridora çıkıyor · Sonraki: ${snap.nextCourse.name}`,
          'green',
          4.2,
        );
      }
    } else if (tick.bellRang === 'lesson') {
      this.audio.schoolBell();
      const peClasses = this.schoolSpots.classrooms.orderedList
        .map((r) => r.className)
        .filter((c) => getClassScheduleInfo(c, this.schedule.dayIndex, this.schedule.minutesOfDay)?.isPE);
      const peShown = peClasses.length > 5 ? `${peClasses.slice(0, 5).join(', ')} +${peClasses.length - 5}` : peClasses.join(', ');
      const peNote = peClasses.length > 0 ? ` · 🏃 Sahada (BED): ${peShown}` : '';
      this.hud.showToast(
        `🔔 ${snap.period}. Ders Başladı: ${snap.course.name}`,
        `6/G: ${snap.teacher.name}${peNote}`,
        'gold',
        4.4,
      );
    }
  }

  private applyLoadedSave(snap: PlayerSaveData): void {
    this.highScore = Math.max(this.highScore, snap.quests.highScore, snap.quests.score);
    this.heat.detentions = snap.quests.detentions;
    this.missions.restoreFromSave(snap.quests);
    this.schoolSpots.setMemorialFlowers(snap.quests.memorialFlowersPlaced);
    this.bagModal?.refreshIfOpen();
  }

  private persistProgress(): void {
    this.highScore = Math.max(this.highScore, this.missions.score);
    this.save.update((draft) => {
      this.missions.exportToSave(draft.quests);
      draft.quests.highScore = Math.max(draft.quests.highScore, this.highScore);
      draft.quests.detentions = this.heat.detentions;
    });
  }

  private syncEffectivePlayerSpeed(): void {
    const boost = this.itemSpeedBoostTimer > 0 ? 1.24 : 1;
    this.player.speedMultiplier = this.speedMultiplier * boost;
  }

  private isNearMemorial(p: THREE.Vector3): boolean {
    return (
      Math.abs(p.y) < 1.8 &&
      Math.hypot(p.x - this.schoolSpots.serapMemorial.x, p.z - this.schoolSpots.serapMemorial.z) <= 4.6
    );
  }

  private placeFlowerOnMemorial(): boolean {
    let nextFlowers = 1;
    this.save.update((draft) => {
      draft.quests.memorialFlowersPlaced = Math.min(24, (draft.quests.memorialFlowersPlaced || 0) + 1);
      draft.quests.memorialVisited = true;
      nextFlowers = draft.quests.memorialFlowersPlaced;
    });
    this.schoolSpots.setMemorialFlowers(nextFlowers);
    this.missions.notifyMemorialInteracted();
    return true;
  }

  private step(dt: number): void {
    this.elapsed += dt;

    // World animations (waving Turkish flag, corridor mirror culling)
    this.world.viewer.copy(this.camera.position);
    for (const up of this.world.updaters) up(this.elapsed, dt);

    const gameplayActive =
      this.input.locked || (this.freeCursorResume && this.startedOnce && !this.isAnyModalOpen() && !this.hud.isOverlayOpen());

    if (gameplayActive) {
      // Utility toggles ('M' opens top-down map; avoid triggering on Ctrl+Shift+M Mod Menu shortcut)
      const ctrlHeld = this.input.isDown('ControlLeft') || this.input.isDown('ControlRight');
      if (this.input.wasPressed('KeyM') && !ctrlHeld) {
        this.fullMap.setOpen(!this.fullMap.open);
      }
      if ((this.input.wasPressed('KeyB') || this.input.wasPressed('KeyI')) && !this.bagModal.open) {
        this.bagModal.setOpen(true);
      }
      if ((this.input.wasPressed('Enter') || this.input.wasPressed('KeyT')) && !this.chatUI.open) {
        this.chatUI.setOpen(true);
      }
      if (this.input.wasPressed('KeyV') && this.player.vehicle) {
        this.thirdPersonVehicle = !this.thirdPersonVehicle;
        this.player.setVehicleCameraMode(this.thirdPersonVehicle);
        this.hud.showToast(
          this.thirdPersonVehicle ? 'Kamera: 3. Şahıs (Takip)' : 'Kamera: 1. Şahıs (Kokpit)',
          '',
          'gold',
          1.4,
        );
      }
      if ((this.input.wasPressed('KeyG') || this.input.wasPressed('KeyX')) && this.player.vehicle?.kind === 'car') {
        this.player.vehicle.driftMode = !this.player.vehicle.driftMode;
        this.audio.interact();
        this.hud.showToast(
          this.player.vehicle.driftMode ? '🔥 Drift Modu AÇIK!' : 'Drift Modu KAPALI',
          this.player.vehicle.driftMode
            ? 'Gaza basıp dönerek yanla, kontrayla topla! (El freni: Space)'
            : 'Normal tutuş moduna dönüldü.',
          this.player.vehicle.driftMode ? 'gold' : 'green',
          2.4,
        );
      }
      if (this.input.wasPressed('KeyK')) {
        const scale = this.schedule.cycleTimeScale();
        this.hud.showToast('Zaman Hızı', `${scale}x`, 'gold', 1.5);
      }
      if (this.input.wasPressed('KeyH')) {
        if (this.player.vehicle) {
          this.audio.horn(this.player.vehicle.kind);
        } else {
          const w = this.weather.cycleWeather();
          this.hud.showToast(`Hava Durumu: ${w.icon} ${w.label}`, '', 'gold', 1.8);
        }
      }
      if (this.input.wasPressed('KeyR')) {
        if (this.missions.isCompletedAll && Math.hypot(this.player.pos.x - this.schoolSpots.footballCenter.x, this.player.pos.z - this.schoolSpots.footballCenter.z) > 25) {
          this.missions.restartCampaign();
          this.hud.showToast('Görevler Yeniden Başladı', "Güvenlik Eylül'e Selam Ver (1/16)", 'gold');
        } else {
          this.football.reset();
          this.audio.interact();
          this.hud.showToast('⚽ Futbol Topu', 'Top beton sahanın ortasına (santraya) alındı!', 'green', 2.2);
        }
      }
      // Left-click: press aimed 3D elevator button inside cabin (crosshair raycast!), or shoot the football!
      const aimedElevBtn = !this.player.vehicle
        ? this.schoolSpots.elevator.raycastAimedButton(this.camera, this.player.pos)
        : null;
      if (this.input.wasPressed('Mouse0')) {
        if (aimedElevBtn) {
          this.schoolSpots.elevator.selectFloor(aimedElevBtn.floor);
          this.audio.interact();
          this.hud.showToast(`🛗 Asansör → ${aimedElevBtn.floor}. Kat`, aimedElevBtn.label, 'green', 2.4);
        } else if (
          this.football.tryShootNear(
            this.player.pos,
            this.player.yaw,
            this.player.pitch,
            this.player.sprinting,
            !!this.player.vehicle,
          )
        ) {
          this.audio.ballKick(this.player.sprinting ? 1.25 : 0.95);
        }
      }

      if (this.detentionLockTimer > 0) {
        this.detentionLockTimer -= dt;
      } else {
        // Vehicle enter / exit — EVERY car & traffic car can be stolen & driven (triggers police siren chase!)
        const nearV = this.nearestVehicle();
        const nearTraffic = nearV ? null : this.streetLife.getNearestStealableTraffic(this.player.pos);
        if (this.input.wasPressed('KeyF')) {
          if (this.player.vehicle) {
            const exitedKind = this.player.vehicle.kind;
            this.player.exitVehicle(this.world.collision);
            this.audio.vehicleExit(exitedKind);
          } else if (nearV) {
            this.player.enterVehicle(nearV, this.thirdPersonVehicle);
            this.audio.vehicleEnter(nearV.kind);
            if (nearV.kind === 'car') {
              this.emergency.startCarTheftChase();
              this.heat.addHeat(2, `${nearV.name} Çalındı! Polis Peşinde!`);
              this.audio.policeSiren();
              this.hud.showToast(`🚨 ${nearV.name} Çalındı!`, 'Polis sirenleri çalıyor — yakalanmadan uzaklaş! · Korna: [H]', 'red', 3.4);
            } else {
              this.hud.showToast(nearV.name, 'Sürmek için WASD · Fren: Space · Korna: [H] · Kamera: [V]', 'green', 2.6);
            }
          } else if (nearTraffic) {
            const stolenSpec = this.streetLife.stealTrafficAt(nearTraffic.index);
            if (stolenSpec) {
              const stolenVehicle = new Vehicle(stolenSpec, this.scene);
              this.vehicles.push(stolenVehicle);
              this.player.enterVehicle(stolenVehicle, this.thirdPersonVehicle);
              this.audio.vehicleEnter(stolenVehicle.kind);
              this.emergency.startCarTheftChase();
              this.heat.addHeat(2, `${stolenVehicle.name} Çalındı! Polis Peşinde!`);
              this.audio.policeSiren();
              this.hud.showToast(`🚨 ${stolenVehicle.name} Çalındı!`, 'Polis sirenle peşine düştü! · Korna: [H]', 'red', 3.4);
            }
          } else {
            const lockedV = this.emergency.getOfficialVehicleNear(this.player.pos);
            if (lockedV) {
              this.audio.interact();
              this.hud.showToast(`🔒 ${lockedV.name}`, lockedV.reason, 'red', 3.2);
            }
          }
        }

        // Mission / shop / Memorial / Eylül / Zümra & Nisa / 6-G classmates / Faculty / Indoor Kantin interaction
        if (this.input.wasPressed('KeyE')) {
          const prevMissionId = this.missions.getActiveMissionId();
          const prevStep = this.missions.step;
          if (!this.player.vehicle && this.isNearMemorial(this.player.pos) && this.inventory.getCount('cicek') > 0) {
            const res = this.inventory.useItem('cicek');
            this.bagModal.refreshIfOpen();
            if (res.ok) {
              this.hud.showToast('💐 Serap Güner Anıtı', res.message, 'gold', 3.8);
            }
          } else {
            const picked = this.worldPickups.tryPickup(this.player.pos, !!this.player.vehicle);
            if (picked) {
              this.inventory.addItem(picked.itemId, 1);
              this.bagModal.refreshIfOpen();
              this.audio.pickup();
              this.hud.showToast(`🎒 Yerden Alındı: ${picked.label}`, 'Eşya kalıcı olarak çantana eklendi! ([B] / [I])', 'green', 3.0);
            } else {
            const handled = this.missions.tryInteract(this.player.pos, !!this.player.vehicle);
            if (handled) {
              this.audio.interact();
              // Trigger natural companion 3D speech bubbles & inventory state alongside mission step!
              this.classroom6G.tryInteract(this.player.pos, !!this.player.vehicle);
              this.marketDuo.tryInteract(this.player.pos, !!this.player.vehicle);
              if (prevMissionId === 'eylul') {
                this.hud.showToast(
                  '🛡️ Güvenlik Eylül',
                  '"Günaydın! Hasan Şükran Saruhan Ortaokulu’na hoş geldin, iyi dersler!"',
                  'green',
                  4.0,
                );
              } else if (prevMissionId === 'memorial') {
                this.hud.showToast(
                  '🕊️ Serap Güner Anıtı',
                  "Serap Güner'in anısına... Saygı ve rahmetle.",
                  'gold',
                  4.0,
                );
              } else if (prevMissionId === 'kantin') {
                this.player.stamina = CONFIG.player.staminaMax;
                this.kantinMenu.setOpen(true);
              } else if (prevMissionId === 'kirtasiye') {
                this.shops.ownStationery(this.atakentSpots.commercial.stationery[0].id);
              } else if (prevMissionId === 'noodle' && prevStep === 1 && this.shops.noodleState === 'none') {
                this.shops.noodleState = 'raw';
                this.shops.boilProgress = 0;
              } else if (prevMissionId === 'noodle' && prevStep === 2) {
                if (this.shops.noodleState === 'none') this.shops.noodleState = 'raw';
                this.shops.tryInteract(this.player.pos, !!this.player.vehicle);
              }
            } else if (!this.shops.tryInteract(this.player.pos, !!this.player.vehicle)) {
              if (!this.player.vehicle && this.isNearMemorial(this.player.pos)) {
                this.audio.interact();
                this.missions.notifyMemorialInteracted();
                this.hud.showToast(
                  '🕊️ Serap Güner Anıtı',
                  "Serap Güner'in anısına... Saygı ve rahmetle. (Kardeş Payı Market’ten 💐 çiçek alıp bırakabilirsin)",
                  'gold',
                  4.2,
                );
              } else if (
                !this.player.vehicle &&
                !this.schoolSpots.classrooms.radiator8I.fixed &&
                this.player.currentFloor === 3 &&
                Math.hypot(
                  this.player.pos.x - this.schoolSpots.classrooms.radiator8I.pos.x,
                  this.player.pos.z - this.schoolSpots.classrooms.radiator8I.pos.z,
                ) <= 2.9
              ) {
                this.schoolSpots.classrooms.radiator8I.setFixed(true);
                this.audio.missionComplete();
                this.missions.score += 300;
                this.shops.addMoney(75);
                this.persistProgress();
                this.hud.showToast(
                  '🔧 8/I Petek Görevi Tamamlandı!',
                  'Mehmet Efe Coşkun: "Kanka hayatımı kurtardın, müdür görmeden peteği tamir ettik!" (+300 Puan, +₺75)',
                  'green',
                  5.2,
                );
              } else if (!this.player.vehicle && this.emergency.isNearParamedic(this.player.pos)) {
                this.audio.pickup();
                this.player.stamina = CONFIG.player.staminaMax;
                this.hud.showToast(
                  '🚑 112 Paramedik Selin',
                  '"112 Acil Sağlık kontrolü tamam! Enerjin %100 yenilendi, okulda dikkatli olun gençler!"',
                  'green',
                  4.5,
                );
              } else if (!this.player.vehicle && aimedElevBtn) {
                this.schoolSpots.elevator.selectFloor(aimedElevBtn.floor);
                this.audio.interact();
                this.hud.showToast(`🛗 Asansör → ${aimedElevBtn.floor}. Kat`, aimedElevBtn.label, 'green', 2.4);
              } else if (!this.player.vehicle && this.isNearElevator(this.player.pos)) {
                this.audio.interact();
                this.schoolSpots.elevator.callToFloor(this.player.currentFloor);
                this.hud.showToast(
                  '🛗 Asansör Çağrıldı',
                  'İçeri girip sağ duvardaki 0–3 tuşlarına imleçle bakıp Sol Tıkla!',
                  'green',
                  3.2,
                );
              } else if (
                !this.player.vehicle &&
                Math.hypot(
                  this.player.pos.x - this.schoolSpots.chessTable.x,
                  this.player.pos.z - this.schoolSpots.chessTable.z,
                ) <= 2.6
              ) {
                this.audio.interact();
                this.chessModal.setOpen(true);
              } else if (
                !this.player.vehicle &&
                Math.hypot(
                  this.player.pos.x - this.schoolSpots.desk6G.x,
                  this.player.pos.z - this.schoolSpots.desk6G.z,
                ) <= 1.85 &&
                Math.abs(this.player.pos.y - this.schoolSpots.desk6G.y) < 1.2
              ) {
                this.audio.interact();
                if (this.player.sitting) {
                  this.player.standUp();
                  this.hud.showToast('Sıradan Kalktın', '', 'gold', 1.6);
                } else {
                  this.player.sitAt(this.schoolSpots.desk6G, 0);
                  this.hud.showToast(
                    `${this.multiplayer.getPlayerName()} • 6-G`,
                    'Kendi sırana oturdun! Kalkmak için [E] veya WASD.',
                    'green',
                    2.8,
                  );
                }
              } else {
                const nearestChat = this.findNearestChatTarget(this.player.pos, 3.6);
                if (!this.player.vehicle && nearestChat) {
                  this.audio.interact();
                  if (nearestChat.profile.id === 'eylul') {
                    this.missions.notifyEylulGreeted();
                  }
                  this.npcChatModal.openFor(nearestChat, this.currentNpcTimePhase());
                } else {
                  const ballAction = this.football.tryInteract(
                    this.player.pos,
                    this.player.yaw,
                    this.player.pitch,
                    this.player.sprinting,
                    !!this.player.vehicle,
                  );
                  if (ballAction === 'kick') {
                    this.audio.ballKick(this.player.sprinting ? 1.25 : 0.95);
                  } else if (ballAction === 'reset') {
                    this.audio.interact();
                    this.hud.showToast('⚽ Futbol Topu', 'Top santraya çağrıldı!', 'green', 2.2);
                  } else {
                    const petCat = this.streetCats.tryPet(this.player.pos, !!this.player.vehicle);
                    if (petCat) {
                      this.audio.meow();
                      this.hud.showToast(`🐱 ${petCat.name}`, '"Mırrrr... Miyav!" (Kedi çok sevindi!)', 'green', 2.8);
                    } else {
                      const emergReply = this.emergency.tryInteract(this.player.pos, !!this.player.vehicle, this.weather.kind);
                      if (emergReply) {
                        this.audio.interact();
                        this.hud.showToast(emergReply.speaker, `"${emergReply.line}"`, 'green', 4.6);
                      } else {
                        const lockedV = this.emergency.getOfficialVehicleNear(this.player.pos);
                        if (lockedV && !this.player.vehicle) {
                          this.audio.interact();
                          this.hud.showToast(`🔒 ${lockedV.name}`, lockedV.reason, 'red', 3.2);
                        }
                      }
                    }
                  }
                }
              }
            }
            }
          }
        }
        if (this.input.wasPressed('KeyQ')) {
          if (this.shops.noodleState === 'hot') {
            this.shops.consumeHotNoodle();
          } else if (this.inventory.getCount('market_noodle') > 0) {
            const res = this.inventory.useItem('market_noodle');
            this.bagModal.refreshIfOpen();
            if (res.ok) this.hud.showToast('🍜 Sıcak Noodle', res.message, 'green', 2.8);
          }
        }

        // Tick temporary item speed boost
        if (this.itemSpeedBoostTimer > 0) {
          this.itemSpeedBoostTimer = Math.max(0, this.itemSpeedBoostTimer - dt);
          if (this.itemSpeedBoostTimer <= 0) {
            this.syncEffectivePlayerSpeed();
          }
        }

        // Update vehicles + full vehicle-to-vehicle & traffic collision physics
        const vehCull = CONFIG.graphics.isMobile ? 75 : 120;
        for (const v of this.vehicles) {
          const dist = Math.hypot(v.pos.x - this.player.pos.x, v.pos.z - this.player.pos.z);
          v.root.visible = v.occupied || dist < vehCull;
          v.update(dt, v.occupied ? this.input : null, this.world.collision, v.occupied ? this.speedMultiplier : 1);
        }
        const driven = this.player.vehicle;
        if (driven) {
          for (const other of this.vehicles) {
            if (other === driven) continue;
            const otherR = other.kind === 'car' ? 1.55 : other.kind === 'scooter' ? 0.85 : 0.55;
            driven.collideWithCircle(other.pos.x, other.pos.z, otherR, (dx, dz) => {
              other.pos.x += dx;
              other.pos.z += dz;
              other.root.position.copy(other.pos);
            });
          }
          this.streetLife.forEachTraffic((tx, tz, tr) => {
            driven.collideWithCircle(tx, tz, tr);
          });
          const polPos = this.emergency.policeCarPosition;
          driven.collideWithCircle(polPos.x, polPos.z, 1.6);
        }

        // Update player & surface-aware footsteps
        const stepSound = this.player.update(
          dt,
          this.input,
          this.world.collision,
          this.world.hideSpots,
          this.camera,
          this.thirdPersonVehicle,
        );

        // Update real walk-in 3D elevator cabin, sliding doors & smooth vertical player ride AFTER player gravity!
        const prevElevState = this.schoolSpots.elevator.state;
        this.schoolSpots.elevator.update(dt, this.player.pos, !!this.player.vehicle, (passFloor) => {
          this.player.currentFloor = passFloor;
          this.schoolSpots.classrooms.setVisibleFloor(passFloor);
          this.schoolSpots.classrooms.syncSmartBoards(this.schedule.dayIndex, this.schedule.minutesOfDay, passFloor);
        });
        if (!this.player.vehicle && this.schoolSpots.elevator.isInsideCabin(this.player.pos)) {
          this.player.vel.y = 0;
          this.player.grounded = true;
          this.player.groundY = this.schoolSpots.elevator.cabinY;
          this.camera.position.y = this.player.pos.y + (this.player.crouching ? CONFIG.player.crouchEye : CONFIG.player.eye);
        }
        if (prevElevState === 'moving' && this.schoolSpots.elevator.state === 'opening') {
          const arrF = this.schoolSpots.elevator.currentFloor;
          this.player.currentFloor = arrF;
          this.schoolSpots.classrooms.setVisibleFloor(arrF);
          this.schoolSpots.classrooms.syncSmartBoards(this.schedule.dayIndex, this.schedule.minutesOfDay, arrF);
          this.audio.elevatorDing();
          this.hud.showToast(`🛗 ${arrF}. Kata Gelindi`, 'Kapılar açılıyor, koridora çıkabilirsin!', 'green', 2.4);
        }
        if (stepSound) {
          this.audio.footstep(this.player.sprinting, surfaceAt(this.player.pos.x, this.player.pos.z).kind);
        }

        // Engine, tyre skid, crash impact audio & camera shake feedback
        const activeV = this.player.vehicle;
        if (activeV) {
          this.audio.setEngine({
            kind: activeV.kind,
            speed: activeV.speed,
            maxSpeed: activeV.maxSpeed * this.speedMultiplier,
            throttle: activeV.throttle,
          });
          const brakeSkid = activeV.braking && Math.abs(activeV.speed) > 4 ? Math.min(1, Math.abs(activeV.speed) / 14) : 0;
          const slipSkid = activeV.slip > 0.16 && Math.abs(activeV.speed) > 3.5 ? activeV.slip : 0;
          this.audio.setSkid(Math.max(brakeSkid * 0.75, slipSkid));
          if (activeV.impact > 1.8) {
            this.audio.crash(activeV.impact);
            this.player.addShake(Math.min(0.85, activeV.impact / 11));
          } else if (activeV.braking && Math.abs(activeV.speed) > 8) {
            this.player.addShake(0.06 * dt * 10);
          }
          // One-time Enes Batur tree/car crash reference on first crash!
          if (!this.enesCrashTriggered && (activeV.hitTree || activeV.hitCar) && activeV.impact > 1.4) {
            this.enesCrashTriggered = true;
            this.audio.crash(Math.max(activeV.impact, 8));
            this.audio.alert();
            this.hud.triggerPhotoMemory(
              '🌳 Enes Batur Referansı!',
              'Aman dikkat! Enes Batur’un ağaca çarpma anısını yeniden canlandırdın! 😂',
            );
            this.hud.showToast(
              '💥 Enes Batur Anısı Canlandı!',
              activeV.hitTree
                ? 'İlk kez ağaca çarptın — Enes Batur’un efsane ağaca çarpma anı gibi oldu! 😂'
                : 'İlk kez arabaya çarptın — aman dikkat, Enes Batur gibi ağaca da girme! 😂',
              'gold',
              5.2,
            );
          }
        } else {
          this.audio.setEngine(null);
          this.audio.setSkid(0);
        }

        // Shared deterministic 24-hour clock (1 day = 20 real minutes) & daylight cycle via Firebase worldState
        const sharedClock = this.worldState.getClock();
        this.handleScheduleTick(this.schedule.syncExternal(sharedClock.dayIndex, sharedClock.minutesOfDay));
        if (Math.abs(sharedClock.minutesOfDay - this.lastEnvMinute) >= 0.35) {
          this.lastEnvMinute = sharedClock.minutesOfDay;
          this.env.setTimeOfDay(sharedClock.minutesOfDay);
        }

        // Zone & infractions
        const zone = this.currentZone();
        const inSchool = !!zone?.school;
        const restricted = !!zone?.restricted;
        const vehicleInSchool = inSchool && !!this.player.vehicle;
        const infiltrating = restricted || vehicleInSchool;

        if (restricted) {
          if (this.heat.addHeat(3, `${zone!.label} — Yasak Bölge!`)) {
            this.audio.alert();
            this.hud.showToast('Yasak Bölge!', `${zone!.label} içine izinsiz girdin!`, 'red');
          }
        } else if (vehicleInSchool) {
          if (this.heat.addHeat(2, 'Okul Bahçesinde Araç!')) {
            this.audio.alert();
            this.hud.showToast('Dikkat!', 'Okul bahçesine araçla girmek yasak!', 'red');
          }
        }

        // Update patrolling authority NPCs
        let anySpotted = false;
        let chasers = 0;
        let caughtBy: AuthorityNPC | null = null;

        const syncedPrincipal = this.worldState.getSyncedPrincipal();
        const npcCull = CONFIG.graphics.isMobile ? 60 : 100;
        const npcDetail = CONFIG.graphics.isMobile ? 12 : 17;
        for (let aIdx = 0; aIdx < this.authorities.length; aIdx++) {
          const npc = this.authorities[aIdx];
          const aDist = Math.hypot(npc.pos.x - this.player.pos.x, npc.pos.z - this.player.pos.z);
          npc.model.root.visible = aDist < npcCull;
          npc.model.setDetailVisible(aDist < npcDetail);
          if (aIdx === 0 && syncedPrincipal) {
            // Non-host clients smoothly follow the host's Principal pose so everyone sees the same Principal!
            npc.pos.x += (syncedPrincipal.x - npc.pos.x) * Math.min(1, dt * 8);
            npc.pos.y += (syncedPrincipal.y - npc.pos.y) * Math.min(1, dt * 8);
            npc.pos.z += (syncedPrincipal.z - npc.pos.z) * Math.min(1, dt * 8);
            npc.model.root.position.copy(npc.pos);
            npc.model.root.rotation.y = syncedPrincipal.yaw;
            if (aDist < 45) npc.model.update(dt, syncedPrincipal.state === 'chase' ? 4.8 : 2.1, {});
            continue;
          }
          const res = npc.update(
            dt,
            {
              pos: this.player.pos,
              crouching: this.player.crouching,
              sprinting: this.player.sprinting,
              hidden: this.player.hidden,
              inVehicle: !!this.player.vehicle,
              infiltrating,
              inSchool,
              heat: this.heat.stars,
            },
            this.world.collision,
          );
          if (res.spotted) anySpotted = true;
          if (npc.state === 'chase') chasers += 1;
          if (res.startedChase) {
            const bark = npc.barks[Math.floor(Math.random() * npc.barks.length)];
            this.audio.alert();
            this.hud.showToast(npc.name, `"${bark}"`, 'red', 2.8);
            this.heat.addHeat(Math.max(1, chasers), `${npc.name} peşinde!`);
          }
          if (res.caught) caughtBy = npc;
        }
        if (this.authorities[0]) {
          const pNpc = this.authorities[0];
          this.worldState.updateHost(dt, {
            x: pNpc.pos.x,
            y: pNpc.pos.y,
            z: pNpc.pos.z,
            yaw: pNpc.model.root.rotation.y,
            state: pNpc.state,
          });
        }

        if (chasers >= 2 && this.heat.stars < 3) {
          this.heat.addHeat(3, 'Disiplin Alarmı!');
        }
        if (anySpotted) this.heat.refreshSight();
        this.heat.update(dt, anySpotted, this.player.hidden);

        if (caughtBy) {
          this.triggerDetention(caughtBy);
        }

        // Friendly NPCs: smart distance culling + micro-detail LOD for rock-solid FPS
        for (const f of this.friendlies) {
          const d = Math.hypot(f.pos.x - this.player.pos.x, f.pos.z - this.player.pos.z);
          f.model.root.visible = d < npcCull;
          f.model.setDetailVisible(d < npcDetail);
          if (d < 30) f.update(dt, this.player.pos);
        }
        this.marketDuo.update(dt, this.player.pos);
        const concertActive = sharedClock.manifestPhase !== 'idle';
        const concertLive = sharedClock.manifestPhase === 'live';
        const stepIndoors =
          !!zone &&
          (!!zone.indoors ||
            ['corridor', '6g', '8n', '7f', '8a', 'office', 'teachers', 'mind_games', 'kantin', 'kirtasiye', 'kardesler', 'komagene', 'pidekebab', 'camii', 'apt_lobby'].includes(
              zone.id,
            ));
        this.classroom6G.setConcertGatherTarget(concertActive ? this.manifestGroup.center : null, concertLive);
        this.campusBots.setConcertGatherTarget(concertActive ? this.manifestGroup.center : null, concertLive);
        this.classroom6G.setEnesEventTarget(
          !concertActive && sharedClock.enesEventActive ? this.enesGatherPos : null,
        );
        this.classroom6G.update(dt, this.player.pos);
        this.classroom8N.update(dt, this.player.pos);
        this.communityStudents.update(dt, this.player.pos);
        this.schoolFaculty.update(dt, this.player.pos);
        this.manifestGroup.update(
          dt,
          this.player.pos,
          sharedClock.manifestPhase,
          sharedClock.manifestElapsedSec,
          stepIndoors,
        );
        this.worldPickups.update(dt, this.elapsed, this.player.pos);
        this.campusBots.update(dt, this.player.pos, sharedClock.eveningBusActive, sharedClock.enesEventActive);
        this.football.update(
          dt,
          this.player.pos,
          this.player.vel,
          this.player.yaw,
          !!this.player.vehicle,
          this.world.collision,
          {
            onBounce: (spd) => this.audio.ballBounce(spd),
            onGoal: (side) => {
              this.audio.missionComplete();
              this.hud.showToast('⚽ GOOOOL!', `${side} ağlarla buluştu! Topu santraya almak için [R]`, 'green', 3.6);
            },
          },
        );
        this.streetCats.update(dt, this.player.pos, () => this.audio.meow());
        this.streetLife.update(dt, this.player.pos);
        // Non-lethal gentle body separation from human NPCs (never kills, knocks out, or darkens screen!)
        if (!this.player.vehicle) {
          for (const f of this.friendlies) {
            if (Math.abs(this.player.pos.y - f.pos.y) > 1.2) continue;
            const dx = this.player.pos.x - f.pos.x;
            const dz = this.player.pos.z - f.pos.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.001 && d < 0.68) {
              const push = 0.68 - d;
              this.player.pos.x += (dx / d) * push;
              this.player.pos.z += (dz / d) * push;
            }
          }
          this.campusBots.separatePlayerFromBots(this.player.pos);
          this.classroom8N.separatePlayer(this.player.pos);
          this.communityStudents.separatePlayer(this.player.pos);
          this.schoolFaculty.separatePlayer(this.player.pos);
          this.streetLife.separatePlayerFromPedestrians(this.player.pos);
        }

        // Only MOVING vehicles on the road can knock down the player on foot (never human NPCs!)
        if (this.trafficHitCooldown > 0) this.trafficHitCooldown -= dt;
        if (!this.player.vehicle && this.trafficHitCooldown <= 0) {
          const hitByVehicle = this.streetLife.checkMovingTrafficHitPlayer(this.player.pos);
          if (hitByVehicle) {
            this.trafficHitCooldown = 3.0;
            this.audio.crash(8);
            this.player.addShake(0.75);
            const safeZ = this.player.pos.z < 35 ? 27.6 : 42.2;
            this.player.teleport(new THREE.Vector3(this.player.pos.x, 0, safeZ));
            this.hud.showToast(
              `💥 ${hitByVehicle} Çarptı!`,
              'Yola çıkarken hareketli araçlara dikkat et — kaldırıma alındın!',
              'red',
              3.4,
            );
          }
        }

        // Check VEHICLE collision with street pedestrians -> ragdoll launch + Turkish shout + police intervention!
        if (this.player.vehicle) {
          const pvx = -Math.sin(this.player.vehicle.heading) * this.player.vehicle.speed;
          const pvz = -Math.cos(this.player.vehicle.heading) * this.player.vehicle.speed;
          const pedHit = this.streetLife.checkPedestrianHit(this.player.pos, pvx, pvz, true);
          if (pedHit) {
            this.audio.crash(6);
            this.hud.showToast(`${pedHit.name}: "${pedHit.shout}"`, 'Yayaya çarptın! Dikkatli ol!', 'red', 3.4);
            const polDist = Math.min(
              Math.hypot(this.player.pos.x - this.emergency.spots.policeOfficer.x, this.player.pos.z - this.emergency.spots.policeOfficer.z),
              Math.hypot(this.player.pos.x - this.emergency.policeCarPosition.x, this.player.pos.z - this.emergency.policeCarPosition.z),
            );
            if (polDist < 110) {
              this.emergency.startCarTheftChase();
              this.heat.addHeat(2, 'Yayaya Çarptın! Polis Peşinde!');
              this.audio.policeSiren();
              this.hud.showToast('🚨 Polis Müdahalesi!', 'Polis yayaya çarptığını gördü, sirenle peşine düştü!', 'red', 3.6);
            }
          }
        }
        const emergRes = this.emergency.update(dt, this.player.pos, this.heat.stars, () => this.audio.policeSiren());
        if (emergRes.busted) {
          this.triggerPoliceArrest();
        } else if (emergRes.escaped) {
          this.heat.clear();
          this.hud.showToast('😎 Gözden Kayboldun!', 'Polis takibinden kurtuldun — durum tekrar SAKİN.', 'green', 3.4);
        }
        this.missions.update(this.elapsed, this.player.pos, dt);
        if (this.shops.update(dt, this.elapsed)) {
          this.audio.boilBubble();
        }
        this.audio.setPour(this.shops.noodleState === 'boiling');
      }

      this.input.endFrame();
    }

    // Auto-close Gemini NPC chat window immediately if player walks away (> 4.6 units) — zero API calls!
    if (this.npcChatModal.open && this.npcChatModal.activeTarget) {
      const targetPos = this.npcChatModal.activeTarget.getPosition();
      const distAway = Math.hypot(this.player.pos.x - targetPos.x, this.player.pos.z - targetPos.z);
      if (distAway > 4.6 || Math.abs(this.player.pos.y - targetPos.y) > 2.2) {
        this.npcChatModal.close();
      }
    }

    // Always sync & interpolate multiplayer players (even while typing in chat or paused)
    this.multiplayer.update(dt, this.player.pos, this.player.yaw, this.player.vel, this.player.crouching);

    // Update shadow frustum, dynamic weather (hides rain while indoors) & HUD
    this.env.update(this.player.pos);
    const zone = this.currentZone();
    const indoors =
      !!zone &&
      (!!zone.indoors ||
        ['corridor', '6g', '8n', '7f', '8a', 'office', 'teachers', 'mind_games', 'kantin', 'kirtasiye', 'kardesler', 'komagene', 'pidekebab', 'camii', 'apt_lobby'].includes(
          zone.id,
        ));
    this.weather.update(dt, this.player.pos, indoors);
    const zoneLabel = zone
      ? zone.label
      : this.player.pos.x > 58 && this.player.pos.z > 40
        ? 'Atakent Parkı'
        : this.player.pos.x < -60 && this.player.pos.z > 40
          ? 'Atakent Camii Civarı'
          : 'Atakent Mahallesi • Etimesgut';

    const nearV = this.player.vehicle ? null : this.nearestVehicle();
    const nearTraffic = this.player.vehicle || nearV ? null : this.streetLife.getNearestStealableTraffic(this.player.pos);
    const lockedV =
      this.player.vehicle || nearV || nearTraffic
        ? null
        : this.emergency.getOfficialVehicleNear(this.player.pos);
    const nearMemorial = !this.player.vehicle && this.isNearMemorial(this.player.pos);
    const memorialFlowerPrompt =
      nearMemorial && this.inventory.getCount('cicek') > 0
        ? '💐 Serap Güner Anıtı’na Çiçek Bırak'
        : null;
    const memorialVisitPrompt =
      nearMemorial && !memorialFlowerPrompt
        ? '🕊️ Serap Güner Anıtı’nı saygıyla an'
        : null;
    const pickupPrompt = this.worldPickups.getPrompt(this.player.pos, !!this.player.vehicle);
    const missionPrompt = this.missions.getInteractionPrompt(this.player.pos);
    const shopPrompt = missionPrompt ? null : this.shops.getPrompt(this.player.pos, !!this.player.vehicle);
    const ownSeatPrompt =
      !this.player.vehicle &&
      Math.hypot(
        this.player.pos.x - this.schoolSpots.desk6G.x,
        this.player.pos.z - this.schoolSpots.desk6G.z,
      ) <= 1.85 &&
      Math.abs(this.player.pos.y - this.schoolSpots.desk6G.y) < 1.2
        ? this.player.sitting
          ? 'Sıradan Kalk'
          : `${this.multiplayer.getPlayerName()} — Kendi Sırana Otur`
        : null;
    const nearestChatNpc = !this.player.vehicle ? this.findNearestChatTarget(this.player.pos, 3.6) : null;
    const radiatorPrompt =
      !this.player.vehicle &&
      !this.schoolSpots.classrooms.radiator8I.fixed &&
      this.player.currentFloor === 3 &&
      Math.hypot(
        this.player.pos.x - this.schoolSpots.classrooms.radiator8I.pos.x,
        this.player.pos.z - this.schoolSpots.classrooms.radiator8I.pos.z,
      ) <= 2.9
        ? '🔧 8/I Patlak Peteği Tamir Et (Mehmet Efe Görevi)'
        : null;
    const paramedicPrompt =
      !this.player.vehicle && this.emergency.isNearParamedic(this.player.pos)
        ? '🚑 112 Paramedik Selin ile Konuş (+Enerji)'
        : null;
    const hudAimedElevBtn = !this.player.vehicle
      ? this.schoolSpots.elevator.raycastAimedButton(this.camera, this.player.pos)
      : null;
    const elevatorPrompt = !this.player.vehicle
      ? hudAimedElevBtn
        ? `🛗 ${hudAimedElevBtn.label} — Sol Tıkla veya [E]`
        : this.schoolSpots.elevator.isInsideCabin(this.player.pos)
          ? '🛗 Sağ duvardaki 0–3 kat tuşlarına imleçle bakıp Sol Tıkla!'
          : this.isNearElevator(this.player.pos)
            ? '🛗 Asansörü Çağır / Kapıyı Aç'
            : null
      : null;
    const chessPrompt = !this.player.vehicle &&
      Math.hypot(this.player.pos.x - this.schoolSpots.chessTable.x, this.player.pos.z - this.schoolSpots.chessTable.z) <= 2.6
      ? 'Satranç Oyna (Akıl Oyunları Sınıfı)'
      : null;
    const npcChatPrompt = nearestChatNpc ? `${nearestChatNpc.profile.name} ile konuş` : null;
    const ballPrompt = this.football.getPrompt(this.player.pos, !!this.player.vehicle);
    const catPrompt = this.streetCats.getPrompt(this.player.pos, !!this.player.vehicle);
    const emergPrompt = this.emergency.getPrompt(this.player.pos, !!this.player.vehicle);
    const shopState = this.shops.hudState();
    const interactPrompt =
      radiatorPrompt ??
      paramedicPrompt ??
      memorialFlowerPrompt ??
      pickupPrompt ??
      missionPrompt ??
      shopPrompt ??
      memorialVisitPrompt ??
      elevatorPrompt ??
      chessPrompt ??
      ownSeatPrompt ??
      npcChatPrompt ??
      ballPrompt ??
      catPrompt ??
      emergPrompt;
    const consumePrompt =
      shopState.noodleState === 'hot' || this.inventory.getCount('market_noodle') > 0
        ? 'Sıcak Noodle İç (+Enerji)'
        : null;
    this.touchControls.update({
      active:
        this.input.locked &&
        !this.isAnyModalOpen(),
      inVehicle: !!this.player.vehicle,
      isCar: this.player.vehicle?.kind === 'car',
      driftMode: !!this.player.vehicle?.driftMode,
      hasInteract: !!interactPrompt,
      hasVehicle: !!nearV || !!nearTraffic,
      hasConsume: !!consumePrompt,
      crouching: this.player.crouching,
      sprinting: this.player.sprinting,
    });
    const missionHud = this.missions.hudState();
    const remotePlayers = this.multiplayer.getRemotePlayers();
    this.fullMap.render({
      playerPos: this.player.pos,
      playerYaw: this.player.yaw,
      vehicles: this.vehicles,
      remotePlayers,
      missionTarget: missionHud.targetPos,
      missionColor: missionHud.targetColor,
    });
    const hudClock = this.worldState.getClock();
    this.hud.update(dt, {
      playerPos: this.player.pos,
      playerYaw: this.player.yaw,
      staminaRatio: this.player.stamina / CONFIG.player.staminaMax,
      hidden: this.player.hidden,
      zoneLabel,
      vehicle: this.player.vehicle,
      thirdPerson: this.thirdPersonVehicle,
      heat: this.heat.snapshot(),
      mission: missionHud,
      shop: shopState,
      schedule: this.schedule.snapshot(),
      weather: this.weather.snapshot(),
      interactPrompt,
      consumePrompt,
      bagCount: this.inventory.getTotalCount(),
      speedBoostLeft: this.itemSpeedBoostTimer,
      memorialTributeVisible: nearMemorial,
      manifestPhase: hudClock.manifestPhase,
      manifestCountdownSec: hudClock.manifestCountdownSec,
      manifestIndoors: indoors,
      vehiclePrompt: this.player.vehicle
        ? `${this.player.vehicle.name} aracından in`
        : nearV
          ? `${nearV.name} sür`
          : nearTraffic
            ? `${nearTraffic.name} çal / sür`
            : lockedV
              ? `🔒 ${lockedV.name} (Binilemez)`
              : null,
      npcs: this.authorities,
      vehicles: this.vehicles,
      remotePlayers,
      time: this.elapsed,
    });

    // Throttle desktop shadow map refresh to every 3rd frame (3x lower shadow CPU/GPU overhead)
    if (this.renderer.shadowMap.enabled) {
      this.shadowFrameTick = (this.shadowFrameTick + 1) % 3;
      if (this.shadowFrameTick === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Unified proximity search across EVERY NPC on the map (classmates, teachers, bots, shopkeepers, principal, pedestrians). */
  private findNearestChatTarget(playerPos: THREE.Vector3, maxDist = 3.6): ActiveNpcChatTarget | null {
    let bestDist = maxDist;
    let best: ActiveNpcChatTarget | null = null;

    const consider = (
      dist: number,
      id: string,
      name: string,
      color: string,
      getPosition: () => THREE.Vector3,
      actionLabel?: string,
      onAction?: () => void,
      scheduleSpec?: { kind: 'student'; className: string } | { kind: 'teacher'; teacherName: string },
    ) => {
      if (dist <= bestDist) {
        bestDist = dist;
        const getLiveContext = scheduleSpec
          ? () =>
              scheduleSpec.kind === 'student'
                ? describeStudentScheduleForAi(scheduleSpec.className, this.schedule.dayIndex, this.schedule.minutesOfDay)
                : describeTeacherScheduleForAi(scheduleSpec.teacherName, this.schedule.dayIndex, this.schedule.minutesOfDay)
          : undefined;
        const getLiveGreeting = scheduleSpec
          ? () => {
              if (scheduleSpec.kind === 'student') {
                const st = getClassScheduleInfo(scheduleSpec.className, this.schedule.dayIndex, this.schedule.minutesOfDay);
                if (!st) return null;
                const shortName = name.replace(/\s*\(.*?\)\s*$/, '').trim();
                if (!st.isSchoolHours) {
                  return `Selam! Ben ${st.className}’den ${shortName}. Sınıf öğretmenimiz ${st.homeroomTeacher}; dersler bitti, sonraki ilk dersimiz ${st.nextSlot.subject}!`;
                }
                if (st.isLunchBreak) {
                  return `Selam! Ben ${st.className}’den ${shortName}. Öğle arasındayız (12:10–13:00), 13:00’te ${st.nextSlot.subject} (${st.nextSlot.teacher}) dersimiz var!`;
                }
                if (st.isRecess) {
                  return `Selam! Ben ${st.className}’den ${shortName}. Teneffüsteyiz, bir sonraki dersimiz ${st.nextSlot.subject} (${st.nextSlot.teacher}) — sınıf öğretmenimiz ${st.homeroomTeacher}!`;
                }
                const cur = st.currentSlot!;
                return cur.isPE
                  ? `Selam! Ben ${st.className}’den ${shortName}. Şu an ${cur.teacher} ile Beden Eğitimi dersindeyiz, o yüzden bahçedeyiz! Sonraki ders: ${st.nextSlot.subject}.`
                  : `Selam! Ben ${st.className}’den ${shortName}. Şu an ${cur.period}. derste ${cur.subject} (${cur.teacher}) işliyoruz; sonraki dersimiz ${st.nextSlot.subject}!`;
              }
              const tc = getTeacherScheduleInfo(scheduleSpec.teacherName, this.schedule.dayIndex, this.schedule.minutesOfDay);
              if (!tc) return null;
              const hr = tc.homeroomClass ? ` (${tc.homeroomClass} sınıf öğretmeniyim)` : '';
              if (tc.isSchoolHours && !tc.isRecess && tc.currentTeaching) {
                const nxt = tc.nextTeaching ? `, sonraki dersim ${tc.nextTeaching.className}’ye ${tc.nextTeaching.subject}` : '';
                return `Merhaba evladım! Ben ${tc.teacherName}${hr}. Şu an ${tc.currentTeaching.className} sınıfına ${tc.currentTeaching.subject} dersindeyim${nxt}.`;
              }
              if (tc.isLunchBreak) {
                const nxt = tc.nextTeaching ? ` 13:00’te ${tc.nextTeaching.className} sınıfına ${tc.nextTeaching.subject} dersim var.` : '';
                return `Merhaba evladım! Ben ${tc.teacherName}${hr}. Öğle arasındayız.${nxt}`;
              }
              if (tc.isRecess && tc.isSchoolHours) {
                const nxt = tc.nextTeaching ? ` Bir sonraki dersim ${tc.nextTeaching.className} sınıfında ${tc.nextTeaching.subject}.` : '';
                return `Merhaba evladım! Ben ${tc.teacherName}${hr}. Teneffüsteyiz.${nxt}`;
              }
              return null;
            }
          : undefined;
        best = {
          profile: getNpcProfile(id, name, color),
          getPosition,
          getLiveContext,
          getLiveGreeting,
          actionLabel,
          onAction,
        };
      }
    };

    // 1. Friendly shopkeepers & campus NPCs (Hatice Abla, Sadık Abi, Komagene Ustası, Mert, Simitçi)
    for (const f of this.friendlies) {
      if (Math.abs(playerPos.y - f.pos.y) > 1.6) continue;
      const d = Math.hypot(playerPos.x - f.pos.x, playerPos.z - f.pos.z);
      let actionLabel: string | undefined;
      let onAction: (() => void) | undefined;
      if (f.id === 'hatice_abla') {
        actionLabel = '🍽️ Sipariş Menüsü';
        onAction = () => this.pideMenu.setOpen(true);
      } else if (f.id === 'sadik_abi') {
        actionLabel = '🥪 Kantin Menüsü';
        onAction = () => this.kantinMenu.setOpen(true);
      } else if (f.id === 'komagene_usta') {
        actionLabel = '🌯 Çiğ Köfte Menüsü';
        onAction = () => this.komageneMenu.setOpen(true);
      } else if (f.id === 'abla_fatma') {
        actionLabel = '🐾 Kedi Maması Al (₺20)';
        onAction = () => {
          if (this.shops.money < 20) {
            this.hud.showToast('Abla Fatma', 'Kuzum kedi maması için ₺20 gerekiyor.', 'red', 2.8);
            return;
          }
          this.shops.addMoney(-20);
          this.inventory.addItem('kedi_mamasi', 1);
          this.bagModal.refreshIfOpen();
          this.audio.pickup();
          this.hud.showToast('🐾 Kedi Maması Alındı!', 'Abla Fatma: "Minik patiler çok sevinecek! 🎒 Çantana ekledim kuzum!"', 'green', 3.4);
        };
      }
      consider(d, f.id, f.name, '#f59e0b', () => f.pos, actionLabel, onAction);
    }

    // 2. Campus Bots (Göktürk, Ali Kerem, Sinem Abla, Selen Abla, Enes Batur)
    const bot = this.campusBots.getNearestChatNpc(playerPos, bestDist);
    if (bot) {
      const canBoard = bot.id === 'ali_kerem' && bot.canBoardBus;
      consider(
        bot.dist,
        bot.id,
        bot.name,
        bot.color,
        bot.getPos,
        canBoard ? '🚌 Servise Bin' : undefined,
        canBoard
          ? () => {
              const seat = this.campusBots.getBusBoardSeat();
              this.audio.vehicleEnter('car');
              this.player.sitAt(seat.seatPos, seat.yaw);
              this.hud.showToast('🚌 Akşam Okul Servisine Bindin!', 'Ali Kerem en ön koltukta! İnme: WASD veya Space.', 'green', 3.8);
            }
          : undefined,
      );
    }

    // 3. Authorities (Müdür Mehmet Sait Bildirici, Bülent Hoca, Ragıp Hoca)
    for (const a of this.authorities) {
      if (Math.abs(playerPos.y - a.pos.y) > 1.6) continue;
      const d = Math.hypot(playerPos.x - a.pos.x, playerPos.z - a.pos.z);
      consider(d, a.id, a.name, '#ff4757', () => a.pos);
    }

    // 4. 6-G Students & All 11 Teachers
    const c6g = this.classroom6G.getNearestChatNpc(playerPos, bestDist);
    if (c6g) {
      const is6GTeacher = Object.prototype.hasOwnProperty.call(TEACHERS, c6g.id as TeacherId);
      consider(
        c6g.dist,
        c6g.id,
        c6g.name,
        c6g.color,
        c6g.getPos,
        undefined,
        undefined,
        is6GTeacher ? { kind: 'teacher', teacherName: c6g.name } : { kind: 'student', className: '6/G' },
      );
    }

    // 5. 8/N Students (26 students), Community Students (students.json) & Distributed Campus Faculty
    const c8n = this.classroom8N.getNearestChatNpc(playerPos, bestDist);
    if (c8n) {
      consider(c8n.dist, c8n.id, c8n.name, c8n.color, c8n.getPos, undefined, undefined, {
        kind: 'student',
        className: '8/N',
      });
    }

    const comm = this.communityStudents.getNearestChatNpc(playerPos, bestDist);
    if (comm) {
      const clsMatch = comm.name.match(/\(([^)]+)\)\s*$/);
      const clsKey = clsMatch ? clsMatch[1].trim() : '';
      const isRealClass = /^[5678]\/[A-N]$/.test(clsKey) && comm.id !== 'student_7c_zeynep';
      consider(
        comm.dist,
        comm.id,
        comm.name,
        comm.color,
        comm.getPos,
        undefined,
        undefined,
        isRealClass ? { kind: 'student', className: clsKey } : undefined,
      );
    }

    const fac = this.schoolFaculty.getNearestChatNpc(playerPos, bestDist);
    if (fac) {
      consider(fac.dist, fac.id, fac.name, fac.color, fac.getPos, undefined, undefined, {
        kind: 'teacher',
        teacherName: fac.name,
      });
    }

    // 6. Kardeş Payı Market Duo (Zümra & Nisa — 6/G students)
    const dMarket = Math.hypot(playerPos.x - this.marketDuo.center.x, playerPos.z - this.marketDuo.center.z);
    if (dMarket <= bestDist && Math.abs(playerPos.y) < 1.6) {
      const isZumra = playerPos.z < 13.68;
      consider(
        dMarket,
        isZumra ? 'zumra' : 'nisa',
        isZumra ? 'Zümra' : 'Nisa',
        isZumra ? '#ff8f5c' : '#e11d48',
        () => this.marketDuo.center,
        undefined,
        undefined,
        { kind: 'student', className: '6/G' },
      );
    }

    // 7. Street Pedestrians
    const ped = this.streetLife.getNearestChatPedestrian(playerPos, bestDist);
    if (ped) consider(ped.dist, ped.id, ped.name, ped.color, ped.getPos);

    // 8. Emergency Services (Polis Memuru Serkan & İtfaiyeci Kaan)
    const emerg = this.emergency.getNearestChatNpc(playerPos, bestDist);
    if (emerg) consider(emerg.dist, emerg.id, emerg.name, emerg.color, emerg.getPos);

    // 9. Manifest Music Group (Mina, Esin, Lidya, Hilal, Sueda, Zeynep)
    const man = this.manifestGroup.getNearestChatNpc(playerPos, bestDist);
    if (man) consider(man.dist, man.id, man.name, man.color, man.getPos);

    return best;
  }

  private currentNpcTimePhase(): NpcTimePhase {
    const sc = this.schedule.snapshot();
    if (!sc.isSchoolHours) {
      return sc.eveningBusActive ? 'evening' : 'night';
    }
    return sc.isRecess ? 'recess' : 'lesson';
  }

  private isAnyModalOpen(): boolean {
    return (
      this.modMenu.open ||
      this.chessModal.open ||
      this.kantinMenu.open ||
      this.komageneMenu.open ||
      this.pideMenu.open ||
      this.marketMenu.open ||
      this.bagModal.open ||
      this.elevatorModal.open ||
      this.npcChatModal.open ||
      this.fullMap.open ||
      this.chatUI.open
    );
  }

  private resumeGameplayFromModal(): void {
    this.hud.setPaused(false, this.startedOnce, this.highScore);
    this.freeCursorResume = true;
    this.input.requestLock(() => {
      // Browser rejected immediate pointer lock (e.g. right after ESC): keep gameplay running seamlessly;
      // clicking the 3D viewport immediately re-engages mouse look without showing any pause screen.
      this.freeCursorResume = true;
    });
  }

  private isNearElevator(p: THREE.Vector3): boolean {
    return this.schoolSpots.elevator.isNearCallButton(p);
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.save.flushCloud();
    this.worldState.dispose();
    this.multiplayer.dispose();
    this.modMenu.dispose();
    this.renderer.dispose();
  }
}
