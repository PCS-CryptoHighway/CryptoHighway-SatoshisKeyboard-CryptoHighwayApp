# TR taslakları — onay bekliyor (KARAR 23; yazan onaylamaz)

Dal `w-tr`, dilim "WEB TR denetimi + çeviri" (2026-10-02, Opus 5.5 · Medium, orkestra dilimi).

## Bu klasör ne
`<ns>.json` = `{ anahtar: { en, tr } }`: `src/i18n/tr-pending.json`'da bekleyen her dizenin **yeni yazılmış**
Türkçesi. Yazan onaylayamaz → bu satırlar ekrana çıkmaz; anahtar pending kalır, ekran İngilizce düşer.
Parite testi (`tests/i18n-parite.test.ts`) pending anahtarın `src/i18n/tr/<ns>.json`'da durmasını yasaklar; taslak bu yüzden
bundle dışında, burada durur. `SOZLUK.md` = çeviride kullanılan bağlayıcı sözlük (KARAR 2, 22–24, 28, 44, 49–52 + onaylı çiftler).

**Onaylayan (bağımsız denetçi) için:** satırı `src/i18n/tr/<ns>.json`'a (EN anahtar sırasıyla) taşı, anahtarı `tr-pending.json`'dan
sil; parite + dil kapısı testleri yeşil kalmalı. `info` taslakları (64, web override cümleleri) bu yolla taşınamaz:
`scripts/info-tr-al.ts` override alanına TR yazmıyor (`trValue = undefined`) — `web-overrides.json`'a `tr` alanı + betikte okuma
gerekir (kod işi, ayrı dilim).

## Blok 124 okuması → web Blok 129 (2026-10-09)
`DENETIM-TR-ONAY-2026-10-09.md` (yazmayan oturum) §E: `forge.json`'un 9 satırı ONAY → `src/i18n/tr/forge.json`'a taşındı,
pending'den ve buradan çıktı (`tier.look.*` 8 + `log.kind.keyboard` "Klavye"). `fairness.override` SOR (TR = EN; kodda çizen
yer 0) → burada ve pending'de kalır. §G: `arcade.json › board.empty` (Blok 131'den beri `arcadeScreen.json`)
TR'si 124 önerisiyle yeniden yazıldı — yazan bu dilim, onay yeni okumada.

## Blok 131 temizliği (2026-10-09) — taslak yalnız bekleyeni, bugünkü EN'e karşı taşır
Nöbet `tests/w-tr-taslak.test.ts` (D1–D6): dosya adı = i18n ad alanı · anahtar canlı EN'de · anahtar `tr-pending.json`'da ·
taslağın `en`'i bugünkü EN. Bulunan ve düzeltilen:
- **Ad:** `arcade.json` → `arcadeScreen.json`, `boards.json` → `leaderboards.json`, `events.json` → `eventsScreen.json`,
  `terminal.json` → `terminalScreen.json` (Blok 112/114 ad ayrımı; aynı adlı `arcade`/`events`/`terminal` artık Server grubu).
- **Bayat anahtar:** `forge › strike.refused.NO_FUNDS` (EN'den Blok 119 / KARAR 83'te kalktı).
- **Yayındaki satır (82):** TR'si zaten `src/i18n/tr/<ns>.json`'da olan, pending'de olmayan satırlar taslaktan çıktı:
  `info` 64 (ⓘ TR'si Server aynasından geliyor; 51'inde taslak sözü yayındakinden farklıydı) · `account` 4 · `launch` 4 ·
  `lfk` 3 · `m4` 5 · `arcadeScreen › desk.nextLocksIn` · `terminalScreen › ai.typing`. Yayındakinden farklı taslak sözler
  (`account` SK_ARENA_STAKE/SK_EVENT_BUY/SK_FOCUS_STAKE, `desk.nextLocksIn`, `m4 › preview`, `ai.typing`, `info` 51) git
  `8c8aab8`'de durur; yayındaki söz bu dilimde değişmedi.
- **Eski EN (6):** `fx › cutoff.rent`, `cutoff.shielded` (− → -), `throne.burned` (0.21 → 0.2100 KEYS; TR 0,2100 KEYS, KARAR 52 i) ·
  `manipulation › chart.simBadge` EN "IN-GAME" → TR taslağı "OYUN İÇİ" (aynı rolün onaylı TR'si: `forge › picker.badge.inGame`,
  `inventory › badge.inGame`; eski "SIM" canlı dile aykırıydı) · `transparency › eyebrow`, `addresses` EN "GENERATED" →
  TR = EN (eski taslak da EN kopyasıydı; çeviri yeni okumanın, rol çatışması #7).
- **Dokunulmadı:** `forge › fairness.override` (SOR) · `arcadeScreen › board.empty` (124 önerisi) — yeni TR onay okumasında.

## Blok 140 okuması → web Blok 141 (2026-10-09) · onaysız defter
`DENETIM-TR-ONAY-2-2026-10-09.md` (yazmayan oturum) §E: `arcadeScreen › board.empty` ve `manipulation › chart.simBadge` ONAY →
`src/i18n/tr/`'ye taşındı, pending'den ve buradan çıktı · `forge › fairness.override` ÖLÜ (çizen yer 0) → EN'den, pending'den ve
buradan silindi (`forge.json` taslağı boşaldı, dosya kalktı) · `transparency › eyebrow`, `addresses` → TR = EN, KARAR 23 (b)
"bilerek EN" **adıyla** (`tests/w-details-125.test.ts › ON_PURPOSE_EN`: SIM_CROWD geliştirici dalı, her build'de kapalı).
**Onaysız defter (KARAR 81):** `src/i18n/tr-onaysiz.json` = `{ "<ns>": ["key", …] }` — TR'si `src/i18n/tr/`'de yazılı ve
gösterilen ama yazmayan bir okurun onaylamadığı satırlar (Server `index.json › i18n.onaysiz.tr`'nin web ikizi). Pending (TR yok)
ile karışmaz; onay = okuyan oturumun anahtarı listeden çıkarması, kanıtıyla. İlk girenler (Blok 141 yazdı): `forge` 3 (SOR-2
`strike.refused.MASTER_TIER` "klavye", SOR-3 `picker.keyboard.trial/trialEnded` "edilemez") · `strike` 4 (KARAR 88 b:
`board.title`, `result.beat`, `result.ranking`, `result.noField` "son {{h}} saat").

## Onaylanan (393) — taslak değil, kaynaktan
`scripts/tr-onay.ts` mantığıyla (Server `origin/sk` f7b4404f sk kataloğu + iOS 2.0 `origin/sk` + web'in onaylı namespace'leri):
aynı EN metnin onaylı TR'si, tek aday, `tr-denetim` sayı/yapı/olumsuzluk denetimi geçti; rol ve bağlam elle denetlendi.
**Reddedilen 5 aday:** `mergeFall:pal.title` ("PRİMAL ANCİENT LEGENDARY" — İngilizce ada TR büyük harfi) ·
`terminal:history.source.first-strike` ("FİRST STRİKE", Server'ın onaylısı "İLK STRIKE") · `lfk:items.equipped` ("TAKILI";
rol kelimesi kuşanmak → KUŞANILI) · `info:btcfall.score.title`, `info:overlay.disclaimer.title` (`info` betikle üretilir).

## Rol çatışmaları — X116 ölçümü (2026-11-10, onaylı yüzey: Server `origin/sk` bd44ee92 · iOS `origin/sk` 099067d8 · web `main` 6134fa0)
Her rolün onaylı TR'si üç yüzeyde EN deseniyle sayıldı (546, `scripts` yok; ölçüm betiği DURUM'da). Kapanan satırın sözü tek; açık satırda onaylı yüzey iki söz taşıyor, karar okumanın.

| # | Rol | Onaylı söz (bugün) | Kaynak | Durum |
|---|---|---|---|---|
| 1 | lane | sıralama kulvarı **kulvar** · pass yolu **şerit** (iki rol) | Server `terminal:kulvar.*` · iOS `pass.unlocked.sub` · web 38 kulvar | kapandı (iki rol) |
| 2 | token report card | **TOKEN KARNESİ** | Server 3 · iOS 3 · web 2 · «TOKEN RAPORU» 0 | kapandı |
| 3 | TP / SL / trailing | **KÂR AL · ZARAR DURDUR · İZLEYEN STOP** (cümle ve sebep satırında da) | Server `terminal:sebep.tp/sl` · iOS 8/8 · web 17/17 · İngilizce 0 | kapandı |
| 4 | creator | **yaratıcı** | Server `m3:piyasa.hata.kurucu` «yalnız yaratıcı» · iOS aynı · web 27 · «KURUCU» 0 | kapandı |
| 5 | VESTED / VESTING | ikisi de **İngilizce** (etiket / süreç) | Server `m3:piyasa.vested` · `form.vesting` · iOS aynı · web `liveGrowth:launch.*` | kapandı |
| 6 | Core NFT / Metaplex | web'de iki yön: «zincirde basılı eşya» 10 · «Core NFT» 2 (`liveForge:cosmetics.nft`, `forge:mint.needH2o`) | Server/iOS'ta rol yok | kapandı (X118 · Onay 268: iki satır «zincirde basılı eşya»; RN ⓘ «NFT'ye çevirme» RN dalgasında) |
| 7 | presenter | **canlı gösterim** | web `liveTerminal:stocks.presenter` · `arcadeScreen:header.usOpenPresenter` (Onay 267); Server/iOS'ta rol yok | kapandı |
| 8 | 1h | **1sa / 1SA** | Server 5 · iOS 5 · web 6 · «1s» 0 | kapandı |
| 9 | KEYBOARDS | **klavyeler** | Server 1 · iOS 1 · web 2 · «KEYBOARD'LAR» 0 | kapandı |
| 10 | margin | etiket/form **TEMİNAT** · ajan cümlesi ve Classic «marj» | Server `m3:piyasa.teminat` · `terminal:marjin` ↔ `ajan:likMesafesi` · `ajan:kopyalandi` · `ajan:sozluk.liquidation` «marj»; iOS `sk.terminal.marjin` ↔ `sk.ajan.*` · `pro.position.marginBurn` «Marj Kaybı»; web 40 teminat | kapandı (X118 · Onay 268: Server ajan 3 satır «teminat»; iOS ayna + `marginBurn` + `tpsl.hint.noRoom`, RN `margin` sonraki dalga) |
| 11 | stake | **yatırılan** · «yatırdığın tutar iade edildi» | Server `arcade:miktar.sabit` · `iade.*` · iOS `clash.match.stake` · «bahis» 0 | kapandı |
| 12 | forge | ekran **QUANTUM REFORGE**, eylem **reforge** | Server 11/6 · iOS 25/60 · web 69/55 | kapandı |
| 13 | OFFLINE | **ÇEVRİMDIŞI** | Server 29 · iOS 31 · web 65 · «OFFLINE» TR'de 0 | kapandı |
| + | ondalıklı çarpan | **virgüllü** `0,1x` `1,0x` | Server 2 · iOS 2 · web 28 · noktalı 0 | kapandı (SOZLUK güncellendi) |

Pin: `tests/w-sozluk-x116.test.ts` (web TR'de eski sözler 0; SOZLUK kapanan hükümleri taşır).

## Tarihçe — denetçinin karar vermesi gereken rol çatışmaları (2026-10-02 taslakta bir yöne yazıldı)
| # | Rol | Taslakta | Öteki onaylı yüzey |
|---|---|---|---|
| 1 | lane | kulvar (terminal onaylı "KEYS KULVARLARI") | ⓘ craft.lanes / hall.page "şerit" |
| 2 | token report card | TOKEN RAPORU (KARAR 50e) | iOS onaylı "TOKEN KARNESİ" (KARAR 50 iOS'ta uygulanmamış) |
| 3 | TP / SL / trailing | bilet KÂR AL · ZARAR DURDUR · İZLEYEN STOP; sebep take-profit · stop-loss · trailing stop; dar etiket TP/SL/TRAIL | iOS aynı ayrımı taşıyor — tek ad mı? |
| 4 | creator | yaratıcı (web ⓘ) | iOS "KURUCU" |
| 5 | VESTED | VESTING (iOS) | ⓘ launch.feed.how.1 "VESTED" |
| 6 | Core NFT / Metaplex | "zincirde basılı eşya", "Zincirde basıldı" (marka düşürüldü) | inventory `toast.cosmeticMinted` "Metaplex Core NFT" bıraktı — tek yön seçilmeli |
| 7 | presenter (demo kumandası) | sunum / sunumcu | karşılığı yok; KARAR 24 ışığında EN'in kendisi sorulmalı ("DEMO DATA") |
| 8 | 1h | manipulation `chart.h1` "1s" (iOS) | terminal/agent "sa" |
| 9 | keyboard | çoğunlukla klavye; ad/sekme "Keyboard" | iOS ors "KEYBOARD'LAR" |
| 10 | margin | teminat | iOS ajan "marj" |
| 11 | stake | miktar (web strike) | iOS arcade "bahis"; agent `stake` → bahis |
| 12 | forge (ekran) | appbar `nav.forge` "REFORGE", cümlede forge | iOS menü QUANTUM REFORGE |
| 13 | OFFLINE | ÇEVRİMDIŞI | onaylı ⓘ strike.pnl · terminal.liquidation · terminal.orders · wallet.rent "OFFLINE" bırakmış |

## Kod tarafı bulgular (çeviriyle çözülmez)
- `fmtDays` TR'de de İngilizce "N days" üretiyor → community council, legend `held` cümleleri karışık dil gösterir.
- Sanal $ / fiyat biçimleyicileri en-US (KARAR 52 uygulaması ayrı dilim); taslak cümleler `{{amount}}`ı biçimlenmiş alır.
- `legend:watching` kodda kullanılmıyor görünüyor.
