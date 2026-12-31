// The Sweet Day-O master palette. Every asset draws from these ramps so the
// world reads as one cohesive piece of art. Ramps are ordered dark → light.

export const OUTLINE = '#2b1d2e'; // warm plum-black used for object outlines
export const SHADOW = '#1a2a1a48'; // translucent ground shadow

export const GRASS = {
  deep: '#3d8a3f',
  dark: '#4f9d40',
  base: '#6bbd4e',
  light: '#86cf5a',
  highlight: '#a6e070',
};

export const DIRT = ['#7a4f2e', '#9c6a3c', '#b9844c', '#cf9d5f', '#e2b878'];
export const COBBLE = ['#6b6470', '#8d8794', '#aea7b1', '#cdc6cc', '#e4dee0'];
export const SOIL = ['#4e3020', '#6a4129', '#835335', '#9d6842'];

export const WATER = {
  edge: '#2c5d7c',
  deep: '#2f74b5',
  base: '#3f8fd0',
  shallow: '#62b0e4',
  sparkle: '#b8e6fa',
  foam: '#eafaff',
};

export const WOOD = ['#4a2e1e', '#6e4529', '#935f36', '#b67d47', '#d6a066'];
export const BARK = ['#3f2a20', '#5c3b26', '#7c5233', '#9a6a42'];
export const STONE = ['#4c4f5e', '#6b7080', '#8c93a3', '#b2b9c6', '#d6dbe2'];
export const MOSS = ['#4a7a34', '#6a9c3e'];

export const LEAF = ['#1f5232', '#2c6e38', '#3f8c3c', '#5aa845', '#7ec558', '#a4de72'];
export const LEAF_CHERRY = ['#2a5a30', '#367a3a', '#4c9844', '#6cb551', '#93d066', '#bfe88a'];
export const PINE = ['#163f33', '#1f5a3e', '#2c744a', '#3f8f55', '#5aab66'];
export const BUSH = ['#24603a', '#337d40', '#48994a', '#66b555', '#8fd06a'];

export const FRUIT = {
  apple: ['#8f1d2c', '#c9303c', '#ec5a55', '#ffb0a0'],
  orange: ['#a4501a', '#e07a22', '#f8a640', '#ffe0a0'],
  pear: ['#6a7a20', '#a8b832', '#d2df5a', '#f4f8b0'],
  cherry: ['#5e0f26', '#a01838', '#d63a56', '#ffb4c0'],
  peach: ['#b0543e', '#ec8a68', '#f9b48c', '#ffe4cc'],
  berry: ['#3a2060', '#5a3a9a', '#8a6ad0', '#d0c0ff'],
};

export const ROOF_RED = ['#5e1c28', '#8c2a32', '#b8403e', '#d8634e', '#ef8a66'];
export const ROOF_BLUE = ['#1e2c5a', '#2c4683', '#3d63ad', '#5a87cf', '#86b0e6'];
export const ROOF_GREEN = ['#1e4a3a', '#2a6a4a', '#3f8a5a', '#5aa86c'];
export const WALL = ['#8a6e58', '#b89878', '#dcc29c', '#f1e2c2', '#fff6e0'];
export const BARN_RED = ['#5a1a22', '#862a2e', '#ad3c38', '#cc5646'];
export const GLASS = ['#2e4a6e', '#5a8ac0', '#a6d4f2', '#e6f6ff'];
export const GOLD = ['#8a5a10', '#c88a1c', '#f0bc3a', '#ffe68a'];
export const HAY = ['#8a6418', '#b88e28', '#dcb43e', '#f4d870'];

export const FLOWERS = {
  red: ['#a61e3a', '#e2405a', '#ff8a9a'],
  yellow: ['#c48a10', '#f4c430', '#fff08a'],
  blue: ['#3a4aa8', '#6a84e0', '#b4c8ff'],
  white: ['#b8b8c8', '#f2f2f6', '#ffffff'],
  pink: ['#b8487a', '#ec7ab0', '#ffc0dc'],
  purple: ['#5a2a8a', '#8a52c4', '#c8a0f0'],
};

// Player colours (scarf + UI tag). Index 0 = player 1. Mirrored in
// src/players/playerColors.ts.
export const PLAYER_COLORS = [
  { name: 'teal', s: '#3cc0b4', S: '#238a86' },
  { name: 'red', s: '#ec5a5e', S: '#b02e3e' },
  { name: 'yellow', s: '#f4c838', S: '#c08a18' },
  { name: 'purple', s: '#a070e0', S: '#6c44b0' },
  { name: 'blue', s: '#4c90ec', S: '#2a5cb4' },
];
