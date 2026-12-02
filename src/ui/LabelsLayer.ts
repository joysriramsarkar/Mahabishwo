/**
 * 3D-to-2D Projected Landmark Pins Layer.
 * Projects active observable structures, superclusters, galaxies, galactic
 * nebulae/black holes/arms, planets, dwarf planets, probes and comets into
 * non-overlapping interactive pills floating over the canvas.
 */
import * as THREE from 'three';
import { AppState, ProjectedPin, ScaleLevel } from '../core/types';
import { CameraController } from '../core/CameraController';
import { SceneManager } from '../core/SceneManager';
import {
  SUPERCLUSTERS,
  OBSERVABLE_STRUCTURES,
  GALAXIES,
  STAR_SYSTEMS_CATALOG,
} from '../data/cosmicData';
import { SOLAR_GALACTIC_POS } from '../universe/layers/GalaxyLayer';
import { getSuperclusterMemberNodes } from '../universe/superclusters';

const PRIORITY_OBS_IDS = new Set([
  'local_complex',
  'sloan_great_wall',
  'boss_great_wall',
  'hercules_crb_wall',
  'south_pole_wall',
  'cfa2_great_wall',
  'huge_lqg',
  'giant_arc',
  'jades_gs_z14',
  'cmb_horizon',
  'bullet_cluster',
  'shapley_concentration',
  'cold_spot_supervoid',
  'saraswati_obs',
]);

const PRIORITY_SUPERCLUSTER_IDS = new Set([
  'laniakea',
  'shapley',
  'perseus_pisces',
  'coma',
  'bootes_void',
  'saraswati',
  'vela_supercluster',
  'horologium_reticulum',
]);

const PRIORITY_GALAXY_IDS = new Set([
  'milkyway',
  'andromeda',
  'triangulum',
  'lmc',
  'm87',
  'centaurus_a',
  'whirlpool',
  'sombrero',
  'm82',
]);

interface PinEntry extends ProjectedPin {
  halfW: number;
}

export class LabelsLayer {
  private el: HTMLElement;
  private state: AppState;
  private sceneManager: SceneManager;
  private cameraCtrl: CameraController;

  private pins: PinEntry[] = [];
  private proj = new THREE.Vector3();
  private worldTmp = new THREE.Vector3();

  constructor(state: AppState, sceneManager: SceneManager, cameraCtrl: CameraController) {
    this.el = document.getElementById('labels-layer')!;
    this.state = state;
    this.sceneManager = sceneManager;
    this.cameraCtrl = cameraCtrl;
  }

  public rebuild(): void {
    this.el.innerHTML = '';
    this.pins = [];

    const scale = this.state.currentScale;

    if (this.state.collisionMode) {
      const col = this.sceneManager.galaxyCollision;
      this.addPin(
        'collision_mw',
        '✨ আকাশগঙ্গা কোর (Milky Way)',
        '#fde68a',
        col.core1Marker.position,
        true,
        () => {
          this.cameraCtrl.animateTo(
            0.55,
            0.96,
            40,
            col.core1Marker.position,
            1.1,
            () => this.cameraCtrl.trackObject(col.core1Marker, false),
            col.core1Marker
          );
        },
        'landmark',
        3.8,
        100
      );
      this.addPin(
        'collision_m31',
        '🌀 অ্যান্ড্রোমিডা কোর (M31)',
        '#c084fc',
        col.core2Marker.position,
        true,
        () => {
          this.cameraCtrl.animateTo(
            0.55,
            0.96,
            40,
            col.core2Marker.position,
            1.1,
            () => this.cameraCtrl.trackObject(col.core2Marker, false),
            col.core2Marker
          );
        },
        'landmark',
        3.8,
        100
      );
      return;
    }

    if (scale === ScaleLevel.OBSERVABLE_UNIVERSE) {
      OBSERVABLE_STRUCTURES.forEach((obs) => {
        const worldPos = new THREE.Vector3(...obs.position);
        const pulse = obs.id === 'local_complex' || obs.kind === 'great-wall';
        const prio =
          obs.id === 'local_complex'
            ? 100
            : PRIORITY_OBS_IDS.has(obs.id)
            ? 86
            : 56;
        this.addPin(
          obs.id,
          obs.nameBn,
          obs.color,
          worldPos,
          pulse,
          () => this.sceneManager.focusObservableStructure(obs.id),
          obs.kind === 'horizon' ? 'horizon' : 'supercluster',
          0,
          prio
        );
      });
    } else if (scale === ScaleLevel.COSMIC_WEB) {
      SUPERCLUSTERS.forEach((sc) => {
        if (sc.id === this.state.activeSuperclusterId) return;
        const worldPos = new THREE.Vector3(...sc.position);
        const prio = PRIORITY_SUPERCLUSTER_IDS.has(sc.id) ? 86 : 64;
        this.addPin(
          sc.id,
          sc.nameBn,
          sc.color,
          worldPos,
          sc.id === 'laniakea' || sc.id === 'shapley',
          () => this.sceneManager.focusSupercluster(sc.id),
          'supercluster',
          0,
          prio
        );
      });

      const active = SUPERCLUSTERS.find((sc) => sc.id === this.state.activeSuperclusterId);
      if (active) {
        getSuperclusterMemberNodes(active).forEach((node) => {
          const isSelected = node.member.id === this.state.activeMemberClusterId;
          const shortLabel = node.member.nameBn
            .replace(/\s*\(.*?\)\s*/g, ' ')
            .replace(/\s*ক্লাস্টার\s*/, ' ')
            .trim();
          this.addPin(
            node.member.id,
            shortLabel || node.member.nameBn,
            active.color,
            node.world,
            isSelected,
            () => this.sceneManager.focusSuperclusterMember(active.id, node.member.id),
            'member',
            0,
            95
          );
        });
      }
    } else if (scale === ScaleLevel.GALAXY_CLUSTER) {
      GALAXIES.forEach((g) => {
        const prio = PRIORITY_GALAXY_IDS.has(g.id) ? 88 : 62;
        this.addPin(
          g.id,
          g.nameBn,
          g.color,
          new THREE.Vector3(...g.position),
          g.id === 'milkyway' || g.id === 'andromeda',
          () => {
            this.sceneManager.transitionToScale(ScaleLevel.GALAXY, { galaxyId: g.id });
            this.cameraCtrl.goToScale(ScaleLevel.GALAXY);
          },
          'galaxy',
          0,
          prio
        );
      });
    } else if (scale === ScaleLevel.GALAXY) {
      const galaxyId = this.state.activeGalaxyId || 'milkyway';
      const gal = GALAXIES.find((g) => g.id === galaxyId);
      const landmarks = gal?.landmarks ?? [];

      landmarks.forEach((lm) => {
        if (lm.id === 'solar_loc') {
          this.addPin(
            lm.id,
            lm.labelBn,
            lm.color,
            SOLAR_GALACTIC_POS.clone(),
            true,
            () => {
              this.sceneManager.transitionToScale(ScaleLevel.STAR_SYSTEM, { systemId: 'solar' });
              this.cameraCtrl.animateTo(0.85, 1.02, 46, [0, 0, 0]);
            },
            'landmark',
            0,
            100
          );
          return;
        }

        const isSelectedLm = this.state.activeGalaxyLandmarkId === lm.id;
        const prio = isSelectedLm
          ? 100
          : lm.id === 'sgr_a' || lm.id === 'm31_double_nucleus' || lm.id === 'm87_star_bh'
          ? 96
          : lm.category === 'bubble'
          ? 90
          : lm.id === 'orion_nebula' || lm.id === 'carina_nebula' || lm.id === 'crab_nebula' || lm.id === 'cygnus_x1_mw'
          ? 82
          : lm.category === 'nebula' || lm.category === 'pulsar'
          ? 68
          : 60;
        this.addPin(
          lm.id,
          lm.labelBn,
          lm.color,
          new THREE.Vector3(...lm.position),
          isSelectedLm || lm.category === 'blackhole',
          () => this.sceneManager.focusGalaxyLandmark(galaxyId, lm.id),
          lm.category === 'nebula' ? 'nebula' : 'landmark',
          0,
          prio
        );
      });
    } else if (scale === ScaleLevel.STAR_SYSTEM) {
      const sysId = this.state.activeSystemId || 'solar';
      const sys = STAR_SYSTEMS_CATALOG[sysId];

      if (sys && sys.planets.length === 0) {
        this.addPin(
          `${sys.id}_star`,
          sys.star.nameBn,
          sys.star.color,
          new THREE.Vector3(0, 0, 0),
          true,
          () => this.sceneManager.focusStarSystemFeature(sys.id, `${sys.id}_star`),
          'landmark',
          sys.star.radius + 1.4,
          96
        );
      }

      this.sceneManager.starSystem.planets.forEach((p) => {
        const isSpecial =
          p.data.id === 'earth' ||
          p.data.id === 'proxima_b' ||
          p.data.id === 't1_e' ||
          p.data.id === 'k_f' ||
          p.data.id === 'cancri55_e' ||
          p.data.id === 'pegasi51_b';
        const prio = p.data.isDwarf ? 72 : 94;
        this.addPin(
          p.data.id,
          p.data.shortNameBn,
          p.data.color,
          p.group.position,
          isSpecial,
          () => this.sceneManager.flyToPlanet(this.sceneManager.starSystem.activeSystemId, p.data.id),
          p.data.isDwarf ? 'dwarf' : 'landmark',
          0,
          prio
        );
      });

      this.sceneManager.starSystem.probes.forEach((probe) => {
        this.addPin(
          probe.data.id,
          probe.data.nameBn,
          probe.data.color,
          probe.group.position,
          false,
          () => this.sceneManager.focusStarSystemFeature(sysId, probe.data.id),
          'probe',
          0,
          64
        );
      });

      const comet = this.sceneManager.starSystem.comets[0];
      if (comet) {
        this.addPin(
          'solar_comet',
          '☄️ ধূমকেতু (হ্যালি)',
          '#7dd3fc',
          comet.bodyGroup.position,
          false,
          () => this.sceneManager.focusStarSystemFeature(sysId, 'solar_comet'),
          'landmark',
          0,
          68
        );
      }
    }
  }

  private addPin(
    id: string,
    text: string,
    color: string,
    worldPos: THREE.Vector3,
    pulse: boolean,
    onClick: () => void,
    kind: ProjectedPin['kind'] = 'landmark',
    yOffset = 0,
    priority = 60
  ): void {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'landmark-pin';
    if (kind === 'dwarf') btn.classList.add('pin-dwarf');
    if (kind === 'probe') btn.classList.add('pin-probe');
    btn.innerHTML = `<span class="pin-dot ${pulse ? 'pulse' : ''}" style="background:${color}; color:${color}"></span><span>${text}</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    this.el.appendChild(btn);
    const halfW = Math.max(48, Math.min(132, text.length * 4.1 + 22));
    this.pins.push({ id, el: btn, worldPos, onClick, kind, yOffset, priority, halfW });
  }

  public update(): void {
    if (!this.state.layers.labels) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cam = this.sceneManager.engine.camera;
    const scale = this.state.currentScale;

    const selectedId =
      this.state.activeStarSystemFeatureId ??
      this.state.activeGalaxyLandmarkId ??
      this.state.activeLocalGalaxyId ??
      this.state.activeMemberClusterId ??
      this.state.activeSuperclusterId ??
      this.state.activeObservableStructureId;

    const topLimit = 104;
    const bottomLimit = h - 78;
    const rightLimit = w >= 900 ? (this.state.showInfo ? w - 418 : w - 108) : w - 24;
    const leftLimit = w >= 900 && this.state.showControls ? 320 : 24;

    const obsAgeNorm = THREE.MathUtils.clamp(this.state.cosmicAge / 13.8, 0, 1);
    const obsScaleFactor = 0.42 + 0.58 * Math.pow(Math.max(0.02, obsAgeNorm), 0.62);

    interface ProjectedCandidate {
      pin: PinEntry;
      x: number;
      y: number;
      prio: number;
      isSelected: boolean;
    }

    const candidates: ProjectedCandidate[] = [];

    this.pins.forEach((pin) => {
      const isSelected = pin.id === selectedId;
      pin.el.classList.toggle('selected', isSelected);
      pin.el.setAttribute('aria-pressed', String(isSelected));

      this.worldTmp.copy(pin.worldPos);
      if (pin.yOffset) this.worldTmp.y += pin.yOffset;

      if (this.state.collisionMode) {
        this.worldTmp.applyMatrix4(this.sceneManager.galaxyCollision.group.matrixWorld);
      } else if (scale === ScaleLevel.OBSERVABLE_UNIVERSE) {
        this.worldTmp.multiplyScalar(obsScaleFactor);
        this.worldTmp.applyMatrix4(this.sceneManager.observableUniverse.group.matrixWorld);
      } else if (scale === ScaleLevel.GALAXY) {
        this.worldTmp.applyMatrix4(this.sceneManager.galaxy.group.matrixWorld);
      } else if (scale === ScaleLevel.COSMIC_WEB) {
        this.worldTmp.applyMatrix4(this.sceneManager.cosmicWeb.group.matrixWorld);
      } else if (scale === ScaleLevel.GALAXY_CLUSTER) {
        this.worldTmp.applyMatrix4(this.sceneManager.localGroup.group.matrixWorld);
      } else if (scale === ScaleLevel.STAR_SYSTEM) {
        if (pin.id === 'solar_comet' && this.sceneManager.starSystem.comets[0]) {
          this.sceneManager.starSystem.comets[0].bodyGroup.getWorldPosition(this.worldTmp);
        } else {
          this.worldTmp.applyMatrix4(this.sceneManager.starSystem.group.matrixWorld);
        }
      }

      this.proj.copy(this.worldTmp).project(cam);
      if (this.proj.z > 1) {
        pin.el.style.opacity = '0';
        pin.el.style.pointerEvents = 'none';
        return;
      }

      let x = (this.proj.x * 0.5 + 0.5) * w;
      let y = (-this.proj.y * 0.5 + 0.5) * h;

      if (x < -40 || x > w + 40 || y < -40 || y > h + 40) {
        pin.el.style.opacity = '0';
        pin.el.style.pointerEvents = 'none';
        return;
      }

      // Keep pins clear of HUD, Controls, Zoom rail & InfoPanel
      const hw = pin.halfW;
      if (scale === ScaleLevel.OBSERVABLE_UNIVERSE && w >= 900) {
        const basePrio = pin.priority ?? 60;
        if (isSelected || basePrio >= 80) {
          x = Math.max(leftLimit + hw + 6, Math.min(rightLimit - hw - 6, x));
          y = Math.max(topLimit, Math.min(bottomLimit, y));
        } else if (x < leftLimit || x > rightLimit || y < topLimit - 8 || y > bottomLimit + 8) {
          pin.el.style.opacity = '0';
          pin.el.style.pointerEvents = 'none';
          return;
        }
      } else if (!isSelected && (x < leftLimit || x > rightLimit || y < topLimit - 10 || y > bottomLimit + 10)) {
        pin.el.style.opacity = '0';
        pin.el.style.pointerEvents = 'none';
        return;
      }

      candidates.push({
        pin,
        x,
        y,
        prio: isSelected ? 1000 : pin.priority ?? 60,
        isSelected,
      });
    });

    candidates.sort((a, b) => b.prio - a.prio);

    const placed: Array<{ x: number; y: number; hw: number }> = [];
    const offsetsHigh = [0, -30, 30, -60, 60];
    const offsetsLow = [0, 30, -30];

    candidates.forEach(({ pin, x, y, prio, isSelected }) => {
      const hw = pin.halfW;
      const minX = leftLimit + hw + 6;
      const maxX = Math.max(minX, rightLimit - hw - 6);
      const finalX = Math.max(minX, Math.min(maxX, x));
      const offsets = isSelected || prio >= 85 ? offsetsHigh : offsetsLow;
      let chosenY: number | null = null;

      for (const dy of offsets) {
        const cy = y + dy;
        if (cy < topLimit || cy > bottomLimit) continue;
        const collides = placed.some(
          (p) => Math.abs(p.y - cy) < 30 && Math.abs(p.x - finalX) < p.hw + hw + 12
        );
        if (!collides) {
          chosenY = cy;
          break;
        }
      }

      if (chosenY === null) {
        if (isSelected) {
          chosenY = Math.max(topLimit, Math.min(bottomLimit, y));
        } else {
          pin.el.style.opacity = '0';
          pin.el.style.pointerEvents = 'none';
          return;
        }
      }

      placed.push({ x: finalX, y: chosenY, hw });
      pin.el.style.left = `${finalX}px`;
      pin.el.style.top = `${chosenY}px`;
      pin.el.style.zIndex = isSelected ? '26' : prio >= 85 ? '18' : '12';
      pin.el.style.opacity = '1';
      pin.el.style.pointerEvents = 'auto';
    });
  }
}
