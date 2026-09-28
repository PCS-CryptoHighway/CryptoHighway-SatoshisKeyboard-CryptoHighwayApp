# DURUM — CryptoHighwayApp (web ikizi · 2.0 hattı)

> İmleç. Bu repo prototipin klonudur; web ikizi (M6) buradan büyür.

## 2026-09-28 · W2-info (dilim E) — dal `sk-w2-info`, worktree `CryptoHighwayApp-info`, Vite 5188

Kaynak: `WEB-MIMARI-NOTU.md` §5.3 + §8 satır E; karar §9 D1 (Server evi tek kaynak).

**1 · Taşıma betiği (`00f1e51`).** `scripts/info-tr-al.ts` (`npm run info:al` / `info:check`):
Server'ı **salt okur**, `git show <ref>:<yol>` ile (checkout yok, fetch yok). `SK_SERVER_DIR` (vars. `../Server`),
`SK_SERVER_REF` (vars. `origin/sk`). Yazdıkları: `i18n/{en,tr}/info.json` · `tr-pending.json › info` ·
`content/info/structure.json` (id → grup, zincir, kararRef) · `content/info/source.json` (commit, sayılar, nedenler).
Server manifesti `src/content/sk/index.json` (S-A2) ref'te varsa sheet etiketlerinin TR'si onun `bilgi` grubundan gelir;
bugün `sk`de yok → o 4 etiket pending. Çıkış: 0 tamam · 1 bayat/tutarsız · 2 ölçülemedi.
**İdempotent:** ikinci koşu 0 dosya · `--check` 0 bayat. **Yeniden çekme denendi (yalnız `--check`, yazmadan):**
`sk-m2-icerik` @ `d5dc5136` → EN/TR değişir (forge/packs/wallet), betik sorunsuz; `sk-i18n` @ `fb438c67` → manifest
bulundu, TR 1200 → 1204. Server yoksa → exit 2.
**Bugün (`origin/sk` @ `13a91769`):** 191 sayfa · 34 grup · EN 1535 · TR 1200 · **pending 335**:
ürün satırı 191 (Server çevirmiyor, `urunKarari` = karar satırı) · `terminal` grubu 107 (TR `pending`) ·
web farkı 26 · sheet etiketi 11 (7 Server ikizi yok + 4 manifest bekliyor).

**Fark sayımı (web ⓘ ↔ Server EN, ilk ölçüm):** 191/191 sayfa eşleşti (web-yalnız 0, Server-yalnız 0).
Farklı: 167 sayfa. Alan: title 15 · what 42 · how 83 · prototip 144 · tradeoffs 9 · ürün 0 · zincir 0 · kararRef 0.
Yalnız kelime (demo→in-game, Play/Craft→Fun/Ranked) vs esaslı: title 10/5 · what 16/26 · how 55/28 · prototip 80/64 · tradeoffs 3/6.
§9 D1 gereği **Server kazandı**. İstisna: **W3-fiyat cümleleri korundu** (`content/info/web-overrides.json`,
13 sayfa, 26 anahtar: landing.prototype/price, arcade.page/round/thin/streak, terminal.chart/markets/feed,
agent.panel/reading/watch/realtx) — EN'de F metni, TR pending.
⚠ Esaslı 64 prototip farkının geri kalanında Server metni **iOS oyununun** bugününü anlatıyor (ör. `wallet.connect`
"Firebase ile Apple/Google girişi", `arcade.page` "bugün yalnız 1 dk BTC turu"); web bugün hâlâ demo akışında.
Bu satırlar web W3-kimlik (G) / W4–W5 geldikçe doğru olur; o zamana dek web ⓘ'si hedefi anlatır.

**2 · Sheet bağlama (`dcc300a`).** 21 düzyazı modülü (`content/info/*.ts`) silindi; `INFO` = `structure.json`,
`InfoId` ondan tiplenir. `infoEntry(id)` metni `info` ad alanından canlı dilde kurar. `InfoSheetHost`: etiketler
katalogdan; "Pro world (satoshiskeyboard.app)" / "Here, in CryptoHighway (virtual)"; Pro satırı ve zincir rozeti
`isEmbedded()` iken gizli. `core/embed.ts` **B'deki dosyanın bayt-bayt kopyası** (birleşmede add/add temiz).
`info.test.ts` +8 test (191 sayfa, zorunlu anahtarlar, satır boşluğu yok, pending'de TR yok, sayılar = source.json,
terminal EN'e düşer, F cümleleri EN'de kazanır, TR açılır). Mutasyon: pending anahtara TR → kırmızı; satır boşluğu → kırmızı.
**Kanıt:** `tsc` temiz · **23 süit · 197/197** · `vite build` OK · lint 1350 → **1341 uyarı** · parite satırı
`2 namespaces, 1550 EN keys, 335 TR pending`.

**3 · Tarayıcı kanıtı (Vite 5188, headless Chrome):** `karne/web/info/` — `landing-keyboard-{tr,en}-{desktop,393}.png`,
`landing-price-tr-desktop.png`. TR'de başlık/metin Türkçe; ürün satırı, sheet etiketleri ve F cümleleri İngilizce (sayılan pending).

**Birleşme notları:** F (`sk-w3-fiyat`) sonra birleşince `content/info/{terminal,landing,arcade,agent}.ts` için
modify/delete çakışması çıkar → **silme kazanır** (`git rm`); F metni zaten `web-overrides.json`da. `live/*` dokunulmadı.
`tr-pending.json` D1–D4 ile JSON birleşimi (anahtarlar ayrı). F birleşmeden önce bu dalda F cümleleri
"game server" der ama canlı akış hâlâ Binance'tan (geçici; E → … → F sırası).
⚠ Server `tools/sk-icerik/cikar.mjs` yedek aday listesinde `../CryptoHighwayApp` var; `SatoshisKeyboardApp`
bulunamazsa artık düzyazı olmayan web'e düşer → Server oturumuna bilgi.

**Orkestra KARAR (09-28):** (1) F birleşiminde silme kazanır · (2) `cikar.mjs` yedek adayı Server işi, ayrı verilir · (3) 64 iOS-anlatan satır kabul, override büyümez.

**Açık:** S-A2 `sk`ye birleşince `npm run info:al` (4 etiket TR alır) · M2 içerik birleşince `npm run info:al` ·
7 web-yalnız etiketin TR'si ve 26 F cümlesinin TR'si için kaynak yok (Server'a önerilir).

## 2026-09-28 · W2-altyapı (dilim C) — dal `sk-w2-i18n`, worktree `CryptoHighwayApp-i18n`, Vite 5183

Kaynak: `WEB-MIMARI-NOTU.md` §5 + §8 satır C. Kararlar KARAR 16 (not §9 D1: i18n evi Server).

**İlk ölçüm (not §10 madde 4, `simulated`):** `src`de **77 geçiş · 74 satır · 24 dosya**
(`grep -rnoi simulated src`); bunların **43 satırı tırnak içi metin** (oyuncunun okuduğu aday).
En yoğun: `content/info/manipulation.ts` 18 · `sim/events.ts` 11 · `screens/Arcade.tsx` 6 ·
`store/store.ts` 5 · `store/engine.ts` 5 · `screens/Manipulation.tsx` 4. Büyük harf `SIMULATED` 3 satır.
Yan ölçüm `demo` (sözcük): 410 satır; 193'ü `DEMO` kod adı (kimlik), **177'si tırnak içi metin**.
→ Süpürme D1–D4/E dilimlerinin: EN kataloğu doğarken `simulated/demo` → `in-game`, `VIRTUAL $`, `● LIVE DATA`.

**1 · Altyapı.** `i18next 25.10.10` + `react-i18next 16.6.6` (exact pin).
⚠ Not `^15.7` (RN) diyordu: react-i18next 15 `typescript ^5` ister, bu repo TS **6.0** → 16.6.6
TS 6 kabul eden ilk sürüm; i18next ailesi RN ile aynı (25), katalog biçimi aynı (JSON v4).
- `src/i18n/lang.ts`: dil kuralı Server `middleware/resolveLocale.ts` ile birebir (`tr` öneki → tr,
  gerisi → en); sıra `?lang=` > `localStorage['sk.lang']` > `navigator`. `ACCEPT_LANGUAGE` +
  `acceptLanguageHeader()` burada; `src/api/client.ts` yalnız bunları yeniden dışa verir (W4 açar).
- `src/i18n/index.ts`: senkron init, kataloglar `import.meta.glob('./*/*.json')` ile **kendiliğinden**
  bulunur → D1–D4/E yalnız JSON çifti ekler, `index.ts`e dokunmaz (çakışma yok).
  **Tüketiciler `src/i18n`den içe aktarır** (`t`, `useTranslation`, `setLang`) — `main.tsx` B'nin, C dokunmaz.
- **Anahtar biçimi Server S-A2 ile hizalı** (S-A2 oturumunun cevabı, 09-28): **düz anahtar**
  (`keySeparator:false`, noktalar anahtarın parçası), `ns:key`, dosya = namespace, `{{pN}}` yer tutucu.
  **Server'ın 12 grup adı ayrılmış:** `bar bilgi birim bolum cekmece cip iz kabuk pending pil rail sekme` —
  web bu adları yalnız Server dosyasının **birebir kopyası** olarak kullanabilir (test bakar).
  ⚠ Not §5.1 web için `bar` namespace'i öngörüyordu → D1 ya Server `bar`ı birebir alır ya da web'e
  özel metni ayrı adla (`appbar`) açar.
- `src/i18n/{en,tr}/common.json`: 15 anahtar; 11'i iOS 1.3 `common.*` EN/TR metni aynen (tek kaynak),
  + close / language / language.en / language.tr.
- `src/i18n/tr-pending.json`: TR'si onaylanmamış anahtarlar `{ns:[key]}` → EN'e düşer, test **sayar**.
- `tests/setup/i18n.ts` (vitest `setupFiles`): testler EN, senkron.
- `tests/i18n-parite.test.ts` (10 test): ns kümesi eşit · değer düz ve boş değil · TR + pending = EN ·
  yer tutucular eşit · Server grup adı → birebir kopya (Server dosyası yoksa **kırmızı**, "ölçülemedi"
  yeşil sayılmaz) · `t('common:close')` en↔tr değişir · `Accept-Language` canlı dili izler · dil kuralı vektörleri.
  **Negatif deneme:** EN'e fazladan anahtar → kırmızı; `bar.json` açınca → kırmızı (Server dosyası yok). Geri alındı.
- `tests/info.test.ts`: Türkçe karakter taraması `src/i18n/tr/**` hariç (tek satır).
- `scripts/ad-tarama.sh`: desen repo dışından (`SK_AD_DESENI` ya da `~/.config/sk/ad-deseni`);
  desen yoksa **exit 2 = ölçülemedi**. Hazırlanan dosyalar + commit kimliği; `--all` tüm repo.

**Kanıt:** `tsc --noEmit` temiz · **23 süit · 190/190** (180 eski aynen + 10 yeni) ·
parite satırı `1 namespaces, 15 EN keys, 0 TR pending` · ad taraması `--all` 230 dosya 0 isabet.

**2 · ESLint (not §5.2).** `eslint 10.11.0` + `typescript-eslint 8.70.1` + `eslint-plugin-i18next 6.1.5`;
`eslint.config.js` yalnız `i18next/no-literal-string` (**warn**, `jsx-only`; M4'te error), `src/presenter/**`
hariç (presenter yalnız EN, not §5.1). `npm run lint` · `npm run ad-tarama`.
**Taban ölçümü:** **1.350 uyarı · 65/187 dosya · 0 hata** (en yoğun Launch 69 · Inventory 63 ·
Manipulation 57 · Arcade 54 · Legend 53 · Transparency 48). D1–D4/E bu sayıyı düşürür; `jsx-only`
prop/sim metnini saymaz (AGENT_SAYS vb. D4 elle). Kanıt: tsc temiz · 190/190 · `vite build` OK.

**3 · Tarayıcı kanıtı (Vite 5183, gerçek tarayıcı, `navigator.language = en-US`).**
`/?lang=tr` → algılanan `tr`, `t('common:close')` = **Kapat**, `Accept-Language: tr` ·
`setLang('en')` → **Close**, başlık `en`, `localStorage['sk.lang'] = en` · `setLang('tr')` → **Kapat**,
`t('common:language.tr')` = Türkçe (noktalı anahtar tek anahtar). Ana sayfa hatasız açılıyor, konsol hatası 0.
Not: uygulama henüz hiçbir ekranda `t` çağırmıyor (ekran dosyaları D1–D4'ün); kanıt modül düzeyinde.

**Açık / sonraki dilimlere:** D1–D4, E bu dalın ff'inden sonra açılır; her biri yalnız
`src/i18n/{en,tr}/<ns>.json` çifti + kendi ekran satırları; Server grup adı kullanırsa birebir kopya
(Server `sk-i18n` dalı `sk`ye birleşmeden bu kopya test edilemez → o ad **açılmaz**). iOS `%@` → `{{pN}}`.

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
