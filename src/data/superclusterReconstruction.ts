/**
 * Data-driven supercluster reconstruction pipeline (issue #6).
 *
 * RA/Dec/redshift -> Cartesian Mpc -> scene units, plus a cloud-in-cell
 * density field. Catalogs without real coordinates keep the procedural VIS
 * fallback; a position derived from coordinates is REC and must never be
 * labeled as an observation.
 */
import { classifyEvidence } from '../core/evidenceClassification';
import type { EvidenceClass } from '../core/evidenceClassification';
import type { SuperclusterData } from '../core/types';
import { sphericalToCartesian } from '../physics/coordinates';

export const H0_KM_S_MPc = 70;
export const C_KM_S = 299792.458;
export const SCENE_UNITS_PER_MPC = 0.75;

export interface ReconstructedPosition {
  x: number;
  y: number;
  z: number;
  distanceMpc: number;
  evidence: EvidenceClass;
}

/** Hubble-law distance for a small redshift; returns null for invalid input. */
export function redshiftToDistanceMpc(redshift: number | null | undefined, h0 = H0_KM_S_MPc): number | null {
  if (typeof redshift !== 'number' || !Number.isFinite(redshift) || redshift < 0 || h0 <= 0) return null;
  return (C_KM_S * redshift) / h0;
}

export function reconstructedDistanceMpc(sc: SuperclusterData): number | null {
  const coords = sc.realCoordinates;
  if (!coords) return null;
  if (typeof coords.distanceMpc === 'number' && coords.distanceMpc > 0 && Number.isFinite(coords.distanceMpc)) {
    return coords.distanceMpc;
  }
  return redshiftToDistanceMpc(coords.redshift);
}

/** Cartesian scene position from the catalog sky coordinates, if available. */
export function reconstructedPosition(sc: SuperclusterData): ReconstructedPosition | null {
  const coords = sc.realCoordinates;
  const distanceMpc = reconstructedDistanceMpc(sc);
  if (!coords || distanceMpc === null) return null;
  if (typeof coords.raDeg !== 'number' || typeof coords.decDeg !== 'number') return null;
  if (!Number.isFinite(coords.raDeg) || !Number.isFinite(coords.decDeg)) return null;

  const cart = sphericalToCartesian(coords.raDeg, coords.decDeg, distanceMpc * SCENE_UNITS_PER_MPC);
  const evidence = classifyEvidence({
    boundaryKind: sc.boundary?.kind,
    hasRealCoordinates: true,
    hasMeasurement: Boolean(sc.mass),
  });
  return { ...cart, distanceMpc, evidence };
}

export interface DensityField {
  grid: Float64Array;
  size: number;
  origin: [number, number, number];
  cellSize: number;
  mean: number;
  min: number;
  max: number;
}

/** Cloud-in-cell deposition onto a cubic grid; weights default to 1. */
export function cloudInCellDensity(
  points: Array<{ x: number; y: number; z: number; weight?: number }>,
  size = 16,
): DensityField {
  if (!Number.isInteger(size) || size < 2) throw new Error('density grid size must be >= 2');
  if (points.length === 0) {
    return { grid: new Float64Array(size ** 3), size, origin: [0, 0, 0], cellSize: 1, mean: 0, min: 0, max: 0 };
  }

  const axes = (['x', 'y', 'z'] as const).map((axis) => {
    const values = points.map((p) => p[axis]);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const span = Math.max(hi - lo, 1e-9);
    return { lo, cellSize: span / (size - 1) };
  });
  const origin: [number, number, number] = [axes[0].lo, axes[1].lo, axes[2].lo];
  const cellSize = Math.max(axes[0].cellSize, axes[1].cellSize, axes[2].cellSize);
  const grid = new Float64Array(size ** 3);
  const index = (i: number, j: number, k: number) => (k * size + j) * size + i;

  for (const point of points) {
    const coords = [point.x, point.y, point.z].map((value, axis) =>
      Math.max(0, Math.min(size - 1.0000001, (value - origin[axis]) / cellSize)),
    );
    const base = coords.map(Math.floor);
    const frac = coords.map((value, axis) => value - base[axis]);
    for (let dz = 0; dz <= 1; dz++) {
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = 0; dx <= 1; dx++) {
          const weight =
            (dx ? frac[0] : 1 - frac[0]) *
            (dy ? frac[1] : 1 - frac[1]) *
            (dz ? frac[2] : 1 - frac[2]) *
            (point.weight ?? 1);
          const i = Math.min(size - 1, base[0] + dx);
          const j = Math.min(size - 1, base[1] + dy);
          const k = Math.min(size - 1, base[2] + dz);
          grid[index(i, j, k)] += weight;
        }
      }
    }
  }

  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const value of grid) {
    min = Math.min(min, value);
    max = Math.max(max, value);
    sum += value;
  }
  return { grid, size, origin, cellSize, mean: sum / grid.length, min, max };
}

/** Relative overdensity delta = (rho - mean) / mean. */
export function densityContrast(field: DensityField): Float64Array {
  if (field.mean <= 0) return new Float64Array(field.grid.length);
  const out = new Float64Array(field.grid.length);
  for (let i = 0; i < field.grid.length; i++) out[i] = (field.grid[i] - field.mean) / field.mean;
  return out;
}

export interface ReconstructionResult {
  id: string;
  center: [number, number, number] | null;
  distanceMpc: number | null;
  evidence: EvidenceClass;
  boundaryKind: string;
  source: string;
}

/**
 * Reconstruct every supercluster. Missing real coordinates fall back to the
 * original scene approximation and are explicitly tagged VIS.
 */
export function reconstructSuperclusters(superclusters: SuperclusterData[]): ReconstructionResult[] {
  return superclusters.map((sc) => {
    const position = reconstructedPosition(sc);
    if (position) {
      return {
        id: sc.id,
        center: [position.x, position.y, position.z],
        distanceMpc: position.distanceMpc,
        evidence: position.evidence,
        boundaryKind: sc.boundary?.kind ?? 'density_isosurface',
        source: sc.mass?.source ?? sc.sourceName,
      };
    }
    return {
      id: sc.id,
      center: null,
      distanceMpc: null,
      evidence: 'VIS',
      boundaryKind: 'approximate_visual',
      source: sc.sourceName,
    };
  });
}
