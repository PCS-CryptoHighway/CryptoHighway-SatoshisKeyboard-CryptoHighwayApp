// Where the streak flame stands over a key: centred on it, its bottom on the key's top edge, so the flame and its
// "Day N" line never cover the key's own legend (Blok 116 b: the old box overlapped the key by 70% of its height).
export type KeyBox = { left: number; top: number; width: number; height: number }

export function flameAnchor(key: KeyBox): { x: number; bottom: number } {
  return { x: key.left + key.width / 2, bottom: key.top }
}
