# Web TR çeviri sözlüğü ve kuralları (bağlayıcı)

Kaynak: DERSLER.md KARAR 2, 22–24, 28, 44, 49–52 + Server `origin/sk` onaylı TR + iOS 2.0 onaylı TR + web'in onaylı TR'si.
Onaylı EN→TR çift dizini (2495 çift, `[dosya, anahtar, EN, TR]`): `pairs.json` (bu klasörde). **Aynı rolün kelimesi onaylı çiftte varsa onu kullan** — önce orada ara (grep).

## Biçim
- Yer tutucular `{{ad}}` birebir aynı kalır (ad değişmez, sayı değişmez, silinmez, eklenmez). Sıra Türkçeye göre değişebilir.
- HTML/özel işaret, ` ` (bölünmez boşluk), `·`, `→`, `×`, `…`, emoji, `—` korunur.
- Büyük harfle yazılmış EN etiketin TR'si de BÜYÜK HARF, Türkçe kuralla (i→İ, ı→I). **Ama İngilizce kalan özel ad/terim** büyük harfe çevrilirken İngilizce kalır: "PRIMAL ANCIENT LEGENDARY", "FIRST STRIKE" (asla "PRİMAL", "FİRST").
- Sanal $ tutarı (KARAR 52): TR `$10.000,00` (binlik nokta, ondalık virgül, `$` önde boşluksuz); el metninde tam tutar `$10.000`. Yüzde TR'de önde: `%0,1`, `%{{pct}}`. Eksi ASCII `-`. EN "in virtual $" → TR "sanal $" ("$X sanal dolar" yazılmaz; tutar `$`ı bir kez taşır: "sanal $X"). Kaldıraç çarpanı `5.0x`, `250x`, `1x` yazıldığı gibi kalır. Adet/ELO binlik nokta: `1.200`.
- Kısa ve oyun dili; "sen" hitabı (onaylı metinler gibi: "Cüzdanın", "Giriş yap"). Resmî "siz" yok.
- Yalnız JSON değeri çevrilir; anahtar adı çevrilmez.

## İngilizce kalanlar (KARAR 23(b), plan §0.3)
Fun · Ranked · FUN · RANKED · VIRTUAL $ (rozet/şerit rol terimi; cümle içinde "sanal $") · KEYS · gold · H2O · LONG · SHORT · PnL/PNL · ELO · Arcade · Merge Fall · BTC Fall · PvP Arena · royale · Satoshi’s Keyboard · Master · Quantum Reforge (Master) · reforge (fiil: "reforge et", "reforge oldu") · Copy Scroll · Boost Scroll · Paragon · Ancient · Legendary · Primal Ancient Legendary · First Strike (büyük harf: İLK STRIKE — Server onaylı "FIRST STRIKE · … → İLK STRIKE · …") · trailing stop (cümlede) · stop-loss · take-profit (sebep satırında) · nonce · SK·AI · LFK/LFA · Laser Focus Again · LOCK-ON · LUCKY STRIKE · pump/rug/RUG/DEV/PUMPING/DUMPING · Bonding curve · anti-sniper · varlık kodları (BTC, ETH, SOL, JUP) · coin · token · mark.

## Terimler (rol → TR)
| EN | TR |
|---|---|
| round (bir deneme) | tur |
| campaign (Train) | sefer — CH THE OUTBOUND ise **GİDİŞ** |
| ledger / log (akan liste) | defter |
| order book | **emir defteri** (çıplak "defter" yalnız ledger) |
| scorecard | karne |
| token report (card) | TOKEN RAPORU / token raporu |
| tutorial / tour | TANITIM / tanıtım |
| Clash turn | HAMLE ; move = hamle ; hand = el |
| PATHS (Train) | PATİKALAR ; CH kimlik path=doctrine → doktrin ; forge route → yol |
| OFFLINE | ÇEVRİMDIŞI |
| LIVE | CANLI ; LIVE DATA → CANLI VERİ ; IN-GAME → OYUN İÇİ |
| Daily Streak | Günlük Seri ; streak → seri |
| quests | görevler ; Daily Ops → Günlük Operasyonlar |
| equip / equipped / unequip | kuşan / kuşanılı (KUŞANILI) / çıkar ; equipment → ekipman ; slot → yuva |
| keyboard | klavye (ad olarak "Keyboard" büyük harfli rol adıysa Keyboard kalır) |
| trial | deneme (TRIAL → DENEME) |
| battery | batarya |
| leverage | kaldıraç |
| margin | teminat (MARGIN → TEMİNAT) |
| position | pozisyon ; open position → açık pozisyon ; flat → boşta |
| entry (price) | giriş |
| liquidation / liquidated / LIQ | likidasyon / likide edildi / LİK |
| take-profit (bilet etiketi) | KÂR AL ; stop-loss etiketi → ZARAR DURDUR ; TRAILING STOP etiketi → İZLEYEN STOP |
| fee / open fee / close fee / network fee | ücret / açılış ücreti / kapanış ücreti / ağ ücreti |
| slippage / price impact / borrow | kayma / fiyat etkisi / ödünç |
| market (piyasa) | piyasa ; markets → piyasalar ; event markets → olay piyasaları |
| leaderboard | liderlik tablosu ; board (tahta) → tahta ; Live leaderboard → Canlı sıralama |
| lane (leaderboard) | kulvar |
| cutoff | kesim |
| season | sezon |
| tier | kademe |
| keeper (Satoshi’s Keyboard) | koruyucu ; Keeper No. N → Koruyucu No. N |
| handoff / shield / vault | devir / kalkan / kasa |
| council / seat / vote | konsey / koltuk / oylama, oy |
| Hall of Champions | Şampiyonlar Salonu |
| pack / crate / odds / gift pack / starter pack | paket / sandık / oranlar / hediye paketi / başlangıç paketi |
| cosmetic(s) | kozmetik(ler) |
| item / material / recipe | eşya / malzeme / tarif |
| chance of success | başarı şansı |
| seed / roll | tohum / zar (atış) |
| transform | dönüştür / dönüşüm |
| Core NFT | zincirde basılı eşya |
| inventory | envanter |
| wallet | cüzdan |
| account / sign in / signed out | hesap / giriş yap / oturum kapalı |
| Connect your account with Apple or Google first. | Önce hesabını Apple ya da Google ile bağla. |
| Create your game account first. | Önce oyun hesabını oluştur. |
| invite / gift / reward / claim | davet / hediye / ödül / al ("Ödülü al") |
| notifications | bildirimler |
| launch / launchpad | lansman / token lansman rampası |
| holders / bag | sahip / çanta |
| graduated / on the curve | mezun / eğride |
| whale | balina |
| manipulation mode | manipülasyon modu |
| transparency | şeffaflık ; buyback reserve → geri alım rezervi ; emission → emisyon |
| verify / valid | doğrula / geçerli |
| signed trade record | imzalı işlem kaydı |
| copy / follow (board) | kopyala / takip et |
| privacy | gizlilik |
| focus session / reflex / combo / run | odak seansı / refleks / kombo / koşu |
| duel / forfeit / victory / defeat | düello / pes et / zafer / yenilgi |
| creator fees | yaratıcı ücreti |
| price | fiyat ; no live price → canlı fiyat yok |
| server / game server | sunucu / oyun sunucusu |

## Marka adları (KARAR 22)
EN metinde Phantom, MetaMask, Jupiter Wallet/Mobile/Studio/Lock/Perps/Send, Reown, Kora geçiyorsa TR'de **rol adını** yaz (`src/i18n/tr/brands.json` değerleri: tarayıcı eklentisi cüzdanı · mobil cüzdan · cüzdan bağlantısı · ağ ücreti ödeyicisi · token kilidi · bağlanma eğrisiyle çıkış · kaldıraçlı akış · zincir üstü kaldıraçlı borsa · hediye gönderimi · barındırılan swap servisi · swap yönlendiricisi …). Binance (veri kaynağı), Jupiter (fiyat kaynağı/feragat), TradingView atfı olduğu gibi kalır. "prototype" sözcüğü TR'de de yok (KARAR 24).

## Yasaklar
- Anlamı, sayıyı, birimi, olumsuzluğu değiştirme; ekleme/çıkarma yok. Sayılar aynı (yalnız ayraç TR biçimi).
- Sahte vaat ekleme ("garanti", "kazan") yok; EN ne diyorsa o.
- Telif: ders metninden alıntı yok (bu iş zaten UI çevirisi).
