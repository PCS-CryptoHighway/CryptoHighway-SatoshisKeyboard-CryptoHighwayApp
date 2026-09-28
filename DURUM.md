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

REBOOT öncesi (09-28 03:4x): son commit e0cb0dd (W3-fiyat bitti, itildi), commit'siz dosyalar 0, sıradaki adım: yok — `main`e ff Reader'da (sıra B → F); WS yolu G/H'de canlı denenir.
