// Helper used by authored map layouts: paints terrain, places objects with
// validation (no trees on paths, no overlapping solids...), builds fences
// with correct connections and finally produces a MapData.

import { CollisionWorld } from '../collision/CollisionWorld.ts';
import { type Rect, type Vec2, containsPoint, intersects } from '../collision/geometry.ts';
import { type MapData, type MapRegion, type PlacedObject, type TerrainLayerId, TERRAIN_LAYERS } from './MapData.ts';
import { type ObjectKind, fenceKind, hedgeKind, objectDef, worldColliders } from './objectCatalog.ts';
import { Rng } from './rng.ts';
import { TerrainField } from './TerrainField.ts';

export interface PlaceOptions {
  flipX?: boolean;
  /** Skip all validation (authored set pieces). */
  force?: boolean;
  /** Extra clearance (px) around colliders when validating. */
  margin?: number;
  /** Allow the object to sit on these terrain layers (default: grass only). */
  allowTerrain?: TerrainLayerId[];
}

export class MapBuilder {
  readonly w: number;
  readonly h: number;
  readonly T: number;
  readonly rng: Rng;
  readonly terrain: Record<TerrainLayerId, TerrainField>;
  readonly objects: PlacedObject[] = [];
  readonly blockers: Rect[] = [];
  readonly walkableOverrides: Rect[] = [];
  readonly regions: MapRegion[] = [];
  readonly spawnPoints: Vec2[] = [];
  readonly guardPosts: Vec2[] = [];
  /** Areas where scattered (non-forced) solids may not be placed. */
  readonly reserved: Rect[] = [];
  readonly grass: Uint16Array;
  private readonly solids: CollisionWorld;
  private readonly decorTiles: Uint8Array;
  private readonly fenceCells = new Set<number>();
  private readonly hedgeCells = new Set<number>();

  constructor(widthTiles: number, heightTiles: number, tileSize: number, seed: number) {
    this.w = widthTiles;
    this.h = heightTiles;
    this.T = tileSize;
    this.rng = new Rng(seed);
    this.terrain = {
      dirt: new TerrainField(widthTiles, heightTiles),
      cobble: new TerrainField(widthTiles, heightTiles),
      soil: new TerrainField(widthTiles, heightTiles),
      water: new TerrainField(widthTiles, heightTiles),
    };
    this.grass = new Uint16Array(widthTiles * heightTiles);
    this.solids = new CollisionWorld({ x: 0, y: 0, w: widthTiles * tileSize, h: heightTiles * tileSize });
    this.decorTiles = new Uint8Array(widthTiles * heightTiles);
  }

  // --- unit helpers (layouts are written in tile units) ---------------------------

  /** Tile-space coordinate → world pixels. */
  px(t: number): number {
    return t * this.T;
  }

  tileRect(x0: number, y0: number, x1: number, y1: number): Rect {
    return { x: x0 * this.T, y: y0 * this.T, w: (x1 - x0) * this.T, h: (y1 - y0) * this.T };
  }

  // --- terrain ----------------------------------------------------------------------
  // Terrain samples sit at tile centres, so tile-space point p maps to sample p - 0.5.

  path(layer: TerrainLayerId, points: [number, number][], radius: number): void {
    this.terrain[layer].strokePath(
      points.map(([x, y]) => ({ x: x - 0.5, y: y - 0.5 })),
      radius,
    );
  }

  ellipse(layer: TerrainLayerId, cx: number, cy: number, rx: number, ry: number, value = true): void {
    this.terrain[layer].fillEllipse(cx - 0.5, cy - 0.5, rx, ry, value);
  }

  polygon(layer: TerrainLayerId, points: readonly (readonly [number, number])[]): void {
    this.terrain[layer].fillPolygon(points.map(([x, y]) => ({ x: x - 0.5, y: y - 0.5 })));
  }

  fillTiles(layer: TerrainLayerId, x0: number, y0: number, x1: number, y1: number, value = true): void {
    this.terrain[layer].fillRect(x0, y0, x1, y1, value);
  }

  /** Is the world point on a non-grass terrain (optionally expanded by `grow` in [0..0.5])? */
  terrainAt(x: number, y: number, grow = 0.15, layers: readonly TerrainLayerId[] = TERRAIN_LAYERS): boolean {
    return layers.some((l) => this.terrain[l].containsPoint(x, y, this.T, -grow));
  }

  tileIsGrass(tx: number, ty: number): boolean {
    return !this.terrainAt(this.px(tx + 0.5), this.px(ty + 0.5), 0.25);
  }

  // --- objects ---------------------------------------------------------------------

  /** Place an object at tile-space (tx, ty) = its anchor. Returns false if rejected. */
  place(kind: ObjectKind, tx: number, ty: number, opts: PlaceOptions = {}): boolean {
    return this.placePx(kind, this.px(tx), this.px(ty), opts);
  }

  placePx(kind: ObjectKind, x: number, y: number, opts: PlaceOptions = {}): boolean {
    const def = objectDef(kind);
    const colliders = worldColliders(kind, x, y, opts.flipX);
    if (!opts.force && !this.canPlace(x, y, colliders, opts)) return false;
    this.objects.push({ kind, x: Math.round(x), y: Math.round(y), flipX: opts.flipX });
    for (const c of colliders) this.solids.addStatic(c, def.tag);
    if (colliders.length === 0 && def.layer === 'ysort') this.markDecor(x, y);
    return true;
  }

  private canPlace(x: number, y: number, colliders: Rect[], opts: PlaceOptions): boolean {
    const margin = opts.margin ?? 2;
    const allowed = TERRAIN_LAYERS.filter((l) => !(opts.allowTerrain ?? []).includes(l));
    if (x < 0 || y < 0 || x > this.w * this.T || y > this.h * this.T) return false;
    if (colliders.length === 0) {
      // Decorative: one per tile, on grass (unless allowed), not on solids.
      const tx = Math.floor(x / this.T);
      const ty = Math.floor((y - 1) / this.T);
      if (this.decorTiles[ty * this.w + tx]) return false;
      if (this.terrainAt(x, y - 4, 0.1, allowed)) return false;
      if (this.solids.findStatic({ x: x - 4, y: y - 4, w: 8, h: 4 })) return false;
      return true;
    }
    for (const c of colliders) {
      const grown = { x: c.x - margin, y: c.y - margin, w: c.w + margin * 2, h: c.h + margin * 2 };
      if (this.solids.isBlocked(grown)) return false;
      if (this.reserved.some((r) => intersects(r, grown))) return false;
      const corners: [number, number][] = [
        [c.x, c.y],
        [c.x + c.w, c.y],
        [c.x, c.y + c.h],
        [c.x + c.w, c.y + c.h],
        [c.x + c.w / 2, c.y + c.h / 2],
      ];
      if (corners.some(([px, py]) => this.terrainAt(px, py, 0.2, allowed))) return false;
    }
    return true;
  }

  private markDecor(x: number, y: number): void {
    const tx = Math.floor(x / this.T);
    const ty = Math.floor((y - 1) / this.T);
    if (tx >= 0 && ty >= 0 && tx < this.w && ty < this.h) this.decorTiles[ty * this.w + tx] = 1;
  }

  /** Does a solid already overlap this world rect? */
  isSolid(r: Rect): boolean {
    return !!this.solids.findStatic(r);
  }

  /** Try to place one of `kinds` near (cx, cy) up to `count` times within radius (tiles). */
  scatter(kinds: readonly ObjectKind[], cx: number, cy: number, radius: number, count: number, opts: PlaceOptions = {}): number {
    let placed = 0;
    for (let attempt = 0; attempt < count * 8 && placed < count; attempt++) {
      const a = this.rng.range(0, Math.PI * 2);
      const d = Math.sqrt(this.rng.next()) * radius;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if (this.place(this.rng.pick(kinds), x, y, { flipX: this.rng.chance(0.5), ...opts })) placed++;
    }
    return placed;
  }

  // --- fences ------------------------------------------------------------------------

  /** Add fence cells along a horizontal or vertical line of tiles (inclusive). */
  fenceLine(x0: number, y0: number, x1: number, y1: number): void {
    const dx = Math.sign(x1 - x0);
    const dy = Math.sign(y1 - y0);
    let x = x0;
    let y = y0;
    for (;;) {
      this.fenceCells.add(y * this.w + x);
      if (x === x1 && y === y1) break;
      x += dx;
      y += dy;
    }
  }

  /** Fence the perimeter of a tile rectangle, leaving `gaps` open. */
  fenceRect(x0: number, y0: number, x1: number, y1: number, gaps: [number, number][] = []): void {
    this.fenceLine(x0, y0, x1, y0);
    this.fenceLine(x0, y1, x1, y1);
    this.fenceLine(x0, y0, x0, y1);
    this.fenceLine(x1, y0, x1, y1);
    for (const [gx, gy] of gaps) this.fenceCells.delete(gy * this.w + gx);
  }

  /** Turn fence cells into connected fence objects (skipping cells on paths). */
  commitFences(): void {
    const cells = [...this.fenceCells].filter((i) => this.tileIsGrass(i % this.w, Math.floor(i / this.w)));
    const set = new Set(cells);
    for (const i of cells) {
      const x = i % this.w;
      const y = Math.floor(i / this.w);
      const mask =
        (set.has(i - this.w) ? 1 : 0) | (set.has(i + 1) && x + 1 < this.w ? 2 : 0) | (set.has(i + this.w) ? 4 : 0) | (set.has(i - 1) && x > 0 ? 8 : 0);
      this.placePx(fenceKind(mask), this.px(x) + this.T / 2, this.px(y) + this.T - 1, { force: true });
    }
    this.fenceCells.clear();
  }

  // --- hedges ------------------------------------------------------------------------

  addHedge(x: number, y: number): void {
    this.hedgeCells.add(y * this.w + x);
  }

  hasHedge(x: number, y: number): boolean {
    return this.hedgeCells.has(y * this.w + x);
  }

  /** Is any part of tile (x, y) reserved as open space? */
  isReserved(x: number, y: number): boolean {
    const tile = this.tileRect(x, y, x + 1, y + 1);
    return this.reserved.some((r) => intersects(r, tile));
  }

  /** Turn hedge cells into connected hedge objects, dropping clumps smaller than `minCells`. */
  commitHedges(minCells = 1): void {
    const checked = new Set<number>();
    for (const first of [...this.hedgeCells]) {
      if (checked.has(first)) continue;
      checked.add(first);
      const clump = [first];
      for (let k = 0; k < clump.length; k++) {
        const i = clump[k];
        for (const j of [i - 1, i + 1, i - this.w, i + this.w]) {
          if (!this.hedgeCells.has(j) || checked.has(j)) continue;
          checked.add(j);
          clump.push(j);
        }
      }
      if (clump.length < minCells) for (const i of clump) this.hedgeCells.delete(i);
    }
    for (const i of this.hedgeCells) {
      const x = i % this.w;
      const y = Math.floor(i / this.w);
      const mask =
        (this.hasHedge(x, y - 1) ? 1 : 0) | (this.hasHedge(x + 1, y) ? 2 : 0) | (this.hasHedge(x, y + 1) ? 4 : 0) | (this.hasHedge(x - 1, y) ? 8 : 0);
      this.placePx(hedgeKind(mask), this.px(x) + this.T / 2, this.px(y) + this.T - 1, { force: true });
    }
  }

  /** Hedge filling a rectangle of tiles (inclusive). */
  hedgeRect(x0: number, y0: number, x1: number, y1: number): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.addHedge(x, y);
  }

  // --- misc --------------------------------------------------------------------------

  region(id: string, name: string, kind: MapRegion['kind'], x0: number, y0: number, x1: number, y1: number): void {
    this.regions.push({ id, name, kind, bounds: this.tileRect(x0, y0, x1, y1) });
  }

  regionAt(tx: number, ty: number): MapRegion | undefined {
    const x = this.px(tx);
    const y = this.px(ty);
    return this.regions.find((r) => containsPoint(r.bounds, x, y));
  }

  reserve(x0: number, y0: number, x1: number, y1: number): void {
    this.reserved.push(this.tileRect(x0, y0, x1, y1));
  }

  finish(id: string, name: string): MapData {
    return {
      id,
      name,
      tileSize: this.T,
      widthTiles: this.w,
      heightTiles: this.h,
      grass: this.grass,
      terrain: this.terrain,
      objects: this.objects,
      blockers: this.blockers,
      walkableOverrides: this.walkableOverrides,
      spawnPoints: this.spawnPoints,
      guardPosts: this.guardPosts,
      regions: this.regions,
    };
  }
}
