import * as THREE from 'three';
import { beamTexture } from '../world/textures';
import type { SchoolSpots } from '../world/School';
import type { AtakentSpots } from '../world/Atakent';

export interface MissionHUDState {
  index: number;
  total: number;
  title: string;
  objective: string;
  hint: string;
  completedAll: boolean;
  score: number;
  targetPos: THREE.Vector3 | null;
  targetColor: string;
}

export interface MissionCallbacks {
  onToast: (title: string, detail?: string, tone?: 'gold' | 'green' | 'red') => void;
  onMissionComplete: (title: string, reward: number) => void;
  onPickup: () => void;
}

interface PageItem {
  pos: THREE.Vector3;
  mesh: THREE.Group;
  collected: boolean;
}

const TOTAL_MISSIONS = 8;

const INDOOR_ATATURK = new THREE.Vector3(-8.6, 0.6, -19.8);
const YARD_ATATURK = new THREE.Vector3(-22.2, 0, -9.2);
const MARKET_DUO_POS = new THREE.Vector3(84.4, 0, 13.65);
const MOSQUE_PLAZA = new THREE.Vector3(-102, 0, 76);

/**
 * 8-mission chained campaign across school, 6-G classroom, Atatürk Köşesi, indoor Kantin,
 * Aktaş Kırtasiye, Kardeşler Market (Zümra & Nisa + Noodle), and Atakent / Etimesgut driving.
 */
export class MissionSystem {
  readonly totalMissions = TOTAL_MISSIONS;
  missionIndex = 0; // 0..7; 8 = free roam
  step = 0;
  score = 0;
  completedMissions = 0;

  private marker: THREE.Group;
  private markerMat: THREE.MeshBasicMaterial;
  private ringMesh: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private pages: PageItem[] = [];
  private activeTarget: THREE.Vector3 | null = null;
  private targetColor = '#f5c542';
  private interactLabel: string | null = null;
  private interactPos: THREE.Vector3 | null = null;
  private interactRadius = 2.8;

  constructor(
    scene: THREE.Scene,
    private school: SchoolSpots,
    private atakent: AtakentSpots,
    private cb: MissionCallbacks,
  ) {
    this.marker = new THREE.Group();
    this.markerMat = new THREE.MeshBasicMaterial({
      map: beamTexture(),
      color: '#f5c542',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 16, 20, 1, true), this.markerMat);
    beam.position.y = 8;
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#f5c542',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 32).rotateX(-Math.PI / 2), this.ringMat);
    this.ringMesh.position.y = 0.08;
    this.marker.add(beam, this.ringMesh);
    scene.add(this.marker);

    // Collectible study pages for Mission 5 (index 4)
    const paperMat = new THREE.MeshStandardMaterial({
      color: '#fffdf2',
      emissive: '#f5c542',
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    for (const p of this.school.pages) {
      const g = new THREE.Group();
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.56), paperMat);
      sheet.rotation.z = 0.2;
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.62, 20).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#57d38c', side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
      );
      halo.position.y = -0.78;
      g.add(sheet, halo);
      g.position.set(p.x, p.y + 0.88, p.z);
      g.visible = false;
      scene.add(g);
      this.pages.push({ pos: p.clone(), mesh: g, collected: false });
    }

    this.setupMission(0);
  }

  get isCompletedAll(): boolean {
    return this.missionIndex >= TOTAL_MISSIONS;
  }

  restartCampaign(): void {
    this.score = 0;
    this.completedMissions = 0;
    this.setupMission(0);
  }

  /** Dev/Mod Menu helper: immediately completes the currently active mission. */
  completeCurrentMission(): boolean {
    const specs: [string, number][] = [
      ['Sabah Yoklaması: 6-G', 250],
      ['Tahta ve Öğretmen Etkileşimi', 200],
      ['Koridor ve Atatürk Köşesi', 200],
      ['Okul Kantini Molası', 250],
      ['Kayıp Sınav Kâğıtları', 350],
      ['Kırtasiye, Market ve Noodle', 350],
      ['Atakent Simit Operasyonu', 450],
      ['Etimesgut Mahalle Turu', 500],
    ];
    if (this.missionIndex >= TOTAL_MISSIONS) return false;
    if (this.missionIndex === 4) {
      for (const p of this.pages) {
        p.collected = true;
        p.mesh.visible = false;
      }
    }
    const [title, reward] = specs[this.missionIndex];
    this.completeMission(title, reward);
    this.setupMission(this.missionIndex + 1);
    return true;
  }

  completeAllMissions(): void {
    while (this.missionIndex < TOTAL_MISSIONS) {
      this.completeCurrentMission();
    }
  }

  private setupMission(index: number): void {
    this.missionIndex = index;
    this.step = 0;
    for (const p of this.pages) {
      p.collected = false;
      p.mesh.visible = index === 4;
    }
    this.refreshTarget();
  }

  private refreshTarget(): void {
    this.interactLabel = null;
    this.interactPos = null;
    this.interactRadius = 3.0;

    switch (this.missionIndex) {
      case 0: // Sabah Yoklaması: 6-G
        this.targetColor = '#f5c542';
        if (this.step === 0) {
          this.activeTarget = this.school.entrance;
        } else {
          this.activeTarget = this.school.sefaSeat;
          this.interactLabel = 'Sefa ile 6-G yoklamasını ver';
          this.interactPos = this.school.sefaSeat;
          this.interactRadius = 3.4;
        }
        break;

      case 1: // Tahta ve Öğretmen Etkileşimi
        this.targetColor = '#38bdf8';
        this.activeTarget = this.school.teacherSpot;
        this.interactLabel = 'Aktif dersi tahtadan ve öğretmenden dinle';
        this.interactPos = this.school.teacherSpot;
        this.interactRadius = 3.4;
        break;

      case 2: // Koridor ve Atatürk Köşesi Keşfi
        this.targetColor = '#ef4444';
        if (this.step === 0) {
          this.activeTarget = INDOOR_ATATURK;
          this.interactLabel = 'Koridordaki Atatürk Köşesi’ni incele';
          this.interactPos = INDOOR_ATATURK;
          this.interactRadius = 3.2;
        } else {
          this.activeTarget = YARD_ATATURK;
          this.interactLabel = 'Bahçedeki Atatürk Büstü’nü ziyaret et';
          this.interactPos = YARD_ATATURK;
          this.interactRadius = 3.6;
        }
        break;

      case 3: // Okul Kantini Molası
        this.targetColor = '#f59e0b';
        this.activeTarget = this.school.kantin;
        this.interactLabel = 'Okul Kantini tezgâhından atıştırmalık al';
        this.interactPos = this.school.kantin;
        this.interactRadius = 3.6;
        break;

      case 4: { // Kayıp Sınav Kâğıtları
        this.targetColor = '#57d38c';
        const remaining = this.pages.find((p) => !p.collected);
        if (remaining) {
          this.activeTarget = remaining.pos;
          this.interactLabel = 'Kayıp sınav notunu al';
          this.interactPos = remaining.pos;
          this.interactRadius = 2.6;
        } else {
          this.targetColor = '#f5c542';
          this.activeTarget = this.school.desk6G;
          this.interactLabel = 'Notları 6-G sırasına bırak';
          this.interactPos = this.school.desk6G;
          this.interactRadius = 3.2;
        }
        break;
      }

      case 5: // Aktaş Kırtasiye, Zümra & Nisa ve Kardeşler Market Noodle
        this.targetColor = '#f97316';
        if (this.step === 0) {
          const st = this.atakent.commercial.stationery[0].pos;
          this.activeTarget = st;
          this.interactLabel = 'Aktaş Kırtasiye raflarını kontrol et';
          this.interactPos = st;
          this.interactRadius = 3.4;
        } else if (this.step === 1) {
          this.activeTarget = MARKET_DUO_POS;
          this.interactLabel = 'Kardeşler Market önündeki Zümra & Nisa’ya uğra';
          this.interactPos = MARKET_DUO_POS;
          this.interactRadius = 3.8;
        } else {
          this.activeTarget = this.atakent.commercial.kettleStation;
          this.interactLabel = 'Kardeşler Market Sıcak Su / Noodle köşesini yokla';
          this.interactPos = this.atakent.commercial.kettleStation;
          this.interactRadius = 3.4;
        }
        break;

      case 6: // Atakent Simit Operasyonu (Sürüş)
        this.targetColor = '#ff7b54';
        if (this.step === 0) {
          this.activeTarget = this.atakent.simitCart;
          this.interactLabel = 'Simitçi Amca’dan sıcak simit al';
          this.interactPos = this.atakent.simitCart;
          this.interactRadius = 4.2;
        } else {
          this.activeTarget = this.atakent.parkFriend;
          this.interactLabel = 'Atakent Parkı’ndaki Mert’e simitleri teslim et';
          this.interactPos = this.atakent.parkFriend;
          this.interactRadius = 4.4;
        }
        break;

      case 7: // Etimesgut Mahalle Turu & Okula Dönüş
        this.targetColor = '#a78bfa';
        if (this.step === 0) {
          this.activeTarget = MOSQUE_PLAZA;
        } else if (this.step === 1) {
          this.activeTarget = this.atakent.busStop;
        } else {
          this.activeTarget = this.school.gate;
        }
        break;

      default:
        this.activeTarget = null;
        break;
    }

    if (this.activeTarget) {
      this.marker.visible = true;
      this.marker.position.copy(this.activeTarget);
      this.markerMat.color.set(this.targetColor);
      this.ringMat.color.set(this.targetColor);
    } else {
      this.marker.visible = false;
    }
  }

  getInteractionPrompt(playerPos: THREE.Vector3): string | null {
    if (!this.interactLabel || !this.interactPos) return null;
    const d = Math.hypot(playerPos.x - this.interactPos.x, playerPos.z - this.interactPos.z);
    return d <= this.interactRadius ? this.interactLabel : null;
  }

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean): boolean {
    if (!this.interactLabel || !this.interactPos) return false;
    const d = Math.hypot(playerPos.x - this.interactPos.x, playerPos.z - this.interactPos.z);
    if (d > this.interactRadius) return false;

    if (this.missionIndex === 0 && this.step === 1) {
      this.completeMission('Sabah Yoklaması: 6-G', 250);
      this.setupMission(1);
      return true;
    }

    if (this.missionIndex === 1) {
      this.completeMission('Tahta ve Öğretmen Etkileşimi', 200);
      this.setupMission(2);
      return true;
    }

    if (this.missionIndex === 2) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 75;
        this.cb.onPickup();
        this.cb.onToast('Koridor Atatürk Köşesi', 'Şimdi bahçedeki Atatürk Büstü’nü ziyaret et!', 'gold');
        this.refreshTarget();
        return true;
      }
      this.completeMission('Koridor ve Atatürk Köşesi', 200);
      this.setupMission(3);
      return true;
    }

    if (this.missionIndex === 3) {
      this.completeMission('Okul Kantini Molası', 250);
      this.setupMission(4);
      this.cb.onToast('Yeni Görev', 'Bahçeye uçan 3 sınav kâğıdını topla!', 'green');
      return true;
    }

    if (this.missionIndex === 4) {
      const targetPage = this.pages.find(
        (p) => !p.collected && Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z) <= 2.8,
      );
      if (targetPage) {
        targetPage.collected = true;
        targetPage.mesh.visible = false;
        this.score += 75;
        this.cb.onPickup();
        const done = this.pages.filter((p) => p.collected).length;
        this.cb.onToast(`Not Alındı (${done}/${this.pages.length})`, done === this.pages.length ? 'Şimdi 6-G sırasına bırak!' : 'Diğer kâğıdı bul.', 'green');
        this.refreshTarget();
        return true;
      }
      if (this.pages.every((p) => p.collected)) {
        this.completeMission('Kayıp Sınav Kâğıtları', 350);
        this.setupMission(5);
        return true;
      }
    }

    if (this.missionIndex === 5) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 80;
        this.cb.onPickup();
        this.cb.onToast('Aktaş Kırtasiye Tamam', 'Şimdi Kardeşler Market önündeki Zümra & Nisa’ya uğra!', 'gold');
        this.refreshTarget();
        return true;
      }
      if (this.step === 1) {
        this.step = 2;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Zümra & Nisa ile Görüştün', 'Şimdi Kardeşler Market içindeki Sıcak Su / Noodle köşesine gir!', 'green');
        this.refreshTarget();
        return true;
      }
      this.completeMission('Kırtasiye, Market ve Noodle', 350);
      this.setupMission(6);
      return true;
    }

    if (this.missionIndex === 6) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Sıcak Simitler Alındı', 'Atakent Parkı’ndaki Mert’e ulaştır!' + (inVehicle ? '' : ' ([F] ile araç sür)'), 'gold');
        this.refreshTarget();
        return true;
      }
      this.completeMission('Atakent Simit Operasyonu', 450);
      this.setupMission(7);
      return true;
    }

    return false;
  }

  private completeMission(title: string, reward: number): void {
    this.score += reward;
    this.completedMissions = Math.max(this.completedMissions, this.missionIndex + 1);
    this.cb.onMissionComplete(title, reward);
  }

  update(t: number, playerPos: THREE.Vector3): void {
    if (this.marker.visible) {
      const s = 1 + Math.sin(t * 4) * 0.14;
      this.ringMesh.scale.set(s, s, 1);
      this.marker.rotation.y = t * 0.6;
    }

    if (this.missionIndex === 4) {
      let nearest: PageItem | null = null;
      let bestDist = Infinity;
      for (const p of this.pages) {
        if (p.collected) continue;
        p.mesh.position.y = p.pos.y + 0.85 + Math.sin(t * 3 + p.pos.x) * 0.14;
        p.mesh.rotation.y = t * 1.4;
        const d = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = p;
        }
      }
      if (nearest && this.activeTarget !== nearest.pos) {
        this.activeTarget = nearest.pos;
        this.interactPos = nearest.pos;
        this.marker.position.copy(nearest.pos);
      }
    }

    // Auto-waypoint transitions (entrance + Mission 8 neighborhood drive checkpoints)
    if (this.missionIndex === 0 && this.step === 0) {
      if (Math.hypot(playerPos.x - this.school.entrance.x, playerPos.z - this.school.entrance.z) < 3.6) {
        this.step = 1;
        this.cb.onToast('Okula Girdin', '6-G sınıfında Sefa yanındaki sırayı tutuyor!', 'gold');
        this.refreshTarget();
      }
    } else if (this.missionIndex === 7) {
      if (this.step === 0 && Math.hypot(playerPos.x - MOSQUE_PLAZA.x, playerPos.z - MOSQUE_PLAZA.z) < 15) {
        this.step = 1;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Atakent Camii Geçildi', 'Şimdi Atakent Otobüs Durağı önünden geç!', 'gold');
        this.refreshTarget();
      } else if (this.step === 1 && Math.hypot(playerPos.x - this.atakent.busStop.x, playerPos.z - this.atakent.busStop.z) < 10) {
        this.step = 2;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Durak Geçildi', 'Okul ana kapısına dön ve turu tamamla!', 'green');
        this.refreshTarget();
      } else if (this.step === 2 && Math.hypot(playerPos.x - this.school.gate.x, playerPos.z - this.school.gate.z) < 7.5) {
        this.completeMission('Etimesgut Mahalle Turu', 500);
        this.setupMission(TOTAL_MISSIONS);
        this.cb.onToast('Tüm 8 Görev Tamamlandı!', 'Etimesgut Atakent’te serbest gezebilir veya [R] ile yeniden oynayabilirsin.', 'gold');
      }
    }
  }

  hudState(): MissionHUDState {
    const idx = Math.min(this.missionIndex + 1, TOTAL_MISSIONS);
    switch (this.missionIndex) {
      case 0:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Sabah Yoklaması: 6-G',
          objective: this.step === 0 ? 'Okulun ana kapısından içeri gir' : '6-G’de Sefa ile yoklama ver [E]',
          hint: 'Koridorda koşmadan 6-G’ye gir.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 1:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Tahta & Öğretmen',
          objective: '6-G tahtası ve aktif öğretmeni dinle [E]',
          hint: 'Her ders saatinde tahta ve öğretmen değişir.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 2:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Atatürk Köşesi Keşfi',
          objective: this.step === 0 ? 'Koridordaki Atatürk Köşesi’ne git [E]' : 'Bahçedeki Atatürk Büstü’nü ziyaret et [E]',
          hint: 'Zil çalınca öğrenciler de bahçeye çıkar!',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 3:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Okul Kantini Molası',
          objective: 'Koridordan Okul Kantini’ne gir ve tezgâha ulaş [E]',
          hint: 'Koridorun doğu ucundan kantine doğrudan geçebilirsin.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 4: {
        const got = this.pages.filter((p) => p.collected).length;
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Kayıp Sınav Kâğıtları',
          objective: got < this.pages.length ? `Bahçedeki sınav notlarını topla (${got}/${this.pages.length}) [E]` : 'Notları 6-G sırasına bırak [E]',
          hint: 'Çalılarda [C] ile gizlenebilirsin.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      }
      case 5:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Dükkanlar & Sıcak Noodle',
          objective:
            this.step === 0
              ? 'Aktaş Kırtasiye’ye uğra [E]'
              : this.step === 1
                ? 'Kardeşler Market önündeki Zümra & Nisa’ya git [E]'
                : 'Kardeşler Market Kettle/Noodle köşesine gir [E]',
          hint: 'Okul yanındaki otoparklı uzun binada.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 6:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Atakent Simit Operasyonu',
          objective: this.step === 0 ? 'Simitçi Amca’dan sıcak simit al [E]' : 'Atakent Parkı’ndaki Mert’e götür [E]',
          hint: 'Scooter veya araca [F] ile binebilirsin.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 7:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Etimesgut Mahalle Turu',
          objective:
            this.step === 0
              ? 'Araçla Atakent Camii meydanından geç'
              : this.step === 1
                ? 'Atakent Otobüs Durağı önünden geç'
                : 'Okul ana kapısına dön',
          hint: 'Sürüş için [F] · Kamera açısı için [V].',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      default:
        return {
          index: TOTAL_MISSIONS, total: TOTAL_MISSIONS,
          title: 'Serbest Keşif — Atakent',
          objective: 'Okulu, dersleri ve Etimesgut sokaklarını keşfet',
          hint: '[T] ile zamanı hızlandır veya [R] ile görevleri sıfırla.',
          completedAll: true, score: this.score, targetPos: null, targetColor: '#57d38c',
        };
    }
  }
}
