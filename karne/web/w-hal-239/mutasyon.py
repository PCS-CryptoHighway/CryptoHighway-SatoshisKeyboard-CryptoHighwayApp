import subprocess,sys
M=[('src/screens/forge/ServerLine.tsx',"text = t('server.accountRequired')\n  else if (failure.reason === 'closed')","text = t('server.signedOut')\n  else if (failure.reason === 'closed')"),
('src/i18n/en/account.json','"server.offline": "OFFLINE · NOT CONNECTED"','"server.offline": "OFFLINE · the game server doesn’t answer."'),
('src/i18n/tr/account.json','"server.signedOut": "Önce hesabını Apple ya da Google ile bağla."','"server.signedOut": "Bu tarayıcı sunucuda oturum açmamış."'),
('src/i18n/en/account.json','"server.signedOut": "Connect your account with Apple or Google first."','"server.signedOut": "OFFLINE"'),
('src/games/btcfall/BtcFall.tsx','{!signedIn && (','{(true) && ('),
('src/games/btcfall/BtcFall.tsx','<p role="status" className="mt-1','<p className="mt-1'),
('src/i18n/tr/btcfall.json','"status.offline": "Önce hesabını Apple ya da Google ile bağla."','"status.offline": "ÇEVRİMDIŞI"'),
('src/screens/forge/ServerLine.tsx',"else if (failure.reason === 'signed-out') text","else if (failure.reason === 'signed-outX') text")]
red=0
for f,a,b in M:
    s=open(f).read(); assert a in s,(f,a)
    open(f,'w').write(s.replace(a,b,1))
    try:
        r=subprocess.run(['npx','vitest','run','tests/w-hal-239.test.ts'],capture_output=True,text=True)
    finally:
        open(f,'w').write(s)
    ok=r.returncode!=0; red+=ok; print('RED' if ok else 'GREEN!!',f,b[:40])
print(f'{red}/{len(M)}')
