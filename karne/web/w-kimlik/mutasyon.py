# W3-kimlik (Web Blok 152) mutation round: each mutant must turn tests/w-kimlik.test.ts red; K0 (comment only) stays green.
# Run: SK_SERVER_DIR=../Server-136 python3 karne/web/w-kimlik/mutasyon.py (every file is restored after its run).
import os, subprocess
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/w-kimlik.test.ts'
A = 'src/api/auth.ts'
S = 'src/components/wallet/WalletSheet.tsx'
M = [
 ('M1 guest body carries a birth date (S-web-1 undone)', A, "export const GUEST_BODY = { platform: 'WEB' } as const", "export const GUEST_BODY = { platform: 'WEB', birthDate: '2000-01-01' } as const"),
 ('M2 guest born as IOS', A, "export const GUEST_BODY = { platform: 'WEB' } as const", "export const GUEST_BODY = { platform: 'IOS' } as const"),
 ('M3 three env values count as configured', A, "  if (!values.every((v) => typeof v === 'string' && v.trim() !== '')) return null", "  if (values.filter((v) => typeof v === 'string' && v.trim() !== '').length < 3) return null"),
 ('M4 unconfigured still signs in anonymously', A, "  const a = instance()\n  if (!a) return { ok: false, reason: 'unconfigured' }\n  let user = a.currentUser", "  const a = instance() ?? getAuth()\n  let user = a.currentUser"),
 ('M5 Passkey maps to Google', A, "{ passkey: 'APPLE', 'social-apple': 'APPLE', 'social-google': 'GOOGLE' }", "{ passkey: 'GOOGLE', 'social-apple': 'APPLE', 'social-google': 'GOOGLE' }"),
 ('M6 Apple without the email scope', A, "  apple.addScope('email')\n  apple.addScope('name')", "  apple.addScope('name')"),
 ('M7 stale token sent to the server (no forced refresh)', A, "    await current.getIdToken(true)", "    await current.getIdToken(false)"),
 ('M8 GUEST_DISABLED read as refused, not closed', A, "  if (r.reason === 'refused' && r.status === 403 && (GUEST_CLOSED_CODES as readonly string[]).includes(r.code ?? '')) return { ok: false, reason: 'closed' }", ""),
 ('M9 EMAIL_TAKEN read as proof', A, "    case 'EMAIL_TAKEN':\n      return 'emailTaken'", "    case 'EMAIL_TAKEN':\n      return 'proof'"),
 ('M10 identity taken: never switch accounts', A, "    if (!credential) return { ok: false, reason: 'identityTaken' }", "    return { ok: false, reason: 'identityTaken' }"),
 ('M11 a closed pop-up read as unreachable', A, "    case 'auth/popup-closed-by-user':\n    case 'auth/cancelled-popup-request':\n    case 'auth/user-cancelled':\n      return 'cancelled'", "    case 'auth/user-cancelled':\n      return 'cancelled'"),
 ('M12 handle update wakes the session listeners (stores reset)', 'src/api/session.ts', "  current.handle = handle ?? undefined\n  useSession.setState({ handle })", "  current.handle = handle ?? undefined\n  useSession.setState({ handle })\n  for (const l of [...listeners]) l(current)"),
 ('M13 the X tile drawn for real', S, "const ACCOUNT_OPTIONS: readonly LinkKind[] = ['passkey', 'social-google']", "const ACCOUNT_OPTIONS: readonly (LinkKind | 'social-x')[] = ['passkey', 'social-google', 'social-x']"),
 ('M14 in-game tiles born open', 'src/api/config.ts', "export const WALLET_TILES: boolean = import.meta.env?.VITE_SK_WALLET_TILES === 'on'", "export const WALLET_TILES: boolean = import.meta.env?.VITE_SK_WALLET_TILES !== 'off'"),
 ('M15 a code the server never throws', A, "'ACCOUNT_REQUIRED', 'ACCOUNT_LINK_REQUIRED'] as const", "'ACCOUNT_REQUIRED', 'ACCOUNT_LINK_REQUIRED', 'WALLET_FROZEN'] as const"),
 ('M16 closed-build line says OFFLINE', 'src/i18n/en/wallet.json', '"closed.build": "Sign-in isn\'t set up on this build."', '"closed.build": "Sign-in OFFLINE on this build."'),
 ('M17 a new TR line leaves the unapproved ledger', 'src/i18n/tr-onaysiz.json', '    "error.underage",\n', ''),
 ('M18 sign-out keeps the old session', A, "  } else setSession(null)\n  useAuth.setState({ status: statusOf(user) })", "  }\n  useAuth.setState({ status: statusOf(user) })"),
 ('K0 control: comment only', A, "export function startAuth(): void {", "// control\nexport function startAuth(): void {"),
]
env = dict(os.environ, SK_SERVER_DIR=os.environ.get('SK_SERVER_DIR', '../Server-136'))
red_n = 0
for name, f, a, b in M:
    p = os.path.join(ROOT, f); orig = open(p).read()
    if orig.count(a) != 1:
        print(f'ANCHOR? {name} ({orig.count(a)})'); continue
    open(p, 'w').write(orig.replace(a, b))
    try:
        red = subprocess.run(['npx', 'vitest', 'run', T, '--project', 'rules'], cwd=ROOT, capture_output=True, text=True, timeout=400, env=env).returncode != 0
    finally:
        open(p, 'w').write(orig)
    if red and not name.startswith('K0'): red_n += 1
    print(f"{'RED   ' if red else 'green '} {name}")
print(f'red mutants: {red_n}/{len(M) - 1}')
print('git clean:', subprocess.run(['git', 'status', '--short'], cwd=ROOT, capture_output=True, text=True).stdout.strip() or 'yes')
