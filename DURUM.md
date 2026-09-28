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

## 2026-09-28 · W9 BTC Fall (dilim I, dal `sk-w9-btcfall`, Vite 5192)

**Ne yapıldı.** CH MergeFall (Unity, 1.3) tarayıcıya yeniden yazıldı: `src/games/btcfall/**`
(rules · physics · engine · ledger · render · audio · storage · i18n · `BtcFall.tsx`), rota
`/btcfall` (`router.tsx` tek rota + ağaç satırı), EN kataloğu `src/i18n/en/btcfall.json`,
testler `tests/btcfall/*` (+31, vektörler `vektorler.json`), kareler `karne/web/btcfall/`.

**Kurallar ölçüldü, ayarlanmadı** (kaynak `~/Desktop/ch-repos/CryptoHighwayMergeFall`, salt okur):
kademe sırası T1 PEPE-logo → DOGE → USDT → XRP → NEO → SOL → ETH → BTC → **PIX tepe** (M4 notu G3
ile aynı; T1 logosu Pepe, plan "DOGE" demişti — prefab `Tier_1` PepeCoinLogo'yu gösteriyor,
ölçüm kazanır) · ölçekler 0,6/0,8/0,95/1,15/1,45/1,8/2,2/2,6/3,1 · collider 0,5×ölçek, kütle
2×ölçek · düşürülebilir 5/3/2 · açılış 12 top 4/3/2/1, 0,02 s · yeni top **0,65 s** · sensör
0,2 + 2 s · kutu dışı anında · puan 2…256 (doğan kademe; burn/sweep de kademe+1 yazar) · güç
cooldown 5 s · fizik: g −9,81×2, sabit 0,02, 8/3 iterasyon, sürtünme 0,4 (duvar 0), sekme 0,
açısal sönüm 0,05; spawn tween 0,25 s OutBack (collider de büyür), birleşme 0,1 s InBack ·
kamera **perspektif FOV 60** (sahne `orthographic: 0`; not "orto 5" demişti) · kutu genişliği
`HorizontalScreenScaler` (padding 0,5, referans 6) → 393×852'de sx 0,804, duvar içi ±1,856.

⚠ **Kutu her ekranda telefon oranında (393/852) kalır, yana boşluk bırakılır** — Unity
formülü geniş ekranda kutuyu genişletirdi (kolaylaştırma); KARAR 10 gereği oran sabitlendi.
⚠ **Tohum bu cihazda üretilir** (server yok); `spawnTier(seed,i)` / `dumpTier(seed,j)` =
`unitHash(seedHash(\`${seed}:drop|dump\`), i)` ağırlıklı — S5-d `btc-fall.rules.ts` aynı formülü
alır; vektörler `tests/btcfall/vektorler.json` (3 tohum × 24 düşüş + 12 açılış, 7 defter vakası).
⚠ **Hamle defteri** M4 §4.4 sözleşmesinde (`rulesVersion SK_2`, drop `{i,x,t}`, merge `{tier,t}`,
power `{id,targets,t}`); istemci kopyası `verifyLedger` (korunum · sıra · 0,585 s aralık ·
stok/cooldown · süre) bitişte "Ledger holds" satırını yazar; **gönderim yok, dürüst OFFLINE**
(rozet + metin); koşular `localStorage ch:sk:btcfall:v1` (son 10). Ödül/P1X yok.
⚠ **Güçler** motorda ve testte tam (4 güç, seçim modu, dropper duraklaması); ekranda **düğme
çizilmez** (stok hesapta, bağlantı yok — §9 D3), dört güç listelenir.
⚠ **TR kataloğu yazılmadı:** `tests/info.test.ts` `src/**`te Türkçe karakter yasaklıyor; hariç
tutma C diliminin (`sk-w2-i18n`). C ff'lenince `src/i18n/tr/btcfall.json` + `i18n.ts` → i18next
tek satır. Klavye (ok/Space) web eklemesi; dokunma orijinaldeki gibi (sürükle-bırak, tık = bırak).
Marka adı metinde yok (test), logolar art.

**Kanıt.** `tsc` temiz · **27 süit · 211/211** (180 + 31) · `vite build` OK (BtcFall chunk
ayrı, 2,5 MB art/ses yalnız rotada) · ad taraması 0 · kareler 393×852 (idle/start/mid/over)
+ 1280×800 · **60 fps: headless Chrome'da ölçüldü** (CDP ile gerçek fare girdisiyle 109/124
düşüşlük iki tam koşu, min 60 · medyan 60 · kare p95 16,8 ms · ≤ 22 gövde) — **cihaz
tarayıcısında ölçülemedi** (oturum penceresi kapalı, bölme kare vermiyor).
Koşu: `npx vite --port 5192 --strictPort --host 127.0.0.1` → `http://127.0.0.1:5192/btcfall`.

**Sıradaki.** K (Fable zevk): kareler ↔ Unity yan yana (M0 taslağı yok) · W8: `/photon/mergefall/v2`
`start`/`finish` bağlanınca `api/sk.ts` + `sync.ts` satırı, tohum server'dan, stok → güç
düğmeleri · C sonrası TR kataloğu · `main` birleştirme Reader'ın.
