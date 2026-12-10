/**
 * Celestial reference-frame transforms shared with the L0 studio.
 * The implementation has one owner (src/physics/coordinates.ts); this module
 * only re-exports it into the Explorer's import graph.
 */
export {
  COORDINATE_EPOCH,
  icrsToGalactic,
  galacticToIcrs,
  galacticToSupergalactic,
  supergalacticToGalactic,
  sphericalToCartesian,
  cartesianToSpherical,
  cartesianToIcrs,
  cartesianSupergalacticToIcrs,
  transformEquatorialCoordinates,
} from '../../../../src/physics/coordinates';
export type { CoordinateFrame, EquatorialCoord } from '../../../../src/physics/coordinates';
