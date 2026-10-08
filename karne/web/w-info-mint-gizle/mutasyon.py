#!/usr/bin/env python3
"""W-info-mint-gizle guards (`tests/w-info-mint-gizle.test.ts` + `tests/demo-zincir.test.ts` › KARAR 75 a) mutation
run. Each mutation puts back an ⓘ live row that counts this browser's own NFTs or prices with the design numbers
(DEMO.nft, DEMO.rewards.keysUsd), hides such a read behind a helper, or opens an ⓘ page that still has them; the
guards must go RED. Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE
fails the run. An edit that does not match exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-info-mint-gizle/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
A = "src/content/info/live/account.ts"
F = "src/content/info/live/forge.ts"
G = "src/content/info/live/growth.ts"
P = "src/content/info/live/play.ts"
T = "src/content/info/live/terminal.ts"
LFA = "src/screens/lfa/LfaItems.tsx"
TESTS = ["tests/w-info-mint-gizle.test.ts", "tests/demo-zincir.test.ts", "tests/w-info-yerel-kalan.test.ts", "tests/w-info-tr.test.ts", "tests/info.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1", "RED", "wallet.activity item mints row back", [
        (A, "      [L('activity.rewardTransfers'), rewards ? fmtInt(rewards.length, lang()) : UNKNOWN],\n",
            "      [L('activity.rewardTransfers'), rewards ? fmtInt(rewards.length, lang()) : UNKNOWN],\n      [L('activity.itemMints'), fmtInt(mintedItems(c.game).length, lang())],\n"),
    ]),
    ("M2", "RED", "bar.wallet NFTs row back", [
        (A, "      ['H2O', `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`],\n    ]\n  },\n  // KARAR 75 (a): scrolls",
            "      ['H2O', `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`],\n      ['NFTs', fmtInt(nftCount(c.game), lang())],\n    ]\n  },\n  // KARAR 75 (a): scrolls"),
    ]),
    ("M3", "RED", "wallet.page dollar value at fixed prices back", [
        (A, "      ['H2O', `${fmtAmount(h2o, lang(), 2)} H2O`],\n",
            "      ['H2O', `${fmtAmount(h2o, lang(), 2)} H2O`],\n      [L('page.atFixedPrices'), fmtUsd((key / KEY_PER_KEYS) * DEMO.rewards.keysUsd + h2o * DEMO.nft.h2oUsd, lang())],\n"),
    ]),
    ("M4", "RED", "bar.h2o value at the design price back", [
        (A, "    [L('balance'), `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`],\n    [L('wonAtCutoffs')",
            "    [L('balance'), `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`],\n    [L('h2o.valueAt', { price: fmtNum(DEMO.nft.h2oUsd, lang(), 2) }), fmtUsd(c.game.balances.h2o * DEMO.nft.h2oUsd, lang())],\n    [L('wonAtCutoffs')"),
    ]),
    ("M5", "RED", "bar.standard counts NFT scrolls", [
        (A, "`${fmtInt(copy, lang())} · ${fmtInt(boost, lang())}`", "`${fmtInt(copy + c.game.scrolls.copyNft, lang())} · ${fmtInt(boost, lang())}`"),
    ]),
    ("M6", "RED", "forge.recipe counts NFT scrolls", [
        (F, "fmtInt(game.scrolls.boost, lang())", "fmtInt(game.scrolls.boost + game.scrolls.boostNft, lang())"),
    ]),
    ("M7", "RED", "inventory.nft back to the mint cost", [
        (F, "  'inventory.nft': ({ game }) => [[L('mint.yourH2O'), fmtAmount(game.balances.h2o, lang(), 1)]],", "  'inventory.nft': mintCost,"),
    ]),
    ("M8", "RED", "inventory.cosmetics NFT count back", [
        (F, "  'inventory.cosmetics': ({ game }) => [[L('cosmetics.owned'), fmtInt(game.cosmetics.length, lang())]],",
            "  'inventory.cosmetics': ({ game }) => [[L('cosmetics.owned'), fmtInt(game.cosmetics.length, lang())], [L('cosmetics.nft'), fmtInt(game.cosmetics.filter((c) => c.nft != null).length, lang())]],"),
    ]),
    ("M9", "RED", "gift.page network fee from the design price", [
        (G, "  'gift.page': (ctx) => [\n", "  'gift.page': (ctx) => [\n    [L('gift.networkFee'), L('h2o', { n: fmtAmount(DEMO.nft.h2oUsd, lang(), 2) })],\n"),
    ]),
    ("M10", "RED", "lfa.items Core NFT count back", [
        (P, "      [L('items.equipped'), nOfMax(loadout.filter((id) => id != null).length, loadout.length)],\n",
            "      [L('items.equipped'), nOfMax(loadout.filter((id) => id != null).length, loadout.length)],\n      [L('items.coreNfts'), fmtInt(items.filter((i) => i.nft != null).length, lang())],\n"),
    ]),
    ("M11", "RED", "craft.fee SOL price row back (no DEMO read)", [
        (T, "  'craft.fee': () => [],", "  'craft.fee': (ctx) => [[L('fee.solPrice'), usd(ctx.quote('SOLUSDT')?.price ?? 0)]],"),
    ]),
    ("M12", "RED", "local NFT count behind a helper, under another label", [
        (A, "      ['KEYS', fmtKeys(c.game.balances.key, lang(), 2)],\n      ['H2O', `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`],\n    ]\n  },\n  // KARAR 75 (a): scrolls",
            "      ['KEYS', fmtKeys(c.game.balances.key, lang(), 2)],\n      ['H2O', `${fmtAmount(c.game.balances.h2o, lang(), 2)} H2O`],\n      [L('standard.master'), fmtInt(nftCount(c.game), lang())],\n    ]\n  },\n  // KARAR 75 (a): scrolls"),
    ]),
    ("M13", "RED", "a screen opens wallet.nfts (gate opened)", [
        (LFA, '<Info id="lfa.plus" />', '<Info id="wallet.nfts" />'),
    ]),
    ("K1", "GREEN", "control: comment reworded", [
        (A, "// KARAR 75 (a): no NFT count — nothing is minted", "// KARAR 75 (a): no NFT count; nothing is minted"),
    ]),
    ("K2", "GREEN", "control: ungated wallet.nfts keeps reading local NFTs", [
        (A, "      [L('nfts.h2oPaid'), `${fmtAmount(minted.reduce((n, x) => n + x.h2oPaid, 0), lang(), 2)} H2O`],",
            "      [L('nfts.h2oPaid'), `${fmtAmount(minted.reduce((n, x) => n + x.h2oPaid, 0), lang(), 3)} H2O`],"),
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
