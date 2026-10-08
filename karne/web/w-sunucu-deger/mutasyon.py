#!/usr/bin/env python3
"""W-sunucu-deger guards (`tests/w-sunucu-deger.test.ts` + `tests/demo-zincir.test.ts` › w-sunucu-deger) mutation run.
Each mutation puts a number back that the game server never said: the order panel's network fee priced with the design
numbers (DEMO.nft) or a row not gated on the server's fee, or an ⓘ balance read from this browser's `game.balances` /
the wrong server field / a KEYS row the server does not say. The guards must go RED. Controls must stay GREEN. Every
mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match exactly once
is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-sunucu-deger/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
A = "src/content/info/live/account.ts"
F = "src/content/info/live/forge.ts"
B = "src/content/info/live/balances.ts"
I = "src/store/sunucu/ilerleme.ts"
O = "src/screens/terminal/OrderPanel.tsx"
TESTS = ["tests/w-sunucu-deger.test.ts", "tests/demo-zincir.test.ts", "tests/w-info-mint-gizle.test.ts", "tests/w-info-yerel-kalan.test.ts", "tests/w-info-tr.test.ts", "tests/info.test.ts", "tests/terminal-sunucu.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1", "RED", "server panel: fee row without the server gate", [
        (O, "          {networkFee != null && <Row label={t('order.row.networkFee')}", "          {q != null && <Row label={t('order.row.networkFee')}"),
        (O, "fee: fmtAmount(networkFee, currentLang(), 2)", "fee: fmtAmount(networkFee ?? 0, currentLang(), 2)"),
    ]),
    ("M2", "RED", "serverNetworkFee keeps a 0 fee (a 'none' row)", [
        (O, "battery && battery.networkFeeH2o > 0 ? battery.networkFeeH2o : null", "battery && battery.networkFeeH2o >= 0 ? battery.networkFeeH2o : null"),
    ]),
    ("M3", "RED", "serverNetworkFee reads the battery H2O, not the fee", [
        (O, "battery && battery.networkFeeH2o > 0 ? battery.networkFeeH2o : null", "battery && battery.networkFeeH2o > 0 ? battery.h2o : null"),
    ]),
    ("M4", "RED", "local panel: fee row back from the design price", [
        (O, "import { useGame } from '../../store/store'\n", "import { useGame } from '../../store/store'\nimport { DEMO } from '@ch/sk-core/config/demo-params'\n"),
        (O, "          <Row label={t('order.row.battery')} value={t('order.batteryLoaded', { cost: batteryText, loaded })} info={<Info id={craft ? 'craft.battery' : 'terminal.battery'} />} />\n",
            "          <Row label={t('order.row.battery')} value={t('order.batteryLoaded', { cost: batteryText, loaded })} info={<Info id={craft ? 'craft.battery' : 'terminal.battery'} />} />\n          {craft && <Row label={t('order.row.networkFee')} value={t('order.networkFeeValue', { fee: fmtAmount(DEMO.nft.h2oUsd, currentLang(), 2) })} info={<Info id=\"craft.fee\" />} />}\n"),
    ]),
    ("M5", "RED", "local panel charges a fee it cannot show", [
        (O, "if (!game.loadBattery(keyboard.id, mode)) {", "if (!game.loadBattery(keyboard.id, mode, craft ? 0.5 : 0)) {"),
    ]),
    ("M6", "RED", "serverProgress forgets the wallet balances", [
        (I, "    balances: useEconomy.getState().wallet?.data?.balances ?? null,", "    balances: null,"),
    ]),
    ("M7", "RED", "wallet.page H2O back to the local balance", [
        (A, "['H2O', unit(h2oOf(c.server.balances, 2), (n) => `${n} H2O`)]],", "['H2O', `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`]],"),
    ]),
    ("M8", "RED", "bar.wallet KEYS back to the local balance", [
        (A, "      ...keysRow('KEYS', keysOf(c.server.balances)),\n      ['H2O'", "      ['KEYS', fmtKeys(c.game.balances.key, lang(), 2)],\n      ['H2O'"),
    ]),
    ("M9", "RED", "bar.h2o balance back to the local one", [
        (A, "    [L('balance'), unit(h2oOf(c.server.balances, 2), (n) => `${n} H2O`)],", "    [L('balance'), `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`],"),
    ]),
    ("M10", "RED", "bar.usd free dollars back to the local balance", [
        (A, "    [L('usd.free'), usdOf(c.server.balances)],", "    [L('usd.free'), fmtUsd(c.game.balances.usd, lang())],"),
    ]),
    ("M11", "RED", "packs.currency gold back to the local balance (no test names it)", [
        (F, "    [L('gold'), goldOf(server.balances)],\n    ['H2O', h2oOf(server.balances)],", "    [L('gold'), fmtAmount(game.balances.gold, lang())],\n    ['H2O', h2oOf(server.balances)],"),
        (F, "  'packs.currency': ({ server }) => [", "  'packs.currency': ({ game, server }) => ["),
    ]),
    ("M12", "RED", "h2oOf reads the dollars (wrong server field)", [
        (B, "fmtAmount(centiToH2o(b.h2oCenti), lang(), maxDigits)", "fmtAmount(centiToH2o(b.usdCents), lang(), maxDigits)"),
    ]),
    ("M13", "RED", "keysOf draws 0 KEYS when the server does not say KEYS", [
        (B, "b.keyUnits == null ? null : fmtKeys(b.keyUnits, lang(), digits)", "fmtKeys(b.keyUnits ?? 0, lang(), digits)"),
    ]),
    ("M14", "RED", "before the server answers: the local balance, not \"—\"", [
        (A, "  'wallet.page': (c) => [...keysRow('KEYS', keysOf(c.server.balances)), ['H2O', unit(h2oOf(c.server.balances, 2), (n) => `${n} H2O`)]],",
            "  'wallet.page': (c) => [...keysRow('KEYS', keysOf(c.server.balances)), ['H2O', c.server.balances ? unit(h2oOf(c.server.balances, 2), (n) => `${n} H2O`) : `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`]],"),
    ]),
    ("K1", "GREEN", "control: comment reworded", [
        (B, "// A unit around a known amount; \"—\" stays bare.", "// A unit around a known amount. \"—\" stays bare."),
    ]),
    ("K2", "GREEN", "control: ungated wallet.value keeps the local balance", [
        (A, "      [L('value.total'), fmtUsd(keys + h2o, lang())],", "      [L('value.total'), fmtUsd(h2o + keys, lang())],"),
    ]),
]

def tests():
    r = subprocess.run(["npx", "vitest", "run", "--project", "rules", *TESTS], cwd=ROOT, capture_output=True, text=True)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True).returncode == 0


def main():
    rows = []
    ok, line = tests()
    rows.append(f"M0   {'base':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        files = sorted({f for f, _, _ in edits})
        texts = {f: (ROOT / f).read_text(encoding="utf-8") for f in files}
        new = dict(texts)
        applied = True
        for f, old, rep in edits:
            if new[f].count(old) != 1:
                applied = False; break
            new[f] = new[f].replace(old, rep)
        if not applied:
            na += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NOT APPLIED"); continue
        baks = {}
        try:
            for f in files:
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(new[f], encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
    ok, line = tests()
    rows.append(f"M0'  {'restored':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
