import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASKET, PIP, TIRED } from '../src/characters/characterDefs.ts';
import { buildBasketSheet } from '../tools/pixel/basket.mjs';
import { buildTiredSheet } from '../tools/pixel/tired.mjs';
import { buildFoxSheet } from '../tools/pixel/fox.mjs';

test('no fox frame is cut off: its edge pixels are all empty', () => {
  const { frameWidth: w, frameHeight: h, framesPerRow } = PIP;
  const sheet = buildFoxSheet();
  assert.deepEqual([sheet.w, sheet.h], [w * framesPerRow, h * 10]);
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

test('the basket has a frame for every fox frame in each state, and none is cut off', () => {
  const { frameWidth: w, frameHeight: h } = BASKET;
  const sheet = buildBasketSheet();
  assert.equal(BASKET.framesPerLevel, PIP.framesPerRow * 10);
  assert.deepEqual([sheet.w, sheet.h], [w * PIP.framesPerRow, h * 10 * BASKET.levels]);
  for (let y = 0; y < sheet.h; y++)
    for (let x = 0; x < sheet.w; x++) {
      if (x % w > 0 && x % w < w - 1 && y % h > 0 && y % h < h - 1) continue;
      assert.equal(sheet.get(x, y)[3], 0, `frame ${Math.floor(x / w)},${Math.floor(y / h)} touches its edge`);
    }
});

test('tired faces only ever cover the fox itself, in every frame', () => {
  const fox = buildFoxSheet();
  const tired = buildTiredSheet();
  assert.equal(TIRED.framesPerLevel, PIP.framesPerRow * 10);
  assert.equal(TIRED.puffEvery.length, TIRED.levels);
  // The tongue is out for less than a seventh of the time.
  TIRED.puffEvery.forEach((every, i) => assert.ok(TIRED.tongueSeconds / (every * TIRED.tonguePuffs[i]) < 1 / 7));
  assert.deepEqual([tired.w, tired.h], [fox.w, fox.h * TIRED.levels * 2]);
  for (let y = 0; y < tired.h; y++) for (let x = 0; x < tired.w; x++) if (tired.get(x, y)[3]) assert.equal(fox.get(x, y % fox.h)[3], 255, `${x},${y}`);
});
