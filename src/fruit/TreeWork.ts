// Foxes working at tree trunks. An ordinary tree takes one fox and a quick
// shake. A great tree takes two, one on each side, and a triple tree a third
// in front: they struggle with it until everyone needed is there.

import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import type { LocalPlayer, PlayerManager } from '../players/PlayerManager.ts';
import type { FruitSystem, FruitTree } from './FruitSystem.ts';
import { type Side, pickSide, sideOf, sideSpot } from './treeSides.ts';

/** What pressing the button at a tree would do: shake it, or nothing because this side is taken. */
export type TreeAction = 'shake' | 'otherside';

const PLACES: readonly Side[] = [-1, 0, 1];

export class TreeWork {
  private readonly world: CollisionWorld;
  private readonly box: Rect;
  private readonly fruit: FruitSystem;
  private readonly foxes: PlayerManager;

  constructor(world: CollisionWorld, box: Rect, fruit: FruitSystem, foxes: PlayerManager) {
    this.world = world;
    this.box = box;
    this.fruit = fruit;
    this.foxes = foxes;
  }

  /** What this fox's button would do at the tree next to it, if any. */
  actionFor(p: LocalPlayer): TreeAction | null {
    const tree = p.effort?.kind === 'heave' ? null : this.fruit.treeInReach(p.character);
    if (!tree?.state.hangingCount) return null;
    if (!tree.great || this.sideFor(p, tree) !== null) return 'shake';
    return this.held(tree, sideOf(tree, p.character), p) ? 'otherside' : null;
  }

  /** The button was pressed away from any fruit. On a guest's computer only the fox reacts; the host drops the fruit. */
  press(p: LocalPlayer, host: boolean): void {
    const tree = p.effort ? null : this.fruit.treeInReach(p.character);
    if (!tree || !tree.state.canShake || !tree.state.hangingCount) return;
    const side = this.sideFor(p, tree);
    if (tree.great && side === null) return;
    const at = side === null ? null : sideSpot(tree, side);
    this.foxes.brace(p, tree.great ? 'heave' : 'shake', side ?? sideOf(tree, p.character), at);
    if (host && !tree.great) this.fruit.shake(tree, this.everyone());
  }

  /** Host: a guest shook the tree next to (x, y). Struggling with a great tree shows in the guest's pose instead. */
  remoteShake(at: Vec2): void {
    const tree = this.fruit.treeInReach(at);
    if (tree && !tree.great) this.fruit.shake(tree, this.everyone());
  }

  /** Call every frame. Only the host makes great trees drop their fruit. */
  update(dt: number, host: boolean): void {
    for (const tree of this.fruit.trees) {
      if (!tree.great) continue;
      const at = this.holding(tree);
      if (!at) continue;
      if (host && at >= this.needed(tree) && tree.state.hangingCount && tree.state.canShake) this.fruit.shake(tree, this.everyone());
      else if (tree.state.hangingCount) this.fruit.strain(tree, dt);
      // It gave way: both foxes finish with a proper shake.
      if (!tree.state.hangingCount) for (const p of this.foxes.players) if (p.effort?.kind === 'heave' && this.at(tree, p)) this.foxes.finishHeave(p);
    }
  }

  /** For a struggling fox: how many foxes are at its tree, and how many it takes. */
  progress(p: LocalPlayer): { at: number; of: number } | null {
    const tree = this.fruit.treeInReach(p.character);
    return tree?.great ? { at: this.holding(tree), of: this.needed(tree) } : null;
  }

  /** Never more foxes than there are, so a tree still works after somebody has left the round. */
  private needed(tree: FruitTree): number {
    return Math.min(tree.hands, this.foxes.players.length);
  }

  /** How many places at this tree have a struggling fox. */
  private holding(tree: FruitTree): number {
    return PLACES.filter((side) => this.held(tree, side)).length;
  }

  private everyone(): Vec2[] {
    return this.foxes.players.map(({ character: c }) => ({ x: c.x, y: c.y }));
  }

  private sideFor(p: LocalPlayer, tree: FruitTree): Side | null {
    return pickSide(this.world, this.box, tree, { x: p.character.x, y: p.character.y }, (s) => tree.great && this.held(tree, s, p));
  }

  private at(tree: FruitTree, p: LocalPlayer): boolean {
    return this.fruit.treeInReach(p.character) === tree;
  }

  /** Is a fox other than `except` struggling on this side? */
  private held(tree: FruitTree, side: Side, except?: LocalPlayer): boolean {
    return this.foxes.players.some(
      (p) => p !== except && p.stunned === 0 && p.character.motor.effort === 'heave' && sideOf(tree, p.character) === side && this.at(tree, p),
    );
  }
}
