import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIP } from '../src/characters/characterDefs.ts';
import { buildFoxSheet } from '../tools/pixel/fox.mjs';

test('no fox frame is cut off: its edge pixels are all empty', () => {
  const { frameWidth: w, frameHeight: h, framesPerRow } = PIP;
  const sheet = buildFoxSheet();
  assert.deepEqual([sheet.w, sheet.h], [w * framesPerRow, h * 6]);
  for (let y = 0; y < sheet.h; y++) {
    for (let x = 0; x < sheet.w; x++) {
      const fx = x % w;
      const fy = y % h;
      // The ground shadow may reach the bottom row.
      if (fx > 0 && fx < w - 1 && fy > 0) continue;
      assert.equal(sheet.get(x, y)[3], 0, `frame ${Math.floor(x / w)}, row ${Math.floor(y / h)} touches its edge`);
    }
  }
});
