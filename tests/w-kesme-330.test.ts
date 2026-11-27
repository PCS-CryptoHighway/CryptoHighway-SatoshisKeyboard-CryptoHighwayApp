// Web Blok 330 (KARAR 91; DENETIM-TR-ONAY-41-SERVER-WEB-2026-10-15.md §I (c), §L "ayrı dilim adayı"): the apostrophe is
// one character in EN and TR, the straight ' (U+0027); the curly ’ (U+2019) is written as an apostrophe in no catalog.
// Quotes “ ” and dashes are outside the rule (KARAR 91). Blok 322 swept info.json (R4) and web-overrides.json (R5); this
// block sweeps the web's own catalogs, EN and TR.
//   K1 no catalog value under src/i18n/{en,tr}/ carries ’ (info.json included, the Server's mirror), keys named.
//   K2 the legal-text exception, by name (KARAR 90, 92: the Reader's legal text is not rewritten by a block): only a
//      key the surface table keeps as `why: "legal"` may stay curly. None needs to today — the first-launch notice,
//      Terms and Privacy are the Server's (src/api/legal.ts), and the two kept licence lines are already straight —
//      so LEGAL is empty; an entry must be a legal keep and must still carry the mark (self-closing).
//   K3 the strings that carried ’ at e8f98c3 changed by the apostrophe only: TR 13 marks in 11 keys / 7 files (the
//      "Satoshi's Keyboard" brand 10 + forge «Master'ın / Master'ı / Master'a» 3), EN 149 marks in 135 keys / 24 files; every
//      other key and value is the same, both languages. A mark-only change is not a new TR line (KARAR 91 is the
//      approved rule; TR reading 41 counted "kıvrık kesme" as a criterion), so nothing joins the unapproved ledger.
//   K4 the surface table (src/i18n/surface-map.json) writes no ’ either: its replacement texts and kept phrases are
//      straight. Its match patterns may still accept ['’] — they read text, they do not write it (named, not swept).
// Not catalogs, not swept, named: the presenter panel (src/presenter, an EN-only demo tool, not a product surface) and
// the readers that accept either mark (src/i18n/sayiEki.ts, surface.ts sentence end).
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const LANGS = ['en', 'tr'] as const
type Lang = (typeof LANGS)[number]
const BASE = 'e8f98c3'
const CURLY = '’'
const marks = (v: string) => v.split(CURLY).length - 1
// Web Blok 325 (KARAR 104 b; TR read 45 ONAY): three TR values changed their role word, not their apostrophe;
// w-crowd-325 B1 pins the new text. Named here, by language, file and key; every other value keeps K3's rule.
const REWORDED_325: readonly string[] = ['tr/info.json ch.item.offers.how.1', 'tr/info.json ch.item.offers.what', 'tr/transparency.json today.queue']
// Web Blok 349 D-2 (orkestra KARAR; plan §0.3 VIRTUAL $, KARAR 52 g; TR read 57 ONAY): the wallet balance label, EN and
// TR; w-laser-349 D1 pins the new text.
const REWORDED_349: readonly string[] = [
  'en/account.json game.usd', 'tr/account.json game.usd', 'tr/account.json wallet.eyebrow', 'tr/liveForge.json recipe.usd',
  // KARAR 114 (a) L4 (w-laser-349 L1 pins the text): the SK LFK run's one name.
  ...['tab.reflex', 'runs.reflex', 'focus.reflexOnly', 'focus.banner.reflexOnly'].flatMap((k) => [`en/lfk.json ${k}`, `tr/lfk.json ${k}`]),
  // TR read 57 §B-2 (w-laser-349 B1 pins the text): three more lines name the run LASER.
  ...['lfk.json items.empty', 'livePlay.json drops.nextReflexRoll', 'livePlay.json grade.reflex'].flatMap((fk) => [`en/${fk}`, `tr/${fk}`]),
  // TR read 58 §B-3 (w-laser-349 Z1 pins the text): the HUD drop roll says «atış».
  'tr/lfk.json reflex.nextRoll', 'tr/lfk.json reflex.rollsDone',
]
// Web birlesim 1022: w-kesme-252 came in beside 330 and carries two blocks that reworded lines after e8f98c3. Blok 239
// (w-hal-239 pins the text): the signed-out and offline lines. Blok 213 G-5 (w-ayna-213 / w-tr-onay-6 pin the text): the
// forge ladder lines name the exchange by role and TR says «tavanı».
const REWORDED_252: readonly string[] = [
  ...['account.json server.signedOut', 'account.json server.offline', 'btcfall.json status.offline', 'forge.json ladder.real.pal'].flatMap((fk) => [`en/${fk}`, `tr/${fk}`]),
  'tr/forge.json ladder.real.ancientLegendary', 'tr/forge.json ladder.real.primal',
]
// Web Blok 376 (w-ayna-376 A1/G1 pin the text): the ⓘ mirror moved to Server origin/sk 16c91987, whose approved lines
// rewrote info.json keys (EN 30, TR 54: LASER, «Sanal $», wallet.activity, «koruyucu», trial clock …), and the agent
// glossary's keeper line followed Server ajan:sozluk.keeper. Named by the mirror they replaced (003f14b, the last
// 02904ccb mirror on main): exactly the info.json keys whose value moved from it, plus the one glossary line.
const MIRROR_BEFORE_376 = '003f14b'
const REWORDED_376: readonly string[] = [
  ...LANGS.flatMap((lang) => {
    const was = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${MIRROR_BEFORE_376}:src/i18n/${lang}/info.json`], { encoding: 'utf8', maxBuffer: 1 << 26 })) as Record<string, string>
    const now = json<Record<string, string>>(`src/i18n/${lang}/info.json`)
    return Object.keys(was).filter((k) => was[k] !== now[k]).map((k) => `${lang}/info.json ${k}`)
  }),
  'tr/agent.json glossary.keeper',
  // Web Blok 452 (tests/w-marka-452.test.ts M1/M2/B1 pin the text): EN says the role, not Metaplex / Jupiter, and the
  // battery by its mode (Fun/Ranked), as TR and the Server already do.
  'en/fx.json transform.minted', 'en/inventory.json toast.cosmeticMinted', 'en/lfk.json toast.minted', 'en/terminalScreen.json token.verified',
  'en/agent.json count.playBattery', 'en/agent.json count.playBatteries', 'en/liveAccount.json gold.playBattery',
  'en/liveAccount.json gold.craftBattery', 'en/liveAccount.json sol.craftFee', 'en/liveTerminal.json battery.play', 'en/liveTerminal.json battery.craft',
  // Web Blok 457 (w-profil-imza-457 pins the text): the PnL card names the game server's Ed25519 key, not a browser
  // session key (core/imza.ts: a browser record is never shown as signed).
  'en/account.json card.signed',
  // Web Blok 386 (w-ayna-386 A2/G1 and w-tr-lfk-odul L3 pin the text): the glossary's leverage and packs lines follow
  // Server ajan:sozluk.* (KARAR 118 a «teçhizat», KARAR 59 e «oran»); the ors copy's defter.bos (Server a79230ba); the LFK
  // sigil base and drop affix follow iOS SKLfk «düşüş oranı» (KARAR 118 d). The mirror's info.json lines are in the
  // computed list above (003f14b → now).
  'tr/agent.json glossary.leverage', 'tr/agent.json glossary.packs', 'tr/ors.json defter.bos',
  'tr/lfk.json base.sigil.passive', 'tr/lfk.json base.sigil.describe', 'tr/lfk.json affix.drop',
  // Web Blok 388 (w-soz-388 S pins the text): the web's own lines, one word each (KARAR 118 a, 59 e).
  'tr/agent.json says.bigLiquidation', 'tr/eventsScreen.json header.intro',
  // Web Blok 401 (w-soz-401 A1 pins the text): the LFK loadout card says TEÇHİZAT (KARAR 120 b).
  'tr/lfk.json items.loadout',
  // Web Blok 388 §D (TR read 84 §D-1; w-soz-388 E1 pins the text): odds «oran», LFA drop chance «düşüş oranı».
  'tr/forge.json log.empty', 'tr/forge.json log.col.odds', 'tr/livePlay.json drops.chanceAt', 'tr/mergeFall.json ladder.foot',
  // Web Blok 391 (KARAR 121 wave 1; TR read 87; tests/w-ek-391.test.ts + tools/ek391/ek_391_guard.py Y4 pin the bytes): every
  // web TR catalog line the wave rewrote, named by its anchor file (the Server's ⓘ and terminal copy lines are mirrored).
  ...(JSON.parse(readFileSync(join(ROOT, 'tools/ek391/ek391_capa.json'), 'utf8')) as Array<{ dosya: string; anahtar: string }>)
    .filter((c) => c.dosya.startsWith('src/i18n/'))
    .map((c) => `${c.dosya.slice('src/i18n/'.length)} ${c.anahtar}`),
  // Web Blok 436-W (KARAR 131; TR read 100; w-soz-436 H1 pins the bytes): the Reforge fail note says used up + spent.
  // The three ⓘ lines it brings are in the computed mirror list above (003f14b → now).
  'en/forge.json recipe.failNote', 'tr/forge.json recipe.failNote',
  // Web Blok 449-W (Server 426 bf4a04bb, KARAR 123 S2, approval 94-S; i18n-parite + w-ayna-146 A2 pin the bytes): the ors
  // copy says «reforge işlemi». Its 21 ⓘ lines are in the computed mirror list above (003f14b → now).
  'tr/ors.json durum.kapali',
  // Web Blok 471 (Server 466 fee80f77 + iOS 469; TR reads 116 / 113 / 118; tests/w-ayna-471.test.ts pins the bytes): the LFK
  // dice line and the forge record name Quantum Reforge (KARAR 57 f) and the boards join hint says «Royale maçı» (KARAR 123 S2, Server boards copy).
  // Its ⓘ lines are in the computed mirror list above (003f14b → now).
  'en/lfk.json detail.dice', 'en/m4.json items.log.title', 'tr/boards.json katil.arena',
  // TR read 118 §B: the + roll number says «atış» (w-ayna-471 A2/A3 + w-laser-349 Z2 pin the text).
  'tr/lfk.json toast.plusOkBody', 'tr/lfk.json toast.plusFailBody', 'tr/m4.json items.log.plusOk', 'tr/m4.json items.log.plusFail',
  // Web Blok 475 (TR read 118 §B/§E, no iOS/RN twin; tests/w-zar-475.test.ts pins the bytes): EN names Quantum Reforge, the roll says «atış».
  'en/m4.json code.FORGE_NOT_OPEN', 'en/m4.json mf.dropsPending', 'tr/m4.json items.log.checked',
  'tr/packs.json recent.meta', 'tr/packs.json recent.meta.soldBack', 'tr/liveForge.json dice.untilReveal',
  // Web Blok 481 (TR read 120 Y-1; tests/w-zar-481.test.ts pins the bytes): the Packs roll rows say «atış».
  'tr/packs.json header.blurb', 'tr/packs.json header.blurbServer', 'tr/packs.json recent.empty',
  'tr/paket.json alt', 'tr/paket.json defterBos', 'tr/paket.json defterBosKapi',
  // Web Blok 493 (KARAR 57 f; tests/w-reforge-493.test.ts pins the bytes): EN names the screen Quantum Reforge and the act
  // reforge (nav, guide, trial end, vote weight, agent); TR's three live lines and the agent help follow (Server ⓘ «reforge KEYS'i»).
  'en/account.json nfts.empty', 'en/agent.json route.forge', 'en/agent.json glossary.forge',
  'en/agent.json glossary.craft', 'en/agent.json help.game', 'en/agent.json trial.running', 'en/agent.json talk.who',
  'en/appbar.json nav.forge', 'en/appbar.json guide.step.forge.title', 'en/appbar.json guide.step.end.body',
  'en/community.json vote.forgeKeys', 'en/community.json vote.forgeKeysSub', 'en/community.json vote.dlForge',
  'en/community.json vote.noWeight', 'en/community.json vote.refused.NO_WEIGHT',
  'en/community.json vote.noWeightNoKeys', 'en/community.json vote.lockClosed', 'en/fx.json throne.backToForge',
  'en/legend.json claim.forgeLink', 'en/liveAccount.json trial.backToForge', 'en/liveForge.json weight.keyboards',
  'en/liveForge.json weight.master', 'en/liveGrowth.json week.task.2',
  'en/terminalScreen.json server.code.TRIAL_ENDED', 'en/transparency.json figure.stockSub',
  'tr/agent.json help.game', 'tr/liveForge.json weight.keyboards', 'tr/liveForge.json weight.master',
  'tr/liveGrowth.json week.task.2',
  // Web Blok 509 (Server 506 de3ae23c, onay 152; tests/i18n-parite.test.ts pins the mirror): the ORS fairness rows say
  // «açıklanan / açıklanmasına» for the revealed seed.
  'tr/ors.json adalet.bekliyor', 'tr/ors.json adalet.donus', 'tr/ors.json adalet.hicyok',
  'tr/ors.json adalet.tutmuyor_one', 'tr/ors.json adalet.tutmuyor_other',
  'tr/ors.json adalet.tutuyor_one', 'tr/ors.json adalet.tutuyor_other',
]
// TR read 57 §D D-2 (orkestra KARAR; w-cift-anahtar A1/A2): tr/appbar.json defined badge.virtual twice; the dead first
// definition (line 24) went, the last one (the file's last key) holds. JSON.parse placed the key where it first stood,
// so its order moves to the end; same keys, same values. Named here; every other file keeps K3's key order.
const DEDUPED_349: Readonly<Record<string, string>> = { 'tr/appbar.json': 'badge.virtual' }
// Web X73-W (w-ayna-* pin the mirror): the ⓘ mirror moved de3ae23c → Server c0aa922c (origin/sk, X73-S + Onay 257/259).
// The verbatim copies it writes moved with the Server: `events` took the Blok 166 plural map (acikSayisi → _one / _other,
// same place in the order; w-ayna-166 A2), `ors` and info.json lines took later approved bytes, and info.json gained the
// seven new Train lesson sheets (train.ders.p09–p15). Three hand-copied lfk / m4 lines follow iOS SKLfk «+ ve Reforge /
// + ya da Reforge» (Onay 254 #4–#6). Named by the main commit they replaced (9cd6c3e).
const MIRROR_BEFORE_X73 = '9cd6c3e'
const atBeforeX73 = (lang: string, f: string) => JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${MIRROR_BEFORE_X73}:src/i18n/${lang}/${f}`], { encoding: 'utf8', maxBuffer: 1 << 26 })) as Record<string, string>
const SPLIT_X73: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  'en/events.json': { acikSayisi: ['acikSayisi_one', 'acikSayisi_other'] },
  'tr/events.json': { acikSayisi: ['acikSayisi_one', 'acikSayisi_other'] },
}
const REWORDED_X73: readonly string[] = LANGS.flatMap((lang) =>
  ['info.json', 'events.json', 'ors.json', 'lfk.json', 'm4.json'].flatMap((f) => {
    const was = atBeforeX73(lang, f)
    const now = json<Record<string, string>>(`src/i18n/${lang}/${f}`)
    return Object.keys(was).filter((k) => k in now && was[k] !== now[k]).map((k) => `${lang}/${f} ${k}`)
  }),
)
const ADDED_X73: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  LANGS.map((lang) => {
    const was = atBeforeX73(lang, 'info.json')
    return [`${lang}/info.json`, Object.keys(json<Record<string, string>>(`src/i18n/${lang}/info.json`)).filter((k) => !(k in was))]
  }),
)
// Web X106 (Reader 11-10; KARAR 132, TR reads 264 · 264b): call-less keys deleted from the catalog. Named here; K3 reads
// them out of the base list and checks they are gone.
const DELETED_X106: Readonly<Record<string, readonly string[]>> = {
  'en/community.json': ['vote.lead', 'vote.nextSet'],
  'en/liveAccount.json': ['signedTrades', 'sessionKey'],
  'tr/liveAccount.json': ['signedTrades', 'sessionKey'],
}
// X117 (Reader 11-11 «sil», KARAR 132): 15 ölü web anahtarı (çağıran 0, ölçüldü) EN + TR'den silindi; TR kapısı açıldı.
const DELETED_X117: Readonly<Record<string, readonly string[]>> = {
  'en/account.json': ['nfts.empty', 'wallet.sessionUntil', 'wallet.connectHint', 'activity.minted', 'activity.cutoff', 'activity.cutoffRent', 'activity.confirmed', 'activity.empty', 'nfts.title', 'nfts.mint', 'nfts.scrollKind'],
  'en/fx.json': ['cutoff.kickerPresenter', 'cutoff.landed'],
  'en/packs.json': ['crate.forced'],
  'en/growth.json': ['notify.on'],
  'tr/account.json': ['wallet.sessionUntil', 'wallet.connectHint', 'activity.minted', 'activity.cutoff', 'activity.cutoffRent', 'activity.confirmed', 'activity.empty', 'nfts.title', 'nfts.mint', 'nfts.scrollKind'],
  'tr/fx.json': ['cutoff.landed'],
  'tr/growth.json': ['notify.on'],
}
// #521 Tablo B2 · B6 · A12 (KARAR 167, dayanak S4): three call-less keys (src · tests · iOS · Server use 0, measured) leave EN + TR.
const DELETED_521: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  LANGS.flatMap((lang) => [
    [`${lang}/inventory.json`, ['cosmetics.notRead']],
    [`${lang}/transparency.json`, ['serverOnly']],
    [`${lang}/growth.json`, ['invite.yourLink']],
  ]),
)
const silinen = (lang: string, f: string): readonly string[] => [...(DELETED_X106[`${lang}/${f}`] ?? []), ...(DELETED_X117[`${lang}/${f}`] ?? []), ...(DELETED_521[`${lang}/${f}`] ?? [])]
const baseOrder = (lang: string, f: string, keys: string[]): string[] => {
  const k = DEDUPED_349[`${lang}/${f}`]
  const gone = silinen(lang, f)
  keys = keys.filter((x) => !gone.includes(x))
  const out = k ? [...keys.filter((x) => x !== k), k] : keys
  const split = SPLIT_X73[`${lang}/${f}`]
  return split ? out.flatMap((x) => split[x] ?? [x]) : out
}
// Web Blok 349 (KARAR 112 D-3; TR read 55 ONAY): the Laser Yield keys it adds to account.json, EN and TR; w-laser-349
// C1 pins their text. Named here; every other file keeps K3's key list.
const ADDED_349: readonly string[] = [
  'lfa.laser.yieldTitle', 'lfa.laser.claim', 'lfa.laser.rate', 'lfa.laser.status.ready', 'lfa.laser.status.none',
  'lfa.laser.status.capped_one', 'lfa.laser.status.capped_other', 'lfa.laser.offlineHours', 'lfa.laser.p1xEarned', 'lfa.laser.hours',
]
// Web birlesim 1022: w-kesme-252 adds keys too. Blok 220 the order book's three lines to manipulation.json, EN and TR
// (w-defter-220 pins them); Blok 213 TR terminalScreen order.optional (the approved iOS E1 line; w-ayna-213 pins it).
const ADDED_252: Readonly<Record<string, readonly string[]>> = {
  'en/manipulation.json': ['book.empty', 'book.curve', 'book.spreadLabel'],
  'tr/manipulation.json': ['book.empty', 'book.curve', 'book.spreadLabel'],
  'tr/terminalScreen.json': ['order.optional'],
}
// Web Blok 386 (Server a79230ba; w-ayna-386 A2 pins them): the Server's terminal copy adds the chart's last-seen lines.
const ADDED_386: Readonly<Record<string, readonly string[]>> = {
  'en/terminal.json': ['grafik.sonGorulen', 'sonGorulenOnce'],
  'tr/terminal.json': ['grafik.sonGorulen', 'sonGorulenOnce'],
}
// Web Blok 360 (KARAR 112 + 113 b; Server 359): the wallet activity row of the harvest, named as the card; w-hasat-360 H2 pins it.
const ADDED_360: readonly string[] = ['activity.kind.LFA_HARVEST']
// Web Blok 362 (KARAR 115 S2): the activity rows of the eighteen unprefixed ledger kinds and nine SK_* kinds (w-gecmis-362 pins them).
const ADDED_362: readonly string[] = [
  'DAILY_CHALLENGE_REWARD', 'DAILY_RETURN_REWARD', 'STREAK_DAILY_REWARD', 'QUEST_REWARD', 'GENERIC_REWARD', 'IAP_GRANT',
  'LFA_ULTIMATE_GOLD', 'AD_REWARD', 'MINIGAME_REWARD', 'SEASON_REWARD', 'SEASON_PASS_GRANT', 'EVENT_REWARD', 'VIP_STIPEND',
  'ORDER_REWARD', 'TRADE_SETTLEMENT', 'MARKET_FILL', 'SUBSCRIPTION_STIPEND', 'ADMIN_ADJUSTMENT',
  'SK_LEGEND_SHIELD', 'SK_EVENT_PAYOUT', 'SK_LFK_FORGE_COST', 'SK_M4_COSMETIC', 'SK_TRAIN_REWARD', 'SK_H2O_TOPUP', 'SK_AD_H2O',
  'SK_COIN_KASA_BUY', 'SK_COIN_KASA_SELL',
].map((k) => `activity.kind.${k}`)
// Web Blok 435-W (KARAR 115 + 128; Server 421): the Sefer calibration fee row, in the iOS 433 bytes (w-kalib-435 pins it).
const ADDED_435: readonly string[] = ['activity.kind.SEFER_KALIBRASYON']
// Web Blok 467 (TR onay 115): the Arcade's ROUND_LOCKED refusal line; w-arcade-store-467 R2 pins its bytes.
const ADDED_467: Readonly<Record<string, readonly string[]>> = {
  'en/arcadeScreen.json': ['toast.roundLocked'],
  'tr/arcadeScreen.json': ['toast.roundLocked'],
}
// Web Onay 287-289 (mirror c5d9cf2f → Server sk-onay-287-288-icerik fa02f030 ⊇ 94915533): the terminal UI copy gains the
// Server's margin-first error and quote footnote (Onay 286 NOT-9 · A1); the named rows below are the Server's rewrites
// (Onay 285 b · 286 · 287 1-2 · 7a · 289 3c) and the web's own terminalScreen / account lines of Onay 287 (2c) and 289 (4).
const ADDED_287: Readonly<Record<string, readonly string[]>> = {
  'en/terminal.json': ['hata.teminat', 'k.toplamDipnot'],
  'tr/terminal.json': ['hata.teminat', 'k.toplamDipnot'],
}
const REWORDED_287: readonly string[] = [
  ...LANGS.flatMap((lang) => [`${lang}/info.json terminal.position.how.3`, `${lang}/terminal.json kapali`, `${lang}/train.json kart.bitis.pozisyon`]),
  'tr/info.json manip.position.how.0',
  'tr/paket.json magaza',
  ...['k.borrow', 'poz.odenen', 'poz.odunc', 'karne.ucret', 'kayit.ayMaliyeti', 'kayit.sutunlar', 'kayit.maliyet'].map((k) => `tr/terminal.json ${k}`),
  'tr/terminalScreen.json order.jupiterCompare',
  'tr/terminalScreen.json history.monthPaid.after',
  'tr/account.json activity.kind.IAP_GRANT',
]

// Web #408 (Server #399 b58e35ad, iOS #231 · Onay 231, KARAR 167): the closed-root words drop «server» and take «right now».
// The Server's terminal number-entry error (hata.sayi) is in the mirrored b58e35ad catalog (⊇ 1639146b).
const ADDED_408: Readonly<Record<string, readonly string[]>> = { 'en/terminal.json': ['hata.sayi'], 'tr/terminal.json': ['hata.sayi'] }
const REWORDED_408: readonly string[] = LANGS.flatMap((lang) =>
  ['boards.json kurulmamis', 'paket.json bos', 'paket.json hata.kapali', 'terminalScreen.json server.closed', 'growth.json week.notCounted', 'growth.json calendar.notCounted'].map((k) => `${lang}/${k}`),
)

// Web #501 (KARAR 167, Onay 231 line 12): the three generic closed lines take the iOS kabuk.kapi.ipucu bytes.
const REWORDED_501: readonly string[] = LANGS.flatMap((lang) => ['account.json', 'growth.json', 'community.json'].map((f) => `${lang}/${f} server.closed`)).concat(LANGS.map((lang) => `${lang}/growth.json gift.h2oClosed`))
  // #521 A1 (KARAR 167): the Streak notifications row takes the same bytes; w-501-kapali-soz pins the text.
  .concat(LANGS.map((lang) => `${lang}/growth.json notify.closed`))
  // #521 Tablo B9 · B10 · B11 (KARAR 57, 167 a e): bound to bytes already in the catalog; w-501-kapali-soz pins them.
  .concat(LANGS.flatMap((lang) => ['coins.json none', 'community.json council.noKeyboards', 'community.json vote.keysNotInGame'].map((k) => `${lang}/${k}`)))

// Web #390 (Y-4 single name, #366): the TR legal link takes the iOS and App Store name «Kullanım Şartları»; EN unchanged.
const REWORDED_390: readonly string[] = ['tr/account.json legal.terms']
// #521 Paket 3 (Reader 2026-11-27): the closed-state lines, EN and TR
const REWORDED_521: readonly string[] = ['strike.json offer.closed', 'strike.json guest.closed', 'wallet.json closed.server', 'fx.json cutoff.recordsLater', 'm4.json why.closed', 'terminalScreen.json server.code.RANKED_NOT_OPEN', 'terminalScreen.json dock.server.defaultSlot', 'btcfall.json powers.stockNote', 'leaderboards.json empty', 'community.json vote.noWeightNoKeys', 'community.json vote.lockClosed', 'terminal.json tahta.takipHenuz', 'terminal.json kulvar.takimHenuz', 'terminal.json kulvar.gizlilikHenuz', 'terminal.json hata.rankedKapali'].flatMap((x) => ['en', 'tr'].map((l) => `${l}/${x}`))

// Web #214 (Server main 36933f6d): #332 EN mode names are proper nouns (Battle Royale) · #430 KARAR 172 position quote
// labels start with a capital, poz.entryCumle keeps the in-sentence form · #136 KARAR 169 last-trade lock line poz.sonIslem.
// Web #214 (iOS SureBirimi.gun + saat, KARAR 58 d): the far countdown form days + hours, common:sure.gunSaat.
const ADDED_214: Readonly<Record<string, readonly string[]>> = { 'en/terminal.json': ['poz.entryCumle', 'poz.sonIslem'], 'tr/terminal.json': ['poz.entryCumle', 'poz.sonIslem'], 'en/common.json': ['sure.gunSaat'], 'tr/common.json': ['sure.gunSaat'] }
const REWORDED_214: readonly string[] = ['en/boards.json katil.arena', ...LANGS.flatMap((lang) => ['entry', 'mark', 'liq', 'odenen', 'odunc', 'trail', 'size'].map((k) => `${lang}/terminal.json poz.${k}`))]

// Web Blok 518 (Train): two catalogs born after the base — `train` the Server group verbatim (i18n-parite pins it),
// `trainScreen` the Train screens' lines (w-train-518 T5 pins them to the Server bytes). Neither carried ’.
const ADDED_FILES_518: readonly string[] = ['train.json', 'trainScreen.json']
// Web X78b (C4; TR read 262): Vote and Hall share one duration line, with its units in the catalog.
// Web X92 (TR reads 264, 264b): new keys, none carried ’; the Arcade kicker and ALL chip reworded to carry no fixed count.
const ADDED_X92: Readonly<Record<string, RegExp>> = {
  'community.json': /^(council\.outScope\.def|vote\.(forgeKeys|forgeKeysSub|topic\.markets|dlForge|noWeight|refused\.NO_WEIGHT|noWeightNoKeys|lockClosed))$/,
  'arcadeScreen.json': /^header\.kickerNoCount$/,
  'fx.json': /^newVersion\./,
}
// X118 (Onay 268): Core NFT → «zincirde basılı eşya» (plan §0.3 rol kuralı, X116 #6); EN değişmedi.
const REWORDED_X118: readonly string[] = ['tr/liveForge.json cosmetics.nft', 'tr/forge.json mint.needH2o']
const REWORDED_X92: readonly string[] = LANGS.flatMap((lang) => [`${lang}/arcadeScreen.json header.kicker`, `${lang}/arcadeScreen.json filter.all`])
// 546 web TR: onaylı yüzeyden aynalanan 52 TR satırı (scripts/tr-onay.ts eşleşmesi 34 + iOS SKCoin coin.kasa yer tutucu
// eşlemesi 18) + Onay 267 bağımsız okumasının 51 satırı (ONAY 42 · DÜZELT 9); EN değişmedi, yalnız TR dosyalarına eklendi.
const ADDED_546: Readonly<Record<string, readonly string[]>> = {
  'agent.json': ['glossary.craft', 'route.forge', 'glossary.forge', 'glossary.cutoff', 'help.realMoney', 'trial.running', 'reply.closeArmed', 'reply.trailingStop', 'realTx.how', 'realTx.gameOrReal', 'order.ready', 'talk.who'],
  'appbar.json': ['nav.coins', 'nav.forge', 'guide.step.terminal.body', 'guide.step.end.body'],
  'btcfall.json': ['server.preview'],
  'coins.json': ['book', 'book.empty', 'desk.amount', 'desk.atLivePrice', 'desk.closed', 'desk.confirm.sell', 'desk.error.CLIENT_KEY_REUSED', 'desk.error.COIN_AMOUNT_BELOW_MINIMUM', 'desk.error.COIN_AMOUNT_EXCEEDS_ROW', 'desk.error.COIN_AMOUNT_INVALID', 'desk.error.COIN_NOTIONAL_BELOW_MINIMUM', 'desk.error.COIN_PRECISION', 'desk.error.COIN_RAIL_NOT_OPEN', 'desk.error.INSUFFICIENT_QUANTITY', 'desk.error.INSUFFICIENT_USD', 'desk.error.PRICE_OFFLINE', 'desk.error.network', 'desk.filling', 'desk.livePrice', 'desk.name', 'desk.review', 'desk.sell', 'desk.value', 'desk.youPay', 'desk.youReceive', 'header.kicker', 'record.empty', 'record.more', 'record.title', 'book.bid', 'book.ask', 'book.orders', 'desk.buy', 'desk.hint', 'desk.fee', 'desk.balance', 'desk.cancel', 'desk.confirm.titleBuy', 'desk.confirm.titleSell', 'desk.confirm.bodyBuy', 'desk.confirm.bodySell', 'desk.confirm.buy', 'desk.receipt.paid', 'desk.receipt.received', 'record.buy', 'record.sell', 'record.at', 'header.title', 'header.lead', 'none', 'holding', 'holdingFree', 'desk.receipt.buy', 'desk.receipt.sell', 'record.paid', 'record.received'],
  'inventory.json': ['toast.cosmeticMinted'],
  'account.json': ['wallet.sessionUntil', 'wallet.connectHint', 'card.signed'],
  'arcadeScreen.json': ['toast.refund', 'header.usOpenPresenter', 'history.winStreak'],
  'eventsScreen.json': ['list.loading'],
  'fx.json': ['cutoff.rent', 'cutoff.shielded', 'cutoff.landed', 'throne.backToForge', 'throne.burned'],
  'growth.json': ['notify.on'],
  'leaderboards.json': ['hall.seeLeaders'],
  'legend.json': ['claim.forgeLink'],
  'manipulation.json': ['ticket.levels', 'book.walks', 'book.eatsOne', 'book.eatsMany', 'chart.h1'],
  'terminalScreen.json': ['ai.chip.brief', 'order.problem.tp.long', 'order.problem.tp.short', 'order.problem.sl.long', 'order.problem.sl.short', 'server.code.trailPct', 'server.code.TRIAL_ENDED', 'token.verified'],
  'transparency.json': ['figure.stockSub'],
}
// 576 (X135-w): the quiet-coin feed state, one approved word (iOS terminal.price.lastKnown) in each namespace that names
// the feed's states (w-son-islem-576 S3 pins its text).
const ADDED_576: readonly string[] = ['terminalScreen.json', 'liveTerminal.json', 'livePlay.json', 'liveAccount.json']
// X151-web: the Open Source Licenses page title and intro (account; the EN intro carries a straight ').
const ADDED_X151: readonly string[] = ['legal.licenses', 'legal.licensesIntro']
// X197-web (Onay 279): the licenses page's origin label `font` (account; «yazı tipi» in TR).
const ADDED_X197: readonly string[] = ['legal.licensesKind.font']
// X408: the signed record's Classic mode badge (iOS sk.kabuk.classic «CLASSIC»; w-x408-imza-kanon K4 pins it) and the
// Profile row's Classic word (TUR34 KARAR: «classic», w-x408-imza-kanon K5).
const ADDED_X408: readonly string[] = ['mode.classic']
const ADDED_X408_PROFILE: readonly string[] = ['profile.mode.classic']
const ADDED_X78 = (f: string, k: string) =>
  (f === 'community.json' && k === 'span.dhm') || !!ADDED_X92[f]?.test(k) || !!ADDED_546[f]?.includes(k) || (k === 'feed.lastTrade' && ADDED_576.includes(f)) || (f === 'account.json' && (ADDED_X151.includes(k) || ADDED_X197.includes(k))) || (f === 'terminalScreen.json' && ADDED_X408.includes(k)) || (f === 'account.json' && ADDED_X408_PROFILE.includes(k))

const files = (lang: Lang) => readdirSync(join(ROOT, `src/i18n/${lang}`)).filter((n) => n.endsWith('.json') && !ADDED_FILES_518.includes(n)).sort()
const cat = (lang: Lang, f: string) => json<Record<string, string>>(`src/i18n/${lang}/${f}`)
// #522: K3 reads the BASE catalogs ~230 times (tally ×2, brand, per-language compare); one `git show` per read made it
// ~2.6 s alone and > 5 s under suite load. Every BASE catalog is read once, lazily, in a single `git cat-file --batch`.
let baseCats: Map<string, Record<string, string>> | undefined
const loadBaseCats = () => {
  const paths = LANGS.flatMap((lang) =>
    execFileSync('git', ['-C', ROOT, 'ls-tree', '--name-only', `${BASE}:src/i18n/${lang}/`], { encoding: 'utf8' })
      .split('\n')
      .filter((n) => n.endsWith('.json'))
      .map((n) => `${lang}/${n}`),
  )
  const out = execFileSync('git', ['-C', ROOT, 'cat-file', '--batch'], {
    input: paths.map((p) => `${BASE}:src/i18n/${p}`).join('\n') + '\n',
    maxBuffer: 1 << 28,
  })
  const m = new Map<string, Record<string, string>>()
  let at = 0
  for (const p of paths) {
    const nl = out.indexOf(10, at)
    const head = out.subarray(at, nl).toString('utf8').split(' ')
    if (head[1] !== 'blob') throw new Error(`${BASE}:src/i18n/${p} → ${head.join(' ')}`)
    const size = Number(head[2])
    m.set(p, JSON.parse(out.subarray(nl + 1, nl + 1 + size).toString('utf8')) as Record<string, string>)
    at = nl + 1 + size + 1
  }
  return m
}
const baseCat = (lang: Lang, f: string): Record<string, string> => {
  baseCats ??= loadBaseCats()
  const c = baseCats.get(`${lang}/${f}`)
  if (!c) throw new Error(`${BASE}:src/i18n/${lang}/${f} missing`)
  return structuredClone(c)
}
const curlyNow = (lang: Lang) =>
  files(lang).flatMap((f) => Object.entries(cat(lang, f)).filter(([, v]) => v.includes(CURLY)).map(([k]) => `${f.replace(/\.json$/, '')}:${k}`))

type Keep = { why: string; allow: string[] }
type SurfaceMap = { rules: Record<Lang, string[][]>; keep: Record<Lang, Record<string, Keep>> }
const surface = () => json<SurfaceMap>('src/i18n/surface-map.json')

/** The named exception (K2): `<lang>:<ns>:<key>` of a legal keep that may keep the curly mark. Empty today. */
const LEGAL: readonly string[] = []

describe('K1 · no web catalog writes the curly ’ (KARAR 91)', () => {
  for (const lang of LANGS) {
    it(`${lang}: every catalog under src/i18n/${lang}/, info.json included (legal exception K2 named)`, () => {
      expect(curlyNow(lang).filter((id) => !LEGAL.includes(`${lang}:${id}`))).toEqual([])
    })
  }
})

describe('K2 · the legal-text exception, by name (KARAR 90, 92)', () => {
  it('each entry is a surface-map legal keep and still carries the mark; none is needed today', () => {
    const keep = surface().keep
    for (const id of LEGAL) {
      const [lang, ns, ...k] = id.split(':') as [Lang, string, ...string[]]
      expect(keep[lang]?.[`${ns}:${k.join(':')}`]?.why, id).toBe('legal')
      expect(cat(lang, `${ns}.json`)[k.join(':')], id).toContain(CURLY)
    }
    expect(LEGAL).toEqual([])
  })
  it('the legal keeps the surface table names are straight already', () => {
    const legal = LANGS.flatMap((lang) => Object.entries(surface().keep[lang] ?? {}).filter(([, v]) => v.why === 'legal').flatMap(([, v]) => v.allow))
    expect(legal.length).toBeGreaterThan(0)
    expect(legal.filter((p) => p.includes(CURLY))).toEqual([])
  })
})

describe(`K3 · the strings that carried ’ at ${BASE} changed by the apostrophe only`, () => {
  const tally = (lang: Lang) => {
    let n = 0
    let keys = 0
    const touched = new Set<string>()
    for (const f of files(lang)) {
      for (const v of Object.values(baseCat(lang, f))) {
        if (!v.includes(CURLY)) continue
        n += marks(v)
        keys++
        touched.add(f)
      }
    }
    return { n, keys, files: [...touched].sort() }
  }
  it('TR: 13 marks in 11 keys, 7 files (brand 10 + forge Master 3); EN: 149 marks in 135 keys, 24 files', () => {
    const tr = tally('tr')
    expect(tr).toEqual({
      n: 13,
      keys: 11,
      files: ['account.json', 'agent.json', 'appbar.json', 'forge.json', 'fx.json', 'legend.json', 'terminalScreen.json'],
    })
    const en = tally('en')
    expect([en.n, en.keys, en.files.length]).toEqual([149, 135, 24])
  })
  it('TR: the brand "Satoshi’s Keyboard" 10 + forge «Master’ın / Master’ı / Master’a» 3', () => {
    let brand = 0
    let master = 0
    for (const f of files('tr')) {
      for (const v of Object.values(baseCat('tr', f))) {
        brand += (v.match(new RegExp(`Satoshi${CURLY}s Keyboard`, 'giu')) ?? []).length
        master += (v.match(new RegExp(`Master${CURLY}(?:ın|ı|a)(?!\\p{L})`, 'gu')) ?? []).length
      }
    }
    expect([brand, master]).toEqual([10, 3])
  })
  for (const lang of LANGS) {
    it(`${lang}: same files, same keys, every value = the ${BASE} value with ’ → '`, () => {
      expect(files(lang)).toEqual(
        execFileSync('git', ['-C', ROOT, 'ls-tree', '--name-only', `${BASE}:src/i18n/${lang}/`], { encoding: 'utf8' })
          .split('\n')
          .filter((n) => n.endsWith('.json'))
          .sort(),
      )
      for (const f of files(lang)) {
        const was = baseCat(lang, f)
        const now = cat(lang, f)
        // Named later keys: Web Blok 349 adds the Laser Yield card's lines to account.json (w-laser-349 C1 pins them),
        // Web Blok 360 the harvest's activity row (w-hasat-360 H2), Web Blok 362 the ledger kinds' rows (w-gecmis-362).
        expect(Object.keys(now).filter((k) => (k in was || !ADDED_X78(f, k)) && !(f === 'account.json' && (ADDED_349.includes(k) || ADDED_360.includes(k) || ADDED_362.includes(k) || ADDED_435.includes(k))) && !ADDED_252[`${lang}/${f}`]?.includes(k) && !ADDED_386[`${lang}/${f}`]?.includes(k) && !ADDED_467[`${lang}/${f}`]?.includes(k) && !ADDED_287[`${lang}/${f}`]?.includes(k) && !ADDED_408[`${lang}/${f}`]?.includes(k) && !ADDED_214[`${lang}/${f}`]?.includes(k) && !ADDED_X73[`${lang}/${f}`]?.includes(k)), `${lang}/${f}`).toEqual(baseOrder(lang, f, Object.keys(was)))
        for (const [k, v] of Object.entries(was)) {
          if (silinen(lang, f).includes(k)) {
            expect(now[k], `${lang}/${f} ${k} (X106/X117/#521 deleted)`).toBeUndefined()
            continue
          }
          if (SPLIT_X73[`${lang}/${f}`]?.[k]) continue // the plural split: its keys are in the list above, the text is the Server's (w-ayna-166 A2)
          if ([REWORDED_325, REWORDED_349, REWORDED_252, REWORDED_376, REWORDED_X73, REWORDED_X92, REWORDED_X118, REWORDED_287, REWORDED_408, REWORDED_214, REWORDED_501, REWORDED_390, REWORDED_521].some((r) => r.includes(`${lang}/${f} ${k}`))) expect(now[k], `${lang}/${f} ${k}`).not.toBe(v)
          else expect(now[k], `${lang}/${f} ${k}`).toBe(v.replaceAll(CURLY, "'"))
        }
      }
    })
  }
  it('X73-W: the info.json keys the mirror added are exactly the new Train lesson sheets (train.ders.p09–p15; Web X99 adds p16–p18 at Server 4eb7a436)', () => {
    for (const lang of LANGS) {
      const added = ADDED_X73[`${lang}/info.json`] ?? []
      expect(added.length, lang).toBeGreaterThan(0)
      expect(added.filter((k) => !/^train\.ders\.p(09|1[0-8])\./.test(k)), lang).toEqual([])
    }
  })
  it('no mark-only line joined the unapproved ledger', () => {
    expect(Object.values(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')).flat()).toEqual([])
  })
})

describe('K4 · the surface table writes no ’ (KARAR 91)', () => {
  it('replacement texts and kept phrases are straight, EN and TR', () => {
    const m = surface()
    const out: string[] = []
    for (const lang of LANGS) {
      for (const [p, to] of m.rules[lang]) if (to?.includes(CURLY)) out.push(`${lang} rule ${p} → ${to}`)
      for (const [id, k] of Object.entries(m.keep[lang] ?? {})) for (const a of k.allow) if (a.includes(CURLY)) out.push(`${lang} keep ${id}: ${a}`)
    }
    expect(out).toEqual([])
  })
})
