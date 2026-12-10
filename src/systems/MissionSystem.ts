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
  locateStudent?: (name: string) => THREE.Vector3 | null;
}

interface PageItem {
  pos: THREE.Vector3;
  mesh: THREE.Group;
  collected: boolean;
}

const TOTAL_MISSIONS = 13;
const PAGES_MISSION_IDX = 5;

const NOTICE_BOARD_POS = new THREE.Vector3(3.5, 0.6, -20.5);
const INDOOR_ATATURK = new THREE.Vector3(-23.0, 0.6, -20.5);
const YARD_ATATURK = new THREE.Vector3(-22.2, 0, -9.2);
const BASKETBALL_COURT = new THREE.Vector3(-33.5, 0, 12.5);
const MARKET_DUO_POS = new THREE.Vector3(84.4, 0, 13.65);
const SHOPS_PARKING_LOT = new THREE.Vector3(73.2, 0, 4.0);
const MOSQUE_PLAZA = new THREE.Vector3(-102, 0, 76);
const MOSQUE_INTERIOR = new THREE.Vector3(-104, 0.4, 76.5);
const POLICE_POST = new THREE.Vector3(38.8, 0, 42.4);
const SCHOOL_CROSSWALK = new THREE.Vector3(-8.0, 0, 41.2);
const FIRE_POST = new THREE.Vector3(64.8, 0, 46.8);
const FIRE_HYDRANT = new THREE.Vector3(69.5, 0, 52.5);

/**
 * 10-mission chained campaign across Hasan Şükran Saruhan Ortaokulu, 6-G classroom
 * (Sefa, active teacher/blackboard, Lena & Betül, İhsan & Çınar), DUYURULAR board,
 * Atatürk Köşesi, indoor Okul Kantini, basketball court, Aktaş Kırtasiye,
 * Kardeş Payı Market (Zümra & Nisa + Enes Batur cameo + Kettle Noodle), Simit delivery,
 * and Atakent / Etimesgut neighborhood driving.
 */
export class MissionSystem {
  readonly totalMissions = TOTAL_MISSIONS;
  missionIndex = 0; // 0..9; 10 = free roam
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
  private interactRadius = 3.0;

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

    // Collectible study pages for Mission 6 (index 5)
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
      ['Tahta, Öğretmen ve Lena', 250],
      ['Duyurular ve Atatürk Köşesi', 250],
      ['Okul Kantini Molası', 250],
      ['6-G Arkadaşları ve Basket Sahası', 250],
      ['Kayıp Sınav Kâğıtları', 350],
      ['Aktaş Kırtasiye Alışverişi', 250],
      ['Kardeş Payı Market ve Sıcak Noodle', 400],
      ['Atakent Simit Operasyonu', 450],
      ['Etimesgut Mahalle Turu', 500],
      ['Bilişim Teknolojileri ve Atakent Camii', 350],
      ['Polis ve Trafik Güvenliği', 400],
      ['İtfaiye 112 ve Yangın Kontrolü', 450],
    ];
    if (this.missionIndex >= TOTAL_MISSIONS) return false;
    if (this.missionIndex === PAGES_MISSION_IDX) {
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
      p.mesh.visible = index === PAGES_MISSION_IDX;
    }
    this.refreshTarget();
  }

  private studentPos(name: string, fallback: THREE.Vector3): THREE.Vector3 {
    return this.cb.locateStudent?.(name) ?? fallback;
  }

  private refreshTarget(): void {
    this.interactLabel = null;
    this.interactPos = null;
    this.interactRadius = 3.2;

    switch (this.missionIndex) {
      case 0: { // Sabah Yoklaması: 6-G
        this.targetColor = '#f5c542';
        if (this.step === 0) {
          this.activeTarget = this.school.entrance;
        } else {
          const sefa = this.studentPos('Sefa', this.school.sefaSeat);
          this.activeTarget = sefa;
          this.interactLabel = 'Sefa ile 6-G yoklamasını ver';
          this.interactPos = sefa;
          this.interactRadius = 3.4;
        }
        break;
      }

      case 1: { // Tahta, Öğretmen ve Lena & Betül
        this.targetColor = '#38bdf8';
        if (this.step === 0) {
          this.activeTarget = this.school.teacherSpot;
          this.interactLabel = 'Aktif dersi tahtadan ve öğretmenden kontrol et';
          this.interactPos = this.school.teacherSpot;
          this.interactRadius = 3.5;
        } else {
          const lena = this.studentPos('Lena', this.school.lenaSeat);
          this.activeTarget = lena;
          this.interactLabel = 'Lena ve Betül ile ders notlarını konuş';
          this.interactPos = lena;
          this.interactRadius = 3.2;
        }
        break;
      }

      case 2: // DUYURULAR Panosu ve Atatürk Köşesi
        this.targetColor = '#ef4444';
        if (this.step === 0) {
          this.activeTarget = NOTICE_BOARD_POS;
          this.interactLabel = 'Koridordaki DUYURULAR panosunu oku';
          this.interactPos = NOTICE_BOARD_POS;
          this.interactRadius = 3.4;
        } else if (this.step === 1) {
          this.activeTarget = INDOOR_ATATURK;
          this.interactLabel = 'Koridordaki Atatürk Köşesi’ni incele';
          this.interactPos = INDOOR_ATATURK;
          this.interactRadius = 3.4;
        } else {
          this.activeTarget = YARD_ATATURK;
          this.interactLabel = 'Bahçedeki Atatürk Büstü’nü ziyaret et';
          this.interactPos = YARD_ATATURK;
          this.interactRadius = 3.8;
        }
        break;

      case 3: // Okul Kantini Molası
        this.targetColor = '#f59e0b';
        this.activeTarget = this.school.kantin;
        this.interactLabel = 'Okul Kantini tezgâhından Tost & Ayran al';
        this.interactPos = this.school.kantin;
        this.interactRadius = 3.6;
        break;

      case 4: { // 6-G Arkadaşları & Basketbol Sahası
        this.targetColor = '#22c55e';
        if (this.step === 0) {
          const ihsan = this.studentPos('İhsan', this.school.ihsanSeat);
          this.activeTarget = ihsan;
          this.interactLabel = 'İhsan ve Çınar ile selamlaş';
          this.interactPos = ihsan;
          this.interactRadius = 3.3;
        } else {
          this.activeTarget = BASKETBALL_COURT;
          this.interactLabel = 'Okul bahçesi Basketbol Sahası’nı kontrol et';
          this.interactPos = BASKETBALL_COURT;
          this.interactRadius = 5.0;
        }
        break;
      }

      case 5: { // Kayıp Sınav Kâğıtları
        this.targetColor = '#57d38c';
        const remaining = this.pages.find((p) => !p.collected);
        if (remaining) {
          this.activeTarget = remaining.pos;
          this.interactLabel = 'Kayıp sınav notunu al';
          this.interactPos = remaining.pos;
          this.interactRadius = 2.8;
        } else {
          this.targetColor = '#f5c542';
          this.activeTarget = this.school.desk6G;
          this.interactLabel = 'Notları 6-G sırasına bırak';
          this.interactPos = this.school.desk6G;
          this.interactRadius = 3.2;
        }
        break;
      }

      case 6: { // Aktaş Kırtasiye Alışverişi
        this.targetColor = '#60a5fa';
        const st = this.atakent.commercial.stationery[0].pos;
        this.activeTarget = st;
        this.interactLabel = 'Aktaş Kırtasiye’den defter/kalem al';
        this.interactPos = st;
        this.interactRadius = 3.4;
        break;
      }

      case 7: // Kardeş Payı Market, Zümra & Nisa ve Sıcak Noodle
        this.targetColor = '#f97316';
        if (this.step === 0) {
          this.activeTarget = MARKET_DUO_POS;
          this.interactLabel = 'Kardeş Payı Market önündeki Zümra & Nisa ile konuş';
          this.interactPos = MARKET_DUO_POS;
          this.interactRadius = 3.8;
        } else if (this.step === 1) {
          this.activeTarget = this.atakent.commercial.noodleShelf;
          this.interactLabel = 'Kardeş Payı Market Noodle Rafı’ndan bardak noodle al';
          this.interactPos = this.atakent.commercial.noodleShelf;
          this.interactRadius = 3.4;
        } else {
          this.activeTarget = this.atakent.commercial.kettleStation;
          this.interactLabel = 'Kettle köşesinde sıcak su doldur';
          this.interactPos = this.atakent.commercial.kettleStation;
          this.interactRadius = 3.4;
        }
        break;

      case 8: // Atakent Simit Operasyonu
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

      case 9: // Etimesgut Mahalle Sürüş Turu
        this.targetColor = '#a78bfa';
        if (this.step === 0) {
          this.activeTarget = SHOPS_PARKING_LOT;
        } else if (this.step === 1) {
          this.activeTarget = MOSQUE_PLAZA;
        } else if (this.step === 2) {
          this.activeTarget = this.atakent.busStop;
        } else {
          this.activeTarget = this.school.gate;
        }
        break;

      case 10: // Bilişim Teknolojileri Sınıfı ve Atakent Camii
        this.targetColor = '#14b8a6';
        if (this.step === 0) {
          this.activeTarget = this.school.bilisimSpot;
          this.interactLabel = 'Bilişim Teknolojileri bilgisayarlarını incele';
          this.interactPos = this.school.bilisimSpot;
          this.interactRadius = 4.2;
        } else {
          this.activeTarget = MOSQUE_INTERIOR;
          this.interactLabel = 'Atakent Camii içini ziyaret et';
          this.interactPos = MOSQUE_INTERIOR;
          this.interactRadius = 4.6;
        }
        break;

      case 11: // Polis & Trafik / Hava Durumu Güvenliği
        this.targetColor = '#3b82f6';
        if (this.step === 0) {
          this.activeTarget = POLICE_POST;
          this.interactLabel = 'Polis Memuru Serkan ile trafik kontrolü yap';
          this.interactPos = POLICE_POST;
          this.interactRadius = 3.5;
        } else {
          this.activeTarget = SCHOOL_CROSSWALK;
          this.interactLabel = 'Okul önü yaya geçidi & hava durumunu kontrol et';
          this.interactPos = SCHOOL_CROSSWALK;
          this.interactRadius = 4.0;
        }
        break;

      case 12: // İtfaiye 112 & Yangın Güvenliği
        this.targetColor = '#ef4444';
        if (this.step === 0) {
          this.activeTarget = FIRE_POST;
          this.interactLabel = 'İtfaiye Eri Kaan ile güvenlik brifingi al';
          this.interactPos = FIRE_POST;
          this.interactRadius = 3.6;
        } else {
          this.activeTarget = FIRE_HYDRANT;
          this.interactLabel = 'Atakent Parkı yangın musluğunu kontrol et';
          this.interactPos = FIRE_HYDRANT;
          this.interactRadius = 3.4;
        }
        break;

      default:
        this.activeTarget = null;
        break;
    }

    this.syncMarker();
  }

  private syncMarker(): void {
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
    if (Math.abs(playerPos.y - this.interactPos.y) > 2.2) return null;
    const d = Math.hypot(playerPos.x - this.interactPos.x, playerPos.z - this.interactPos.z);
    return d <= this.interactRadius ? this.interactLabel : null;
  }

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean): boolean {
    if (!this.interactLabel || !this.interactPos) return false;
    if (Math.abs(playerPos.y - this.interactPos.y) > 2.2) return false;
    const d = Math.hypot(playerPos.x - this.interactPos.x, playerPos.z - this.interactPos.z);
    if (d > this.interactRadius) return false;

    if (this.missionIndex === 0 && this.step === 1) {
      this.completeMission('Sabah Yoklaması: 6-G', 250);
      this.setupMission(1);
      return true;
    }

    if (this.missionIndex === 1) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 80;
        this.cb.onPickup();
        this.cb.onToast('Ders Kontrol Edildi', 'Şimdi orta sıradaki Lena ve Betül ile notları konuş!', 'gold');
        this.refreshTarget();
        return true;
      }
      this.completeMission('Tahta, Öğretmen ve Lena', 250);
      this.setupMission(2);
      return true;
    }

    if (this.missionIndex === 2) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 60;
        this.cb.onPickup();
        this.cb.onToast('Duyurular Okundu', 'Bilim Fuarı: 2 Aralık! Şimdi koridordaki Atatürk Köşesi’ne git.', 'gold');
        this.refreshTarget();
        return true;
      }
      if (this.step === 1) {
        this.step = 2;
        this.score += 70;
        this.cb.onPickup();
        this.cb.onToast('Koridor Atatürk Köşesi', 'Şimdi bahçedeki Atatürk Büstü’nü ziyaret et!', 'gold');
        this.refreshTarget();
        return true;
      }
      this.completeMission('Duyurular ve Atatürk Köşesi', 250);
      this.setupMission(3);
      return true;
    }

    if (this.missionIndex === 3) {
      this.completeMission('Okul Kantini Molası', 250);
      this.setupMission(4);
      return true;
    }

    if (this.missionIndex === 4) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 80;
        this.cb.onPickup();
        this.cb.onToast('İhsan & Çınar ile Konuştun', 'Şimdi bahçedeki Basketbol Sahası’na uğra!', 'green');
        this.refreshTarget();
        return true;
      }
      this.completeMission('6-G Arkadaşları ve Basket Sahası', 250);
      this.setupMission(5);
      this.cb.onToast('Yeni Görev', 'Bahçeye uçan 3 sınav kâğıdını topla!', 'gold');
      return true;
    }

    if (this.missionIndex === PAGES_MISSION_IDX) {
      const targetPage = this.pages.find(
        (p) => !p.collected && Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z) <= 2.9,
      );
      if (targetPage) {
        targetPage.collected = true;
        targetPage.mesh.visible = false;
        this.score += 75;
        this.cb.onPickup();
        const done = this.pages.filter((p) => p.collected).length;
        this.cb.onToast(
          `Not Alındı (${done}/${this.pages.length})`,
          done === this.pages.length ? 'Şimdi 6-G sırasına bırak!' : 'Diğer kâğıdı bul.',
          'green',
        );
        this.refreshTarget();
        return true;
      }
      if (this.pages.every((p) => p.collected)) {
        this.completeMission('Kayıp Sınav Kâğıtları', 350);
        this.setupMission(6);
        return true;
      }
    }

    if (this.missionIndex === 6) {
      this.completeMission('Aktaş Kırtasiye Alışverişi', 250);
      this.setupMission(7);
      return true;
    }

    if (this.missionIndex === 7) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Zümra & Nisa ile Görüştün', 'Şimdi Kardeş Payı Market içindeki Noodle Rafı’ndan noodle al!', 'gold');
        this.refreshTarget();
        return true;
      }
      if (this.step === 1) {
        this.step = 2;
        this.score += 80;
        this.cb.onPickup();
        this.cb.onToast('Bardak Noodle Alındı', 'Şimdi yan tezgahtaki Sıcak Su (Kettle) köşesinde demle!', 'green');
        this.refreshTarget();
        return true;
      }
      this.completeMission('Kardeş Payı Market ve Sıcak Noodle', 400);
      this.setupMission(8);
      return true;
    }

    if (this.missionIndex === 8) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast(
          'Sıcak Simitler Alındı',
          'Atakent Parkı’ndaki Mert’e ulaştır!' + (inVehicle ? '' : ' ([F] ile araç sür)'),
          'gold',
        );
        this.refreshTarget();
        return true;
      }
      this.completeMission('Atakent Simit Operasyonu', 450);
      this.setupMission(9);
      return true;
    }

    if (this.missionIndex === 10) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Bilişim Teknolojileri İncelendi', 'Şimdi Atakent Camii’nin içine girip mihrap ve kubbeyi gör!', 'green');
        this.refreshTarget();
        return true;
      }
      this.completeMission('Bilişim Teknolojileri ve Atakent Camii', 350);
      this.setupMission(11);
      return true;
    }

    if (this.missionIndex === 11) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Polis Kontrolü Tamam', 'Şimdi okul önü yaya geçidini ve trafik/hava koşullarını kontrol et!', 'gold');
        this.refreshTarget();
        return true;
      }
      this.completeMission('Polis ve Trafik Güvenliği', 400);
      this.setupMission(12);
      return true;
    }

    if (this.missionIndex === 12) {
      if (this.step === 0) {
        this.step = 1;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('İtfaiye 112 Brifingi', 'Şimdi Atakent Parkı girişindeki kırmızı yangın musluğunu kontrol et!', 'gold');
        this.refreshTarget();
        return true;
      }
      this.completeMission('İtfaiye 112 ve Yangın Kontrolü', 450);
      this.setupMission(TOTAL_MISSIONS);
      this.cb.onToast(
        'Tüm 13 Görev Tamamlandı!',
        'Etimesgut Atakent’te serbest gezebilir, [H] ile havayı değiştirebilir veya [R] ile yeniden oynayabilirsin.',
        'gold',
      );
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
    // Keep student-targeted markers synced live if recess bell moves Sefa, Lena or İhsan
    if (this.missionIndex === 0 && this.step === 1) {
      const p = this.studentPos('Sefa', this.school.sefaSeat);
      this.activeTarget = p;
      this.interactPos = p;
      this.marker.position.copy(p);
    } else if (this.missionIndex === 1 && this.step === 1) {
      const p = this.studentPos('Lena', this.school.lenaSeat);
      this.activeTarget = p;
      this.interactPos = p;
      this.marker.position.copy(p);
    } else if (this.missionIndex === 4 && this.step === 0) {
      const p = this.studentPos('İhsan', this.school.ihsanSeat);
      this.activeTarget = p;
      this.interactPos = p;
      this.marker.position.copy(p);
    }

    if (this.marker.visible) {
      const s = 1 + Math.sin(t * 4) * 0.14;
      this.ringMesh.scale.set(s, s, 1);
      this.marker.rotation.y = t * 0.6;
    }

    if (this.missionIndex === PAGES_MISSION_IDX) {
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

    // Auto-waypoint transitions (entrance + Mission 10 neighborhood drive checkpoints)
    if (this.missionIndex === 0 && this.step === 0) {
      if (Math.hypot(playerPos.x - this.school.entrance.x, playerPos.z - this.school.entrance.z) < 3.8) {
        this.step = 1;
        this.cb.onToast('Okula Girdin', '6-G sınıfında Sefa yanındaki sırayı tutuyor!', 'gold');
        this.refreshTarget();
      }
    } else if (this.missionIndex === 9) {
      if (this.step === 0 && Math.hypot(playerPos.x - SHOPS_PARKING_LOT.x, playerPos.z - SHOPS_PARKING_LOT.z) < 9.5) {
        this.step = 1;
        this.score += 80;
        this.cb.onPickup();
        this.cb.onToast('Dükkanlar Önü Otoparkı', 'Harika! Şimdi araçla Atakent Camii meydanına sür!', 'gold');
        this.refreshTarget();
      } else if (this.step === 1 && Math.hypot(playerPos.x - MOSQUE_PLAZA.x, playerPos.z - MOSQUE_PLAZA.z) < 15) {
        this.step = 2;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Atakent Camii Geçildi', 'Şimdi Atakent Otobüs Durağı önünden geç!', 'gold');
        this.refreshTarget();
      } else if (this.step === 2 && Math.hypot(playerPos.x - this.atakent.busStop.x, playerPos.z - this.atakent.busStop.z) < 10) {
        this.step = 3;
        this.score += 100;
        this.cb.onPickup();
        this.cb.onToast('Durak Geçildi', 'Okul ana kapısına dön ve turu tamamla!', 'green');
        this.refreshTarget();
      } else if (this.step === 3 && Math.hypot(playerPos.x - this.school.gate.x, playerPos.z - this.school.gate.z) < 7.5) {
        this.completeMission('Etimesgut Mahalle Turu', 500);
        this.setupMission(10);
        this.cb.onToast('Yeni Görev', 'Bilişim Teknolojileri Sınıfına ve Atakent Camii’ne uğra!', 'gold');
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
          objective: this.step === 0 ? 'Okulun ana kapısından içeri gir' : 'Sefa’nın yanına git ve yoklama ver [E]',
          hint: 'Koridorda koşmadan sağ köşeden 6-G’ye gir.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 1:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Tahta, Öğretmen & Lena',
          objective:
            this.step === 0
              ? '6-G tahtası ve aktif öğretmeni dinle [E]'
              : 'Lena ve Betül ile ders notlarını konuş [E]',
          hint: 'Saate göre tüm 14 ders ve öğretmen değişir.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 2:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Duyurular & Atatürk Köşesi',
          objective:
            this.step === 0
              ? 'Koridordaki DUYURULAR panosunu oku [E]'
              : this.step === 1
                ? 'Koridordaki Atatürk Köşesi’ni incele [E]'
                : 'Bahçedeki Atatürk Büstü’nü ziyaret et [E]',
          hint: 'Bilim Fuarı ve okul duyurularını takip et.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 3:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Okul Kantini Molası',
          objective: 'Koridordan Okul Kantini’ne gir ve tezgâha ulaş [E]',
          hint: 'Girişten içeri girer girmez karşıda Okul Kantini var.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 4:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: '6-G Arkadaşları & Saha',
          objective:
            this.step === 0
              ? 'İhsan ve Çınar ile selamlaş [E]'
              : 'Okul bahçesi Basketbol Sahası’na git [E]',
          hint: 'Zil çalınca 6-G bahçeye ve kantine dağılır!',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 5: {
        const got = this.pages.filter((p) => p.collected).length;
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Kayıp Sınav Kâğıtları',
          objective:
            got < this.pages.length
              ? `Bahçedeki sınav notlarını topla (${got}/${this.pages.length}) [E]`
              : 'Notları 6-G sırasına bırak [E]',
          hint: 'Çalılarda [C] ile gizlenebilirsin.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      }
      case 6:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Aktaş Kırtasiye',
          objective: 'Okul yanındaki Aktaş Kırtasiye’den malzeme al [E]',
          hint: 'Otoparklı ticari binanın kuzey dükkanı.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 7:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Kardeş Payı Market & Noodle',
          objective:
            this.step === 0
              ? 'Market önündeki Zümra & Nisa ile konuş [E]'
              : this.step === 1
                ? 'İçerideki Noodle Rafı’ndan noodle al [E]'
                : 'Sıcak Su (Kettle) köşesinde demle [E]',
          hint: 'Hazır olunca [Q] ile sıcak noodle içebilirsin!',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 8:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Atakent Simit Operasyonu',
          objective: this.step === 0 ? 'Simitçi Amca’dan sıcak simit al [E]' : 'Atakent Parkı’ndaki Mert’e götür [E]',
          hint: 'Scooter veya araca [F] ile binebilirsin.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 9:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Etimesgut Mahalle Turu',
          objective:
            this.step === 0
              ? 'Dükkanlar önü otoparkına uğra ([F] Araç)'
              : this.step === 1
                ? 'Araçla Atakent Camii meydanından geç'
                : this.step === 2
                  ? 'Atakent Otobüs Durağı önünden geç'
                  : 'Okul ana kapısına dön',
          hint: 'Sürüş için [F] · Kamera açısı için [V].',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 10:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Bilişim Teknolojileri & Camii',
          objective:
            this.step === 0
              ? 'Bilişim Teknolojileri Sınıfı bilgisayarlarını incele [E]'
              : 'Atakent Camii içine girip ziyaret et [E]',
          hint: 'Zemin kat sol koridorda Kemal Hoca ve 25 bilgisayar seni bekliyor.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 11:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'Polis & Trafik Güvenliği',
          objective:
            this.step === 0
              ? 'Kavşaktaki Polis Memuru Serkan’a uğra [E]'
              : 'Okul önü yaya geçidi ve havayı kontrol et [E]',
          hint: '[H] ile havayı (Güneşli/Bulutlu/Yağmurlu) değiştir.',
          completedAll: false, score: this.score, targetPos: this.activeTarget, targetColor: this.targetColor,
        };
      case 12:
        return {
          index: idx, total: TOTAL_MISSIONS,
          title: 'İtfaiye 112 Kontrolü',
          objective:
            this.step === 0
              ? 'Park yanındaki İtfaiye Eri Kaan ile konuş [E]'
              : 'Atakent Parkı yangın musluğunu kontrol et [E]',
          hint: 'Acil güvenlik tatbikatını tamamla!',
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
