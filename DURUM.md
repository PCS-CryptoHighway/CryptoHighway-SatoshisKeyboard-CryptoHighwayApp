# DURUM — CryptoHighwayApp (web ikizi · 2.0 hattı)

> İmleç. Bu repo prototipin klonudur; web ikizi (M6) buradan büyür.

## 2026-09-28 · W2-ns D3 (boards/account/transparency/legend/community/growth) — dal `sk-w2-ns3` ← `sk-w2-i18n` @ c3a2b39, worktree `CryptoHighwayApp-ns3`, Vite 5186

Kaynak: `WEB-MIMARI-NOTU.md` §8 satır D3 + §5. Kod commit `04569a5`.
- **10 ekran → 6 namespace:** Leaderboards+Hall → `boards` · Wallet+Profile → `account` · Transparency → `transparency` ·
  Legend → `legend` · Council+Vote → `community` · Streak+Invite → `growth`. Düz anahtar, `keySeparator:false`, Server grup adı yok.
  "Not now"/"Cancel" → `common:notNow`/`common:cancel` (onaylı TR'li).
- **EN = prototip metni aynen**, iki istisna: (1) mod adları Play/Craft → **Fun/Ranked** (plan §0.3; W0 bunları kaçırmıştı, 14 dize);
  (2) yok. **"demo" sözcükleri bilerek KALDI** (11 dize): RNG gelir, bot arkadaş, demo cüzdan gibi üretilmiş içeriği işaretliyor;
  "in-game" demek üretilmiş veriyi gerçek gibi gösterirdi (her şey gerçek kuralı §5.4 süpürmesinden üstün). W4/W5 server verisi gelince kalkar.
- **TR:** yalnız iOS 1.3 `tr.lproj`'da aynı EN metin + aynı harf rolüyle gemiye çıkmış **20 anahtar**; kalan **347** `tr-pending.json`da, EN'e düşer ve sayılır.
- Tarihler canlı dilde (`toLocaleDateString(i18n.language)`, TR karede "24 Eyl"), sayılar en-US.
- Profile: modu olmayan işlem Fun sayılır (eski `'play'` hiçbir filtreye uymuyordu; Leaderboards kuralıyla aynı).
- Dokunulmayanlar (A'nın): `Legend` radial rgba satırı, `Profile` gölge rgba satırı, `Hall` `#16110a`, `Invite` QR hex; Invite'te import A'nın ekleme satırından uzakta.

**Kanıt:** `tsc` temiz · **23 süit 190/190** · parite satırı `7 namespaces, 382 EN keys, 347 TR pending` · `vite build` OK ·
lint bu 10 ekranda **321 → 50** (kalan 50: anahtar adları, `aria-hidden`, rota yolu, `H2O`/`KEYS` birimi, ✓) · repo **1.350 → 1.079** ·
anahtar taraması: ekranlarda kullanılan her anahtar EN kataloğunda · ad taraması 0 · kareler `karne/web/ns3/<ekran>-{en,tr}.png` (20; headless Chrome 393 geniş).

**Açık / sonraki dilimlere:** sim kaynaklı metin (quest/ilk hafta başlıkları, kozmetik adları, `me.reason`, tasfiye gerekçesi, oy seçenekleri) `sim/*`'de — D3 sahipliği dışı ·
`core/format` `fmtDays`/`fmtDuration` "day(s)" İngilizce (ortak dosya, sahibi yok) · 347 TR bekleyen → TR denetim oturumu · 393 genişlikte bazı satırlar taşıyor (prototipte de; K denetimi).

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
