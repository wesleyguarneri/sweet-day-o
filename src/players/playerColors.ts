// Player identity colours (mirror of PLAYER_COLORS in tools/pixel/palette.mjs).
// Player n wears scarf colour n-1 and uses the fox_<n>.png sheet.

export const MAX_LOCAL_PLAYERS = 5;

export const PLAYER_COLORS: readonly { name: string; main: number; dark: number }[] = [
  { name: 'teal', main: 0x3cc0b4, dark: 0x238a86 },
  { name: 'red', main: 0xec5a5e, dark: 0xb02e3e },
  { name: 'yellow', main: 0xf4c838, dark: 0xc08a18 },
  { name: 'purple', main: 0xa070e0, dark: 0x6c44b0 },
  { name: 'blue', main: 0x4c90ec, dark: 0x2a5cb4 },
];
