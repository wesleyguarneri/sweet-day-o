/** Phones and tablets: the main way of pointing is a finger. Touchscreen laptops with a mouse don't count. */
const coarse = window.matchMedia('(pointer: coarse)');

export function isTouchDevice(): boolean {
  return coarse.matches;
}

export function onTouchDeviceChange(fn: () => void): void {
  coarse.addEventListener('change', fn);
}
