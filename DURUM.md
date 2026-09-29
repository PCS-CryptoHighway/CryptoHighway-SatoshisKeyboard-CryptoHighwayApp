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

## 2026-09-28 · W3-fiyat — fiyat yalnız oyun sunucusundan (dal `sk-w3-fiyat`)

**Tarayıcı artık hiçbir borsaya doğrudan gitmiyor.** Tek kaynak oyun
sunucusu: `src/api/priceFeed.ts` → `GET /market/prices` her 1 sn, grafik
geçmişi `GET /market/chart` (`1s` son ~10 dk gerçek high/low, `1m` son ~2 saat),
token gelince `market:price_update` soketi (`setPriceStreamToken`; kimlik
dilimi G gelene dek çağıran yok, çerçeve ayrıştırıcısı testli).
`sim/prices.ts` · `sim/candles.ts` imzaları aynı (`subscribePrice`,
`fetchCandles`, `fetchRoundResults`, `applyTick`).

**Sahte veri kalktı.** SIM rastgele yürüyüşü ve `simCandles` silindi. Sunucu
5 sn susarsa ya da piyasayı taşımıyorsa durum **OFFLINE**: son gerçek fiyat
ekranda kalır, yeni fiyat üretilmez. Sunucu bugün yalnız BTC·ETH·SOL taşıyor →
JUP, PAXG, AAPL, NVDA, SPCX, KEYS, H2O **OFFLINE** (dürüst). Arcade geçmişi ve
SK·AI okuması veri yoksa boş/OFFLINE der, uydurmaz.

**Kanıt:** `tsc` temiz · `vite build` OK · **23 süit · 187/187** (180 eski +
7 yeni `tests/price-feed.test.ts`; biri `src/`'de borsa adresi olmadığını
bekçiler) · kareler `karne/web/fiyat/`: `terminal-live-{desktop,393}.png`
(yerel 3000'den canlı BTC grafiği + LIVE) · `terminal-offline-{desktop,393}.png`
(adres istemci tarafında geçersiz: `SK_API_TARGET=http://127.0.0.1:9` →
4 OFFLINE, grafik boş). Açık sekmede canlı geçiş de ölçüldü: adres bozulunca
≤8 sn'de OFFLINE, fiyat donuk (5 sn arayla aynı), adres dönünce ≤3 sn'de LIVE.
Sunucu kapatılmadı, yeniden başlatılmadı, yazılmadı.

⚠ **Sunucu CORS'u tarayıcı kökenini reddediyor** (`localhost:5189` → 500;
izinli: `cryptohighway.app`, `api.cryptohighway.app`, `localhost:3000`).
Çözüm istemcide: Vite `/sk-api` → `SK_API_TARGET` (varsayılan
`http://localhost:3000`) proxy'si `Origin`'i düşürür. Dağıtımda
`VITE_SK_API_BASE` verilir (J/S işi); CSP `connect-src` Binance yerine
`api.cryptohighway.app`.

**Sahiplik dışı dar dokunuşlar (açık istisnalar; hepsi aynı rol: fiyat
rozeti/kaynak metni):**

| Dosya | Ne | Kimin dilimiyle çakışabilir |
|---|---|---|
| `vite.config.ts` | `server.proxy` bloğu | B (`base`), J (plugin) — ff sırası B → F; ≤3 satır elle |
| `vercel.json` | CSP `connect-src` | B dosyayı siliyor → silme kazanır |
| `screens/{Terminal,Landing,Arcade,MergeFall}.tsx` · `screens/terminal/{PriceChart,MarketList}.tsx` · `components/agent/RealTxSheet.tsx` | `'sim'` → `'offline'`, SIM → OFFLINE, ortak `StatusBadge` | A (hex satırı değil), D1/D2/D4 (metin anahtarlanırken OFFLINE/LIVE da anahtara girer) |
| `store/agentRuntime.ts` | `candlesFor` sahte mum yerine OFFLINE cevabı | H |
| `content/info/{terminal,landing,arcade,agent}.ts` · `content/info/live/{terminal,agent,play}.ts` | fiyat yolunu anlatan cümleler | E (ⓘ Server evine taşınınca bu metinler oradan gelir) |

⏸ **Açık kalanlar:** soket yolu canlıda denenmedi (token yok → G/H) ·
sunucu JUP ve öteki piyasaları taşıyınca yalnız sunucu tarafı değişir ·
`/market/klines` (S-web-2) gelince `fetchCandles` tek fonksiyon değişir ·
393 karesinde market şeridi ve üst menü yana kayıyor: ikisi de koddaki
`overflow-x-auto` kaydırması (prototip düzeni, bu dilim dokunmadı).

## 2026-09-28 · K10 — OFFLINE grafik satırı, Perps akışı ve rapor kartı OFFLINE (dal `sk-w3-fiyat`)

**Boş grafik artık neden boş olduğunu söylüyor.** Fiyat akışı OFFLINE olunca
(eşik rozetle aynı: `sim/prices.ts` `STALE_MS`, ölçülen ≤8 sn) grafik alanının
ortasında tek satır: `OFFLINE · last price $… · 31s ago` (son GERÇEK fiyat +
o fiyatın alındığı andan beri geçen süre, her saniye) ya da hiç fiyat gelmediyse
`OFFLINE · no price from the game server yet`. Mum uydurulmaz; TradingView
logosu (lisans) yerinde. Terminal, Focus, Duel, Royale — `PriceChart` kullanan
her ekranda aynı.

**Masaüstü sol sütun üretilmiş veriyle gerçek gibi görünmüyor.**
- `PerpsFlowPanel`: üretilmiş defter (`usePerpsFlow` → `sim/perps-flow`) panel
  tarafından BAŞLATILMIYOR; rozet `DEMO DATA` → ortak `StatusBadge` OFFLINE;
  başlık `LIVE FLOW` → `FLOW`; gövde "No live flow… once the game server carries
  them." Üretici kodu ve presenter'ın `forceWhaleLiquidation`'ı silinmedi
  (eksiltme yok); sahte tasfiyeye tepki veren sohbet/SK·AI satırı da artık
  tetiklenmiyor (kaynağı sahteydi).
- `TokenCard`: `createRng` ile üretilen değerler kalktı; satırlar `—`, rozet
  OFFLINE, alt satır "No token facts yet…". Eşikler (top 10 < %30, organik skor
  ≥ 70) `tokenFacts()` sunucu verisi dönünce aynen çalışır.
- ⓘ metinleri (aynı rol): `content/info/social.ts` `perps.flow` ve
  `content/info/craft.ts` `token.card` `prototype:` satırları OFFLINE'ı anlatır
  (eski "DEMO DATA … Binance" satırı gitti) · `content/info/live/agent.ts`
  akış boşken `Flow · OFFLINE` (sıfır dolar "tasfiye edildi" demez).

**Kanıt:** `tsc` temiz · **23 süit · 190/190** (187 + 3 nöbet:
`tests/price-feed.test.ts` › "terminal side panels without a server source") ·
`vite build` OK · F+A (tema) geçici birleşimi scratch'te (itilmedi): tsc 0,
**24 süit · 195/195** (theme-lint dâhil) · kareler `karne/web/fiyat/k10-*`
(ns1 yöntemi: 393×852, DPR 2, dokunmatik öykünme, başsız Chrome + CDP; CH
Default ve amber aynı F+A ağacından, `sk:theme`):
`k10-offline-393-{ch,amber}.png` (grafik satırı) ·
`k10-offline-393-panels-{ch,amber}.png` (Perps + rapor kartı) ·
`k10-offline-desktop-ch.png`. OFFLINE yöntemi F ile aynı
(`SK_API_TARGET=http://127.0.0.1:9`). Sayfa genişliği 393 = 393 (yatay taşma 0).

⚠ **i18n: bu dalda yok.** `sk-w2-i18n` F'ye girmedi; metinler literal. ns2
(`sk-w2-ns2` @ 4cffc83) bu üç dosyayı anahtarlamış → birleşimde bu üç dosyada
çakışma KESİN; çözümde F'nin davranışı + ns2'nin `t()` düzeni birlikte kalır.
Eklenecek anahtarlar (`terminal` namespace, TR `tr-pending.json`'a):

| Anahtar | EN | Not |
|---|---|---|
| `chart.offline.lastPrice` | `· last price ${{price}} · {{age}} ago` | `OFFLINE` sözcüğü `feed.offline` |
| `chart.offline.noPrice` | `· no price from the game server yet` | |
| `flow.title` | `JUPITER PERPS · FLOW` | ns2'de "… · LIVE FLOW" → değişir |
| `flow.offline` | `No live flow. Big positions and liquidations appear here once the game server carries them.` | ns2 `flow.waiting` yerine |
| `flow.badge` | — (silinir) | rozet `StatusBadge` → `feed.offline` |
| `token.offline` | `No token facts yet. They appear here once the game server carries them.` | |
| `token.badge` | — (silinir) | rozet `StatusBadge` → `feed.offline` |

**LIVE ve düşüş kareleri (09-29 03:4x, ana sunucu 3000 açık, Server sk 24dd510c).**
F+A ağacı, Vite yerel 3000'e bağlı; düşüş yalnız o sekmede `/sk-api/*` engeliyle
(CDP `Network.setBlockedURLs`; sunucuya dokunulmadı):
`k10-393-{ch,amber}-{live,drop}.png` · `k10-desktop-ch-{live,drop}.png`.
LIVE karesinde grafik sunucu geçmişinden gerçek mumlarla dolu, rozet LIVE;
drop karesinde mumlar yerinde, ortada `OFFLINE · last price $83,504.01 · 11s ago`
(başlıktaki son fiyatla aynı). **Geçiş (3/3 ölçüm):** OFFLINE → LIVE ≈ 1,0 sn ·
LIVE → OFFLINE satırı ≈ 5,8 sn · hiç fiyatsız açılışta satır ≈ 5,3 sn.

✅ **Kapandı (K10b, aşağıda).** ~~⏸~~ **Bulgu (K10 dışı, kod yazılmadı):** sayfa OFFLINE açılıp sonra LIVE'a
dönerse grafik geçmişi yeniden çekilmiyor (`PriceChart` `fetchCandles` market
başına bir kez); yalnız dönüşten sonraki tikler mum olur. Öneri: durum
`offline → live` olunca `fetchCandles` bir kez daha (tek `useEffect`, F'nin).

⏸ **`/sk/flow` kimlik istiyor** (yerel 3000: 401 `INVALID_CREDENTIAL`). Web'de
kimlik dilimi (G) yok → Perps paneli bağı G'den sonra; panel o güne dek OFFLINE.

REBOOT öncesi (09-28 03:4x): son commit e0cb0dd (W3-fiyat bitti, itildi), commit'siz dosyalar 0, sıradaki adım: yok — `main`e ff Reader'da (sıra B → F); WS yolu G/H'de canlı denenir.

⏸ **Perps paneli gerçek kaynağa bağlanacak (orkestra 09-28, kod yazılmadı).**
Sözleşme: Server `origin/sk-m3-akis` @ 73856662 (M3 · S4-D, bayrak
`SK_FLOW_ENABLED`; henüz `sk`de değil). `GET /sk/flow` →
`{threshold:{usd:1000,op:"gte",sourceCode}, items:[{id, kind:"open"|"liquidation",
marketId, side, mode:"fun"|"ranked", leverage, band:{minUsd,maxUsd|null}, at}],
liq10m:{longs,shorts,count}, windowMs, at}` — kimlik ve tam boyut yok (satırda
adres/`$size` yerine bant). Boşsa `items: []` → "Waiting for the first big
position…". WS konu `sk`, kare `sk:update` / `tur:"sk:flow"` gelince REST yeniden
okunur; `chat:"world"` ise dünya sohbetine sistem satırı (metin istemcide).
Geçmiş `GET /sk/flow/liquidations`. Ayrıntı: `Server-m3-akis/DURUM.md` › M3 · S4-D.
Ne zaman: ana sunucu açılıp M3 birleşince, K10 LIVE karesiyle tek turda.

K10 (09-29 03:4x): K10 bitti (OFFLINE + LIVE + düşüş kareleri), son commit bu satırın commit'i, commit'siz dosyalar 0, sıradaki adım: yok — açık ⏸: geçmişi yeniden çekme (öneri), `/sk/flow` bağı G'den sonra; birleştirme Reader'ın (sıra C → D1..D4 → E → A → B → F; ns2 ile üç dosyada çakışma, F'nin OFFLINE davranışı kazanır, anahtar tablosu yukarıda).

## 2026-09-29 · K10b — OFFLINE → LIVE dönüşünde grafik geçmişi yeniden okunur (dal `sk-w3-fiyat`)

**Sayfa OFFLINE açılıp LIVE'a dönünce grafik artık geçmiş mumlarla doluyor.**
Grafiğin veri mantığı `PriceChart`'tan çıktı, `sim/candles.ts` › `followCandles`
oldu (React'siz, testli): ilk okuma + canlı tikler + durum `offline → live`
olunca geçmiş **bir kez daha** okunur. Market değişimi eskisi gibi (effect
yeniden kurulur). **Tek okuma kuralı:** yeni okuma eskisini `abort` eder, geç
gelen eski cevap sürüm sayacıyla atılır; okuma sürerken gelen tikler bekler,
geçmişten sonra işlenir. LIVE kaldıkça yeni okuma yok. İlk okumadan sonra
grafik gerçek zamana kayar; yeniden okumada kaydırma yapılmaz.

**Kanıt:** `tsc` temiz · `vite build` OK · **23 süit · 192/192** (190 + 2 yeni
`tests/price-feed.test.ts` › "chart history after OFFLINE": OFFLINE açılış →
LIVE → 3 geçmiş mum grafikte + LIVE'ı getiren tik geçmişten sonra; eski okumanın
geç cevabı atılır). Mutasyon denetimi: yeniden okuma kapatılınca 2 test, sürüm
koruması kapatılınca yarış testi kırmızı. Kareler `karne/web/fiyat/k10b-*`
(K10 yöntemi: başsız Chrome + CDP, `/sk-api/*` yalnız o sekmede engellenip 9 sn
sonra bırakıldı; yerel 3000'e dokunulmadı): `k10b-{393,desktop}-before-*` =
8755525 ağacı — LIVE'da grafikte tek mum, dönüşte 0 grafik isteği;
`k10b-{393,desktop}-after-*` = bu commit — LIVE'da grafik geçmişle dolu,
dönüşten 0,1–0,3 sn sonra tam bir çift istek (`1m` + `1s`).

K10b (09-29 03:5x): bitti, son commit bu satırın commit'i, commit'siz dosyalar 0, sıradaki adım: yok — açık ⏸: `/sk/flow` bağı G'den sonra; birleştirme Reader'ın (sıra aynı).
