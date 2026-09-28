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

## 2026-09-28 · W1-tema (dilim A · dal `sk-w1-tema` · Vite 5181)

**Varsayılan tema artık CryptoHighway; prototipin amber'i presenter için
bütün hâliyle duruyor.** Ham renkler yalnız `src/theme/**`de:
`tokens.css` (Tailwind `@theme` = CH site token'ları, `[data-theme="amber"]`
= prototip birebir), `palette.ts` (canvas/SVG/grafik için aynı değerler),
`tiers.ts` (klavye malzemeleri iki temada), `theme.ts` (seçim `sk:theme`,
ilk render'dan önce okunur; değiştirmek sayfayı yeniler).
Değerler `Server/src/features/app/site.shell.ts`ten okundu (`--bg #031822`
`--panel #0a2230` `--cyan #2DD4A8` `--amber #FFC24B` `--text #dbe7ee`
`--muted #7d95a3` `--line`, düğme metni `#03231a`, kırmızı `#ff7a6b`);
sitede olmayanlar arşiv D tablosundan (`panel-2 #0f2d3c`, `data #53EAFD`,
`data-dim #2a8fa0`, `fire #ff8a3d`).

**Rol eşlemesi (renk satırları):** alev = `fire` dış + `gold` çekirdek ·
çatlak/zarar/LIQ/SL = `ember` · lazer hedefi ve ışını = `fire` · kâr/TP/
yukarı = `data` (h.47) · nadirlik epic = `fire`, relic = `gold` · tuş gölgesi
tema değişkeni (`--color-key-shadow`, sabit kahverengi kalktı) · gövde
metni yeni `fg`. Klavye kademeleri: kasa metalleri lacivert-teal (her
değerin açıklığı korundu, ton 200°), sade kademelerde mint ışık, Primal
çatlağı `gold`, PAL dikişi `fire`, LEGEND `gold`.

⚠ **Bir değer tablodan saptı, gerekçeli:** `amber-faint` tablo `#134a41`
→ **`#175347`**. 75 yerde METİN rengi olarak kullanılıyor; `#134a41` ink
üstünde 1,80:1, prototipin aynı rolü 2,04:1. Rolün kontrastı prototipe
eşitlendi (D5: site kazanır; sitede bu token yok).

⚠ **`font-forge`:** CH'de Cinzel yok → mono aile, 700. Ek harf aralığı
eklenmedi: 60 px başlıklarda +0,04 em 393 pt'ye sığmıyor (tek satır
sözleşmesi). Cinzel yalnız büyük harf çizdiği için prototipte BÜYÜK görünen
başlıklar CH'de metnin kendi hâliyle (ör. "Merge Fall") görünür → K (zevk
denetimi) karar versin.

**Kanıt:** `tsc` temiz · **23 süit · 185/185** (180 + `theme-lint` 5:
src/theme dışında hex 0, renkli `rgb()` sızıntısı yalnız listedekiler,
tokens.css ↔ palette.ts eşit, amber her CH token'ını eziyor, kademe
kümeleri eşit) · mutasyon: sahte `#ffb000` + `rgba(255,176,0,…)` iki testi
kırmızı yaktı · `vite build` OK · **23 kare** `karne/web/tema/` (5173 |
5181 amber | 5181 CH) · amber ↔ 5173 **hesaplanmış renk kümesi** (23 rota,
her öğe, 13 özellik): birleşik 175 değer, fark yalnız aynı rengin iki
yazımı (`rgba(255,176,0,.45)` ↔ `color(srgb 1 .69 0/.45)`) + durum-bağlı
bir `border-ember/70` · ad taraması 0.

⏸ **Açık kalanlar (sahiplik dışı, bu dilim yazmadı):**
1. Eski amber `rgba` sızıntısı 5 satır — `RealTxSheet:127`,
   `TransformCinematic:75`, `TrialEndCinematic:196`, `Legend:99`,
   `Profile:225`. `theme-lint` bunları adıyla tutar (kendiliğinden kapanır:
   düzelen satır listeden silinmezse test kırmızı).
2. `public/favicon.svg` (AppBar logosu) ve `index.html` `theme-color
   #0A0806` hâlâ amber — B (adres) dilimi ya da ayrı bir satır.
3. Presenter'da tema düğmesi yok: `setTheme('amber')` hazır, bağlama
   `PresenterPanel` (B'nin) tek satır.
4. Metin + renk aynı satırda olan 24 satır (tierPalette 8 `describe`,
   ReflexGame 5 / FocusSession 5 `say(…)`, PriceChart 4, Manipulation 2):
   D1–D4 birleşirken kural §8 — renk argümanı A'nın, metin D'nin.

REBOOT öncesi (09-28 03:4x): son commit 167d46f, commit'siz dosyalar 0, sıradaki adım: yok — W1-tema bitti; birleştirme (D1–D4/E sonrası ff) Reader'ın, açık 3 madde B'ye.
