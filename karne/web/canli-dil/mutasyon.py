# Web canli-dil mutation round: each mutant puts one live-language slip back and must turn tests/canli-dil.test.ts red;
# K0 (comment only) must stay green. Run: python3 karne/web/canli-dil/mutasyon.py (every file is restored after its run).
import subprocess, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/canli-dil.test.ts'
M = [
 ('C1 manip toast says simulated again', 'src/store/engine.ts', "'Margin lost. The forced close hit the in-game book.'", "'Margin lost. The forced close hit the simulated book.'", T),
 ('C2 SIM badge back', 'src/i18n/en/manipulation.json', '"chart.simBadge": "IN-GAME"', '"chart.simBadge": "SIM"', T),
 ('C3 gated generator says demo (SIM_CROWD is no exception)', 'packages/sk-core/src/rules/events.ts', "'A generated match; the game draws its result.', at(19)", "'A demo match with a simulated result.', at(19)", T),
 ('C4 presenter says demo (presenter is no exception)', 'src/presenter/PresenterPanel.tsx', ">Reset session</Btn>", ">Reset demo</Btn>", T),
 ('C5 TR catalog says bayat', 'src/i18n/tr/landing.json', '{\n', '{\n  "zzTest": "Fiyat bayat",\n', T),
 ('C6 TR capitals SİMÜLE (JS /i does not fold İ)', 'src/i18n/tr/landing.json', '{\n', '{\n  "zzTest": "SİMÜLE OYUN",\n', T),
 ('C7 EN catalog says stale', 'src/i18n/en/landing.json', '{\n', '{\n  "zzTest": "STALE PRICE",\n', T),
 ('C8 denial sentence (never a … price)', 'src/i18n/en/landing.json', '{\n', '{\n  "zzTest": "OFFLINE, never a replayed price.",\n', T),
 ('C9 page meta says prototype', 'index.html', 'Live Data · Virtual $ — no real money.', 'Prototype, no real money.', T),
 ('C10 chip in a mixed form (Live data)', 'src/i18n/en/landing.json', '●\\u00a0Live\\u00a0Data\\u00a0·', '●\\u00a0Live data ·', T),
 ('C11 top-bar chip back to VIRTUAL $ alone', 'src/i18n/en/appbar.json', '"badge.virtual": "LIVE DATA · VIRTUAL $"', '"badge.virtual": "VIRTUAL $"', T),
 ('C12 TR chip "Canlı Veri" capital V', 'src/i18n/tr/landing.json', '●\\u00a0Canlı\\u00a0veri\\u00a0·', '●\\u00a0Canlı Veri · Sanal $ ·', T),
 ('C13 TR Günlük Seri back (KARAR 60)', 'src/i18n/tr/strike.json', '"Gün {{days}} · Daily Streak başladı"', '"Gün {{days}} · Günlük Seri başladı"', T),
 ('C14 slogan part without the canonical slogan', 'src/i18n/en/strike.json', '"offer.note": "Virtual money. Real market. No sign-up."', '"offer.note": "Real prices. Virtual money · real discipline."', T),
 ('C15 info mirror moved off the Server commit', 'src/content/info/source.json', '"commit": "661cc221', '"commit": "fd29bfd7', T),
 ('C16 dot written as text, not drawn', 'src/components/layout/AppBar.tsx', '<span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-current" /> {t(', '<span aria-hidden>●</span> {t(', T),
 ('C17 KARAR 65: TR Günlük Görev back on the Daily Operation', 'src/i18n/tr/info.json', '"ch.activity.dailyop.title": "Günlük Operasyon"', '"ch.activity.dailyop.title": "Günlük Görev"', T),
 ('C18 KARAR 65: EN Daily Challenge', 'src/i18n/en/landing.json', '{\n', '{\n  "zzTest": "Claim the Daily Challenge purse",\n', T),
 ('C19 KARAR 64: TR seri kesesi (streak purse)', 'src/i18n/tr/landing.json', '{\n', '{\n  "zzTest": "Seri kesesi doldu",\n', T),
 ('C20 KARAR 64: TR en uzun seri on a streak line', 'src/i18n/tr/info.json', '"ch.activity.streak.how.0": "CryptoHighway\'de gün', '"ch.activity.streak.how.0": "En uzun seri: CryptoHighway\'de gün', T),
 ('K0 control: comment only', 'src/store/engine.ts', "// Runs the rules that must keep working on every screen", "// control\n// Runs the rules that must keep working on every screen", T),
]
for name, f, a, b, test in M:
    p = os.path.join(ROOT, f); orig = open(p, encoding='utf8').read()
    if orig.count(a) != 1:
        print(f'ANCHOR? {name}'); continue
    open(p, 'w', encoding='utf8').write(orig.replace(a, b))
    try:
        red = subprocess.run(['npx', 'vitest', 'run', test], cwd=ROOT, capture_output=True, text=True, timeout=400).returncode != 0
    finally:
        open(p, 'w', encoding='utf8').write(orig)
    print(f"{'RED   ' if red else 'green '} {name}", flush=True)
print('git clean:', subprocess.run(['git', 'status', '--short', '--', 'src', 'packages', 'index.html'], cwd=ROOT, capture_output=True, text=True).stdout.strip() or 'yes')
