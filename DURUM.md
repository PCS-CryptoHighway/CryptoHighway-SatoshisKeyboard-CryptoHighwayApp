# DURUM — CryptoHighwayApp (web ikizi · 2.0 hattı)

> İmleç. Bu repo prototipin klonudur; web ikizi (M6) buradan büyür.

## 2026-09-21 · W0 — mod adları, LFK ve rota

**Mod adları `play`/`craft` → `fun`/`ranked`.** Codemod **kör değil, tip
güdümlü**: `Mode` ve `TerminalMode` tipleri yeniden adlandırıldı, sonra
`tsc` hangi satırda tip tutmuyorsa YALNIZ o satır değişti (54 → 6 → 0 hata,
54 satır). Sebep ölçülebilir: `SceneId = 'wake' | 'floor' | 'craft' | …`
sahnenin adıdır, modun değil; kör bir arama-değiştirme onu da çevirirdi.

⚠ **Tarayıcıda duran kayıtlar için göç yazıldı** (`STORE_VERSION` 3 → 4):
`history` ve `positions` içindeki `mode`, `terminalMode` ve ajan panelinin
anahtarları eski addan yeniye çevrilir. Yazılmasaydı geri dönen oyuncunun
işlemleri tanınmayan bir moda düşer ve Ranked şeritlerinden sessizce
çıkardı. Sayılar değişmedi, yalnız ad eşlendi.

⚠ **Ajan eski sözcükleri de kabul ediyor:** oyuncu "play"/"craft" yazmaya
alışkın; eski sözcük yeni moda çevrilir, cevap her zaman yeni adı söyler.

**Görünen metinlerde LFA → LFK** (26 + 3 satır). Kod adları (`LFA_BASE_BY_ID`,
`lfaBoard`, `LFA_INFO`, `id: 'lfa'`) DOKUNULMADI: onlar kimlik, metin değil.
⚠ **`decisionRef` değerleri de dokunulmadı** — onlar bir BELGEYE atıf yapıyor
("Design doc · Modes and modules (LFA)") ve belge hâlâ LFA diyor; atfı
değiştirmek kaynağı yanlışlamak olurdu.

**Rota `/lfa` → `/lfk`** (9 geçiş, testler dâhil). Ajan `lfk` sözcüğünü de
tanıyor.

**Kanıt:** `npx tsc --noEmit` temiz · **22 süit · 180/180 test yeşil** ·
`npm run build` başarılı. 45 dosya değişti.

⚠ **Bir test beni düzeltti:** `info.test.ts` kaynakta Türkçe karakter
yasaklıyor (arayüz dili İngilizce) ve ilk yazdığım iki Türkçe yorumu
yakaladı. Yorumlar İngilizce'ye çevrildi — bu repo İngilizce yazılıyor.

⏸ **Dokunulmayanlar (bilerek):** `Lane = … | 'play' | …` liderlik tablosu
şerit kimliği (mod değil, şerit adı; kalıcı tablo anahtarlarını da etkiler),
`SceneId`'nin `'craft'`i, ve kod adlarındaki LFA. Bunlar W1'in işi.

## 2026-09-28 · W1-adres (dal `sk-w1-adres`, worktree `CryptoHighwayApp-adres`, Vite 5182) — WEB-MIMARI-NOTU §8 satır B

**B1 · ölçüm + adres katmanı.** `router.update({ basepath })` TanStack
1.170.36'da (router-core 1.171.30) **çalışıyor** — tarayıcıda ölçüldü:
`/ranked/terminal` → mod Fun → `/fun/terminal`, eşleşme değişmedi, ara durum
0,4 ms (aynı JS görevi, boyanmaz); geri/ileri öteki ön eke düşünce mod da
döner; Link href'leri yeni ön ekle yazılır. Yedek plana ("ön ek yalnız giriş
takma adı") gerek kalmadı. Vite `base: '/game/'`; dev/preview `/` → 302
`/fun`, `/fun*` `/ranked*` → index.html (üretimde bunu Server S-web yapar).
`src/core/appPath.ts` (appPath · modeFromPath · withBase). Kanıt: `curl`
`/fun` `/ranked` `/fun/terminal` `/ranked/forge` 200 · `tsc` temiz ·
**23 süit 185/185** (+5 `routing.test`) · ad 0.

**B2 · yol kontrolleri.** `store/engine.ts` (4) + `store/agentRuntime.ts` (1)
ham `window.location.pathname` → `appPath()` (ön eksiz ekran yolu). Router
durumundan okuyanlar (`RootLayout`, `StreakToaster`, `AppBar`,
`PresenterPanel`) **değişmedi**: `useRouterState().location.pathname` zaten
ön eksiz (tarayıcıda ölçüldü: `/fun/lfk` → `/lfk`, dört rota). Kanıt: `tsc`
temiz · 185/185.

**B3 · presenter kapısı + embed + vercel.** §9 D7: presenter yalnız
`import.meta.env.DEV`de (`RootLayout` `lazy` + Option+Shift+D ve
`?presenter=1` aynı kapıda); üretim build'inde panele özgü metin **0 dosya**
(`Replay first minute`, `Resolve events now` dist'te yok), DEV'de
`?presenter=1` paneli açıyor (tarayıcıda ölçüldü). `PresenterPanel.tsx`
değişmedi (kapı içeride değil, yükleyende). `src/core/embed.ts`
`isEmbedded()` (UA `CryptoHighwayRN/` ya da `window.CryptoHighwayShell`).
`vercel.json` silindi (başlıklar ve CSP artık Server S-web'in). `dist/index.html`
varlıkları `/game/…`. Kanıt: `tsc` temiz · **187/187** · `vite build` ✓ · ad 0.

**B4 · §9 D6.** `SceneId 'craft'` → `'ranked'` (`config/scenes.ts` — not
`types/*` diyordu, tip burada yaşıyor; `PresenterPanel` tek karşılaştırma
satırı). Kalıcı değil (yalnız panelin `useState`i) → göç gerekmedi. `Lane
'play'` (liderlik şeridi anahtarı, `Leaderboards.tsx`) **kalır**; kod
adlarındaki LFA ve `decisionRef` kalır. Sahne etiketleri ("Craft and the
cutoff", "Play terminal alive") metin satırı → W2'nin. Tarayıcı (Vite temiz
başlatma): Ranked sahnesi → `/ranked/terminal`, Trading floor → `/fun/terminal`,
Link'ler `/ranked/forge`. ⚠ Ölçüm dersi: HMR sonrası Vite modülleri `?t=`
ile sunar; konsoldan `import()` ayrı bir router örneği okur → ölçüm önce
temiz başlatma. Kanıt: `tsc` temiz · 187/187 · ad 0.

**B5 · taban değişikliğinin kırdığı üç adres satırı (dar istisna, sahiplik
dışı dosyada yalnız adres satırı; A hex / D1 metin satırlarıyla çakışmaz).**
Üretim önizlemesinde ölçüldü: AppBar logosu `/favicon.svg` → 404 (dosya artık
`/game/`de). Aynı türden taranıp üçü düzeltildi: `AppBar.tsx:118` logo →
`import.meta.env.BASE_URL` (ölçüldü: `/game/favicon.svg` yükleniyor) ·
`TrialEndCinematic.tsx:48` `a[href="/forge"]` → `a[href$="/forge"]` (href'ler
artık `/fun/forge`) · `store.ts` `resetDemo` `assign('/')` → modun kökü (üretimde
`/` sitenin tanıtım sayfası). Tarama sonrası kalan mutlak adres 0.
**Kabul (üretim build'i, `vite preview` 5182):** `/` 302 → `/fun` · `/fun`
`/ranked` `/fun/terminal` `/ranked/arena/duel` **200** · `/ranked/terminal`
RANKED seçili açılır · FUN tuşu → `/fun/terminal`, yeni geçmiş kaydı 0, Link
`/fun/forge` · `?presenter=1` üretimde açmaz · `routing.test` 7 test ·
**23 süit 187/187** · `tsc` temiz · ad 0. Kare: ölçülemedi (Browser pane
görünür değil; B adres dilimi, ekran değişmedi).
⏸ Sahiplik dışında bırakılan: `README.md` "Deploy: Vercel…" satırı artık
yanlış → J (deploy) dilimi. Sahne etiketleri Craft/Play metni → W2.

## 2026-09-28 · W-deploy + CI (dal `sk-deploy` ← `sk-w1-adres` @ 8ed1535, worktree `CryptoHighwayApp-deploy`) — WEB-MIMARI-NOTU §8 satır J

**J1 · sürüm damgası + "New version" toast'u** (`cb031fb`). `scripts/version-plugin.ts`
tek kaynaktan üç damga: `dist/version.json {sha, builtAt}` · `index.html`
`<meta name="sk-build">` · bundle `__SK_BUILD_SHA__` (sha = `SK_BUILD_SHA` ya da
HEAD; commit'siz değişiklik `-dirty` adını alır; dev/test `dev`). `vite.config.ts`
B'nin `base`inden sonra **tek plugin satırı** (+ import). `NewVersionToast`
`/game/version.json`u dakikada bir ve sekme dönünce sorar; **işlem ortasında
asla**: sinematik/sheet/ⓘ açıkken, odak seansı/düello/royale sürerken, yazarken,
parmak bastıkça, son dokunuştan 20 sn geçmeden ve oyun ekranlarında
(arcade · merge-fall · lfk · arena · btcfall) bekler; kendiliğinden yenilemez.
Dar dokunuş: `RootLayout.tsx` tek bileşen satırı (B'nin dosyası; ff sırası B → J).
Kanıt: `tsc` temiz · **24 süit 197/197** (+10 `version.test`) · `vite build` ✓,
üç damga aynı sha (`8ed1535…-dirty`, commit öncesi).

**J2 · deploy betiği** (`f5fa432`). `scripts/deploy.sh`: temiz ağaç + commit
`origin/main`de (yalnız `--dry-run` bunu uyarıya indirir) → `VITE_SK_API_BASE`
**bilerek verilir** (`''` = aynı köken ya da `https://…`; tanımsız ve `/sk-api`
dev proxy'si reddedilir) → test → build (`SK_BUILD_SHA=HEAD`) → artefakt kapısı
(version.json + meta + bundle HEAD'i adlandırır · `index.html`in istediği her
`/game/` varlığı dist'te · değer verildiyse bundle'da) → rsync `web/dist.new` →
`scripts/lib/web-activate.sh` ssh üstünden. Aktivasyon Server sözleşmesini taşır
(`Server-web/DURUM.md` S-web-4 + `deploy.sh` S6c): takas, sonra `/fun` hükmü —
**200** sayfa ve `/game/version.json` yeni sha'yı adlandırmalı · **404** bayrak
kapalı (kapalı doğar) → diskteki sha kanıt · **401 / 503 / 000 / 5xx → geri
alma**; eski build kanıtlanana kadar yaşar, başarısız build `dist.failed`te
kalır. Betik push/merge yapmaz, sunucuda build yapmaz. Kanıt:
`scripts/deploy-selftest.sh` (sahte curl) **14/14** · mutasyon **5/5 kırmızı**
(401 kabul · dist.new sha'sız · 200'de sayfa sha'sı yok · takastan önce silme ·
503 kabul), hepsi geri alındı · dry-run: tanımsız değer ve `/sk-api` reddedildi;
`VITE_SK_API_BASE=` → 197/197 test, build, 4 varlık, üç damga `f5fa432` ✓.

**J3 · CI + README** (`8b5ea35`). `.github/workflows/ci.yml`: her push/PR'da
`npm ci` → `npm test` → `npm run build` → version.json + meta = commit →
`deploy-selftest.sh` (Node 24, checkout/setup-node v5). README "Deploy: Vercel"
satırı düzeltildi (B `vercel.json`u sildi; build'i oyun sunucusu servis ediyor).
**Kabul: CI yeşil** — run 36441911247 (`8b5ea35`): 24 süit geçti, build 875 ms,
nöbet 14/14, iş 33 sn.

⏸ **Açık / ölçülemedi:**
- Üretim deploy'u **YAPILMADI** (Reader, M8). Gerçek sunucuda aktivasyon
  **ölçülemedi**; hüküm mantığı yalnız sahte curl ile sınandı (yerel Server 3004
  kapalı).
- `VITE_SK_API_BASE=https://…` değeri F (`sk-w3-fiyat`) birleşmeden bundle'a
  girmez → artefakt kapısı bilerek kırmızı verir; ff sırası B → F → … → J.
  Hangi değer (aynı köken mi `api.` mı) nginx apex yapılandırmasına bağlı —
  conf repoda yok, **ölçülemedi** (M8).
- Server `.gitignore`da `web/` yok → üretimde `web/` izlenmeyen dizin olarak
  durur; bugün `git pull --ff-only`i bozmaz ama Server sahibi (`sk-web`)
  `web/` satırını eklemeli.
- Dar dokunuşlar (sahiplik dışı): `RootLayout.tsx` tek satır, `README.md` Deploy
  bölümü. `ubuntu-latest` 19 Ekim'de Ubuntu 26'ya geçiyor (GitHub notu).
