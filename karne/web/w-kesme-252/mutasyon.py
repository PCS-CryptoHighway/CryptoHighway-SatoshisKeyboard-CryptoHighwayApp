# Web Blok 252 mutation: each line puts one ’ back (or breaks the exception) and the nöbet must go red.
import subprocess
M=[('src/i18n/en/forge.json',"That item isn't an identical copy.","That item isn’t an identical copy."),
('src/i18n/tr/forge.json',"Master'ın seviyesi {{level}}","Master’ın seviyesi {{level}}"),
('packages/sk-core/src/rules/chat.ts',"I'm going up","I’m going up"),
('packages/sk-core/src/rules/chat.ts',"overtrading doesn't","overtrading doesn’t"),
('src/i18n/tr/account.json','"server.accountRequired": "Önce hesabını','"server.accountRequired": "Önce hesabın’ı'),
('src/i18n/en/forge.json',"That item isn't an identical copy.","That item is not an identical copy."),
('packages/sk-core/src/rules/agent.ts',"what’s|explain","what’s|explain|it’s"),
]
red=0
for f,a,b in M:
    s=open(f).read(); assert a in s,(f,a)
    open(f,'w').write(s.replace(a,b,1))
    try: r=subprocess.run(['npx','vitest','run','tests/w-kesme-252.test.ts'],capture_output=True,text=True)
    finally: open(f,'w').write(s)
    ok=r.returncode!=0; red+=ok; print('RED' if ok else 'GREEN!!',f,b[:40])
print(f'{red}/{len(M)}')
