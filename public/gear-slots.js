export const GEAR_SLOTS = ['helm', 'armor', 'arms', 'legs', 'mantle'];
export const GEAR_COLOR_STEPS = 11;
export const GEAR_COLOR_KEYS = { helm: 'helmColor', armor: 'body', arms: 'armsColor', legs: 'legsColor', mantle: 'outfit' };
export const OUTFIT_COLORS = Object.values(GEAR_COLOR_KEYS);
export const WARDROBE_COLOR_KEYS = [...OUTFIT_COLORS, 'wingColor'];

export function chosenColor(look, key) {
  if (key !== 'setColor') return look[key] ?? 0;
  const color = look[OUTFIT_COLORS[0]] ?? 0;
  return OUTFIT_COLORS.every(slot => (look[slot] ?? 0) === color) ? color : null;
}

export function pickGear(look, key, index) {
  if (key === 'setColor') return { ...look, ...Object.fromEntries(OUTFIT_COLORS.map(slot => [slot, index])) };
  const next = { ...look, [key]: index };
  if (key === 'cls') {
    for (const slot of GEAR_SLOTS) delete next[slot];
    for (const color of OUTFIT_COLORS) delete next[color];
    next.body = next.outfit = 0;
  }
  if (key === 'helm' || key === 'cls') next.hat = 0;
  if (key === 'mantle' || key === 'cls') next.back = 0;
  return next;
}
