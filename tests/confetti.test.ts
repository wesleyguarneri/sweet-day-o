import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Confetti } from '../src/ui/confetti.ts';

for (const [w, h] of [[427, 267], [130, 260], [1280, 720]]) {
  test(`confetti fills a ${w}x${h} screen from both sides, then clears up`, () => {
    const c = new Confetti();
    const seen = new Set<number>();
    let most = 0;
    let highest = h;
    let t = 0;
    for (; t < 40 && !c.done; t += 1 / 60) {
      c.update(1 / 60, w, h);
      most = Math.max(most, c.pieces.length);
      if (t < 1.4) for (const p of c.pieces) highest = Math.min(highest, p.y);
      if (Math.abs(t - 2) < 0.01) for (const p of c.pieces) if (p.x >= 0 && p.x < w) seen.add(Math.floor((p.x / w) * 6));
    }
    assert.equal(seen.size, 6, 'all across the screen');
    assert.ok(highest < h * 0.35, `highest ${highest}`);
    assert.ok(most > 120 && most < 900, `${most} pieces at most`);
    assert.ok(c.done && t < 30, `done after ${t.toFixed(1)} s`);
  });
}
