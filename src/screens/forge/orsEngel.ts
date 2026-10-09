// A forge refusal without the Server's own sentence: since Server Blok 125 (KARAR 85) a strike refusal carries
// `details { blocker, en, tr }` and Anvil reads that first; a raced strike ({ blocker } only), an older server or a
// preview without `blockerText` lands here. The line comes from the Server catalog `ors` (a verbatim copy), by the
// same table iOS reads (SKOrsServisi.swift › SKOrsEngelMetni). The Server keeps `ors:engel.copyyok`/`boostyok` byte for
// byte its engelMetni (DERSLER KARAR 83 d); `engel.goldyok` and `hata.yetersiz` are its "price not known" lines. A code
// the table does not know reads the general line, never an invented reason.
const ORS_ENGEL: Record<string, string> = {
  MASTER_MISSING: 'engel.masteryok',
  MASTER_LEVEL: 'engel.masterseviye',
  MASTER_TIER: 'engel.masterkademe',
  KEYS_REQUIRED: 'engel.standardbitti',
  MATERIAL_REQUIRED: 'engel.malzeme',
  NO_COPY_SCROLL: 'engel.copyyok',
  NO_BOOST_SCROLL: 'engel.boostyok',
  NO_GOLD: 'engel.goldyok',
  NO_FUNDS: 'hata.yetersiz',
  KEYBOARD_NOT_FOUND: 'engel.esyayok',
  LEGEND_LOST: 'engel.kayip',
  TRIAL: 'engel.trial',
  MAX: 'engel.tepe',
}

export function orsEngelKey(code: string): string {
  return `ors:${ORS_ENGEL[code] ?? 'engel.genel'}`
}
