# DURUM — CryptoHighwayApp (web ikizi · 2.0 hattı)

> İmleç. Bu repo prototipin klonudur; web ikizi (M6) buradan büyür.

## 2026-11-13 · Web W-6 — P07 `likidite` tanıma turu oynanır (TRAIN-ESLIK dalga 1; iOS `SKKalipLikidite` + `SKP07Parcalari` eşi) · dal `w-6-p07` (taban `origin/main` 268d60a — W-5 b075ad4 + X167 üstüne rebase) · worktree `CryptoHighwayApp-w6` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Kalıp (e2dc59c · 5b6bf32 · 44e69b0 RoundView · eda3ea5 prop adı):** `patterns/liquidity/sunum.ts` saf katman = iOS `SKP07Saf` (yerleştirme [0,1] → kutu, 4 px pay · en yakın basamak, eşitlikte ilk · ▲▼ adım, ilk basış orta basamak · LOCK kapısı: OFFLINE önce, eksik tahmin sonra · kilit gövdesi yalnız `sira` + basamak · sayaç evresi yukarı yuvarlanır, 0'da «okunuyor» · dar merdivende iki uç etiket · EN `.01 · .1 · 1%` / TR `%0,01 · %0,1 · %1` · ders sabitleri `TUTAR · YENILEME_TUR_MS · KILIT_SN` okunmazsa iskelet · tahmin hafızası tur kimliğiyle, kilitte silinir). `readVisible`: üretilmiş okuyucu + iOS'un ek retleri (çift sembol · bilinmeyen aşama) + iOS gibi eksik `tahminler/kilitMs/dolumEnErkenMs` = null. `DepthLadder.tsx` SVG (KARAR 142 istisnası, grafik kütüphanesi yok): ızgara, kesik `TUTAR`, kümülatif alış merdiveni, tahmin çizgisi; defter yoksa «OFFLINE». `Liquidity.tsx`: tur başı PLAY / NEXT ROUND + VOID satırı · tanıma: sütunlar YALNIZ `gorunurDurum.sira` (`Round.symbol` okunmaz) · önizleme `YENILEME_TUR_MS`'de bir, yalnız tahmin aşaması + sekme öndeyken, hata seyrelir, WINDOW_CLOSED'da durur · LOCK → `decide {tahminler}`; kilit isteği sürerken sayaç = dokunuş + `KILIT_SN`, sonra sunucunun `dolumEnErkenMs`'i · ACIK'ta `refresh` 1 sn × en çok 15. `RoundView` çizimi durumdan ayrı (vitrin aynı çizimi kullanır).
- **Kayıt (6eb7c6e, ayrı):** `patterns/index.tsx likidite: Liquidity` · `parts.tsx PLAYABLE_PATTERNS += 'likidite'` · `w-train-518` null 8 → 7 (W-5 ile birleşik) · `w-train-x81`. Karne (kare 3, iOS I-P07b `SKP07Karnesi`) bu dilimde yok: `SCORECARD_SECTIONS.P07` null kalır → ortak karne çizilir.
- **Nöbet** `tests/w-train-p07.test.ts` 24 test: L1 iOS `sk_p07_tanima_probe.swift` D1–D10 · D13–D15 vakaları (probe Swift iddiası, tablo değil → elle aktarıldı; probe bloğu sha `2b889efae1cd` + iOS P07-SAF bloğu sha `a3a5203e73c2` `git show` ile çivili, `M`/`B` probe'dan okunur) · L2 iOS fikstürü web okuyucularından (D11 · D12) · L3 19 `sk.train.p07.*` sözü EN+TR iOS baytı · L3b çoğul LOCK satırı iOS stringsdict baytına çivili + düğme EN+TR · L4 doktrin (sıra, gövdeler, istek yalnız api, kütüphane/literal renk/defter toplamı yok) · L5 çizilen hâller EN+TR. `SK_IOS_P07_REF` varsayılan `origin/sk`; iOS yok → kırmızı. Mutasyon `karne/web/w-6/mutasyon.py` **20/20 HELD** (18 RED + 2 kontrol, ağaç temiz).
- **Kare** (`karne/web/w-6/`, başsız Chrome CDP): `vitrin-{en,tr}-{375,1500}.png` — **SERVER · GERÇEK DEFTER:** önizleme Server'ın kendi `likiditeOnizlemesi` işleviyle Server vektörünün ham Binance depth-100 gövdelerinden (2026-10-01, `onizleme-uret.mts` → `onizleme.json`; vektörde 24 sa hacim yok → «—») üretildi, pilotun karışık sırasıyla; sayfa CDP tıklamalarıyla oynandı (her sütunda ▲ = orta basamak, ilk merdivene dokunuş → en yakın basamak): LOCK kapalı → açık, tahminler `-0.2% · -0.1% · -0.1%` / TR `-%0,2 · -%0,1 · -%0,1`. **iOS FİKSTÜR:** defteri olmayan parite → OFFLINE + sebep satırı · sayaç «3» · kilit sonrası sunucunun tahminleri + «READING THE BOOK…» · **BAŞ:** PLAY ROUND · VOID + NEXT ROUND. **overflowX 0 · konsol hatası 0** dört karede; açılışta 1 long task 51–52 ms (dev modül yükü). Pilot eşi `pilot-p07-kare2-{en,tr}-{375,1500}.png` (pilotun kendi canlı Binance defterleri, PLAY ROUND sonrası kare 2).
- **Perf (başsız, 60 Hz tavan):** vitrin 375 EN 15 sn: 902 kare · p50 16,7 · p99 16,8 · max 16,8 ms · long task 0 · grafik motoru 0 (12 SVG).
- **Kanıt:** `SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS npx vitest run` **195 dosya · 2071 geçti · 1 atlandı · 0 kırmızı** (rebase sonrası) · tsc 0 · eslint 0 hata · `npm run build` 0 + crowd-guard 0 (ilk build `ladder:` prop anahtarı yüzünden KARAR 21 işaretine takıldı → prop `steps`) · ad taraması 0.
- **iOS aynası söz satırı (d899a6c; orkestra «yaz, yeni Onay gerekmez», emsal 580):** `trainScreen` += `p07.tahminGir_one` «SET {{count}} GUESS» · `_other` «SET {{count}} GUESSES» · TR ikisi «{{count}} TAHMİN GİR» = iOS `Localizable.stringsdict` `sk.train.p07.tahminGir` (sk d3294306; EN Onay 199), yalnız yer tutucu `%1$@` → `{{count}}`. Eksik tahminde LOCK düğmesi iOS gibi «SET 3 GUESSES / 3 TAHMİN GİR» der (kapı aynı; OFFLINE'da «LOCK & SELL» + sebep). `scripts/tr-onay.ts` `ios2` kaynağı artık `*.stringsdict` çoğul biçimlerini okur → `trainScreen` kuru raporu iki satır «OK … from ios2 Localizable.stringsdict», add 0 · remove 0 · change 0 (`karne/web/w-6/tr-onay-trainScreen.txt`, kayıt `tr-kaynak.md`). `w-train-518` T5 iki iOS-yalnız satırı adlandırır. Kareler bu satırdan önce alındı; düğmenin iki dili SSR testinde çizilir.
- **Renk:** X167 `compare` jetonu kullanılmadı: P07'de karşılaştırma rolü yok; kesik `TUTAR` çizgisi, tahmin çizgisi ve OFFLINE yazısı iOS'ta `rdlAmber` → web `gold`; merdiven `rdlVeri` → `data`.
- **Bilinçli fark:** sayaç cihaz saatiyle sayar (web'de sunucu saati yok; W-3/W-4 ile aynı); iOS `SKTrainZaman` sunucu saati. Oynatıcının üst canlı rozeti (iOS `SKKalipCanliDurumu`) web'de yok → defter durumu merdivende «OFFLINE» + sebep satırıyla söylenir.
- **Ölçülemedi:** canlı tur akışı (test hesabında sefer açılmaz; oturumsuz tarayıcı `/onizleme` isteyemez) — gerçek defter karesi Server kodu + kayıtlı gerçek defterle alındı; 120 Hz.
- **İmleç:** W-6 hazır, iniş orkestrada. Bu ağaçta yeni iş yok.

## 2026-11-13 · Web X167 — karşılaştırma rolüne kendi rengi (`compare` = iOS `rdlMenekse`) · dal `w-x167` (taban `origin/main` b075ad4) · worktree `CryptoHighwayApp-x167` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Neden:** W-5'te P06 «HEPSİ ŞİMDİ» (karşılaştırma planı) web paletinde menekşe olmadığı için `gold` giymişti; `gold` amber rolüdür → rol kuralı ihlali (aynı rol aynı renk).
- **Değişiklik:** `packages/sk-core/src/theme/palette.ts` `Palette.compare` (ch `#A78BFA` = iOS Default `menekse` · amber `#c9a0ff` = iOS V `menekse`; web `ch` = iOS Default, `amber` = iOS V — zemin ve kart baytları aynı) · `src/theme/tokens.css` `--color-compare` iki temada · `tests/theme-lint.test.ts` eşleme satırı · P06: `IkiPlanTablosu.tsx` `simdi` rolü `text-compare` (tablo başlığı + karnede önde hücresi) · `P06.tsx` koşu grafiğinde HEPSİ ŞİMDİ ortalama çizgisi `palette.compare`. Web'de bu rolün başka yeri yok (P14 yazılmadı; öteki `gold` kullanımları iOS amber rolü, doğru). Web'de açık tema yok (ch ve amber ikisi de koyu).
- **Kanıt:** `tests/w-x167-compare.test.ts` C1 bayt = iOS d3294306 `SKTema.swift` (tema eşlemesi zemin/kart ile) + `Color.swift` `rdlMenekse = brandPurple = palet.menekse` · C2 kontrast WCAG AA ≥ 4,5 ink/panel/panel-2 iki temada · C3 rol yerleri, iki planlı dosyalarda `gold` yok. Mutasyon `karne/web/x167/mutasyon.py` **5/5 HELD**. vitest tam `SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS` **194 dosya · 2047 geçti · 1 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · `npm run build` 0 + crowd-guard 0; derlenen CSS'te `.text-compare{color:var(--color-compare)}`.
- **Kare:** `karne/web/x167/vitrin-{en,tr}-{375,1500}.png` (W-5 vitrini): ALL NOW başlığı ve ortalama çizgisi menekşe · overflowX 0 · konsol hatası 0 · perf 902 kare p99 16,8 ms, long task 0.
- **Yan bulgu (X166'ya, dokunulmadı):** geçmiş tarihli fikstürde (vektör S3, eylül) koşu grafiğine bugünün canlı tiki ekleniyor → sağ uçta dikey düşüş. Gerçek seferde başlangıç yakın olduğundan görünmez; `TrainChart` canlı tiki `startMs` penceresinin dışına yazıyor mu, X166 baksın.
- **İmleç:** X167 hazır, iniş orkestrada. Bu ağaçta yeni iş yok.

## 2026-11-13 · Web W-5 — P06 `zamana-yayma` oynanır (TRAIN-ESLIK dalga 1) · dal `w-5-p06` (taban `origin/main` 3b30593) · worktree `CryptoHighwayApp-w5` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **W-5 P06 (6b689ae + kare düzeltmesi):** `patterns/zamana-yayma/sunum.ts` = iOS `SKYaymaKurulumu` + `SKIkiPlanSaf` + `SKIkiPlanSunum` + `SKIkiPlanKarneSunum` eşi, saf (React yok): kurulum yalnız ders sabitlerinden (`SEMBOLLER · TUTARLAR · PARCALAR · ARALIKLAR`, varsayılan `CFG_*`, kurulum grafiği `KUR_MUM_IV/_N`; biri okunamazsa null) · özet satırları yalnız AYNI seçimin önizlemesinden (yoksa «—») · kilit sırası süren sefer → besleme → seçim · kare 3 tablo (ORT. + ÜCRET · adet · NAKİT · DEĞER · ÜCRET · NET · EN KÖTÜ; canlı fiyat yoksa ya da okuma hatası varsa DEĞER/NET «—» soluk) · sayaç (pilot `sure()`, 0'da FİYAT BEKLENİYOR / BİTİYOR…) · kare 4 karne (başlık defterden `defterFarki`, fark sunucunun `gap`ı, üst/alt bölüm, DİP–TEPE, SEÇİMİN). `zamana-yayma/kip.ts` = `SKP14Kip.p14Mu` + kurulum okuması (START kapısı için importsuz). `zamana-yayma/P06.tsx` = kurulum (segmentler, 1h grafik, özet, PLAN SEÇİMİ zorunlu, İKİ PLANI BAŞLAT → `POST /sefer/:id/tur {sembol, tutar, parca, aralik, secim}`; önizleme yalnız ekranda + öndeyken, 400 ms erteleme, 15 sn ritim, kalıcı hatada durur) + canlı sefer (PARÇA n/N · sayaç · CANLI · iki plan tablosu + SEÇİMİN · PARÇALI − HEPSİ ŞİMDİ · BAŞTAN BERİ çizgi grafiği sunucunun başlangıcından + iki ortalama + parça noktaları · SEFERİ BIRAK çift dokunuş 3 sn → `POST /tur/:id/karar {eylem: "birak"}` · karakter satırı). `IkiPlanTablosu.tsx` = `SKIkiPlanTablosu` (tek ızgara, çizgi + tam satır) + `P06Scorecard` (`SKIkiPlanKarnesi`, notlar sunucunun `not[]`u + ders şablonu). P14 sabitleri → dürüst iskelet.
- **Liste dışı (gerekçeli):** `parts.tsx dollarsOf` (P1X → $ birimi, dil verilen saf katman için; T-hesap nöbeti `/100`'ü yalnız orada kabul ediyor) · `ledger/sunum.ts export { ratePercent }` (FEE etiketi aynı birim adımını okur; nöbetin UNIT satırı değişmedi) · `zamana-yayma/index.tsx` + `kip.ts` (kip seçici, tp-sl-tur/index.tsx emsali).
- **Bilinçli fark (orkestraya):** iOS «HEPSİ ŞİMDİ» karşılaştırma planı rengi `rdlMenekse`; web paletinde menekşe jetonu yok (sk-core teması RN ile ortak) → şimdilik `gold`. Palete `compare` jetonu eklemek ayrı dilim (sk-core + tokens.css + theme-lint). Besleme kilidi `live` ya da `lastTrade` (W-4/576 web kuralı; iOS yalnız `.canli`).
- **Kayıt (739b80b, ayrı):** `patterns/index.tsx 'zamana-yayma': ZamanaYayma` · `parts.tsx PLAYABLE_PATTERNS += 'zamana-yayma'` + `zamanaYaymaPlayable` (yalnız P06 kipi, sabitlerden) · `byPattern P06: P06Scorecard` · testler `w-train-518` (null 9→8), `w-train-x81`, `w-train-scorecard` K5 (P01 · P03 · P05 · P06).
- **Yeni söz 0:** bütün P06 sözleri `train` ad alanında zaten var; Y5 testi iOS üç dosyasının 59 anahtarını EN+TR bayt bayt eşit buldu. `tr-onay --write` kullanılmadı.
- **Kanıt:** `tests/w-train-p06.test.ts` Y1–Y6 (20 test): Y1 iOS 7b9f4774 `sk_ikiplan_karne_p06b_guard.py`nin KENDİ `GIRDI`/`BEKLENEN` tablosu (git show, veri bloğu `python3 -I` ile JSON'a) — 8 vaka EN+TR her alan + `fiyat(_:dil:hane:)` 6 vektör; Server'ın kendi karnesi (vektör S3) = iOS S3 vakası (+$14.39) · Y2 Server cf94ee4a ders dosyaları: P06 `zamana-yayma` + yayında, segmentler = sabitler, P14 = P14 kipi, gövdeler = `ZamanaYaymaKarariSemasi` / `ZamanaYaymaTurIciKarariSemasi` · Y3 Server `zamanaYaymaGorunurDurum` çıktısı (vektör S3 yarıda): satırlar EN+TR, canlı yok → «—», adet hanesi = iOS tablosu, sayaç hâlleri · Y4 çizilen hâller EN+TR · Y5 sözlük = iOS · Y6 doktrin (önizleme dışında istek yok, literal renk yok, büyük harf yok, hâl başına tek grafik, para aritmetiği yok). Fikstür `karne/web/w-5/fikstur.ts` Server'ın kendi işlevleriyle (bellek motoru, worker gibi oynatma) üretir. Mutasyon `karne/web/w-5/mutasyon.py` **18/18 HELD**. vitest tam `SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS` **192 dosya · 2032 geçti · 1 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · `npm run build` 0 + crowd-guard 0. Süit üç nöbeti ilk koşuda yakaladı, düzeltildi: kaynakta Türkçe harf (yorum), elle `%` (→ `fmtPercent`), `×100/÷100` (→ `dollarsOf` · `ratePercent`).
- **Kare:** `karne/web/w-5/vitrin-{en,tr}-{375,1500}.png`: LIVE (gerçek görünüm kayıt yolundan, Server P06 sabitleri, oturumsuz → önizleme «hesap» → özet «—», canlı 1h BTC 24 mum yerel API'den) · FIXTURE kare 3 (Server `gorunurDurum`, vektör S3 yarıda; koşu grafiği 500 gerçek SOL 1m mumu, eylül 2026) · FIXTURE kare 4 (Server kampanya karnesi). **Gerçek tıklama (CDP fare):** ETH → PARÇALI seçimi kilidi açtı → START → Server «hesabını bağla» satırı · SEFERİ BIRAK bir kez → «TAP AGAIN / TEKRAR BAS», iki kez → Server cevabı (`etkilesim-*.png`). **overflowX 0 · konsol hatası 0** dört karede; dev açılışında 1 long task 51–63 ms (modül yükü). Düzeltme: 375'te kare 3 başlığı kesiliyordu → kart gövdesinde saran satır. Pilot eşi `pilot-p06-{375,1500}-{3,13}s.png` (açılış kartı) + `pilot-p06-kare2-*.png` (pilotun SET UP tuşuna basılarak).
- **Perf (headless, 60 Hz tavan):** vitrin 375 EN, iki grafik açık 15 sn: 902 kare · p50 16,7 · p99 16,8 · max 16,8 ms · long task 0 (yük 95–236; paralel oturumlar).
- **Ölçülemedi:** gerçek sefer akışı (START → parçalar worker'la dolar → karne) — test hesabı ister; pilotun :550 kare 4'ü (pilotta sefer bitince); 120 Hz.
- **İmleç:** W-5 hazır, iniş orkestrada. Bu ağaçta yeni iş yok.

## 2026-11-13 · Web X166 — Train grafiği: bayat klines yanıtı canlı mumu silmez · «son görülen» gerçek gözlem (iOS 578 X148+X150 eşi, RN 573) · dal `w-x166` (taban `origin/main` 3b30593) · worktree `CryptoHighwayApp-x166` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Hata (X164 yan bulgusu):** `TrainChart` tik yeni mumu açınca geçmişi yeniden okuyup mumları yanıtla DEĞİŞTİRİYORDU. Server `klines` önbelleği aralık/2 yaşar (anahtar sembol:aralık:limit); bayat yanıtta yeni mum yok → mum düşer, sonraki tik (250 ms) yine «yeni mum» → yine okuma.
- **Ölçüm (gerçek `TrainChart`, yerel API 3000, Vite proxy, oturumsuz → tikler gerçek `priceFeed` yoklaması; başsız Chrome CDP; ikinci oyuncu gibi aynı sorguyla dakikanın :50'sinde önbellek ısıtma; `karne/web/w-x166/olcum/`):** sınır başına istek + grafikte yeni mumun yokluğu (grafiğin kendi `x(açılış)` sorgusu, 250 ms örnek, ilk tikten 300 ms sonra). **Önce** (`once.json`, 4 sınır): bayat önbellekli 3 sınırda **4 · 20 · 22 okuma** (3 · 19 · 21 bayat yanıt), yeni mum **3 · 24 · 23 sn** ekranda yok; 4. sınırda önceki selin kendi kaydı ısıtmayı yuttu → bayat değil, 1 okuma. **Sonra** (`sonra.json`, 4 sınır, hepsi bayat önbellekli): **her sınırda 1 okuma**, yeni mum 0,7 sn'de açık ve **hiç düşmedi** (0 örnek).
- **Onarım (`chart/sunum.ts`, saf):** `mergeHistory` = iOS `gecmisBirlestir` (yanıtın son açılışından yeni yerel mumlar sona · bayat yanıtın son mumu aynı açılışlı yerelle: open yanıtın, high en büyük, low en küçük, close yerelin, hacim büyüğü, kapanış anı yanıtın · pencere n · güncel yanıt aynen). `lastSeen` = iOS `sonGorulen` (tik ya da YANITIN kesin kapanmış mumu; yanıtın son mumu hiç; yeni olan, eşit anda tik). `recordSeen` tek yönlü kayıt (iOS `SKGrafikSonNokta.yaz`). `TrainChart`: anahtar değişince yanıt aynen, aynı anahtarda dolu yanıt birleşir; «son görülen» her yanıtta kayda yazılır (spot), ekranda kayıt + canlı tik; eski `Math.min(closeTime, now)` kalktı. Yeni aralıkta geçmiş yine okunur (kapanan mum sunucunun değerine oturur).
- **Nöbet** `tests/w-x166-train-grafik-578.test.ts` 11 test: A iOS `sk_train_grafik_578_guard.py` tabloları `git show` (`SK_IOS_578_REF`, varsayılan `origin/sk`) + `python3 -I` → web işlevleri: **birleştirme 8/8 · son görülen 10/10 = iOS beklenen** · B iOS `SKTrainGrafigi.swift` kural parçaları (13) + tek yönlü kayıt · C TrainChart bağlantısı · D tek yönlü kayıt · E ölçüm kayıtları. 578 öncesi iOS (c5b8db01) ya da iOS yok → kırmızı (ölçülemedi ≠ yeşil). Mutasyon `karne/web/w-x166/mutasyon.py` **15/15 HELD** (13 RED + 2 kontrol, ağaç temiz).
- **Kanıt:** `SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS npx vitest run` **192 dosya · 2023 geçti · 1 atlandı · 0 kırmızı** · tsc 0 · `npm run build` 0 + crowd-guard 0 · ad taraması 0.
- **Ölçülemedi:** OFFLINE «son görülen» satırı canlıda (soket kesme ister; oturumsuz web soketsiz yoklamada) — kural iOS tablosuyla birim düzeyde. Perp (`mark-klines`) aynı birleştirme yolundan geçer, canlı ölçülmedi. Kare yok: görünür yeni hâl yok (düşen mum artık düşmüyor; ölçüm sayısal).

## 2026-11-13 · Web X164 — iOS X157 «yanıt canlı fiyatı ezer» web'de ölçüldü: **GEREK YOK** · dal `w-x164` (taban `origin/main` e8d3d07) · worktree `CryptoHighwayApp-x164` · orkestra ba8dd763 «ilerle» · **ürün kodu değişmedi · push yok, main'e orkestra alır**

- **Soru:** iOS X157 (sk 17ca8332): `/market/tickers` (CoinGecko, sunucuda 30 sn önbellek) taze WS fiyatını ezip geri sıçratıyordu. Web'de aynı ezme var mı?
- **Web'in fiyat yolu:** tek REST fiyatı `/market/prices` — soketin taşıdığı **aynı Binance akışı** (tickers yok). `src/api/priceFeed.ts` soket son `POLL_MS × 2` = 2 sn içinde kare getirdiyse **hiç yoklamaz**. Terminal mum grafiği geçmiş okurken gelen tikleri bekletip sonra uygular (fiyatı ezmez).
- **Ölçüm** (`karne/web/w-x164/olcum/`, gerçek `priceFeed` + yerel sunucunun kendi `market:price_update` Redis kareleri + yerel API 3000'e gerçek yoklama, 300 sn; her yoklama değeri sunucunun gerçek kare dizisine göre AYNI/YENİ/ESKİ sınıflandı): **doğal akış** 585 kare · 1 yoklama (açılış) · taze coin'e yoklama yazımı **0** · ezme **0** (`canli-dogal.json`). **15 sn'de bir 3 sn soket sessizliği** 466 kare (118 yutuldu) · 36 yoklama · kare yaşı ≤ 5 sn olan coin'e 117 yazım: **26 aynı · 91 daha YENİ · 0 eski** · uçuşta kare gelen yoklama 0 (`canli-bosluk.json`).
- **Karar (ölçümden):** web'de X157 hatası yok; iOS'un 5 sn kuralını kopyalamak o 91 daha yeni fiyatı reddederdi (zarar). Ürün kodu değişmedi.
- **Nöbet** `tests/w-x164-canli-oncelik.test.ts` 12 test: C1 iOS `x157_canli_oncelik_guard` YAZAR vakaları (aynı yaşlar: yok · 0 · 4,999 · 5,0 · 5,001 · 30 sn · gelecek) + web'in 2 sn sınırı (1,999 bekler · 2,0 yoklar) — web cevapları, iOS'tan ayrıldığı iki vaka (4,999 / 5,0 sn) başlıkta gerekçeli · C2 yoklama yanıtı reddedilmeden geçer · C3 ölçüm kayıtları. `w-saat-test` REAL_CLOCK'a gerekçeli satır (sahte saat). Mutasyon **7/7** (`karne/web/w-x164/mutasyon-sonuc.txt`: kapı yok · iOS 5 sn penceresi · iOS reddi yanıtta · kare kaydı yok · sınır ≤). vitest tam **190 dosya · 1994 geçti · 7 atlandı · 0 kırmızı** · tsc 0 · ad taraması 0.
- **Yan bulgu (X148-web adayı, dokunulmadı):** `TrainChart` mum kapanınca klines'i yeniden okur ve yanıtla canlı mumu değiştirir; yanıt yeni mumu taşımıyorsa sonraki tik (250 ms) yine «yeni mum» → yine okuma. Ölçüldü (`olcum/klines-onbellek.json`, dakika ortasında ısınan önbellek, `limit=40`): mum kapandıktan sonra **12,6 sn boyunca 50 yanıt yeni mumu taşımadı**, ilk taze yanıt 15,3 sn'de → her 1m kapanışında ~50 tekrar okuma ve oluşan mumun düşmesi. iOS 578 (X148 `gecmisBirlestir`) / RN 573'ün web eşi yok → orkestraya ayrı iş önerisi.

## 2026-11-13 · Web W-4 — P04 `bolge` oynanır (TRAIN-ESLIK dalga 1) · dal `w-4-p04` (taban `origin/main` 533c641) · worktree `CryptoHighwayApp-w4` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **W-4 P04 (4c89679 + kare düzeltmeleri):** `patterns/zones/sunum.ts` = iOS `SKBolgeSunum` + bölge durum söz/rol tablosu eşi, saf (React yok): olay · ses (değdi tradeOpen · tuttu win · kırıldı loss · öteki dismiss) · «bir kez» olay farkı (açılışta eski olay yok, ikinci okuma tekrar etmez, turu kapatan okumada ses oynatıcıya kalır) · vuruş (1,2 sn × 2; azaltılmış harekette tek renk geçişi) · bant (izlenen taraf rengi .16, biten soluk .10 yalnız grafik penceresinde) · değme mumu · pencere başı · taslak tarafı (Server `bolgeYargisi` kuralı) · yakınlık / uzaklaşma ölçeği · K3 odak · OFFLINE çizim kilidi. `patterns/Zones.tsx` = iOS `SKKalipBolge` eşi: grafikte sürükle/dokun → fiyat YALNIZ grafiğin kendi ölçeğinden (`DragEvent.price` = `priceAt`) → `POST /sefer/:id/tur {kalip: bolge, karar: {cizim: {a, b, dokunus}}}`; taslak bant amber .22 + kesik [4,3] + «DESTEK?/DİRENÇ?» (sunucunun `canli` fiyatı varken); kilitli → örtü + tek satır, çizim yüzeyi yok; tost (sunucunun `olay` cümlesi, 4,5 sn) + bölge satırında vuruş + katalog sesi; bölge satırları (ad · taraf · durum · BÖLGE y0–y1 · ÖNCEKİ DÖNÜŞ · İLK DEĞMEYE UZAKLIK + çubuk ya da canlı fiyat yok satırı · DEĞDİ · KENARDAN UZAKLAŞMA + çubuk · TUTMA EŞİĞİ · KIRILMA KAPANIŞI · olay cümlesi · KALAN SÜRE · PUANLANIYOR n/K) · odak kartı · boş liste · karakter satırı · ipuçları · ret satırları (`p04.ret.*`, FIYATA_YAKIN'da MINGAP; ESZAMANLI soluk) · K4 tur tablosu (`ZoneRoundTable`).
- **Liste dışı (gerekçeli):** `store/sunucu/train.ts` `Player.refusal` (400 `INVALID_DECISION`in `details.neden`i, isteğe bağlı; iOS `SKTrainHatasi.bolgeReddi` — ret nedeni ekrana başka yoldan ulaşmıyordu) + `refusalOf`; `w-saat-test` REAL_CLOCK'a `w-train-p04` (1, göreli).
- **Bilinçli fark (iOS'a öneri):** uzaklığın dolar hanesi BÖLGENİN fiyat hanesi (W-3'te iOS'un P03 için koyduğu `fiyatBasamagi(referans)` kuralı). iOS P04 `SKSanalDolar.fiyat(u.fiyat)` farkın kendi büyüklüğüyle yazıyor → TR «$900,000» (900 bin gibi okunur); web «$900,00». Mutasyon M13 tutar.
- **Kayıt (be129bf, ayrı):** `patterns/index.tsx bolge: Zones` · `parts.tsx PLAYABLE_PATTERNS += 'bolge'` · `Scorecard` tur bölümü: kapanan P04 turunda K4 tablosu brüt → ücret → net'in üstünde (iOS `SKKarne › SKBolgeKarnesi`) · testler `w-train-518` (null 10→9), `w-train-x81`, `w-train-p04` (bağlantı).
- **Yeni söz 0:** bütün P04 sözleri `train` ad alanında (iOS baytı); durum sözleri iOS 536-i tablosuyla birebir. `tr-onay --write` kullanılmadı.
- **Kanıt:** `tests/w-train-p04.test.ts` Z1–Z5 (12 test): iOS 17ca8332 `sk_train_p04_545_probe.swift`in ELLE yazılı Swift tabloları `git show` ile okunup veriye çevrildi (olay 7 · ses 6 · vuruş 7 · bant 7 + mumsuz · pencere başı · taslak tarafı 6 · yakınlık 6 · uzaklaşma 5 · kilit 4 · değme mumu 5 · odak 3) + D3 olay farkı vakaları + D6b iki log ölçekte istemci tarafı = Server `side` · `sk_train_bolge_536i_probe` durum söz/rol tablosu · 536-i fikstürü üretilmiş okuyucudan geçer, durumlar ve **18 olay cümlesi EN+TR iOS beklenenine bayt bayt**, karşı örnekler cümle basmaz · Server cf94ee4a: P04 `bolge` + yayında, sabitler, `BolgeRetNedeni` + TUR_DOLU, gövde · çizilen hâller EN+TR · doktrin. Mutasyon `karne/web/w-4/mutasyon.py` **13/13 HELD**. vitest tam `SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS` **189 dosya · 1987 geçti · 1 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · `npm run build` 0 + crowd-guard 0.
- **Kare:** `karne/web/w-4/vitrin-{en,tr}-{375,1500}.png`: LIVE (gerçek görünüm kayıt yolundan, oturumsuz → boş liste, canlı 5m BTC grafiği yerel API'den) · FIXTURE olay tostu (536-i olay satırları) · odak + bölgeler (545 fikstürü: bekliyor · puanlanıyor · tuttu · void) · K4 tablosu (**Server vektörü `tur.beklenen`: pilotun gerçek BTCUSDT mumlarıyla turu, Eylül 2026**) · ret satırları. **Canlı sürükleme:** `canli-surukle-{en,tr}-{375,1500}.png` — CDP fare olaylarıyla gerçek grafik üstünde sürükleme: taslak bant 50 px; bırakınca istek gitti, sunucu oturumsuz → «hesabını bağla» satırı (dürüst hâl). Taraf etiketi çıkmadı: süren tur yok → sunucunun `canli` fiyatı yok (iOS ile aynı kural). **overflowX 0 · konsol hatası 0** dört karede; dev açılışında 1 long task 50–64 ms (modül yükü). Düzeltmeler: 375'te ret satırları ve «İLK DEĞMEYE UZAKLIK» etiketi kesiliyordu → sarar. Pilot eşi `pilot-p04-{375,1500}-{3,13}s.png`: açılış kartı «DRAW ZONES».
- **Perf (headless, 60 Hz tavan):** vitrin 375 EN, canlı grafik akarken 15 sn: 902 kare · p50 16,7 · p99 16,8 · max 16,8 ms · long task 0 · grafik 1 (yük 16–52).
- **Ölçülemedi:** gerçek tur akışı (kilit → değme → puanlama → olay tostu canlı) — test hesabı ve 24 saatlik canlı izleme ister; pilotun :509 bant etiketi karesi (pilotta çizim yapılınca); 120 Hz.
- **İmleç:** W-4 hazır, iniş orkestrada. Bu ağaçta yeni iş yok.

## 2026-11-13 · Web X158 — `tr-onay --write` onaylı satır silmez · dal `w-x158` (taban `origin/main` ec4a5ed) · worktree `CryptoHighwayApp-x158` · orkestra ba8dd763 «ilerle» · **push yok, main'e orkestra alır**

- **Hata:** `scripts/tr-onay.ts --write` ad alanının kataloğunu yalnız eşleştiricinin bulduğu satırlarla baştan kuruyordu; bağımsız okumayla onaylanmış ama hiçbir eşleştirici kaynağında olmayan satırlar (Onay 154 · 267 · 278 …) siliniyor ve pending'e geri düşüyordu (Blok 546 «933 satır», 579 «429 satırı» notları). **Taban ölçümü** (eski araç, geçici kopya, 46 ad alanı): **4103 onaylı satır silinir, 45 değişir, pending 0 → 4103** (`karne/web/w-x158/taban-olcum.txt`). Ayrıca varsayılan Server ref'i `origin/sk-i18n` artık yok: araç varsayılanla hiç koşmuyordu («NOT MEASURED»).
- **Düzeltme** (`scripts/lib/tr-onay-plan.ts` + `tr-onay.ts`): katalog onayın kaydıdır (KARAR 23 kapısı yalnız onaylıyı yayar). Var olan satır sırasıyla korunur; rapor nedenini yazar (`KEEP … approved by reading <karne/web/…>` · onaysız defter · «katalogda onaylı») ve kaynak farklı söylüyorsa yazmaz. Yalnız TR'si olmayan anahtara kaynak satırı eklenir (`ADD`), kalanı pending. EN anahtarı kalkmış satır `DROP`, her silme/değişiklik `CHANGE` olarak listelenir ve `--write` **hiçbir şey yazmadan çıkış 1** («REFUSED»; ölü anahtar elle, KARAR 132). Değişmeyen dosya yeniden yazılmaz; boşalan ad alanı `[]` girdisini korur. Varsayılan ref `origin/sk`.
- **Kuru koşu** (bugünkü defter, 46 ad alanı, iOS `origin/sk` · Server `origin/sk` · ios13 HEAD): her birinde **ekle 0 · sil 0 · değiştir 0 · pending 0**; korunan 4148 satır = eski aracın sileceği 4103 + değiştireceği 45. 46 ad alanında **gerçek `--write`** sonrası `src`'de değişen dosya **0** (`karne/web/w-x158/kuru-kosu.txt`).
- **Kanıt:** `tests/w-x158-tr-onay.test.ts` 13 test (P1 plan · P2 okuma kaydı · E1–E5 aracın kendisi, sahte kaynak depolarıyla uçtan uca: elle onaylı satır kalır + kaynaklı eklenir + kalan pending · farklı kaynak satırı yazılmaz · sahipsiz satırda REFUSED ve dosyalar bayt bayt aynı · kuru koşu yazmaz · `[]` girdisi · R1 bugünkü kuru koşu · R2 ref + kural) · mutasyon **10/10 HELD** (`karne/web/w-x158/mutasyon-sonuc.txt`: eski baştan kurma · kaynak satırı ezer · ret yok sayılır · bekçi kör · sahipsiz satır düşmez · eski `delete` · eski ref · okuma kaydı yüklenmez; 2 kontrol yeşil) · vitest tam **188 dosya · 1970 geçti · 7 atlandı · 0 kırmızı** · tsc 0 · ad taraması 0.
- **Not:** DURUM'daki eski «⚠ `tr-onay.ts --write` yıkıcı, yalnız rapor kipinde kullan» uyarısı (Blok 546) bu dilimle kapandı; tarihçe olarak duruyor.

## 2026-11-13 · Web W-3 — P03 `cagri` oynanır (TRAIN-ESLIK dalga 1) · dal `w-3-p03` (taban `origin/main` b379438) · worktree `CryptoHighwayApp-w3` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **W-3 P03 (89025d7):** `patterns/Breakout.tsx` = iOS `SKKalipCagri` eşi: çağrıyı sunucu açar (BEKLIYOR); karar penceresi kartı amber kenar · yön · sembol · GİRİŞ SINIRI geri sayımı (`sonKararMs`, yukarı yuvarlı, 0:00'da durur, ≤ 60 sn amber) · amber ince çubuk (kalan ÷ `CALL_S`) · KIRILIM SEVİYESİ / ARALIK TEPESİ / DİBİ / ORT. HACİM · HEMEN GİR / BEKLE / GEÇ alt alta → `POST /tur/:id/karar {secim: GIR|BEKLE|GEC}`. Tuşları yerel saat KİLİTLEMEZ; 409 `WINDOW_CLOSED` → o turda tuşların yerine tek satır. Puanlanan çağrı kartı (seçim · dolum · KAPANIŞ + HACİM · PUANLANIYOR n/5) · SEÇMEDİKLERİN (sunucunun `sonuc.karsiOlgu.netP1x`i) · bekleyen karakter satırı iki satır (soluk «Şimdiye dek sayılan: n»). Grafik: aralık bandı veri .09 (son N+1 mum) · aralık sınırları veri kesik · LVL amber noktalı (yalnız `levelApart`) · giriş · olay mumu ▲/▼ amber · hacim şeridi + ortalama; ekranda tek `TrainChart`. `cagri` kalıbıyla gelen başka ders → dürüst iskelet (iOS `oynanirMi`).
- **`BreakoutParts.tsx`** = `SKP03Parcalari` eşi: saf katman (`SKP03Sunum`: sekme · izleme hâl tablosu · uzaklık · sayaç oranı · bekleme başı/metni · grafik sembolü · seviye ayrı · işaret · üçlü · sıradaki) + sembol sekmeleri (W-F `Tabs`) · izleme ızgarası + TUR satırı · bekleme gövdesi (`p03Izleme` null → OFFLINE tek satır) · fiyat üçlüsü · HACİM satırı · tur sonu üçlüsü · P03 karne bölümü (`SKP03Karnesi`: üçlü X29 · defter tablosu · ÜCRET · BRÜT → NET · Seçmediklerin).
- **Liste dışı (gerekçeli):** `api/train.ts` `Round.decidedAt` (`kararAni`) + `Campaign.openedAt` (`acildi`) — bekleme süresinin başı (iOS `beklemeBasiMs`), yoksa null; `api/train/cagri.ts` `readWatchRow`; `TeacherLine.tsx` `CharacterLine` isteğe bağlı soluk `second` satırı (iOS `SKKarakterSatiri.ikinci`; verilmezse çıktı aynı); `w-saat-test` REAL_CLOCK'a `w-train-p03` (1, göreli).
- **Kayıt (e1c0379, ayrı):** `patterns/index.tsx cagri: Breakout` · `parts.tsx PLAYABLE_PATTERNS += 'cagri'` + `cagriPlayable` (START yalnız P03) · `byPattern P03: P03Scorecard` · testler `w-train-518` (null 11→10), `w-train-x81`, `w-train-scorecard` K5 (P01 · P03 · P05).
- **Yeni söz 0:** bütün P03 sözleri `train` ad alanında zaten var (iOS baytı); «FİYAT» = `train:p15.fiyat` (iOS `PRICE`). `tr-onay --write` kullanılmadı.
- **Kanıt:** `tests/w-train-p03.test.ts` B1–B4 (12 test): iOS 730bf32d `sk_p03_parcalari_549_fikstur.json`in kendi tabloları birebir — sekme 24 + izleme 24 (EN+TR, Server 542 K5 «0/5») · uzaklık 5 · yüzde 2 · sayaç 9 · bekleme 5 · grafik 4 · seviye 5 · işaret 5 · üçlü 7 · kısa 4 + probe'un satır içi tabloları (karar bekleniyor, sıradaki) · Server cf94ee4a: P03 `cagri` + yayında, sabitler, `CAGRI_SECIMLERI`, fikstür satırları üretilmiş okuyucudan geçer ve alanları `P03IzlemeSatiri` · çizilen hâller EN+TR (izleme, OFFLINE, okuma hatası, karar penceresi, 409, saat geçmiş ama tuş açık, puanlanan, seçmediklerin, karne, iskelet) · doktrin. Mutasyon `karne/web/w-3/mutasyon.py` **12/12 HELD**. vitest tam `SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS` **187 dosya · 1955 geçti · 1 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · `npm run build` 0 + crowd-guard 0. Süit üç nöbeti ilk koşuda yakaladı, düzeltildi: KARAR 62 `×` glifi (yorum), `toUpperCase` (sembol), adsız duvar saati.
- **Kare:** `karne/web/w-3/vitrin-{en,tr}-{375,1500}.png`: LIVE (gerçek görünüm kayıt yolundan, oturumsuz → sefer okunamaz, `p03Izleme` yok → OFFLINE bekleme gövdesi, canlı 15m BTC grafiği yerel API'den, 40 mum) · FIXTURE izleme (Server'ın gerçek `p03Izleme` çıktısı, iOS 549 fikstürü) · karar penceresi + 409 satırı + puanlanan (Server vektörü v01, Eylül 2026 Binance) · seçmediklerin (vektörün 9 senaryosu) · karne (Server `cagriKarnesi`). Fikstür `fikstur.mjs` ile `git show`. **overflowX 0 · konsol hatası 0** dört karede; dev açılışında 1 long task 50–62 ms (modül yükü, 574/579 ile aynı). Düzeltme: 375'te «ROUND» ızgara etiketi ve uzun seçim etiketi kesiliyordu → sütun 48 px, etiket sarar. Pilot eşi `pilot-p03-{375,1500}-{3,13}s.png`: açılış kartı «START».
- **Perf (headless, 60 Hz tavan):** vitrin 375 EN, canlı grafik akarken 15 sn: 902 kare · p50 16,7 · p99 16,8 · max 16,8 ms · long task 0 · grafik 1. Ölçüm sırasında makine yükü yüksekti (load 95 → 337 → 106; paralel oturumlar).
- **Ölçülemedi:** gerçek çağrı akışı (sunucu kırılımı → karar → puanlama) — test hesabı ve canlı kırılım ister; pilotun K2 :701 ve kare 5 :843 kareleri (pilot START + canlı oynanınca dolar) · 120 Hz (cihaz yok).
- **İmleç:** W-3 hazır, iniş orkestrada. Bu ağaçta yeni iş yok.

## 2026-11-13 · Web X151 Onay 278 — lisans sayfası sözleri onaylı, defter boş · dal `w-x151-onay278` (taban `origin/main` fc2777e) · worktree `CryptoHighwayApp-x151-onay278` · orkestra ba8dd763 «ilerle» · **push yok, main'e orkestra alır**

- **Okuma:** `DENETIM-TR-ONAY-278.md` (bağımsız okur, KARAR 81 c; 577 dilimi). `account:legal.licenses` «Open Source Licenses» / «Açık Kaynak Lisansları» **ONAY** (bayt değişmedi). `account:legal.licensesIntro` **DÜZELT** → okuyucunun baytı birebir yazıldı (Onay 272 emsali, `tr-onay --write` kullanılmadı — X158): EN «…license and copyright notice **are** listed below.» (sha 6c012a2ddb4b) · TR «…lisansı ve **telif hakkı** bildirimi aşağıda yer alır.» (sha bb562de7474e). RN ve iOS aynı baytı 577'de aldı.
- **Defter:** `tr-onaysiz.json` yine `{}`; kayıt `karne/web/x151-onay-278/okuma.json` `listedOrRead`'e girdi; `BLOK_X151_ROWS` / `ledgerButX151` kaldırıldı, 20 boş-defter iğnesi X151 öncesi hâline döndü (277877b'nin iğne yaması ters uygulandı). `w-kesme-330` `ADDED_X151` kalır (anahtarlar duruyor), `theme-lint` 250 kalır (import duruyor).
- **Kanıt:** vitest tam **187 dosya · 1957 geçti · 7 atlandı · 0 kırmızı** (yük 341–361 altında) · tsc 0 · `--dogrula` 🟢 71 · mutasyon **10/10 HELD** `karne/web/x151-onay-278/mutasyon-sonuc.txt` (eski TR/EN bayt · satır yeniden defterde (L7 + w-ayna-376 + w-kesme-330) · kayıt listedOrRead dışı · sha okuyucunun değil · istisna geri gelir; 2 kontrol yeşil) · ad taraması 0.
- **Kare** (`karne/web/x151-onay-278/`, üretim derlemesi `vite preview`, başsız Chrome; X151 kare betiği): `licenses-{en,tr}-{1440,375}.png` yeni cümleyle — 375 TR üç satır, kesik 0; `kare.json`: 4 sayfada giriş cümlesi okuyucunun baytı, 71/71 bileşen, yatay taşma 0, konsol hatası 0; Profil satırı `/fun/licenses` açar. Ölçülemedi: gerçek telefon.

## 2026-11-13 · Web X151 — Açık kaynak lisansları sayfası · dal `w-x151-lisans` (taban `origin/main` 17c0761) · worktree `CryptoHighwayApp-x151-lisans` · orkestra ba8dd763 «ilerle» · brif 577 (iOS/RN 577'de; RN emsali `sk-x151-lisans` 2f85d50f) · **push yok, main'e orkestra alır**

- **Üreteç** `node tools/lisans/uret.mjs` → `src/content/lisanslar/lisanslar.json` (116 KB, sayfanın verisi) + `tools/lisans/kayit.json`. Liste elle değil: gerçek `vite build --sourcemap --manifest` (geçici klasör) → (1) her JS kaynak haritasının `sources`ındaki node_modules paketleri, (2) manifest'teki node_modules varlıkları (font dosyaları), (3) src'nin CSS olarak içe aldığı paketler (`@import "tailwindcss"`, `@fontsource/*.css`). **71 bileşen: 68 npm (MIT 59 · Apache-2.0 7 · ISC 1 · 0BSD 1; orkestranın ölçümüyle aynı) + 2 font (Cinzel, JetBrains Mono, OFL-1.1) + 1 CSS (Tailwind, MIT; preflight/utility CSS'i dağıtılıyor).** Worker kaynak haritaları yolu köke göreli yazıyor: çözülmeyen yol hata verir (sessiz kaçak yok).
- **Sabit metin** (`tools/lisans/sabit/`): paketinde lisans dosyası olmayan 8 paket upstream'den bayt bayt — firebase + 5 `@firebase/*` (firebase-js-sdk kök LICENSE, altı sürüm etiketinde aynı bayt; Apache-2.0 + protobuf BSD-3), fancy-canvas `2.1.0`, react-remove-scroll-bar (v2.3.8 etiketi yok → LICENSE'ı ekleyen commit 7301c160'a sabit, master ile aynı bayt); lightweight-charts NOTICE (paket taşımıyor, Apache §4(d)) `v5.2.1`. Apache-2.0 gövdesi apache.org metniyle bayt bayt aynı, tek ortak metne bağlanır. `surum` alanı kurulu sürümden saparsa üreteç durur («metni yeni etiketten yenile»).
- **RN'den ayrılan tek kural:** APPENDIX'teki doldurulmuş telif satırı yalnız «Copyright» ile **başlayan** satır. RN kuralı (`/copyright/i`) şablonun «…as the copyright notice for easier…» cümlesini telif sanıp sayfaya sızdırıyordu (web ölçümünde lightweight-charts satırında görüldü) → 577'ye bildirildi.
- **Nöbet** `--dogrula` (web kapısı = `tests/w-x151-lisans.test.ts` L1): kilidin üretim kapanışı (214 konum) · package.json'lar + Vite yapılandırması · src'nin içe aldığı paket adları · sabit metinler · üreteç izi kayıttan saparsa, JSON baytı kayıtta değilse, kurulu paket sürümü/lisans dosyası değişirse 🔴; node_modules yoksa ⚪ (yeşil sayılmaz). `--dogrula --tam` taze derlemeyle dağıtılan kümeyi de karşılaştırır (🟢 71).
- **Sayfa** `/licenses` (lazy, `src/screens/Licenses.tsx`): başlık + tek giriş cümlesi uygulama dilinde (RN Onay 278 sözü, EN/TR); liste ve metinler `lang="en"` (lisans metni çevrilmez), girdiler açılır-kapanır, Apache bağlantısı ortak metne kaydırır. Profil › GİZLİLİK VE POLİTİKALAR'da Kullanım Koşulları ve Gizlilik'ten sonra «Open Source Licenses ›» satırı (uygulama içi, `Link`).
- **TR defteri:** `account:legal.licenses` + `account:legal.licensesIntro` onaysız defterde (KARAR 81, yazan onaylamaz; okuma 577'nin Onay 278'inde). Boş-defter iğneleri (20 test) Blok 481 emsaliyle adlı istisna `BLOK_X151_ROWS` / `ledgerButX151` sayıyor; `w-kesme-330` K3 `ADDED_X151`; `theme-lint` Profile satır iğnesi 249 → 250 (Link import'u). Onay gelince istisna kaldırılır.
- **Kanıt:** vitest tam **186 dosya · 1948 geçti · 7 atlandı · 0 kırmızı** · tsc 0 · build 0 (crowd-guard ok; `Licenses` parçası 111 KB, yalnız sayfada yüklenir) · eslint 0 hata · `--dogrula` 🟢 · `--dogrula --tam` 🟢 · mutasyon **20/20 HELD** `karne/web/w-x151-lisans/mutasyon-sonuc.txt` (G üreteç/nöbet 8 · K kilit 3 · B belirteç 2 · P sayfa 5 + 2 kontrol yeşil; rotayı ağaçtan silen mutant derlenmiyordu → «rota başka ekranı açar» ile değişti; her mutant yalnız hedef testiyle koşar; üreteçteki her değişiklik L1'i zaten kendiliğinden kırar) · ad taraması 0.
- **Kare** (`karne/web/w-x151-lisans/`, `vite preview` üretim derlemesi, başsız Chrome): `licenses-{en,tr}-{1440,375}.png` · `*-acik.png` (lightweight-charts açık: Apache bağlantısı, telif, NOTICE) · `profile-legal-{en,tr}-{1440,375}.png`. `kare.json`: 4 sayfada 71/71 bileşen, eksik 0, yatay taşma 0, konsol hatası 0, Apache bağlantısı ortak metne iner, Profil satırı tıklanınca `/fun/licenses` açılır. M0'da lisans ekranı yok: yanında `m0-ch-settings.png` / `m0-ch-privacy.png` (aynı satır ailesi: başlık + `›` satırları).
- **Ölçülemedi:** gerçek telefon; oturumlu Profil (misafir hesabı Reader alanı — satır oturumsuz da görünüyor, kare oturumsuz).

## 2026-11-13 · Web Blok 580 — W-2 P05 + 429 satırı (TRAIN-ESLIK dalga 1) · dal `w-580-p05` (taban `origin/main` 17c0761) · worktree `CryptoHighwayApp-580-w2` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **W-2 P05 (d21e9c4):** `patterns/tp-sl-tur/P05.tsx` + `P05Parts.tsx` = iOS `SKKalipTpSlTur` P05 kipi + `SKP05Parcalari` eşi. Bekleme: üç ölçer (sunucunun `p05Olcer`'i, üretilmiş okuyucuyla; null/yok → OFFLINE) + sıradaki mum sayacı. İşaret penceresi: yön · GİRİŞ SINIRI sayacı (`pencereBitisMs`) · SİNYAL KAPANIŞI · ATR · «şimdi girersen» (`simdiGirersen`) · GİR (LONG/SHORT AÇ) / GEÇ → `POST /tur/:id/karar {secim}`; taze fiyat yoksa tuşlar yerine «OFFLINE · DURAKLADI». Pozisyon/bırakış: ortak açık tur satırları (bitiş sayacı, CANLI SONUÇ, BIRAKTIKTAN SONRA). Ders grafiğinde işaret (altın) ve karar (veri + nokta) dikeyleri; hareket izi; kapanan turun tekrarı SVG (ekranda tek grafik motoru; mumlar `fetchKlines` ile); bekleyen karakter satırı (`NEED`); P05 karne bölümü (iOS `SKP05Karnesi`).
- **Ortak:** açık tur satırları ve seviye çizgileri `tp-sl-tur/shared.tsx`'e taşındı (P01 ve P05 çiziyor; iOS «Ortak: açık tur»). Çizgi başlıkları katalogdan (KARAR 122).
- **429 satırı (d21e9c4):** iOS'ta onaylı söz VAR → yeni TR yok, ayna. `trainScreen` += `rateLimited` (iOS `errors.backend.rateLimited`), `replayEmpty` (`sk.m3.piyasa.grafik.bos` = Server m3), `you` (`sk.m3.piyasa.sen` = Server m3). Baytlar `tr-onay.ts trainScreen` raporunda «OK … ios2» (`--write` elle onaylı Onay 267 satırlarını sildiği için yazılmadı; üç satır elle, test Q4 iOS baytına çivili). «Geçersiz istek» kapının olumsuzluk denetiminden geçmedi → eklenmedi (tekrar 4xx notu `terminal:hata.kaynak`). P01'de 429 → satır; **tuş iOS gibi BAŞLAT kalır** (iOS `SKP01Sunum.tus` `.sinirli → .baslat`, 547 nöbet tablosu `["baslat", 3, True]`); orkestranın «tuş kapalı» isteği iOS ikiziyle çelişiyor, rapora yazıldı.
- **Liste dışı:** `api/train.ts` `Campaign.watch` (SeferDto `p05Olcer · p03Izleme · p15Izleme · p16Izleme · p18Izleme` ham; isteğe bağlı) · `api/train/tp-sl-tur.ts` `readMeterRow` · `w-train-sozlesme` S5 ikinci adlı birim istisnası `share` (yüzde → 0…1 iz konumu, iOS `pct / 100`) · `w-train-518` T5 eşlemesi (yeni iki Server baytı + iOS-yalnız `rateLimited`).
- **Kayıt (44bbd98, ayrı):** `kip.ts PLAYABLE_KIPS += 'p05'` · `tp-sl-tur/index.tsx case 'p05'` · `byPattern P05: P05Scorecard` · testlerin kayıt beklentileri.
- **Kanıt:** `tests/w-train-p05.test.ts` Q1–Q5 (9 test): iOS f6cc6510 `sk_p05_sunum_546_guard.py` GIRDI→BEKLENEN **66 vaka** birebir · Server cf94ee4a P05 dersi P05 kipini seçer ve oynanır, gövde `{secim: gir|birak}` · `vektorler/p05.json` 7 kaydı (statik iz, tekrar çizgileri, tekrar isteği çıkış mumuna ulaşır) · ölçer okuyucu + OFFLINE · işaret penceresi EN+TR, kilitli hâl · karne EN+TR · üç söz iOS baytı · P01 429 satırı · doktrin. Mutasyon `karne/web/w-580/mutasyon.py` **8/8 HELD**. İlk commit tek başına ayrı ağaçta yeşil (136 test). vitest tam **186 dosya · 1943 geçti · 1 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · build 0 + crowd-guard 0 · btcfall parity tek başına 7/7.
- **Kare:** `karne/web/w-580/vitrin-{en,tr}-{375,1500}.png`: LIVE (gerçek görünüm, oturumsuz → sefer okunamaz, ölçer yok → OFFLINE bekleme + kilitli tuş + boş tekrar kartı) · FIXTURE bekleme (ölçerler: iOS 546 vaka 1, Server satır biçiminde) · işaret penceresi + iz (Server vektörü `p05-time`) · pozisyon + iz + BİTİŞ sayacı · **REPLAY gerçek mumlarla** (yerel API'den 29 Eyl 2026, 15 mum) · karne (vektör seferi) · kilitli tuş hâlleri. **overflowX 0 · konsol hatası 0** dört karede. Düzeltme: tekrar grafiğinde START başlığı muma biniyordu → panel renkli hale (d575f85). Pilot eşi `pilot-p05-{375,1500}-{3,13}s.png`.
- **Perf (headless):** vitrin 375 EN 15 sn: 902 kare · p99 16,8 ms · long task 0 (bu vitrinde canlı ders grafiği yok: P05 grafiği yalnız süren turda; grafik perf'i 579/572'de ölçüldü).
- **Ölçülemedi:** gerçek tur akışı (işaret → GİR → pozisyon → kapanış) — test hesabı ister; işaret penceresinin canlı karesi (sunucu işareti ister); 120 Hz.

### W-3 devir notu (sıradaki web Train dilimi)
- **Önce oku:** bu dosyanın 579 ve 580 girdileri · `TRAIN-ESLIK-PLANI-2026-11-13.md` §3.2 W-3 satırı (P03 `cagri`: B(b2,b4,b1) · D · F · A; dosya `patterns/Breakout.tsx`; kabul karesi pilot P03-T014 :701 K2 · :843 kare 5) · §3.3 kabul · iOS `Kalip/SKKalipCagri.swift` + `SKP03Parcalari.swift` + nöbetleri (`tools/numbers/sk_p03_*_guard.py`: GIRDI/BEKLENEN bloğu `python3 -I` ile okunur; 579/580 testlerindeki `guardTables()` emsali).
- **Kalıp desen:** görünüm `PatternProps` alır; ağ yalnız `api/train.ts` (`fetchPreview` önizleme tek evi) ve `api/sk.ts` (`fetchKlines`); sefer izleme alanı `campaign.watch.p03Izleme` (580'de eklendi; okuyucu `src/api/train/cagri.ts`'e `reader('P03IzlemeSatiri')` satırı). Grafik `TrainChart` (`lines` + `layers`; katman nesnesi `useMemo`), çizgi başlığı katalog anahtarı (KARAR 122), renk yalnız `palette`. Para hesabı yok (S5); yeni söz önce `tr-onay.ts <ns>` RAPOR kipiyle (`SK_SERVER_I18N_REF=sk-i18n`), `--write` KULLANMA (elle onaylı satırları siler), «OK ios2/web» satırları elle eklenir + iOS baytına test.
- **Kayıt satırları (iniş anında, ayrı commit):** `src/screens/train/patterns/index.tsx` `cagri: null` → görünüm · `src/screens/train/parts.tsx` `PLAYABLE_PATTERNS` += `'cagri'` · `src/screens/train/scorecard/byPattern.tsx` `P03: null` → bölüm · testler `w-train-518` (`: null,` sayısı 11→10), `w-train-x81` (PLAYABLE regex), `w-train-scorecard` (K5 yazılı liste). tp-sl-tur'un kalan kipleri (P11, P12) yalnız `tp-sl-tur/kip.ts PLAYABLE_KIPS` + `tp-sl-tur/index.tsx` case satırı ister.
- **Kare:** `karne/web/w-580/kare.mjs` emsali (Vite + başsız Chrome CDP; PID kaydet, yalnız `kill <PID>`); fikstür `fikstur.mjs` ile Server/iOS'tan `git show`.
- **İmleç:** W-2 + 429 hazır, iniş orkestrada. Bu ağaçta yeni iş yok.

## 2026-11-13 · Web Blok 579 — X145 ayna + W-1 P01 (TRAIN-ESLIK dalga 1) · dal `w-579-p01` (taban `origin/main` c616fb3) · worktree `CryptoHighwayApp-579-w1` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **X145 ayna (ayrı commit):** `SK_SERVER_REF=cf94ee4a node scripts/info-tr-al.ts` + `node scripts/train-sozlesme-uret.mjs` → `source.json` (a2c60f4d → cf94ee4a) ve `src/api/train-sozlesme.ts` (`SERVER_REF` + tek şema farkı P18 `AkisOnizlemeDto.piyasaPayi`). Katalog baytı değişmedi (EN 1977 · TR 1977 · 0 bekleyen). Ayna pin'leri 9 test dosyasında taşındı (tarihçe notuyla). `info-tr-al --check` 0 stale · `train-sozlesme --check` eşit · 10 dosya 136 geçti.
- **W-1 P01 (commit bbe1dd3):** `src/screens/train/patterns/tp-sl-tur/` — `kip.ts` (kip YALNIZ ders sabitlerinden, iOS sırası P01 `TP_SL_*` → P11 `STOP_*`+`TP_KAT`+`IVLER` → P12 (yasak adlar iOS `p12YasakAdlar`) → P05 `FLAG_MS`; ders adı okunmaz, KARAR 149) · `P01Parts.tsx` (iOS `SKP01Sunum` saf tablosu: tur izi, iz görünümü, bilet, tuş, geçen süre; görünümler: 14 px iz + açık daire 1,4 sn nabız (duvar saati fazı, azaltılmış harekette sabit), bilet çubuğu, P01 tuşu; ortak canlı satırlar `LiveResultRows`/`PlanRows`/`NoLivePrice` (iOS `SKTrainCanliSatirlari`); P01 karne bölümü (iOS `SKP01Karnesi`)) · `P01.tsx` (önizleme döngüsü 5 sn, yalnız ekranda + önde; 429 → sıradaki tik, kalıcı hata → durur, öteki → geri çekilme; çizgi ve bilet `secenekler`den adımla SEÇİLİR; plan satırları yalnız cevabın adımı seçimle aynıysa; açık tur `gorunurDurum`; canlı sonuç ya da besleme satırı; X56 tur olayı tostu; bekleyen karakter satırı) · `index.tsx` (kip seçici: P01 → görünüm, yazılmamış kip → iskelet satırı, kip yok → `kok.kapali`).
- **Liste dışı dokunuşlar (gerekçeli):** `src/api/train.ts` `fetchPreview` (önizleme yolunun tek evi; kalıp dosyalarında fetch yasak, S2 nöbeti) · `ledger/sunum.ts` `breakEven` dışa açıldı (başa baş biçiminin tek evi; ikinci kopya yazılmadı) · `scorecard/TeacherLine.tsx` `CharacterLine` satır sonunu korur (P01 bekleyen satırı iki satır; P02 cümlelerinde \n yok).
- **Kayıt satırları (ayrı commit a8753ba, iniş anında tek başına alınabilir):** `patterns/index.tsx` `'tp-sl-tur': TpSlTur` · `parts.tsx` `PLAYABLE_PATTERNS += 'tp-sl-tur'` + `playableLesson` (tp-sl-tur yalnız `kip.ts PLAYABLE_KIPS` = `['p01']` kiplerinde START; P05/P11/P12 seferi oynanamaz açılmaz) · `LessonPlayer.tsx` üç START denetimi `playableLesson(lesson)` · `byPattern.tsx` `P01: P01Scorecard` · testler `w-train-518` (null 12→11), `w-train-scorecard` (K5 P01 yazılı; K6 okuyan kalıp P09 ile), `w-train-x81`. **Bilinen sınır:** liste kartında sabit yok → kart kalıba göre «BAŞLA» gösterir; P05 kartı oynatıcıya götürür, orada START kapalı + «tarayıcıda henüz oynanmıyor» (W-2 inince kalkar).
- **Kanıt:** `tests/w-train-p01.test.ts` P1–P6 (15 test): iOS c5b8db01 `sk_p01_sunum_547_guard.py`nin kendi GIRDI→BEKLENEN tablosu (34 vaka) web saf katmanından birebir · nabız periyodu iOS `trainNabizPeriyodu` 1,4 sn · kip sırası + P12 yasak adları iOS kaynağından · Server cf94ee4a dört tp-sl-tur dersi kendi kipini seçer, yalnız P01 oynanır · P01 ızgarası Server `izgara` + `izgaradaMi` · gövde `{tpAtr, slAtr}` · Server `vektorler/p01.json` 20 vaka: bilet SL:TP = b:a, TP çıkışı 1, SL çıkışı 0; seferin 10 kapanışı pilotun 7 kazanç/3 kayıp izi · önizleme adımları (429/kalıcı/geri çekilme) · Server biçimli önizleme üretilmiş okuyucudan geçer ve satırları EN+TR çizer · açık tur satırları · taze olay kuralı · doktrin (adla kip yok, `/onizleme` tek evde, literal renk yok). Mutasyon `karne/web/w-579/mutasyon.py` **7/7 HELD**. vitest tam `SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS` **185 dosya · 1934 geçti · 1 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · `npm run build` 0 + crowd-guard 0 · btcfall parity tek başına 7/7.
- **Kare:** `karne/web/w-579/vitrin-{en,tr}-{375,1500}.png` (vitrin src dışı): LIVE bölümü gerçek P01 görünümü (kip seçiciden) yerel API'ye karşı — canlı mum grafiği, oturumsuz → önizleme «hesap» der, tuş TUR 1 BAŞLAT kapalı + hesap kapısı (dürüst oturumsuz hâl); FIXTURE bölümleri Server cf94ee4a vektöründen (`fikstur.mjs` git show ile yazar; Eylül 2026 fiyatları): tur öncesi (adımlar, önizleme satırları, bilet, START) · açık tur (iz nabzı, LONG, dolum, plan, CANLI SONUÇ, bilet fiyat işareti, TUR 4 AÇIK · m:ss) · sefer sonu (10 iz, SEFER BİTTİ, P01 karnesi) · tuş hâlleri. **overflowX 0 · konsol hatası 0** dört karede (`olcum.json`); dev açılışında 1 long task ~50 ms (modül yükü, 574 ile aynı). Düzeltme: 375'te BAŞA BAŞ HAREKETİ etiketi kesiliyordu → satır sarar (49ecbb1). Pilot eşi `pilot-p01-{375,1500}-{3,13}s.png`: açılış kartı «PLAY IN TERMINAL».
- **Perf (headless, 60 Hz tavan):** vitrin 375 EN, canlı grafik akarken 15 sn: 902 kare · p50 16,7 · p90 16,7 · p99 16,8 · max 16,8 ms · long task 0.
- **Ölçülemedi:** gerçek oyun akışı karesi (tur aç → açık tur → kapanış) — test hesabı ister, bu tarayıcıda oturum yok (518/574 emsali); pilotun bilet :666 ve defter :694 kareleri (pilot canlı oynanınca dolar, açılışta kart) · 120 Hz (cihaz yok) · 429 satırı: web'de «istek sınırı» sözü yok (iOS `errors.backend.rateLimited`); yeni TR baytı Onay ister → 429'da tuş BAŞLAT kalır, satır yazılmaz.
- **İmleç:** X145 + W-1 hazır, iniş orkestrada. Bu ağaçta yeni iş yok.


## 2026-11-13 · Web Blok 574 — Train ortak bileşenleri W-P · W-C · W-D · W-F (TRAIN-ESLIK dalga 0) · dal `w-574-ortak` (taban `origin/main` 506a027) · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **W-P sözleşme:** `scripts/train-sozlesme-uret.mjs` artık Server `train.schema.ts`'i (ve içe aldığı dosyaları) `git show` ile okur, Server'ın kendi esbuild + zod'uyla paketler, Zod ağacından **103 şemanın TS tipini + biçim denetçisini** (`readShape`) ve **40 sayımı** + `TRAIN_ERRORS` (kod → HTTP) üretir; eski 5 satır bayt-aynı. 13 kalıp dosyası `src/api/train/<kalip>.ts`: ders başına hangi parça hangi Server şeması (görünür durum · önizleme · sorgu · karar · sonuç · tur/ders karnesi · ret ayrıntısı · nöbet alanı); elle parser yok. Bilinmeyen sayım değeri ve yeni alan cevabı düşürmez (iOS SKHosgoruluSayim), bilinmeyen etiket düşürür.
- **Taban:** üretim `source.json` commit'inde (Server **a2c60f4d**). cf94ee4a'ya geçiş = ayna dilimi: `source.json`'ı taşımak a2c60f4d'ye çivili 11 ayna testini kırar (ölçüldü, geri alındı); şemada tek fark P18 `AkisOnizlemeDto.piyasaPayi` (X132).
- **Kanıt W-P:** `tests/w-train-sozlesme.test.ts` S1–S5 — iOS eeedea9d'nin 9 sözleşme fikstürünün **80 vakası** kalıp sözleşmesinden geçer · alan eksik/yanlış tür → null (P09 her alan) · 13 dosya = 13 kalıp, dersleri Server ders dosyalarıyla eşit · T-hesap (R8) taraması. Mutasyon: P11 önizlemesini P12 şemasına çevirmek S3'ü kırmızıya düşürdü. vitest tam 179 dosya · 1849 geçti · 0 kırmızı · tsc 0 · btcfall parity tek başına 7/7.
- **W-C defter:** `src/screens/train/ledger/sunum.ts` = iOS `SKDefterSunum` eşi, saf (React'sız): tur başlığı + rozet, P01 · P05 (enter/pass/missed) · P02 · P15 · P16 · P17 satırları, dolum ve P08 funding satırı; parça = metin + rol adı (govde/etiket/veri/zarar/vurgu/soluk/amber) + rozet/sayısal. `ledger/Ledger.tsx` yalnız çizer (rol → renk tek tablo, iOS `SKTrainRolGorunumu`); `LessonPlayer`'daki `Ledger`/`FillLine`/`FundingLine` taşındı (tek dosya dokunuşu, `ROUND_MS`/`FLAG_MS` ders sabitinden). iOS'a göre düzelen iki bayt: dolum fiyatı `$` önde (`SKSanalDolar.fiyat`), funding oranı işaretli 2 hane (`SKSanalDolar.yuzde`).
- **Kanıt W-C:** `tests/w-train-ledger.test.ts` — iOS fikstürü `sk_defter_sunum_534_fikstur.json` **40/40 vaka EN+TR parça parça eşit** · para gösteren kalıp kümesi iOS `paraliMi` gövdesinden okunup eşit · dolum/funding EN+TR · `Ledger.tsx`'te biçimleyici/literal renk yok. Mutasyon: TP rolü amber→veri L1'i kırdı. T-hesap: tek ×100 istisnası `ratePercent` (oran → yüzde birimi, para değil), testte adıyla.
- **W-D karne:** `scorecard/Scorecard.tsx` = iOS `SKKarne` (tur: brüt → ücret → funding → net · kalıp bölümü · sefer: bakiye/NET · puan · gold), parasız kalıpta (P09 · P10 · P16 · P17 · P18, iOS `paraliMi`) $ rozeti ve para satırı yok; `scorecard/TeacherLine.tsx` = `SKOgretmenCumlesi` + `SKCumleBicimi` (13 değer türü, `sinir`, `onEtiket`, `train:` katalog cümlesi + çoğul) + `.karakter` rolü (sol 2 px altın çizgi, %6 zemin) + geliş (P02 sefer sonu 2,4 sn); `scorecard/byPattern.tsx` = `SKKalipKarnesi` anahtarı (iOS `varMi`'nin 16 dersi, hepsi boş: kalıp dilimleri doldurur; tarayıcıda oynanmayan derste dürüst satır `trainScreen:kart.oynanmiyor`). Defter kartı yalnız iOS'un tuttuğu kalıplarda (`ledgerShown`: para + P16 + P17).
- **Liste dışı tek dokunuş:** `src/api/train.ts` — `LessonDetail.resultSentences` (`sonucCumleleri`; yoksa `{}`) ve `Campaign.interimScorecard` (`araKarne`; yoksa null). Cümle bunlarsız çizilemiyordu; orkestraya raporda yazıldı.
- **Kanıt W-D:** `tests/w-train-scorecard.test.ts` K1–K6 — iOS P08 fikstürünün cümleleri iOS nöbetinin (`sk_p08_karne_guard.py` EN_CUMLE · TR_ELLE) beklediği metne **EN+TR birebir** (nöbet dosyasında aynı dize de aranır) · 25 değer biçimi EN+TR · anahtar = iOS `varMi` listesi · parasız kalıpta $ yok (render). Mutasyon: `yuzde` → işaretli 2 testi kırdı. vitest tam 181 dosya · 1864 geçti · 0 kırmızı · tsc 0.
- **W-F parçalar:** `src/screens/train/widgets/` — `Chips` (SKSecimCipi) · `Segments` (SKSegmentSecici, kilit .55, tek öğe kapatma) · `Tabs` (SKP03SembolSekmeleri, sessiz) · `Gauge` (SKOlcekCubugu: ince/orta/büyük 4/6/10, oran ve eşik dışarıdan, yalnız sınırlanır) · `Stepper` (TP/SL `katSatiri`, uçta tuş kapalı) · `Slider` (SKKaldiracKaydirici: önce yatay sürükleme, dokunuş tek karar, ok tuşu bir adım, ad/değer çağırandan) · `TrainToast` (SKTrainToast: altın kenar, gölgesiz, 4,5 sn, sessiz). Hiçbiri metin yazmaz, sayı biçimlemez, literal renk taşımaz. Öğretmen cümlesinin geliş kararı saf işleve çıktı (`arrivalDecision`).
- **Yazılmayan:** «çift dokunuş LEAVE (E)» — iOS'ta Train içinde yok (yalnız kabuk sekmesi); K7 «iOS inmeden yazılmaz». Toast global `toastStore`'a bağlanmadı: iOS tostu kalıp yüzeyinin üstünde, altın kenarlı, gölgesiz (global sol altta, gölgeli, tonlu → başka rol); süre ikisinde 4.500 ms, testte eşit.
- **Kanıt W-F:** `tests/w-train-widgets.test.ts` F1–F5 — ölçek kuralı iOS `sk_ortak_roller_543_fikstur.json` (9 oran + 3 boy) · kaydırıcı iOS `SKP08Saf` + probe D9 vektörleri · tost süresi iOS `toastSuresi` · **defter rol tablosu ve dolgu renkleri iOS varsayılan paletinin hex'i, belirteç belirteç** (mutasyon: vurgu→data kırdı) · geliş kararı iOS 543 `gelis` + `karar` tablolarıyla. vitest tam 182 dosya · 1872 geçti · 0 kırmızı · tsc 0 · eslint 0 hata.
- **Kare:** `karne/web/w-574/` — vitrin sayfası (`vitrin.html/tsx`, src dışı, yalnız dev sunucu) iOS fikstürleriyle (`fikstur.json`, `git show` ile yazıldı) defter + iki karne (P08 para, P09 parasız) + yedi parça; `kare.mjs` başsız Chrome/CDP ile 375 + 1500, EN + TR: **overflowX 0 · konsol hatası 0** (`olcum.json`). Dev açılışında 1 long task (51–52 ms, modül yükü; prod ölçülmedi). Kare düzeltmesi: 375'te defter parçaları kesiliyordu → satır sarmalı, parça kesilmez (iOS küçültür, web sarar). Pilot eşi: P05-T030 ve P08-T004 açılış kareleri (defter/kart pilot canlı oynanınca dolar → o kare **ölçülemedi**). Canlı oynatıcı karesi test hesabı ister → **ölçülemedi** (518 emsali).
- **İmleç:** dört dilim hazır, iniş orkestrada. Bu ağaçta yeni iş yok.

## 2026-11-13 · Web Blok 576 (X135-w) — sessiz sembol OFFLINE değil, «LAST TRADE / SON İŞLEM» · dal `w-576-son-islem` (taban `origin/main` 506a027) · worktree `CryptoHighwayApp-576-sonislem` · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Kural (iOS `SKTerminalTazelik.hal` ile aynı ilke):** OFFLINE yalnız sunucunun BÜTÜN fiyat akışı (herhangi bir coin; soket karesi ya da yoklama cevabı) 5 sn'den uzun sessizse ya da sunucu coin'i hiç ilan etmiyorsa. Akış canlı ama coin kendi eşiğini (5/5/5/39/33 sn, değişmedi) aştı → yeni `FeedStatus` `'lastTrade'`. Saf karar `src/sim/prices.ts` `feedStatusOf` · `FLOW_STALE_MS` · `flowAlive`; akış nabzı modül düzeyinde, son abone kapanınca sıfırlanır.
- **Yoklama yolu (ölçümle bulundu, 2 ek commit):** sunucu `/market/prices` cevabından eşiğini aşan sessiz coin'i ÇIKARIR (Server `market.service` `getPrices`). Web bunu «kaynak yok → OFFLINE» okuyordu: oturumsuz tarayıcıda JUP satırı 7 sn ve 20 sn OFFLINE (yanıtlar < 30 ms). Şimdi: sunucunun ilan ettiği coin (`COIN_STALE_MS`) ya da önce fiyatlanmış coin cevapta yoksa → LAST TRADE; ilan edilmeyen coin → OFFLINE.
- **Söz:** yeni söz yok. `feed.lastTrade` = iOS onaylı `terminal.price.lastKnown` («LAST TRADE» / «SON İŞLEM»), dört ad alanında (terminalScreen · liveTerminal · livePlay · liveAccount); `scripts/tr-onay.ts` dördünde de «OK … ios2 terminal.price.lastKnown». Grafik köşe satırı mevcut `chart.offline.lastPrice` («· last seen $X · N ago»), OFFLINE sözü olmadan.
- **Yüzeyler (aynı rol, aynı söz):** `StatusBadge` (soluk, çerçeveli, alarm rengi yok) · `MarketList` satır + başlık (sessiz coin LIVE sayılır, OFFLINE değil) · `PriceChart` `OfflineLine` (köşe satırı, grafik solmaz; 572'ye yazıldı, çakışma yok) · Arcade ×2 · MergeFall · RealTxSheet · ⓘ canlı sayfaları play/terminal (account `feed.${status}` anahtarla) · Coins büyük değer (soluk son fiyat) · `candles.ts` OFFLINE → LIVE/LAST TRADE dönüşünde geçmişi yeniden okur.
- **Para yolu değişmedi:** Coins masası ve emir kapıları yalnız `'live'` ister (S3 nöbeti + mutasyon U-D).
- **Test:** `tests/w-son-islem-576.test.ts` S1 (iOS sınavının iddiaları, web eşikleriyle) · S2 (besleme: SOL sessiz/BTC akıyor, akış ölür, yoklama yolu JUP, sessizken açılan sayfa, ilan edilmeyen coin) · S3 (rol taraması, onaylı söz, para kapısı, geçmiş). Değişen eski testler: `web5-sunucu` 3 (PAXG/JUP artık LAST TRADE; tüm akış durunca hepsi OFFLINE; cevaptan düşen fiyatlı coin LAST TRADE, hiç ilan edilmeyen OFFLINE) · `price-feed` «taşımadığı pazar» JUP → AAPLB (JUP web-6'dan beri sunucuda) · `w-kesme-330` K3 `ADDED_576`.
- Mutasyon `karne/web/w-son-islem-576/mutasyon.py` **17/17 HELD** (15 RED + 2 kontrol) → `mutasyon-sonuc.txt`.
- **Canlı ölçüm (soket yolu, oturumlu oyuncunun gördüğü):** `karne/web/w-son-islem-576/olcum/` — yerel sunucunun kendi `market:price_update` Redis kanalı (yalnız SUBSCRIBE) web beslemesine, eski (506a027) ve yeni kod yan yana, 300 sn, 413 gerçek kare: **eski 33 OFFLINE** (ETH 12 · SOL 14 · JUP 4 · PAXG 3) · **yeni 0 OFFLINE**, aynı anlarda 33 LAST TRADE (`canli-sonuc-300.json`).
- **Kare (başsız Chrome, Vite 5476 → yerel API 3000, canlı Binance, oturumsuz yol):** `terminal-{en,tr}-{1440,393}.png` + `*-sonislem.png` (sessiz coin seçili) · 4 × 60 sn örnek: OFFLINE **0**, LAST TRADE 23/43/4/12 sn, taşma 0, konsol hatası 0 (`kare.json`). **Bağlantı kesik** (Vite 5477 → ölü port 3999): her satır, rozet ve grafik OFFLINE (`terminal-*-1440-kesik.png`, `kare-kesik.json`). M0 `m0-fun-terminal.png` (M0'da LAST TRADE hâli yok; rozet dili M0'ın sakin OFFLINE çerçevesiyle aynı aile).
- **Ölçülemedi:** tarayıcıda oturumlu soket yolunun karesi — oturum canlı Firebase misafiri açar (Reader alanı); soket yolu yukarıdaki canlı Redis ölçümüyle ölçüldü. Sessizken açılan sayfada sessiz coin'in büyük fiyatı «—» (sunucu cevabı fiyatı taşımıyor; grafik son noktası var) — iOS başlığı grafik son noktasını okur; web'de takip işi.
- Kanıt: vitest tam `SK_SERVER_DIR=../Server` **179 dosya · 1859 geçti · 4 atlandı · 0 kırmızı** (bir ara koşuda `api-live` grafik geçmişi yük 27'de düştü; tek başına 2× 6/6) · `npm run build` 0 · tsc 0 · ad taraması 0.
- **Takip (572 bildirdi):** Train grafiği (`src/screens/train/chart/TrainChart.tsx`, dal `w-572-train-chart`) kendi OFFLINE satırını kuruyor; ikisi inince LAST TRADE köşe satırını da yazmalı (aynı rol, aynı söz).

## 2026-11-13 · Web Blok 572 W-B — Train grafiği (iOS `SKTrainGrafigi` ikizi, `TRAIN-ESLIK-PLANI-2026-11-13.md` §2 B) · dal `w-572-train-chart` (taban `origin/main` 506a027) · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Ne:** `src/screens/train/chart/` — `sunum.ts` (saf kurallar: aralık · mum · tik · kutu/kırp · ekran dışı · log ara · işaret ucu · son-n/bar başlangıcı · işaret kaçışı · dikey x · iki çizgi ölçeği · geri çekilme · soluk karışım), `layers.ts` (bant · nokta · dikey · ▲/▼ **lightweight-charts series primitive** olarak, grafiğin kendi çizim geçişinde), `klines.ts` (`/market/klines` · `/market/mark-klines`, 39+1 mum, geri çekilme sonuçları), `TrainChart.tsx` (ders aralığında mum; canlı tik ≤ 4 Hz; görünür + önde kapısı; mum kapanınca geçmiş yeniden; OFFLINE soluk + tek satır; IV yoksa istek yok; P04/P17 sürükleme katmanı; `onApi` = iOS `SKGrafikCevirici`), `TwoLines.tsx` (P10 iki çizgi, SVG). `api/sk.ts` `fetchKlines` aralık kümesi Server'ınki + `startTime`; yeni `fetchMarkKlines`. Terminal `PriceChart` ve sim `CandleChart` **dokunulmadı** (üçüncü sarmalayıcı, eksiltme yok). Kalıp görünümleri henüz bağlanmadı: W-1…W-9 kendi dosyasında `TrainChart`'a katman verir (`patterns/*` içinde `createChart` 0 — T4 nöbeti).
- **LWC sürüm ölçümü (plan (2), K8):** 4.0.0 (iOS/RN) ↔ 5.2.1 (web), aynı 40 mum, aynı seçenekler, headless Chrome 153 (`karne/web/w-572-wb/lwc-olcum.json`, `lwc-4-vs-5.png`): piksel farkı %4 (%2,56 güçlü; eksen yazısı + logo) · `setData` 0,6/0,6 ms · 200 tik kare p50 16,7/16,7 ms, long task 0/0 · `priceToCoordinate` 0,1/1,15 µs · standalone 148 KB (46 gz) / 198 KB (62 gz). **4.0.0'da `ISeriesPrimitive` yok (0), `createSeriesMarkers` yok.** Karar (dersler, tam yol plan §5 K8): web 5.2.1'de kalır, katmanlar primitive; tek sürüm hedefi 5.x, iOS/RN geçişi ayrı dilim (orkestra kuyruğu).
- **iOS'a çivili:** `tests/w-train-chart-572.test.ts` T1 iOS `sk_train_grafik_544_guard` D tablosu (sha `c642937f983c` @ b71f2f83; 11 aralık · 5 IV · 6 mum · 8 tik · 5 kutu · 2 renk) · T3 iOS sabitleri `git show` ile (40 mum · 0,25 s · 0,6 soluk · pay 8 · etiket 18 · 7 pt nokta · log eksen · marj 0,1/0,25 · 0,8/0 · sabit kenarlar · dikey dokunma kapalı · fiyat ekseni sürüklemesi kapalı · 240) · T2 web'in kendi katman tablosu · T4 doktrin (para hesabı 0, literal renk 0, `/market/klines` tek evde, `train/` altında ikinci motor 0). iOS okunamazsa «NOT MEASURED» yazar, yeşil demez.
- **Kare (gerçek yerel API 3000, canlı klines + fiyat; hesapsız):** `karne/web/w-572-wb/fikstur-{en,tr}-{375,1500}.png` — P01 TP/ENTRY/SL çizgileri · P03 hacim + son-20 bant + ▲ · P04 S1 bandı + nokta + ekran dışı «R? ↑» · P05 işaret/karar dikeyleri + nokta · IV yok → «No live source yet.» / «Henüz canlı kaynak yok.» · P10 iki çizgi (fikstür: sunucu serisi yerine 1G mumlar, etiketli). `overflowX 0` dört karede, konsol hatası 0. **Sürükleme:** CDP fare dizisi P04 çizim katmanında taslak bandı açtı (`fikstur-en-375-drag.png`, «draft 71550.1 – 71321.6»). **Pilot eşi (M0'da oynatıcı yok):** `pilot-p0{1,3,4,5}-375.png` (`icerik/pilotlar`, salt okundu; P03 START WATCH ve P04 DRAW ZONES kare 2 açık; P01/P05 kart karesi — P01 terminale gider, P05 START bulunamadı).
- **Perf (headless, 60 Hz tavan):** 15 s canlı tik + beş grafik ekranda: 901 kare, p50 16,7 · p90 17,9 · p99 18,6 · max 18,7 ms, long task 0. 120 Hz **ölçülemedi** (cihaz yok).
- **Kanıt:** vitest tam 179 dosya · **1872 geçti · 1 atlandı · 0 kırmızı** (`SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS`) · tsc 0 · `npm run build` 0 + crowd-guard 0 isabet · eslint 0 hata. Yeni TR baytı **yok** (terminal/terminalScreen/train mevcut sözleri).
- **Ölçülemedi / açık:** OFFLINE karesi (besleme canlıydı; soluk + satır kodda, `faded` veri niteliği 0 ölçüldü) · perp mark kaynağı (`fetchMarkKlines`) karesi (P08 dilimi) · 120 Hz · gerçek dokunma (fare dizisiyle ölçüldü).

## 2026-11-11 · Web X122 — `train:hata.ESZAMANLI` aynası (Server a2c60f4d, Onay 271) · dal `w-546-x122` (taban `origin/main` 46bfdfd) · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Ayna (betikle):** `SK_SERVER_REF=a2c60f4d node scripts/info-tr-al.ts` → `src/i18n/{en,tr}/train.json` yalnız `hata.ESZAMANLI` (EN «The campaign changed in the meantime. Nothing was saved. Try again.» · TR «Sefer bu arada değişti. Hiçbir şey kaydedilmedi. Yeniden dene.») + `source.json`. `train` grubunu da `info-tr-al` yazar; elle ekleme `--check`i kırar (ölçüldü, geri alındı).
- **Çözücü ölçümü:** Server bu cevabı `turAc`'ta 400 `INVALID_DECISION` + `details.neden ESZAMANLI` ile yalnız P04 · P17 · P18'de verir (`tur.service.ts:1414`). Web Train'de bu üç kalıp yok (`patterns/index.tsx`: `bolge` · `kabul-ret` · `akis` `null`; yalnız P02 `sinyal-seferi`), `trainFailure` `details.neden` okumaz → bağlanacak çözücü yok, yalnız ayna. Kalıplar web'e geldiğinde `trainFailure`'ın `neden ESZAMANLI` dalı o işin parçası.
- **Pin:** ayna sha'sı 52710750 → a2c60f4d (9 test, tarihçe notuyla; X121 emsali).
- **Kanıt:** vitest tam 178 dosya · 1840 geçti · 7 atlandı · **0 kırmızı** (`i18n-parite` yeşil) · tsc 0 · `info-tr-al --check` eş.
- Üç eski dilim mutasyon betiğinin (X117 notu) silinen anahtar çapaları kayıt olarak kalır; dokunulmadı.

## 2026-11-11 · Web X117 — 15 ölü anahtar silindi, **TR dil kapısı açık** · KARAR 132, Reader 11-11 onayı · dal `w-546-x117` (taban `origin/main` b73e54b) · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Silinen (EN; TR'si olan TR'den de):** 3 SOR `account:nfts.empty` · `fx:cutoff.kickerPresenter` · `packs:crate.forced` (TR'leri yoktu, pending'den çıktı) · 4 aday `account:wallet.sessionUntil` · `account:wallet.connectHint` · `fx:cutoff.landed` · `growth:notify.on` · 8 X121 `account:activity.minted` · `activity.cutoff` · `activity.cutoffRent` · `activity.confirmed` · `activity.empty` · `nfts.title` · `nfts.mint` · `nfts.scrollKind`.
- **Silmeden önce yeniden ölçüldü (b73e54b):** 15'inde çağıran 0 — düz arama (`src`, `packages`; i18n ve ⓘ içerik hariç), şablon anahtar (`activity.${…}` yalnız `activity.kind.*`), yardımcı (`growth.ts` `L('on')` = `liveGrowth`). Çizilmeye başlayan yok.
- **Kapı:** `tr-pending.json` 0 · `pendingCount('tr')` 0 · `LISTED_LANGS` `tr`'yi taşır (`dil-kapisi` testi) · taslak klasörü boş.
- **Pin:** `w-kesme-330` `DELETED_X117` (X106 ile birleşik `silinen()`) · `w-d1-baglama` B2 ölü ipucu satırı çıktı (çizilen eş `profile.connectHint`) · `w-tr-taslak` D6 «taslak 0, pending 0».
- **Kanıt:** vitest tam 178 dosya · 1839 geçti · 7 atlandı · **1 kırmızı, bu dalın değil:** `i18n-parite` «server group verbatim» — Server `origin/sk` a2c60f4d `train:hata.ESZAMANLI` ekledi, web henüz aynalamadı (EN+TR yalnız bu anahtar; main'de de kırmızı). tsc 0 · ek_391 ✅ · `info-tr-al --check` eş.
- Kalan tarihçe: `karne/web/w-tr-motor-toast/mutasyon.py`, `w-tr-yatirilan/mutasyon.py` (`nfts.empty` çapası), `w6-ekonomi/mutasyon.py` (`activity.confirmed`) eski dilim mutasyonları; koşulmuyor, kayıt olarak kaldı.

## 2026-11-10 · Web X110 — dal `sk-x110` (taban `origin/main` ae2714a) · `profile.card` dört depo dalgası, TR Onay 266 · orkestra ba8dd763 · **main'e orkestra alır; önce Server `sk-x110` 52710750**

- **Sorun:** Server K4 (`terminal.imza.ts`) anahtarsız kapanan işlemi imzasız bırakır, sonradan imzalamaz; ekran onu «imzasız · sunucunun anahtarı yoktu» der. Sheet «her işlem imzalanır» diyordu.
- **Onay 266** (bağımsız okuma, `DENETIM-TR-ONAY-266.md`): `how.0` kural, `how.1` + `how.3` imzanın kapsamı, `nedir` «imzalı kayıttaki». Server kaynağı + mühür (`sk-x110` 52710750); web ayna `source.json` → 52710750, açık build satırları (`sunucu-satirlari`, bayrak `terminal`, `kaynak: server`) yeni bayt; kapalı build (Onay 265) dokunulmadı. Kayıt `karne/web/tr-onay-266/okuma.json`; Onay 265'in aynı dört açık satırı ona devredildi.
- **Pin:** dokuz ayna testi c75346ae → 52710750 (tarihçe yorumda). Bu dal Server `sk-x110` inmeden inmez.
- Kanıt: vitest tam (`SK_SERVER_DIR=../Server-x110`, ref 52710750) **1843 geçti · 0 kırmızı** · tsc 0 · build 0 · eslint 0 hata. Ekran metni değişmedi (açık build ⓘ satırı), kare yok; açık build oturumlu ⓘ **ölçülemedi**.

## 2026-11-10 · Web X121 — ⓘ aynası Server c75346ae (Onay 269) · `activity.minted` ölü (Onay 270 SOR) · dal `w-546-x121` (taban `origin/main` dcf9cb2) · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **(a) Ayna:** `SK_SERVER_REF=c75346ae node scripts/info-tr-al.ts` → `src/i18n/tr/info.json` 7 satır (Onay 269: `bar.h2o.how.0/1`, `bar.trial.how.1`, `lfa.page.how.3`, `lfa.items.how.4`, `lfa.items.tradeoffs.0`, `mf.drops.how.3`) + `source.json`. Ayna pinleri 4eb7a436 → c75346ae (9 test, tarihçe notuyla): `w-ayna-213` · `w-kaynak-2` · `w-crowd-325` · `w-ayna-180` · `w-boards-104` · `w-rol-322` · `w-tr-klavye-128` · `w-ayna-146` · `web6-tr`.
- **(b) Onay 270:** öneri `../ONAY-270-ONERI.md` (`account:activity.minted` «NFT basıldı» → «Zincirde basıldı · {{name}}»), bağımsız okuma `../DENETIM-TR-ONAY-270.md`: **SOR** — anahtar çizilmiyor (tek çizim `Wallet.tsx:97` 3a7fdab'de silindi; Server'da basım etkinlik türü yok, KARAR 75 a). KARAR 132: ölü anahtarın baytı değişmez, Reader siler. Bayt yazılmadı. Koşullu dil hükmü (tutulursa) öneri doğru. Çizilen web TR'de basma rolünde sapma 0.
- **Silme adayı (KARAR 132, çağrı 0, okuyucu ölçtü):** `account:activity.minted` · `activity.cutoff` · `activity.cutoffRent` · `activity.confirmed` · `activity.empty` · `nfts.title` · `nfts.empty` · `nfts.mint` · `nfts.scrollKind`.
- **Kanıt:** vitest tam 177 dosya · 1839 geçti · 7 atlandı · 0 kırmızı (`--testTimeout 120000`) · `info-tr-al --check` (origin/sk c75346ae) eş.

## 2026-11-10 · Web X118 — Core NFT tek söz «zincirde basılı eşya» · dal `w-546-x118` (taban `origin/main` 85500f3) · Onay 268 · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **TR baytı (EN değişmedi):** `liveForge:cosmetics.nft` «Zincirde basılı eşyaya dönüştürülen» (katalogda, çizen yer 0 — KARAR 75 a) · `forge:mint.needH2o` «Zincirde basım {{h2o}} H2O ister.» (`forgeRules.ts:70`; «Zincirde basım» onaylı `forge:recipe.mint`). X116 #6 kapandı. Server eşi (margin → teminat, ajan üç satırı) dal `sk-x118-teminat` c8e9bcec.
- **Onay 268:** bağımsız okuma `../DENETIM-TR-ONAY-268.md` 4–5 ONAY; kayıt `karne/web/tr-onay-268/okuma.json`.
- **Pin:** `w-sozluk-x116` S1'e «Core NFT» ve «marj» 0 eklendi · `w-kesme-330` `REWORDED_X118`.
- **Kanıt:** vitest tam 177 dosya · 1839 geçti · 7 atlandı · 0 kırmızı (`--testTimeout 120000`) · tsc 0 · ek_391 ✅.

## 2026-11-10 · Web X116 — TR sözlüğü + rol çatışması tablosu onaylı yüzeye eşit · dal `w-546-x116` (taban `origin/main` 6134fa0) · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Ölçüm:** üç onaylı yüzeyin EN/TR çiftleri (Server `origin/sk` bd44ee92 `src/content/sk/i18n/{en,tr}` · iOS `origin/sk` 099067d8 `Localizable.strings` + `SKCoin.strings` · web `src/i18n/{en,tr}`; 13.620 TR satırı) her rolün EN deseniyle sayıldı. Yalnız belge ve pin; TR baytı değişmedi.
- **SOZLUK:** take-profit · stop-loss · trailing stop «İngilizce kalanlar»dan çıktı (cümle ve sebep satırında da kâr al · zarar durdur · izleyen stop: Server `terminal:sebep.tp/sl`, iOS `sk.terminal.sebep.*`, KARAR 58 c) · çarpan hükmü: ondalıklı çarpan virgüllü `0,1x` `1,0x` (onaylı TR'de noktalı 0; eski «`5.0x` yazıldığı gibi kalır» bayattı) · token report → **TOKEN KARNESİ** · presenter → **canlı gösterim** · stake → **yatırılan** · lane iki rol (kulvar / pass şeridi) · 1h → 1sa · VESTED/VESTING İngilizce.
- **README tablosu:** «Rol çatışmaları — X116 ölçümü» (13 rol + çarpan, her satırda onaylı kaynak); 11 kapandı + çarpan. **Açık 2:** #6 Core NFT (web içi iki yön: «zincirde basılı eşya» 10 · «Core NFT» 2) · #10 margin (etiket TEMİNAT; Server + iOS ajan cümlesi ve Classic «marj»). Eski tablo «Tarihçe» başlığıyla kaldı.
- **Pin:** `tests/w-sozluk-x116.test.ts` S1 web TR'de eski söz 0 (10 desen) · S2 presenter iki satırı · S3 SOZLUK/README kapanan hükümler. Isırma: TR'ye «take-profit 1.5x» eklenince S1, SOZLUK çarpan hükmü bozulunca S3 kırmızı (geri yazıldı).

## 2026-11-10 · Web TR kapısı — bekleyen 106 → 3 · dal `w-546-tr106` (taban `origin/main` e316acf) · Onay 267 · orkestra ba8dd763 · **push yok, main'e orkestra alır**

- **Ayna 52 (onaylı karşılığı olan):** `scripts/tr-onay.ts` eşleşmesi 34 (aynı EN satırın web · iOS 2.0 `origin/sk` 099067d8 · Server `origin/sk` fd2323ca'daki tek onaylı TR'si; rol ve bağlam elle bakıldı) + iOS `SKCoin.strings` `coin.kasa.*` 18 (yer tutucu eşlemesi, EN bayt bayt eşit). Kaynakla aynen alınan iki not: `inventory:toast.cosmeticMinted` «basılı … basıldı» tekrarı (LFK onaylısı) · `coins:desk.error.COIN_AMOUNT_INVALID` «0.5» noktalı (iOS onaylısı).
- **⚠ `tr-onay.ts --write` yıkıcı:** ad alanını yalnız eşleştiriciyle yeniden kurar, okumayla onaylı 933 satırı siler ve pending'e geri koyar. Kullanılmadı; satırlar elle, TR sırası korunarak eklendi. Betiği yalnız rapor kipinde kullan.
- **Onay 267 (54 taslak · 45 eski taslak + 9 `coins` bu dilimde):** öneri `../ONAY-267-WEB-TR-ONERI.md`, bağımsız okuma `../DENETIM-TR-ONAY-267.md` (546'nın arka plan ajanı, yazmayan): ONAY 42 · DÜZELT 9 (okuyucunun baytı yazıldı; 53 `token.verified` taslağı çift kodlanmış UTF-8 idi) · SOR 3. Kayıt `karne/web/tr-onay-267/okuma.json` (sha12).
- **KARAR 121 (ek_391):** ONAY'lı beş satır nöbete takıldı («Coin'ler / coin'in» · «Long'da / Short'ta»); eksiz yeniden yazıldı («long için» emsali), aynı okuyucu ek okumada 5/5 ONAY.
- **Bekleyen 3 (SOR, çizen yer 0, ölü aday):** `account:nfts.empty` · `fx:cutoff.kickerPresenter` · `packs:crate.forced`. TR dil kapısı bunlar yüzünden hâlâ kapalı (`pendingCount('tr')` 3). Okuyucunun öteki ölü adayları (ONAY verildi, çizen yer 0): `wallet.sessionUntil` · `wallet.connectHint` · `fx:cutoff.landed` · `growth:notify.on`.
- **Dokunulmadı:** `profile.card.how.*` (549 X110).
- **Pin:** `w-kesme-330` K3 `ADDED_546` (103 satır adıyla) · `w-cift-anahtar` A2 eklenen dört appbar satırı · `w-tr-taslak` D6 tabanı 3 dosya / 3 satır · `w-tr-onay-forge` O2 taslak dosyası yoksa «taslak tutmuyor».
- **Kanıt:** vitest tam 176 dosya · 1836 geçti · 7 atlandı · 0 kırmızı (`--testTimeout 120000`; yük 500–950'de varsayılan 5 sn'de iki zaman aşımı) · btcfall tek başına 48/48 · tsc 0 · `info-tr-al --check` eş · ek_391 ✅.

## 2026-11-10 · Web X108 — dal `sk-x108` (taban `origin/main` 60b3288) · X76-W C5 · C7 · Onay 265 Sıradaki ölçümü · orkestra d33a3228 · **main'e orkestra alır**

- **C5 ölçüldü:** deneme Paragon'u yalnız ilk dakikada verilir (`StrikeStage.tsx` `pick` → `grantTrial`; presenter `jump.ts` ayrı). Terminal klavyesizken iki panel iki söz söylüyordu. Şimdi tek satır sipariş panelinde: ilk dakika önündeyse (`!onboardingDone`) `order.noKeyboard` (deneme teklifiyle), sonra `dock.noKeyboard`. Dock klavyesizken çizilmez. Yeni bayt yok.
- **C7 kararı:** başlık ve PnL kartı bir **ad** taşır; iOS orada Server'ın kullanıcı adını çizer. Plan §0.3: kapıdan itibaren misafir. Web misafirinin adı yok, bu yüzden kimlik sözü ad gibi durur: ilk harf büyük (`first-letter:uppercase`), katalog baytı aynı («misafir» / «guest»).
- **Onay 265 Sıradaki 3 ölçüldü (bayt yazılmadı):** açık build `profile.card.how.0` «Her işlem kapandığı anda oyun sunucusu tarafından imzalanır» (Server baytı). Server K4 (`terminal.imza.ts:103-111`): anahtar yokken kapanış olur, kayıt imzasız kalır, sonradan imzalanmaz. Web aynı kaydı `history.unsigned` «imzasız · sunucunun anahtarı yoktu» diye gösterir (`TradeHistory.tsx:91`, `profil.ts:77`). Aynı sheet'te çelişki. Dört depo dalgası satırı raporda.
- Kanıt: vitest tam (`SK_SERVER_REF=4eb7a436`, main'in aynaladığı) **1839 geçti · 0 kırmızı** · tsc 0 · build 0 · eslint 0 hata. Kare `../X108-kare/` (Terminal ilk dakika önde ve sonra, Profile × 320/375/390/1440 × EN/TR). **Ölçülemedi:** cüzdanlı ama klavyesiz oyuncu (AccountGate dışı dal), oturumlu Profile adı; gerçek telefon.

## 2026-11-10 · Web X106 — dal `sk-x106` (taban `origin/main` 60b3288) · Reader onaylı ölü anahtar silme (KARAR 132) · **push yok, main'e orkestra alır**

- **Silinen:** `community:vote.lead` · `community:vote.nextSet` (EN; TR'de zaten yoktu) · `liveAccount:signedTrades` · `liveAccount:sessionKey` (EN + TR). `tr-pending.community` → `[]`; taslak `karne/web/tr-taslak/community.json` (yalnız bu iki satır) silindi.
- **Ölçüm:** `src` + `packages` çağıran 0. Dinamik: `vote.${}` yalnız `vote.topic.*`; `liveAccount` yalnız `account.ts`, şablonları `signIn.*` · `feed.*`. `sessionKeyId` (sk-core imza alanı) ayrı ad.
- **Silinmeyen:** `ors:adalet.bekliyor` — `ors` Server grubu (`i18n-parite` verbatim), Server `src/content/sk/i18n/en/ors.json:6`'da ve iOS `SKLfkDemirciBlogu.swift:126` `sk.ors.adalet.bekliyor` canlı. Web'de çizilmez ama web'den silmek aynayı kırar; «bu telefonda» sözü Server/iOS dilimi. `info:forge.nft.tradeoffs.0` — Server ⓘ aynası (`info-tr-onay.json` `forge:forge.nft.dengeler[0]`), iOS `forge.icerik.json:120`'de var; web'de çizilmiyor, silinmedi.
- **Pin:** `w-tr-264` silindiğini (EN + TR + pending boş) kilitler · `w-kesme-330` K3 `DELETED_X106` adıyla tabandan düşer, yokluğu sınanır · `w-tr-taslak` D6 tabanı 50 → 49 satır (15 dosya).
- **TR dil kapısı:** `community` boş, ama `pendingCount('tr')` hâlâ 106 (coins 56 · agent 12 · terminalScreen 8 · fx 6 · manipulation 5 · account 4 · appbar 4 · arcadeScreen 3 · 8 ad 1'er) → TR listede değil, kapı kapalı.
- **RN:** `vote.*` · `signedTrades` · `sessionKey` · `adalet.bekliyor` · `forge.nft.tradeoffs` RN'de 0.
- **Kanıt:** vitest tam 175 dosya · 1834 geçti · 7 atlandı · 0 kırmızı · tsc 0 · build 0 (crowd-guard ok). İlk koşu yük 600–1000'de 4 zaman aşımı + `api-live` verdi; tek başına 7/7 yeşil, ikinci tam koşu temiz.

## 2026-11-09 · Web X100 — dal `sk-x100` (taban `origin/main` 8241857) · TR Onay 265 yazımı · **push yok, main'e orkestra alır**

- **Baytlar:** kayıt `karne/web/tr-onay-265/okuma.json`, 10 satır, sha'lar Onay dosyasıyla eşit. Kapalı build `web-overrides.json` › `profile.card`: `title` «Kapanmış işlemler», `what`, `how.0/1/3`. Açık build `sunucu-satirlari` bayrak `terminal`, `kaynak: server`: aynı 5 anahtar, Server baytı. `w-gorsel-x78b:55` 11 → 16 aynı commit. Katalog `info-tr-al` ile Server 4eb7a436'dan üretildi; ayna oynatılmadı.
- **Dokunulmadı (Onay 265):** `lfa.reflex.tradeoffs.0`, `mf.page.how.4`, `mergeFall:idle.body` ONAY, bayt yok. `forge.trial.how.1` taslağı RED, bugünkü bayt ONAY.
- **Silme adayı (KARAR 132):** `forge.nft.tradeoffs.0` (ekranda çizilmiyor; kapı açılırsa Onay 265'teki bayt yazılır), `ors:adalet.bekliyor` (çağrısız).
- **Açık kalan:** Server `profile.card.how.0` «Her işlem», K4 imzasız kaydı karşılamıyor; dört depolu dil dalgasında okunur.
- Kanıt: vitest tam 0 kırmızı · tsc 0 · build 0 · eslint 0 hata · `info-tr-al --check` eş. Kare `../X100-kare/`: `profile.card` ⓘ açık/kapalı × 375/1440 × EN/TR + `sheet-metinleri.json`; sheet kendisiyle çelişmiyor, kapalı kartın «bu tarayıcı · imzasız» satırıyla da. **Ölçülemedi:** oturumlu kayıt (hesap açılmadı): açık build sheet'i ve kart yalnız misafir, 0 işlemle görüldü; «Canlı değerler» imzalı satırları çizilmedi. Canlı paketin bayrakları.

## 2026-11-09 · Web X99 — ⓘ aynası Server 4eb7a436 · dal `sk-x99` (main 1a903fc) · **push yok, main'e orkestra alır**

- **Üreteç (`info-tr-al`, yeni bayt yok):** istenen TR `council.power.how.2` «Ranked piyasa takımı» · TR+EN `vote.markets.what`. Ayna c0aa922c'daydı, `--check` için tüm fark geldi: 60 satır `train.ders.p16–p18` EN+TR (Onay 261; iOS aynasıyla bayt bayt eş) + `structure.json` 3 kimlik + TR `packs.odds.connects.here` «Klavye Reforge işlemiyle» (Server X69). 277 sayfa.
- **Testler:** 11 dosyada pin c0aa922c → 4eb7a436, sayfa 274 → 277, `w-kesme-330` listesi p16–p18'i kapsar.
- **Kanıt:** `info-tr-al --check` 0 stale · Vitest 174 dosya, 1832 yeşil, 7 skip · `npm run build` (tsc + vite + crowd-guard) yeşil · ad taraması 0. Kare alınmadı.

## 2026-11-09 · Web X92 — dal `sk-x92` (X91 41ac1a1 üstünde) · TR Onay 264 + 264b yazımı · orkestra d33a3228 · **main'e orkestra alır**

- **Baytlar:** kayıt `karne/web/tr-onay-264/okuma.json`, 25 satır, sha'lar Onay dosyasıyla eşit, defter boş. Web override: `forge.dice.how.2` · `forge.trial.how.2` · `train.page` · `train.lesson` (telefon → tarayıcı) · `profile.card.how.2`, `.connects.here` (kapalı build). `sunucu-satirlari` bayrak `terminal`: aynı iki profil satırı, açık bayt. `community` 9 satır `tr-pending`den çıktı (`piyasa takımı`). **`vote.lead`, `vote.nextSet` ölü, yazılmadı: silme adayı** (KARAR 132).
- **Train:** `trainScreen:kart.oynanmiyor` (5 çağrı); `train:kart.guncelle` Server baytı olarak katalogda, web çizmez. `w-train-518` listesi ve yorumu aynı commit'te.
- **`account.ts`:** yerel kayıt artık «İmzalı işlemler» + «Seans anahtarı» sayılmıyor (`imza.ts`). Bayrak açık: sunucu kaydı (`liveTerminal` etiketleri). `liveAccount:signedTrades`, `sessionKey` çağrısız kaldı.
- **Arcade:** kicker `list.data.pools.length`, liste yoksa `kickerNoCount`; `filter.all` sayısız. Sabit 22 kalktı.
- **`NewVersionToast`:** i18n `fx:newVersion.*`. Teklif çıktıktan sonra 2 sn'de bir ve ekran değişince denetlenir (`offerHeld`): oyun ekranında, overlay'de, canlı oyunda gizli. Dokunuş gizlemez (Yenile bir dokunuş).
- **Bulunan kusur (önizlemede):** ders kartı süresi ham anahtar `kart.sure` yazıyordu (Server grubu çoğula geçmiş, çağrıda `count` yoktu); düzeldi. 375'te rozet + süre + yeni cümle tek satıra sığmıyordu, satır `flex-wrap`.
- **Kapsam dışı:** `council.power.how.2`, `vote.markets.what` Server satırları; web tek başına inerse aynı ekranda «piyasa kümesi» + «piyasa takımı» yan yana durur (264b iniş şartı). Açık kalan: `forge.trial.how.1`, `profile.card.how.0/1/3` (264 Sıradaki).
- Kanıt: vitest tam **0 kırmızı** · tsc 0 · build 0 · `info-tr-al --check` ve `train-sozlesme --check` eş. Kare `../X92-kare/web/` (Arcade, Vote, Council, Profile × 320/375/390/1440 × EN/TR) ve `onizleme/` (geçici sayfa, repoda yok: Train satırları, üç ⓘ sayfası, iki build). **Ölçülemedi:** oturumlu Train, Fairness, Vote diyaloğu gerçek ekranı; toast canlı akışı (dev build'de `BUILD_SHA` sorgulanmıyor); rozetli hâl yalnız önizlemede.

## 2026-11-09 · Web X91 — dal `sk-x91` (taban `origin/main` 9fb605b) · Arcade kartları yalnız Server listesinden + X76-W C maddeleri · orkestra d33a3228 · **main'e orkestra alır**

- **Kök:** web kartları `sk-core` tasarım tablosundan çiziyordu (22 havuz, 10 piyasa). Server yalnız kapsamdaki 12 havuzu yayınlıyor; kapsam dışı piyasa «listelenmez ve OFFLINE diye de gösterilmez» (`market/arcade-yayini.ts`). Oturumsuz ekranda Apple, NVIDIA, SpaceX, KEYS, H2O kırmızı OFFLINE görünüyordu.
- **iOS ölçüldü:** `SKArcadeKoku` kartları `servis.havuzlar`dan çizer, filtre «ALL 12» (`../X91-kare/ios/`, yerel Server, oturumlu sim).
- **Düzeltme:** kartlar ve izlenen semboller `list.data.pools`. Liste yokken kart yok, hesap kapısı + kapalı masa kalır (Blok 472: M0 satırları); masa, kapsamın her zaman listelediği BTC-1m'de. `sk-core` tablosu tasarım olarak durur, ekran okumaz. Süre filtresi yalnız liste varken. ABD borsası çipi yalnız Server hisse havuzu listelerse.
- **Onay 264 hazırlığı:** `poolCount` (Server listesinin boyu) `header.kicker` ve `filter.all`a `{ n }` olarak gidiyor; baytlar değişmedi, `{{n}}` gelince sayı Server'dan okunur. O dalgaya kadar ekran «22» der.
- **C maddeleri:** C1 sayfa giriş metni tek biçim (`text-sm text-amber/85`: Packs, Forge, Coins, Inventory) · C2 panel köşesi tek (`rounded-lg`; 61 yer) · C3 grafik yazısı `--font-mono`dan · C6 Hall ⓘ satır sonuna düşmüyor · C8 Terminal pazar çipi `$`. **Kaldı:** C5 (iki panelde klavye haberi: «deneme» sözü ölçülmeden birleştirilmez) · C7 (`guest` büyük harf, rol kararı).
- X78b'nin B4 rozeti 375'te «1 MIN»i kırıyordu: başlık `whitespace-nowrap`, satır `flex-wrap`.
- Kanıt: vitest tam **1827 geçti · 0 kırmızı** · tsc 0 · build 0. Kare `../X91-kare/web/` (Arcade, Terminal, Packs, Forge, Inventory, Hall × 320/375/390/1440 × EN/TR). **Ölçülemedi:** oturumlu web Arcade (kartlar, «12» bağı); gerçek telefon.

## 2026-11-09 · Web X84 — dal `sk-x84` (taban `origin/main` cfe7b0e) · X76-W B3 · B4 + kalan bulguların ölçümü · **main'e orkestra alır, push yok** · yeni TR baytı 0

- **B3 · tek kapı:** `src/components/wallet/AccountGate.tsx` (`AccountGate`, `AccountButton`, `isAccountFailure`). Bütün satır dokunulur, üst bar tuşunun açtığı `WalletSheet`i açar, tuş yazısı onaylı `appbar:connect`. Üç `ServerLine` ailesi (forge · guide · community) hesap hatasında bunu çizer; Wallet oturumsuzda da. Düz metin ve gri tuş olan yerler de geçti: Terminal (`server.signedOut`, `order.noKeyboard`, `dock.noKeyboard`, `ranked.signedOut`, `board.connect`, tablo hatası) · Boards · Events · Invite `linkRequired` · BTC Fall · Train hata satırı · Manipulation · Duel · Royale · Launch ×2 · LFK.
- **Tekrar kalktı:** Arcade tek şerit (22 kart + masa + 2 panel = 25 kutu → 1). Aynı kusur Streak (5 → 1), Council, Vote, Invite, Legend, Boards'ta da vardı: `quiet` ile altındaki kart «—» der. Terminal 3 ayrı cümle kaldı (X76 C5).
- **B4:** Arcade masasında LIVE yanına `account:game.usd` (Terminal emsali).
- **Dokunulmadı, kapı sayılmadı:** sohbet kutusu placeholder'ı (`chat.connect`), `profile.connectHint` ve `wallet.connectHint` («üst bardan bağla» ipucu), geçici hata toast'ları.
- **Ölçüm 1 · `train:kart.guncelle`:** yenileme toast'u var (`NewVersionToast`). Gerçek build'de ölçüldü: paket `aaaaaaa1`, sunucu `bbbbbbb2`, `/fun/train`'de 20–25 sn sonra çıktı, kendiliğinden yenilemez; `/fun/arcade`'de 35 sn çıkmadı (oyun ekranı kuralı). Yeni build yoksa oyuncunun yapacağı güncelleme yok, satır yanlış. **Yan bulgu:** toast dört yazısı `NewVersionToast.tsx`'te sabit İngilizce, TR ekranda da İngilizce çiziliyor.
- **Ölçüm 2 · 6 telefon satırı:** Verify zarları (`checkRevealedRolls` → `verifyRoll`) ve imzaları (`core/imza.ts`, WebCrypto Ed25519) tarayıcıda hesaplar. Train bayraksız ve sunucudan; `src/screens/train` altında localStorage yok. **Koşul:** `profile.card.*` yalnız `VITE_SK_TERMINAL=server` iken doğru; kapalı build'de kayıt imzasız, Verify kapalı. `forge.trial`: Forge listesi sunucunun, ama üst bar çipi sunucu cevap vermeden tarayıcı saatini okur (`chipTrial` local dalı).
- **Ölçüm 3 · havuz:** Server `origin/sk` 4498dfc4 kodda **12** (`ARCADE_ROUND_POOLS`, 5 ilan coin: BTC·SOL 1 dk + 5 coin 5/15 dk; `tests/sk/arcade-kapsam` K1). Web «22» `sk-core ARCADE_POOLS` tasarım tablosu: `header.kicker` ve `filter.all` sabit bayt. Ayrı sayı alanı yok; kaynak `GET /sk/arcade/pools` `pools.length`, oturum ister (anonim 401 ölçüldü). **Canlı yanıttaki sayı ölçülemedi.**
- **Ölçüm 6 · Vote TR:** `tr-pending.community` 11 anahtar, TR kataloğunda 0 bayt, TR ekranda İngilizce. Onay 104 (10-24) TR önermiş, yazılmamış; EN sonra «reforge»a geçmiş, öneriyle uyumlu. `vote.lead` ve `vote.nextSet` kodda çağrılmıyor (grep 0).
- **Yan bulgu (dokunulmadı):** oturumsuz Arcade'de kapsam dışı 10 kart (Apple, NVIDIA, SpaceX, KEYS, H2O) kırmızı OFFLINE gösteriyor; Server `arcade-yayini.ts` «OFFLINE diye de gösterilmez» diyor.
- **Onay bekleyen satırlar:** `DENETIM` değil, orkestra raporunda (anahtar · TR · EN · gerekçe); dalda TR baytı yok.
- Kanıt: nöbet `tests/w-x84-kapi.test.ts` 7 test, mutasyon 4/4 kırmızı (gate → düz metin · Badge sil · karta ServerLine · Events düz metin), geri alındı. `w-hal-239` iki kalıbı yeni kapıya güncellendi. Kare `../X84-kare/kapali` (23 rota) + `acik` (4 rota, iki bayrak açık) × 320/375/390/1440 × EN/TR, `olcum.json`: taşan kapı 0, sayfa yatay taşması 0, düz hesap cümlesi 0. Gerçek tıklama 14 rota × EN/TR: 28/28 sheet açıldı.
- **Ölçülemedi:** oturumlu her ekran (web Firebase config Reader'da; sheet «bu sürümde kurulu değil» diyor, hesap açılmadı) · gerçek telefon, dokunmatikte 44 pt · LFK kapısı (ilk sekmede görünmüyor, kod + nöbet var, kare yok) · M0 taslağıyla yan yana konmadı.

## 2026-11-09 · Web X81 — dal `sk-x78b` (X78b abab8f6 üstünde, ayrı commit) · Train kalıp listesi 7 → 13 · RN X66 emsali · orkestra d33a3228 · **main'e orkestra alır**

- **Ölçülen kusur:** web listesi 7 kalıp, Server 13. Tanınmayan kalıp, tür ya da durum bütün cevabı düşürüyordu: Server `SURESI_DOLDU` ya da yeni kalıbı gönderince Train sayfası bozuk cevap sayıyordu. `w-train-518` T4 tabanda bu yüzden kırmızıydı.
- **Üretici:** `scripts/train-sozlesme-uret.mjs` → `src/api/train-sozlesme.ts` (kalıp 13 · ders türü · oyuncu durumu · tur + sefer durumu; Server `kalip.arayuz.ts` · `train.schema.ts` · `schema.prisma`; ref `source.json`). `--check` nöbette. Alan şekli `api/train.ts`'te elle kalır.
- **Hoşgörü:** tanınmayan sayım cevabı düşürmez; kart kalır, söz «—». Metin olmayan değer hâlâ bozuk cevap. `SURESI_DOLDU` onaylı `durum.suresiDoldu` sözünü okur.
- **Dürüst yedek:** görünümü olan tek kalıp `sinyal-seferi`. Öteki 12 ve tanınmayan kalıpta kart, kök ve oynatıcı START'ı + yeni sefer tuşu kapalı, söz var olan `train:kart.guncelle` (yeni TR 0); sunucuda oynanamayan sefer açılmaz. **Davranış farkı:** P02 dışındaki derslerde web artık START vermiyor. Not: söz «uygulamayı güncelle» diyor, web'de oyuncunun güncelleyeceği uygulama yok; RN/iOS baytı, ayrı TR kararı.
- `w-keys-hane`: sabit `IOS-k6-birlesim-6` → `SK_IOS_DIR ?? ../IOS`; artık atlanmıyor (12 geçti).
- Kanıt: vitest tam 1819 geçti, tek kırmızı yeni nöbetin kendi yanlış kalıbı (düzeltildi, odak koşusu yeşil), **T4 yeşil**, atlanan 5 → 4 · build 0 · eslint 0 hata. **Ölçülemedi:** oturumlu Train ekranı, kare yok (web Firebase config Reader'da).

## 2026-11-09 · Web X78b — dal `sk-x78b` (taban `sk-x78a` aeb4c97) · X76-W A3 · C4 · B4 · TR Onay 262 · orkestra d33a3228 · **main'e orkestra alır**

- **Asıl ölçüm (Onay 262):** okuyan web ekranlarının çoğu `VITE_SK_CROWD=server` / `VITE_SK_TERMINAL=server` arkasında; `scripts/deploy.sh` ikisini de vermiyor. «Web okuyor» yalnız bayrak açıkken doğru. Bayrak açmak üretim kararı, bu dilimde yok.
- **Bayrağa bağlı satırlar tek yerde:** `src/i18n/sunucu-satirlari.json` + `sunucuSatirlari.ts`. Kataloglar bayrak kapalı satırı tutar (o build'de doğru, aeb4c97 baytı), `i18n/index.ts` bayrak açıksa açık satırı koyar. 19 satır: 11 Server baytı (c0aa922c) + 8 Onay 262.
- **24 ayna satırı sınıfı:**
  - **Ayrımsız, Server baytı (13):** `arcade.page/feed/board` (`sunucu/arcade.ts` yalnız oturuma bakar) · `manip.page/copies/market/book/whale/records/board` (`Manipulation.tsx` bayraksız okur) · `craft.team/ghost` (özellik hiçbir build'de yok) · `landing.prototype.connects.here`.
  - **crowd (9):** `arena.page/board` · `btcfall.powers` · `council.seats` · `events.page` · `lfa.board` · `mf.board` · `terminal.leaderboard` · `transparency.page`.
  - **ikisi (2):** `craft.lanes` · `landing.prototype.how.2`.
- **Onay 262 satırları:** `btcfall.page/tiers/gameover/score.connects.here` crowd · `social.chat` crowd · `craft.privacy` terminal · `leaderboards:empty`, `terminalScreen:board.empty` crowd. Ayrımsız: üç «tarayıcı» eki (`btcfall.page.tradeoffs.0`, `btcfall.score.what`, `.how.0`) · `community:span.dhm` «{{d}} gün {{h}} sa {{m}} dk» (KARAR 58 d). Kayıt `karne/web/tr-onay-262/okuma.json`, sha'lar dosyayla eşit, defter boş.
- **KARAR 93 a:** `crowd.ts` hata sebebini saklıyor. Bayrak açık tablo: 401 → `account:server.signedOut`, 5xx ya da ağ → `account:server.offline`, 404 → `account:server.closed`, cevap verip boş → «henüz gerçek oyuncu yok». Yeni TR yok.
- **B4:** Terminal fiyat kartında LIVE yanına VIRTUAL $ (`account:game.usd`). Arcade fiyat kartı **kaldı**. **B3 kaldı:** kapı metinleri ekranlara dağınık (Packs, Coins, ServerLine, OrderPanel, Arcade 22 kart), tek bileşen ayrı dilim.
- **Sayaç:** `span.dhm` Vote ve Hall'da; Vote'ta satır kırılmasın diye `whitespace-nowrap`. Hall sayacı yalnız oturumlu sezonda çizilir: **kare ölçülemedi**.
- **Kaldı, ölçüldü (TR gerektirir, bayt eklenmedi):** 6 «telefon» satırı web'de yanlış söz: `forge.dice.how.2` · `forge.trial.how.2` · `profile.card.how.2` · `profile.card.connects.here` · `train.page.connects.here` · `train.lesson.connects.here` (Server baytı; web'de tarayıcı). Vote TR ekranında İngilizce kalan onaysız satırlar `tr-pending` kaydında (`community` 11).
- Kanıt: vitest tam 1812 geçti, kırmızılar yalnız `w-train-518` T4 (taban; X81) ve yorumdaki TR harfi (düzeltildi, odak koşusu yeşil) · build 0 · tsc 0. Kare `../X78-kare/b-kapali/`, `b-acik/` (Vote, Hall, Boards, Terminal × 320/375/390/1440 × EN/TR). **Ölçülemedi:** oturumlu bayrak açık ekran.

## 2026-11-09 · Web X78a — dal `sk-x78a` (taban `origin/main` 11d871e) · X76-W denetiminin A1 · A2 · B1 · B2'si · orkestra d33a3228 · **main'e orkestra alır**

- **A1 (taşma):** Merge Fall 390 altında sağdan kesiliyordu; ızgaranın tek sütunu içerikle büyüyordu. Aynı rol: kırılma noktasında sütun kazanan her ızgara (49 yer, 27 dosya) tabanda `grid-cols-[minmax(0,1fr)]` aldı; girişli ekranlar da korunur. Nöbet tarıyor.
- **A2 (Token Card):** kart ağa hiç çıkmıyor (`tokenFacts` → null; Server `tokenKarti` herkese 503 SOURCE_OFFLINE, iOS `SKJetonKarti` rozetsiz). Rozet koşulsuz OFFLINE'dı. Artık yalnız o pazarın fiyat akışı OFFLINE iken çıkar (KARAR 93). **Hesap cümlesi eklenmedi:** hesap bağlamak bu kartı doldurmaz; alttaki «henüz token bilgisi yok» satırı herkes için doğru. Denetim defterindeki «401» kanıtı bu karta ait değildi.
- **B1 (44 pt):** `app.css` dokunmatikte (`pointer: coarse`) her `button`, `a[href]`, `[role=button]`a görünmez 44×44 alan veriyor; görünüş aynı, yalnız nav şeridi ve üst bar kapsayıcısı 44 yükseklik aldı. ⓘ parmakla bırakınca açılır (basınca açılsaydı büyüyen alan kaydırmayı yakalardı), fare basınca açmaya devam eder. Yatay şeritler dikey kaymaz.
- **B2 (kontrast):** `--color-amber-faint` metin için 4,5:1 (`#4fa28d`, amber tema `#a07a1c`; dört zeminde ölçülü, 4,61–5,95). Süs kullanımları (kenar, alt çizgi, halka, 11 yer + `keyboard.css`) yeni `--color-amber-rule`a geçti, eski renkte kaldı: `ModeSwitch` RANKED zemini dahil. ⓘ opaklığı %40 → %70 (panelde 4,95:1). `palette.ts` `accentRule`.
- Ölçüm (headless Chrome, dokunma emülasyonu, TR 24 rota): 320 / 360 / 375 / 390 taşma **0**. 375'te 357 kumanda: merkezde yanlış hedef 3, ikisi yeni değil (BTC Fall HUD ⓘ başlangıç örtüsünün altında) · biri inline linkin boş merkezi. 19 kumandada komşu alan 44'ü paylaşıyor. ⓘ'den başlayan kaydırma açmıyor, kenardan dokunuş açıyor.
- Kanıt: vitest (`SK_SERVER_DIR=../Server`, ref c0aa922c) tek kırmızı `w-train-518` T4 (tabanda da kırmızı, bu dilimin değil) · `npm run build` 0 · tsc 0. Kare `../X78-kare/a/` (5 ekran × 320/375/390/1440 × EN/TR). **Ölçülemedi:** gerçek telefon; girişli ekranlar.

## 2026-11-09 · Web X73-W — dal `sk-x73w-r` (taban `origin/main` 9cd6c3e, Blok 525) · ⓘ aynası Server de3ae23c → **c0aa922c** (origin/sk: X73-S + Onay 257 / 259 mühürleri) · orkestra 938ef051 (A: tam ayna) · **main'e orkestra alır**

- İlk dal `sk-x73w` (d79041f · c8f8453) eski tabandaydı (b9669b8, origin/main'in 80 commit gerisi); rebase 18 dosyada çakıştı, çünkü origin/main aynayı zaten de3ae23c'ye ilerletmişti. Dal origin/main'den yeniden kuruldu; yalnız bu tabanda hâlâ gereken iş taşındı. `sk-x73w` artık geçersiz, inmez.
- Ayna: `scripts/info-tr-al.ts` c0aa922c'de (sha ile `--check` 0 stale) → 274 sayfa (yeni Train ders p09–p15), EN 1947 · TR 1947 · pending 0; `train` grubu yeni dersleri, `events` Blok 166 çoğul haritasını, `ors` / info satırları sonraki onaylı baytları getirdi. Onay 257'nin 18 «Reforge» alanı ve Onay 259'un iki «Reforge bedelidir» satırı Server baytı.
- Elle kopyalanan üç ikiz iOS SKLfk baytına (Onay 254 #4–#6): `lfk:detail.dice`, `m4:items.forgeLocked`, `m4:items.log.empty` «+ ve Reforge / + ya da Reforge». `forge:recipe.failNote` ve `packs` «atış» satırları bu tabanda zaten doğruydu. `account.json` (550, X69) dokunulmadı. Defter (`tr-onaysiz.json`) boş.
- `ors:defter.oldu` «reforge oldu» ↔ SKLfk «Reforge oldu» — **ölçüldü, hüküm: eylem (fiil ailesi), ad değil; değişmez.** ORS defterinde satır sonu durum rozeti, kardeşi «eşya sağlam» küçük, EN «reforged» küçük (`SKOrsDefteri.swift:77`); SKLfk'te satırın/toast'un ilk sözü, EN «Reforged» büyük: büyük harf cümle başından.
- Nöbetler (taban origin/main: 3 kırmızı; ayna sonrası 25; her biri defterlendi):
  - **pin güncellendi** (de3ae23c → c0aa922c, tarihçe yorumda): w-ayna-146 · 180 · 213 · w-boards-104 · w-crowd-325 · w-kaynak-2 · w-rol-322 R4d · w-tr-klavye-128 · web6-tr · info 267 → 274.
  - **içerik nöbeti, gerekçe:** w-rol-322 R4b/c (`vote.weight.connects.here`, Onay 257 #14) · w-ayna-471 A1 (SONRA: Onay 259 iki satır + Onay 254 #5 `lfk:detail.dice`; okuma 116 sha'sı tarihçe) · w-paket-113 Q1 (events kopyası ayna commit'inde; 118 baytı `acikSayisi` dışında aynen, `_other` = 118'in satırı) · w-kesme-330 K3 (REWORDED_X73 9cd6c3e'ye göre, SPLIT_X73 events çoğul, ADDED_X73 yeni ders sayfaları) · ek_391 çapası `onay259` iki halka (zincir) → 72/72 ✅ · Train grubunun üç yeni baytı: w-sayi-eki S6 W_LIVE `train:p12.sonraVardi` (iOS sondası I-P12a-1'in üç iddiası, aynı bayt: «TP'ye · SL'ye · 76.425,79'a») · urun-yuzeyi K6 `train:p09.sahteKirilim` terim (fake-out = başarısız kırılım, sahte veri değil) · w-k6-sayi `train:p18.kart.buPencereEtiket` «ALINAN − SATILAN» işlemci (sayı işareti değil; adlı, başka − kırmızı kalır).
  - Ayna tabandaki iki kırmızıyı kapattı: i18n-parite, w-ayna-166 A2.
- Kanıt (`--testTimeout=30000`, makine yükü 550–800): vitest `SK_SERVER_DIR=../Server` (origin/sk = c0aa922c) **1801 geçti · 1 kırmızı** = `w-train-518` T4 (tabanda da kırmızı, bu dilimin değil) · `npm run build` 0 · `deploy-selftest.sh` 14/14 · ad taraması 0 · `info-tr-al --check` (c0aa922c) 0 stale.
- Sıradaki (ayrı dilim, TR okuma ister): `appbar:guide.step.forge.title` «İlk reforge'un» (121 b kesmeli ek; EN "Your first forge").

## 2026-10-27 · Web Blok 525 — dal `sk-525-web` (taban `origin/main` 39ff8d7) · P02 sinyal kartı «Size/Büyüklük» etiketi `upper()` ile büyük harf (KARAR-NOTU-525; `Row` ve katalog baytı değişmedi) · nöbet `tests/w-sinyal-etiket-525.test.ts` E1–E3 · **main'e orkestra alır**

## 2026-10-27 · Web Blok 518 — dal `sk-518-train` (taban `origin/main` 9e0f015) · H-web Train kökü · orkestra local_77fe0be9 · **main'e orkestra alır**

- Yeni: `/train` kök (TODAY'S LESSON · PATHS · üç sayaç · PRACTICE · MASTERCLASS), `/train/lessons` (?yol= sunucu süzgeci + ders kartları), `/train/lessons/$id` oynatıcı (ders kartı · tur şeridi · kalıp yuvası · karne · defter); P02 `sinyal-seferi` iOS `SKKalipSinyal` eşi; öteki 6 kalıp iOS'un dürüst iskeleti (tek satır `kok.kapali`). Nav'a TRAIN (LFK'dan sonra). iOS referans `IOS` origin/sk 541e291f `SK/Train/*`.
- Veri: `src/api/train.ts` (Server f3655b9d `train.schema.ts` + `AcikSinyalDto`), `src/store/sunucu/train.ts` (WS yok: açılış + öne geliş + sunucunun `siradakiTur` ritmi; hata ritmi durdurur; `/sinyaller` yalnız görünüm ekrandayken ve sekme öndeyken — «görüldü» sözleşmesi). Bayrak kapalı = kodsuz 404 → `account:server.closed`. Hesap yok → hesap satırı.
- Metin: `train` Server grubu (63 anahtar) `info-tr-al` UI_COPIES ile bayt bayt ayna (de3ae23c = f3655b9d i18n), i18n-parite SERVER_GROUPS. `cip`/`m3` kopyalanmaz (tr/cip:keyboard «KEYBOARD» KARAR 57 d · m3 Blok 131 B1); ekran satırları `trainScreen` (17 anahtar: 13'ü Server cip/m3/terminal baytı, 4'ü birim sözü SN/DK/SA/GÜN = iOS `SKTrainZaman.aralik`). Yeni TR listesi `_ortak-518-yeni-tr.txt` → Onay 154 (orkestra).
- Nöbet: `tests/w-train-518.test.ts` (T1 ayrıştırıcılar · T2 hata sınıfı · T3 sözler · T4 bağlantı + Server `TRAIN_KALIPLARI` · T5 metin kaynağı). `w-kesme-330` K3'e adlı istisna `ADDED_FILES_518` (iki yeni katalog; ’ yok).
- Kanıt (SK_SERVER_DIR=`Server-ors-506` f3655b9d, SK_SERVER_REF=de3ae23c): vitest **167/167 dosya · 1787 geçti · 10 atlandı · 0 kırmızı** (legal.test dahil) · `npm run build` 0 · `info-tr-al --check` 0 bayat · `yasal-ayna --check` eşit · tsc 0 · eslint 0 hata.
- Kare `karne/web/w-train-518/` (headless Chrome CDP, `kare.mjs`, `olcum.json`): kök · dersler · oynatıcı × EN/TR × 375/1500 = 12, yatay taşma 0; 375'te nav TRAIN sekmesi görünür. Girişsiz tarayıcı: üç ekran dürüst hesap satırını gösterir. **Ölçülemedi:** dolu ekran (ders, P02 teklif, karne) ve bayrak-kapalı satırı — ikisi de oturumlu oyuncu + Train bayraklı sunucu ister. M0 aynı ekran `m0-train-{375,1500}.png`.
- **518-d1 (Fable denetimi DÜZELT 2):** (1) `useLessonPlayer` oturum değişiminde (`subscribeSession`) ve ders değişiminde sefer/anahtar/devam/hata durumunu sıfırlar; her cevap kuşak (`gen`) taşır, eski kuşağın geç cevabı düşer; `useTrainRead` yeni oturumda eski cevabı hemen unutur. (2) Sinyal döngüsü saf `pollOpenSignals(doc, wait, apply)`a ayrıldı; davranış testi `tests/w-train-518-seen.test.ts` S1–S5 (sahte saat + `fetchOpenSignals` mock): gizli → 0 okuma · görünür → 1 · kodsuz 404 → ikinci yok · unmount → okuma ve zamanlayıcı 0 · gizlenince bekleme iptal. Üç mutasyon (dinleyici silme · stop→retry · clearTimeout silme) üçü de KIRMIZI, geri alındı (sha 18c50235) — `karne/web/w-train-518/mutasyon-518-d1.txt`. T2'ye LESSON_NOT_READY · 403 ACCOUNT_LINK_REQUIRED · malformed; T4/T5 Server yoksa `NOT MEASURED` satırı basar. `_ortak-518-yeni-tr.txt` uçtaki 17 satıra göre yenilendi (Onay 154 17/17 ✅).

## 2026-10-27 · Web Blok 509 — dal `sk-509-ors-yasal` (taban `origin/main` 475c963) · ORS adalet aynası + yasal ayna · orkestra local_77fe0be9 · **main'e orkestra alır**

- (1) **ORS:** web `tr/ors.json` 7 `adalet.*` satırı Server origin/sk de3ae23c (Blok 506, onay 152) ile ayrıktı. Ayna aracı `scripts/info-tr-al.ts` de3ae23c'den yeniden koşuldu, yeni TR baytı yok. Getirdikleri: 7 ORS TR satırı + Server Blok 491 (974e9049) EN ⓘ `craft.fee.how.1` · `transparency.stock.how.0` «marketplace» → «Marketplace» (KARAR 78) + `source.json` → de3ae23c. Pin fa9206fc → de3ae23c, 481 deseniyle taşındı: w-ayna-146/180/213 · w-boards-104 · w-crowd-325 · w-kaynak-2 · w-rol-322 · w-tr-klavye-128 · web6-tr. w-kesme-330 K3 7 satırı adıyla sayar. Nöbet zaten vardı ve kırmızıya düşüyordu: `i18n-parite` «server group names … verbatim». Aynı rol taraması: web'de «açığa çıkan / açık atış» başka yerde yok. Forge/info tohum satırları zaten «açıklanan/açıklanır» diyor. `arcade.stocks.how.1` «açılmasını» borsa açılışıdır, ORS değil. Web kodu `adalet.*` anahtarlarını hiç okumuyor (`git grep` 0): 7 satır web'de çizilmez, yalnız ayna.
- (2) **Yasal:** `yasal-ayna --check` farkı tek ifadeydi: Gold maddesinde EN «the player marketplace» → «the Marketplace», TR «oyuncu pazarı» → «Pazar». Kaynak Server 5f9710db (Blok 485, KARAR 78), **onay 127 ✅ 4/0**: onaylı Server baytı, yeni bayt yok. `node scripts/yasal-ayna.mjs` de3ae23c'den yazıldı.
- Kanıt: vitest (SK_SERVER_DIR = Server de3ae23c worktree, SK_SERVER_REF=de3ae23c) 165/166 dosya, 1768 geçti. Tek kırmızı `w-kalib-435` K3-3 (iOS git okuması), yük ~45'te; tek başına 10/10 yeşil. `legal.test` + `i18n-parite` yeşil · `info-tr-al --check` 0 stale · `yasal-ayna --check` eşit · `tsc` 0 · build 0.
- Not: SK_SERVER_DIR/REF verilmeden koşulunca legal.test ana `Server/` klasörünün yerel `sk` ucunu (5453afec, bayat; canlı sunucu yüzünden ff edilmiyor) okur ve kırmızı verir. Bu makine ortamından geliyor, repo içeriğinden değil.
- Kare: ORS adalet kartı (`Fairness.tsx`) yalnız girişli oyuncuya çizilir (Forge.tsx `data &&`). Girişsiz oturumda **ölçülemedi**. `karne/web/w-ors-509/forge-girissiz-{en,tr}-375.png` kartın yokluğunu ve Forge'u gösterir. Değişen 7 satır web'de zaten çizilmiyor.

## 2026-10-27 · Web Blok 501 — dal `sk-501-nav-390` (taban `origin/main` 079ca69) · 390 nav aktif sekme kesik · orkestra local_d280ee8d · **main'e orkestra alır**

- Ölçüm (headless Chrome CDP, `karne/web/w-nav-501/olc.mjs`): 22 rota × EN/TR × 390/1440 × (adres yükleme + sekmeye tık) = 176. **Önce:** 390'da 72 ölçümde kesik > 0 — FORGE'dan itibaren her rota (EN 73…1683 px, TR 73…1757 px; TERMINAL/ARCADE/MANİPÜLASYON/LFK 0); 1440'ta 0 (xl nav kaymıyor). Aynı rol taraması: terminal market şeridi (lg altı yatay) da kesik — sayfa 120 px kaydırılmışken JUP seçilince EN 148 / TR 196 px. Öteki `overflow-x-auto` kaplar (Transparency/TradeHistory/ForgeLog tabloları, üst bar sayaçları) aktif öğe taşımıyor; Arena/Lfa/Inventory sekmeleri kaymıyor (wrap ya da 2 öğe).
- Düzeltme: `src/components/layout/activeInView.ts` `useActiveInView` — ilk boyamada anında, aktif öğe değişince (`aria-current`/`aria-pressed` MutationObserver; router'a bağlı değil) ve dil değişince yumuşak (reduced-motion'da anında) **yalnız şeridin scrollLeft'ini** taşır (`element.scrollIntoView` window'u da kaydırırdı; market şeridi sayfa ortasında). Görünür öğeye dokunmaz, dışarıdakini ortalar, uçlara kenetler. Çocuk genişlerse (font yüklemesi, ~1 sn sonra gelen OFFLINE satırı — TR market 48 px'i buydu) oyuncu şeride dokunana kadar yeniden hizalar. Bağlananlar: AppBar dar nav (xl altı) + MarketList (market düğmesine `aria-pressed`).
- **Sonra:** 176/176 kesik 0 · market 4/4 kesik 0 · scrollY her ölçümde değişmedi (0→0, 120→120) · sayfa yatay taşma 0 · konsol hatası 0. (1440 tıkta 28 «NO TAB»: DAHA FAZLA menüsündeki rotalar görünür nav'da yok; yükleme ölçümü onları kapsar.)
- Kanıt: `tests/w-nav-501.test.ts` 9/9 (önce 2 kırmızı: bağlantı yok) · vitest (SK_SERVER_DIR = Server origin/sk 64fd9cee worktree) 165/166 dosya, 1768 geçti, 1 kırmızı = `legal.test.ts` yasal ayna ≠ Server 64fd9cee — `origin/main` 079ca69'da da aynı kırmızı (temiz ağaçta ölçüldü), bu dilimin değil · `tsc` 0 · `npm run build` 0 · eslint 0 hata. Kareler `karne/web/w-nav-501/{once,sonra}/` (terminal/forge/legend/transparency × EN/TR × 390/1440) + `sonra-market/`, tam ölçüm `once.txt`, `sonra.txt`, `*/olcum.json`.

## 2026-10-27 · Web Blok 493 — dal `web-reforge-493` (taban `origin/main` 2927e61) · KARAR 57 (f) EN çıplak «forge» → Quantum Reforge / reforge · orkestra local_3220ed26 · **onay 146 ✅ (44/44, DÜZELT 0) · main.e ff indi 50fa1f2**

- Ölçüm (2927e61): EN katalog **25** satır + TR **4** (liveForge «forge KEYS'i» ×2, liveGrowth «Forge», ajan help «open forge») + kod içi oyuncu metni **11** (sk-core growth/trial/packs/forge/chat, store, presenter). ⓘ içeriği 0 (yalnız grup kimliği `forge`, kod adı). iOS 725f2379 / RN 4f550b52 bu rolde 0 (yalnız CH 1.3 «IN FORGING» / «FORGING YOUR RECORD», başka rol). Server e4628115 ⓘ zaten «reforge KEYS».
- Yazılan: nav `QUANTUM REFORGE` · «the forge» → «the Quantum Reforge» · «forge KEYS» → «reforge KEYS» · «Your first forge» → «Your first reforge» · ajan komutu/sözlüğü `(?:re)?forge` (forge KALIR). 19 TR taslağının `en`'i yeni İngilizceye taşındı; TR taslakları zaten Reforge. K3 (`w-kesme-330`) 29 satırı adıyla anar. Tam liste `kareler/493/493-yeni.txt`.
- Nöbet `tests/w-reforge-493.test.ts` R1–R5 (10 test); 2927e61'de **7 kırmızı**. Mutasyon `karne/web/w-reforge-493/mutasyon.py` **12/12 HELD** (10 RED + 2 kontrol, temiz ağaç).
- Kanıt: vitest `SK_SERVER_DIR=../Server-reforge-493` **165 süit · 1759 geçti · 10 atlandı · 1 kırmızı** = `legal.test` yasal-ayna (2927e61'de de kırmızı, bu dilimin değil) · `npm run build` 0 · ad taraması 0. Kare EN 1440 + 390 (vote, forge, transparency) `kareler/493/` — headless Chrome; nav 1440'ta tek satır.

## 2026-10-26 · Web Blok 481 — dal `w-zar-481` (taban `origin/main` 41552d9) · Packs roll = «atış» (onay 120 Y-1, KARAR 57 eki) · Server ikizi `sk-server-zar-481` fa9206fc · orkestra local_8eeff0df · Opus 5.5 · High · **main'e orkestra alır; onay 124 ✅**

- 🔴 `8b32823` `tests/w-zar-481.test.ts` 3/3 kırmızı → 🟢 `9f5cd55`: TR `packs:header.blurb` «doğrulanabilir atışlar» · `header.blurbServer` «bir atış» · `recent.empty` «Açılışların atışı ve nonce'uyla burada görünür.»; `paket.json` + `source.json` `info-tr-al` ile Server fa9206fc'den (alt · defterBos · defterBosKapi; ⓘ metni aynı). EN değişmedi.
- **Defter:** 6 yeni TR satırı `tr-onaysiz.json`ta (KARAR 81 c); boş-defter çivileri `BLOK_481_ROWS` / `ledgerBut481()` ile adla ayırır (475 emsali; onay inince kalkar). Ayna sha çivileri fee80f77 → fa9206fc; `w-paket-113` P1 üç sonraki Server satırını `SONRA_481` ile adlandırır; `w-laser-349` FORGE_DICE ve `w-kesme-330` K3 taşınan satırları adlar. Bayt tablosu `../TR-481-BAYTLAR.md`.
- **Kanıt:** vitest tam `SK_SERVER_DIR=../Server-zar-481 SK_SERVER_REF=fa9206fc` **164 dosya · 1750 ✓ · 10 atlandı · 0 ✕** · tsc 0 · eslint 0 hata (250 uyarı, değişmedi) · `npm run build` 0 + crowd-guard 0 hit · mutasyon 4/4 kırmızı (zar geri ×2, defter satırı, başka satıra zar), K0/K1 yeşil · ad taraması 0.
- **Onay 124** (`DENETIM-TR-ONAY-124-SERVER-WEB-481-ZAR-2026-10-26.md`, başka göz): 9/9 ONAY → `d7d376f` kayıt `karne/web/w-zar-481/okuma.json` (6 satır, sevk edilen baytın sha256'sı; `listedOrRead` okur), `tr-onaysiz.json` `{}`, `BLOK_481_ROWS` / `ledgerBut481` kalktı, boş-defter çivileri 41552d9 hâline döndü; Z3 kaydı ve kaldırmayı çiviler. vitest tam `SK_SERVER_DIR=../Server-zar-481 SK_SERVER_REF=6ababae9` **164 dosya · 1750 ✓ · 0 ✕** (yük 163 iken iki git-okuyan test 5 s'de zaman aşımına düştü; yük < 30'da yeniden: yeşil) · tsc 0 · eslint 0 hata · build 0 · crowd-guard 0.
- **Kare** `karne/web/w-zar-481/` (kare.mjs, 393 EN+TR + M0 packs): başlık «…bir atış…» / «a roll…», taşma 0, hata 0. `recent.empty` / `paket:*` kartı oturum + yerel Server ister → **ölçülemedi**.

## 2026-10-26 · Web Blok 477 — dal `w-ayna-477` (taban `origin/main` 6ddf0bb) · Server 476 feragat aynası (onay 121 B12 · B13) · Server sk 6b5e1840 · orkestra local_0aa15dd8 · Opus 5.5 · High · **main'e orkestra alır**

- `src/content/legal/disclaimer.mirror.json` `node scripts/yasal-ayna.mjs ../Server-sk-476n 6b5e1840` ile yeniden üretildi: TR «Gerçek işlem, transfer» (B12) · «gerçek dünya işlem sonucu» (B13). `--check` önce 🔴 «differs» → «equal to Server 6b5e1840». EN değişmedi.
- `tests/fixtures/sk-api/app-disclaimer-tr.json` aynı iki söz (Server cevabı fikstürü).
- **Kabul:** vitest tam `SK_SERVER_DIR=../Server-sk-476n SK_SERVER_REF=6b5e1840` → 163 dosya · 1747 ✓ · 0 ✕ (10 atlanan). Ad taraması 0. Arayüz kodu değişmedi (yalnız yedek metin + fikstür); tarayıcı karesi alınmadı.

## 2026-10-26 · Web Blok 472 — dal `w-arcade-472` (taban `origin/main` 96e18c7) · 467f kuyruğu: deneme adımı «Arcade result» Server'dan + kapalı masa M0 anatomisi + legal.test Server argümanı · orkestra local_0aa15dd8 · Opus 5.5 · High · **main'e orkestra alır**

- (1) legal.test: 🔴 env'li koşu (`SK_SERVER_DIR=../Server-sk-448n SK_SERVER_REF=72e1835b`) 1 kırmızı = ana `../Server` bayat · 🟢 `38caf8f` `mirrorCheckArgs` env'i `yasal-ayna.mjs --check [serverRoot] [rev]` olarak geçirir (REF yalnızsa varsayılan yol açık yazılır); env'siz çağrı bugünkü hâliyle aynı.
- (2) Deneme adımı: 🔴 `6ca148a` `tests/w-arcade-472.test.ts` 4 kırmızı (yerel defter dolu → true idi) · 🟢 `35c0376` `progress.ts arcadeSettled` = `useArcade` entries SETTLED/VOID · followed final · uyanış `arcadeStatus` final; yerel `game.arcade` okunmaz; cevap yok → false; oturum değişince sıfır.
- (3) Masa: 🔴 `1490e77` `tests/w-arcade-masa-472.test.ts` (render, EN+TR) · 🟢 `c80ac95` round cevabı yokken masa M0 satırlarını kapalı çizer: «next round locks in —», «running round · closes in —», ServerLine, ▲/▼ disabled («— if it wins»), $10/$50/$100/$500 disabled, «entry 1 gold · no cancel after entry». Değerler `arcadeView.CLOSED_DESK` = sk-core DEMO.arcade = Server `ARCADE_MIKTARLAR`/`ARCADE_GIRIS_GOLD` (w-arcade-467 C3 artık ikisini de sabitler). 467 S2 nöbeti (`Arcade.tsx`'te DEMO.arcade yok) korundu. Seçim cümlesi («Pick a side…») kapalıyken çizilmez: tuşlar kapalıyken eyleme çağırmaz.
- Yeni TR baytı: **0** (mevcut anahtarlar `{{time}}`/`{{p1}}` = «—»).
- Mutasyon `karne/web/w-arcade-467/mutasyon.py` **45/45 HELD** (12 yeni RED + 1 kontrol; `karne/web/w-arcade-472/mutasyon-472.log`); betik artık `SK_SERVER_DIR`/`SK_SERVER_REF` env'ini geçirir.
- Kareler `karne/web/w-arcade-472/` (kare.mjs, kapali/offline/oturumsuz × EN/TR, ekran + masa kırpması, olcum-472.json: taşma 0, hata 0, tuş+miktar disabled).
- Kanıt: vitest tam `SK_SERVER_DIR=../Server-sk-448n SK_SERVER_REF=72e1835b` **162 süit · 1743 geçti · 10 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata (250 uyarı; +2 aynı türden `['up','down']`) · `npm run build` 0 · crowd-guard ok 0 hit · ad taraması 0.

## 2026-10-24 · Web Blok 467f — dal `w-defter-467` · W-5 onboarding Arcade → `/sk/onboarding/arcade/*` + dilim 5 kareleri · orkestra local_a86fa814 · **main'e orkestra alır**

- Karar 467f-1 (KARAR 16, dayanak `../DEVIR-WEB-467-ARCADE.md` §467f): Server'ın almadığı ziyaretçi (oturum yok · 401 · 409 ACCOUNT_REQUIRED → hesap cümlesi; 404 → kapalı; cevap yok → ÇEVRİMDIŞI) yerel tur görmez; forge `ServerLine` + «Terminali aç». iOS `SKArcadeHatasi.sinifla`/`SKArcadeKapaliKarti` emsali. Yeni bayt 0.
- 🔴 `24f47a2` → 🟢 `df95b5e`: `arcadeFlow.ts` + `ArcadeStage.tsx` yalnız Server turu/girişi/durumu; beat Server durumuyla ilerler; `jump.ts` sunucu atlaması Server biçimi; `makeRound/crowdPools/enterArcade` sahneden kalktı (KARAR 135 b; store/engine dokunulmadı).
- Kareler: 12 EN+TR (Arcade + uyanış × kapalı/ÇEVRİMDIŞI/oturumsuz) + M0 Arcade · `karne/web/w-arcade-467/`. «Açık» kare ölçülemedi (yerel Server + bayrak + test hesabı).
- Bulgu: deneme adımı «Arcade result» (`progress.ts:22` → sk-core `trial.ts:65`) yerel defterden okuyor → gerçek oyuncuda tamamlanmaz (ayrı dilim). Anatomi farkı: M0 ÇEVRİMDIŞI masası tuşları çizer, web çizmez (467d).
- Kanıt: vitest tam **159 süit · 1733 geçti · 5 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · build 0 + crowd-guard ok · mutasyon **32/32 HELD** · ad taraması 0.

## 2026-10-24 · Web Blok 448-W — feragat aynası (onay 103 D-1 + D-2) · dal `w-hukuk-448` (taban `origin/main` f69cd9f) · Server ikizi `sk-server-hukuk-448` 0646111e · orkestra local_a8e036a3 · **main'e orkestra alır; SOR-1 kararı gelene dek iniş YOK**

- `node scripts/yasal-ayna.mjs ../Server-hukuk-448 HEAD` → `src/content/legal/disclaimer.mirror.json` yeniden üretildi (elle yazılmadı): TR firstLaunch OFFLINE → ÇEVRİMDIŞI (KARAR 58 a) · abonelik maddesi EN+TR Android eşi (EN sha12 25fe9116c48d · TR a81a1915e312) · `source` a79230ba → 0646111e. `--check` aynı köke karşı «equal».
- `tests/legal.test.ts` TR beklentisi «…dönene dek ÇEVRİMDIŞI gösterir».
- Kanıt: vitest tam **9 🔴 / 1659 ✓**; taban f69cd9f aynı yükte 3 🔴 (btcfall parity · w-crowd-325 J1 · w-rol-322 R4c). Fark 6'dan 5'i (btcfall «with powers» · kaynak-izi · w-details-125 ×2 · w-kalib-435 K3-3) ayrık koşuda dalda da tabanda da 58/58 ✓ → yük dalgalanması. Dalın kendi kırmızısı 1: `legal` «equals the Server source» `../Server` `sk`yi okur (5453afec, OFFLINE) → Server 448 `sk`ye inince yeşil.
- **Feragat platform seçimi (Server 378fc10e):** Server statik varsayılanı Apple-only abonelik maddesine döndü; `yasal-ayna.mjs ../Server-hukuk-448 HEAD` → mirror Google Play 0, ÇEVRİMDIŞI kalır (`--check` equal). Web bir mağaza platformu değil; Android cümlesi yalnız `platform=android` isteyene gider.

## 2026-10-24 · Web Blok 471 — dal `w-ayna-471` (taban `origin/main` a09c8e9) · Server 466 söz dalgasının web aynası + onay 118 kuyruğu · orkestra local_a86fa814 · Opus 5.5 · High · **main'e orkestra alır**

- **ⓘ aynası** (`a1c3b7e`): `scripts/info-tr-al.ts` Server fee80f77'den → `en/info.json` 5 · `tr/info.json` 22 · `tr/boards.json` 1 · `source.json`. 466 (onay 116: bedel · LSA: · rank→tier / rütbe→kademe · yuva düğmeleri) + KUYRUK'taki 3 bayat dosya (438-S Royale maçı / vuruş, onay 113+106) kapandı. `info:check` (`SK_SERVER_REF=fee80f77`) **0 bayat**. 28/28 değişen baytın sha256[:12]'si onay 116/113 tablolarında.
- **KAYIP_BEYANI aynı rol** (`9899a01`): `forge:recipe.failNote` TR «…maliyetler harcanır.» → «…bedeller harcanır.» = Server 466 `engel.rules.ts` (onay 116 #6, `9e60021b6d83`).
- **Onay 118 kuyruğu** (`7091471`): TR «zar»→«atış» `lfk:toast.plusOkBody` · `toast.plusFailBody` · `m4:items.log.plusOk` · `items.log.plusFail`; EN «forge»→«Quantum Reforge» `lfk:detail.dice` · `m4:items.log.title` — iOS c75b3d3d `SKLfk.strings` ikiziyle bayt eş (yer tutucu eşlenerek; iOS sha'ları onay 118 #3 #4 #11 #12 #17 #25). **Yazılmadı (iOS ikizi yok):** `m4:code.FORGE_NOT_OPEN` · `mf.dropsPending` (EN çıplak forge) · `m4:items.log.checked` («Açılan zarlar», EN "Revealed rolls" = atış rolü, ölçüldü). Aynı rol, ikizsiz: `packs:recent.meta` / `recent.meta.soldBack` «zar {{roll}}».
- **Nöbet/test:** ayna çivileri 5453afec → fee80f77 (10 süit) · `w-soz-436` 466 baytlarına + «maliyet» yasağı (KARAR 133 a) · `w-kesme-330` / `w-rol-322` / `w-laser-349` 471 yeniden yazımlarını adıyla taşır (Z2: dört + satırı zar listesinden atış listesine) · `tools/ek391` Y4 zincir (Server 466 emsali; çapa +10 soz-466, onaylı defter) mutasyon **27/27** · yeni `tests/w-ayna-471.test.ts` (okuma `karne/web/w-ayna-471/okuma.json` 30 satır, `helpers/tr-onay` record471) mutasyon 3/3 öldü.
- **Kanıt:** vitest tam **158 süit · 1708 geçti · 5 atlandı · 0 kırmızı** (`SK_SERVER_DIR=../Server-soz-466` · `SK_SERVER_REF=fee80f77`; ana `../Server` HEAD 5453afec'te `i18n-parite` boards notu kendi diliyle kırmızı kalır — Server checkout ileri sarılmadı) · tsc 0 · eslint 0 hata (248 uyarı) · `npm run build` 0 + crowd-guard ok · ad taraması 0. Kare: koşulmadı (yalnız metin baytı).
- **Açık bulgu:** onay 116 «web override tuşu korur» dedi; `web-overrides.json`'da `lfa.powers` yok → web ⓘ artık «Yuva düğmeleri.» diyor, web'de 1/2/3 tuşları çalışıyor (`lfk:reflex.idle.body`). Override = yeni bayt → onaya. `ek391_taban.txt`'de 22 bayat taban satırı notu (kırmızı değil).
- **Dokunulmadı:** 467e'nin dosyaları (`Arcade.tsx`, `arcadeView.ts`, `info/live/terminal.ts`).
- **origin/main 9a5ae1f (467e) birleşti** (yalnız DURUM çakıştı, iki taraf korundu): vitest tam **159 süit · 1724 geçti · 5 atlandı · 0 kırmızı** · `info:check` 0 bayat · tsc 0 · eslint 0 hata · build 0 + crowd-guard ok · ek_391 ✅ çapa 70/70.
## 2026-10-24 · Web Blok 467e — dal `w-defter-467` · W-5 dilim 4 (Arcade ⓘ + VOID + kesim kararı + onboarding ölçümü) · orkestra local_a86fa814 · **main'e orkestra alır**

- ⓘ: 🔴 `ffc799b` → 🟢 `bb0db72` `content/info/live/terminal.ts` Arcade sayfaları (`page/board/round/running/pool/history`) yalnız `useArcade` (Server board `me`, girişlerim, izlenen giriş durumu, sonuç satırı); cevap yok/kapalı/oturumsuz/ÇEVRİMDIŞI → ServerLine satırları; `game.arcade` 0. Rol bulgusu: onboarding ArcadeStage aynı ⓘ'leri açıyordu → 🔴 `489c773` → 🟢 `9b2c738` sahne kendi turunu `Info live` ile söyler (`onboarding/arcadeStageInfo.ts`). Nöbet `tests/w-arcade-info-467.test.ts` I1–I6.
- VOID: 🟢 `34993d2` `settledEffect` VOID → `arcade:void.metin` (Server arcade grubu satırı = iOS SK masası `sk.arcade.void.metin` baytları, EN+TR yayında; yeni bayt 0).
- Karar (KARAR 16, dayanak DEVIR §467e): `board.footer` kalır (Server kesimi Arcade kulvarını board'la aynı ölçüyle H2O+gold öder) · `cutoff.ts:226` değişmez (tohumlu sıra üründe `__SK_SIM_CROWD__` kapısıyla boş).
- Onboarding ↔ `/sk/onboarding/arcade/*`: sözleşme `/sk/arcade` ile aynı handler (uyumlu); sahne yerel — bağlanmadı (ayrı dilim, ziyaretçi 401/409 kararı gerek).
- Kanıt: vitest tam **158 süit · 1720 geçti · 5 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · build 0 + crowd-guard ok · mutasyon **24/24 HELD** · ad taraması 0. Kareler (dilim 5): koşulmadı. Devir: `../DEVIR-WEB-467-ARCADE.md` §467e.

## 2026-10-24 · Web Blok 467d — dal `w-defter-467` · W-5 dilim 3 (`Arcade.tsx` → Server) + ROUND_LOCKED satırı · orkestra local_a8e036a3 · **main'e orkestra alır**

- ROUND_LOCKED: 🔴 `70c35d9` → 🟢 `f5aab76` `arcadeScreen:toast.roundLocked` (onay 115; EN e1875eba6358 · TR 2152ef3175b2; tr-pending'de yok) · `4612d65` w-kesme-330 K3 adlandırır.
- Dilim 3: 🔴 `ea3ad80` `tests/w-arcade-screen-467.test.ts` V/M/S → 🟢 `5220644` `screens/arcadeView.ts` + `Arcade.tsx`: kart/masa/geçmiş/tablo yalnız `/sk/arcade`; giriş görülen turun `roundId`'si; kapalı havuz kartı kalır («kapalı»), cevap yok → ÇEVRİMDIŞI; tohumlu kalabalık, uydurma tablo, üretilmiş akış ve yerel ödül sütunu yok (karar 467d). ×N = Server formülü (M1, bayt-eş).
- Kanıt: vitest tam **157 süit · 1704 geçti · 5 atlandı · 0 kırmızı** (`SK_SERVER_DIR=../Server`, yük 5 dk 38.9) · tsc 0 · eslint 0 hata (248 uyarı) · `npm run build` 0 + crowd-guard ok · mutasyon `karne/web/w-arcade-467/mutasyon.py` **14/14 HELD** · ad taraması 0.
- Kalan: dilim 4 (⓵ Arcade ⓘ canlı sayfaları hâlâ yerel defter — aynı rol; yerel giriş/uzlaşma/kesim/onboarding) · dilim 5 kareler + deneyim kabulü (koşulmadı). Devir: `../DEVIR-WEB-467-ARCADE.md` §467d.
## 2026-10-24 · Web Blok 467c — dal `w-defter-467` · W-5 dilim 2 (`store/sunucu/arcade.ts`) · orkestra local_1038696d

- 🔴 `f355295` → 🟢 `b94d510`: `useArcade` + 6 poll hook + `enterArcade` (tek POST, yerelde ekleme yok) + `refusalLine` (yeni bayt yok; ROUND_LOCKED → `account:server.refused`, RN ikizi `uyanis.arcade.hata.kilit` onaysız aday) + `serverPool` (listede olmayan web havuzu → 'closed'). Nöbet `tests/w-arcade-store-467.test.ts` 9/9 · tsc 0 · mutasyon 8/8 HELD. Tam süit/build/kare koşulmadı (yük 68). Devir: `../DEVIR-WEB-467-ARCADE.md` §467c → dilim 3.
## 2026-10-24 · Web Blok 467b — dal `w-defter-467` (taban `origin/main` f69cd9f) · W-5 Arcade → Server `/sk/arcade` · dilim 1/5 · orkestra local_1038696d · **main'e orkestra alır**

- Karar: DERSLER KARAR 135 (b) «Web'de tek defter Server'dır» + Legacy Systems Transfer [00:03:13–00:03:38] (önce Server yolu yeşil, yerel yol sonra kalkar) · KARAR 93 (b) ÇEVRİMDIŞI.
- 🔴 `f52e24c` `tests/w-arcade-467.test.ts`: A 7 uç (token, sorgu, 201, 409 kodu, 404 closed, ağ yok offline, oturumsuz 0 istek) · B parser sözleşmesi (eksik/yanlış alan → null) · C Server kaynağı `b8b76c6f` (`origin/sk` atası): 7 route + mount `skModulKapisi(SK_ARCADE_BAYRAGI)` + DTO alanları + ret kodları + taraf/miktar kuralı. Kırmızı: modül yok.
- 🟢 `89bb62b` `src/api/arcade.ts`: 7 çağrı + parser (`ilerleme.ts` deseni). `SK_SERVER_DIR=../Server` → 9/9 · tsc 0 · eslint 0.
- Kalan: dilim 2 `store/sunucu/arcade.ts` · 3 `Arcade.tsx` Server'a · 4 yerel yol · 5 kareler — `../DEVIR-WEB-467-ARCADE.md` §467b.

## 2026-10-24 · Web Blok 464 — dal `w-akis-464` (taban `origin/main` b9669b8) · W-2 akış paneli gerçek uçtan (KARAR 135 a) · orkestra local_4dec1af2 · **main'e orkestra alır**

- `PerpsFlowPanel` artık Server `GET /sk/flow`'dan besleniyor (`store/perpsFlow.ts` `startFlowWatch` · `useServerFlow` · `flowView` · `flowBadge`): 10 sn yoklama + WS `sk` konusu, `sk:update` `tur: 'sk:flow'` gelince hemen yeniden okur; büyük likidasyon karesinde satır sarsılır, Fun'da clang çalar (dünya sohbet satırı Server'ın). 404 → «kapalı» (`account:server.closed`), cevap yok → OFFLINE rozet + satır, oturum yok → hesap satırı. Satır anonim, boyut **bant** (kesin tutar ve sahip adresi yok). Başlık M0 `sig-flow` ile aynı: `terminal:akis.baslik` «PERPS · LIVE FLOW»; kullanılmayan 4 `akis.*` anahtarı artık kullanılıyor. «Jupiter Perps» yorumu ve sabit OFFLINE rozeti düştü. Info canlı sayfası (`perps.flow`) da Server deposunu okur.
- Yerel üretilmiş defter (`usePerpsFlow`/`usePerpsFeed`/`forceWhaleLiquidation`) silinmedi (eksiltme yasağı): yalnız sunucu paneli için; hiçbir ekran başlatmıyor, panel çizmiyor.
- `/sk/flow/totals` ve `/sk/flow/liquidations` bağlanmadı: ikisi de yeni başlık baytı ister (açık büyük pozisyon sayısı · 24 saat likidasyon listesi) → orkestraya öneri.
- 🔴 `197189d` `tests/w-akis-464.test.ts` A1–A4 (11 kırmızı) + `price-feed` panel nöbeti (sabit rozet yerine `flowBadge(answer)`). 🟢 `2b2f2f8` kod. Mutasyon `karne/web/w-akis-464/mutasyon.py` **13/13 HELD** (11 RED + 2 kontrol; F-B «uç yerel beslemeye döner» kırmızı).
- Kanıt: vitest tam koşu **152 süit · 1651 geçti · 8 atlandı · 0 kırmızı** · tsc 0 · eslint 0 hata · başsız Chrome 1440×900 EN+TR × açık/kapalı/OFFLINE: `karne/web/w-akis-464/panel-*.png` + `terminal-*.png`, `olcum.json` (konsol hatası 0, taşma 0, tek çağrı `/sk/flow`). «açık» karesinin gövdesi Server sözleşme biçiminde test fikstürü (CDP Fetch), canlı akış değil. Bant iki satıra kırılıyordu → satır ölçüleri sıkıştırıldı, tek satır.
- Yeni bayt (yazılmadı, onaya): `info:perps.flow.connects.here` bugün «OFFLINE: the game server does not carry the Perps flow yet…» diyor, panel artık canlı → bayat. Öneri EN `972c9c42525d` 108 B «Live from the game server's flow. Closed while the server keeps it off; OFFLINE when there is no connection.» · TR `b4e0a0494d11` 105 B «Oyun sunucusunun akışından canlı. Sunucu kapalı tuttuğunda kapalı; bağlantı yoksa ÇEVRİMDIŞI.»
- **Onay 112 sonrası** (`DENETIM-TR-ONAY-112-WEB-464-AKIS-2026-10-24.md`, 52 ONAY · 0 DÜZELT · 1 SOR; orkestra local_1038696d): `05583f2` `info:perps.flow.connects.here` EN `972c9c42525d` · TR `b4e0a0494d11` yazıldı (override `durum: onayli`; `info:check` `SK_SERVER_REF=5453afec` 0 bayat — `origin/sk` c3a8201f'te 3 bayat bu dilimin değil: `tr/info.json`, `source.json`, `tr/boards.json`). SOR-1: 🔴 `40befa1` A5 · 🟢 `3eea89b` info canlı sayfası ÇEVRİMDIŞI'yı yalnız cevap yokken söyler; ilk cevap öncesi `terminal:akis.bekliyor`, kapalı `account:server.closed`, oturum yok `account:server.accountRequired`, ret `account:server.refused` (ServerLine'ın onaylı anahtarları, yeni bayt 0). Mutasyona F-L eklendi. `origin/main` ad89c3d (457) birleştirildi.
- Yan bulgular (bu dilimde değil): TR başlık «PERPS · CANLI AKIŞ» dar sütunda iki satıra kırılıyor · satırda LONG/SHORT sözü yok (yalnız ↑/↓) · `terminalScreen:flow.offline` bayat ama artık çizilmiyor · `/sk/flow/totals` + `/liquidations` ve `liveAgent:flow.opens` anlamı ayrı dilim.

## 2026-10-24 · Web Blok 457 — dal `w-profil-imza` (taban `origin/main` b9669b8) · K4-23 Profile imzası sunucuya (`ISTEMCI-SOZLESME-BORCU-PLAN-2026-10-24.md` §C D1-d) · orkestra local_06b7d1f1 · **main'e orkestra alır**

- **Önce:** Profile PnL kartı tarayıcının kendi HMAC'ını (`sessionSecret`/`verifyTrade`, tarayıcının türettiği sır) doğruluyor ve «signed · session key …» yazıyordu — `core/imza.ts` kuralına aykırı (tarayıcı kaydı imzalı gösterilmez).
- **Şimdi:** yeni `src/store/sunucu/profil.ts`: `TERMINAL_SOURCE === 'server'` iken kayıt GET /sk/terminal/trades, `next` izlenerek bütün sayfalar (50'şer; herhangi bir sayfa düşerse kayıt bütünüyle düşer, parça gösterilmez; dönen imleç döngüyü keser). "İmzaları doğrula" = her sunucu kartı Ed25519 ile (`verifyServerRecord`, Terminal kaydıyla aynı verdict deposu); "Bir sayıyı değiştir" = en iyi sunucu kartının net PnL'i +1 $, sunucu anahtarıyla (`signingKeyFor`, artık export) → `invalid`. Kart satırı: en yeni imzalı kartın sunucu anahtarı · hiçbiri imzalı değilse `terminalScreen:history.unsigned` · yerel kaynakta `terminalScreen:history.local` («bu tarayıcı · imzasız»), iki düğme görünür kalır, yerelde kapalı (eksiltme yok). Yanıt yoksa `server.asking`, ret/OFFLINE `serverRefusal` satırı. İstatistik/eğri/liste aynı `ProfileTrade` satırlarından.
- **Metin:** EN `account:card.signed` "signed · session key {{key}}" → "signed · server key {{key}}" (TR zaten `tr-pending`; TR katalog baytı **değişmedi**). TR taslak `karne/web/tr-taslak/account.json card.signed` tr «imzalı · sunucu anahtarı {{key}}» — onaysız, onay okumasına. `w-kesme-330` K3 adlı yeniden yazım +1; `theme-lint` Profile satırı 240 → 249.
- 🔴 `bf30210` `tests/w-profil-imza-457.test.ts` (10 test; eski Profile ile 2 kırmızı: HMAC sözcükleri + sunucu kaydı yok). Karşı örnek: HMAC'lı tarayıcı kaydı, "her şeye evet" diyen doğrulayıcıyla bile 0/1 valid.
- Kanıt: vitest 1. tam koşu **1649 geçti · 2 kırmızı** (w-kesme-330 K3 + w-tr-taslak D4 = bu dilimin EN değişikliği → düzeltildi); 2. tam koşu **1649 geçti · 8 atlandı · 2 kırmızı** = `w-kalib-435 K3-3` + `w-rol-322 R4c` 5 sn zaman aşımı (yük 1 dk 500+), tek başına 28/28 yeşil. Hedefli 7 dosya 100/100 · tsc 0 · `npm run build` 0, crowd-guard 0 · ad taraması 0. Kare: ölçülemedi (oturum açık hesap ve VITE_SK_TERMINAL=server gerekir; bayrak kapalı doğar).
## 2026-10-24 · Web Blok 467 — dal `w-defter-467` (taban `origin/main` 8537eae) · W-3 (KARAR 135 b) · W-5 DEVIR · orkestra local_1038696d · **main'e orkestra alır**

- **W-3:** `store.ts markStreak` artık yalnız günü sayar; yerel `balances.gold` + 7/30/100 kozmetik/rozet + `streakPing` basmaz (ödül yalnız POST /sk/streak/claim, `store/sunucu/ilerleme.ts claimStreakGold`). 8 çağıran ölçüldü (Arcade.tsx:228 · ArcadeStage:111 · jump.ts:164 · OrderPanel:130 · store 1458/1745/1915/2007): imza aynı, hiçbiri dönen gold'u okumuyor. Aynı rol taraması: üst bar Streak çipi (`AppBar`) ve deneme sonu kartı (`TrialEndCinematic`) yerel sayaçtan GET /sk/streak `currentStreak`'e geçti (ⓘ `bar.streak` zaten Server'ı okuyordu → iki kaynak kapandı); Server yanıtı yoksa çip/gün satırı çizilmez. Yeni bayt 0.
- 🔴 `fc88c8d` `tests/w-defter-467.test.ts` D1–D6 (4 kırmızı) · 🟢 `eb1a671` (+ `theme-lint` izinli sızıntı satırı 205→208, yalnız satır kayması) · `test` D3 sıkılaştı.
- Mutasyon `karne/web/w-defter-467/mutasyon.py` **8/8 HELD** (6 RED + 2 kontrol; ilk koşuda G-D kaçtı → D3 ikinci günü de dener).
- Kanıt: vitest `SK_SERVER_DIR=../Server` **154 süit · 1670 geçti · 5 atlandı · 1 kırmızı** (theme-lint satır kayması; düzeltildi, iki süit tekrar 12/12) · tsc 0 · eslint 0 · `npm run build` 0 · ad taraması 0. Kare: **ölçülemedi** (çip yalnız oturumlu Server yanıtıyla görünür; bu oturumda Server/oturum kurulmadı).
- **W-5 yazılmadı:** bağlam sınırı; ölçüm + dilim planı `../DEVIR-WEB-467-ARCADE.md` (Arcade tümüyle yerel: tohumlu kalabalık `crowdPools`, uydurma `arcadeBoard`, web'de `/sk/arcade` 7 uca 0 çağrı).

## 2026-10-26 · Web Blok 475 — dal `w-zar-475` (taban `origin/main` 903bcdf) · onay 118 §B/§E ikizsiz satırlar (KARAR 57 f · dice → zar, roll → atış) · orkestra local_0aa15dd8 · **main'e orkestra alır; TR 4 satır onay 120'yi bekler**

- EN: `m4:code.FORGE_NOT_OPEN` «…verifiable dice of the forge» → «this needs Quantum Reforge's verifiable dice» (onay 118 #17 iyelik emsali) · `m4:mf.dropsPending` «…when the forge opens» → «…when the Quantum Reforge opens» (KARAR 57 f yer adı «the Quantum Reforge»). m4 EN çıplak forge 0.
- TR (roll = sayı/olay → atış; zar yalnız nesne): `m4:items.log.checked` «Açılan zarlar…» → «Açıklanan atışlar…» (EN "Revealed rolls"; `forge:fairness.recompute` «Açıklanan atışları» ile aynı söz) · `packs:recent.meta(.soldBack)` «zar {{roll}}» → «atış {{roll}}» · `liveForge:dice.untilReveal` «…kalan zar» → «…kalan atış» (EN "Rolls until…"; rol taramasında bulundu, ikizsiz). Dört satır `tr-onaysiz.json`'da (`BLOK_475_ROWS`); boş defter kilitleri adıyla dışarıda sayar. Zar kalanlar: `m4:code.FORGE_NOT_OPEN`, `lfk:detail.dice`, `forge:fairness.title`, `livePlay:diceNonce`.
- Dokunulmadı (ikizli → kaynağında): `paket:alt/defterBos/defterBosKapi` (Server + iOS `sk.paket.*` + RN aynası), `packs:header.blurb(Server)` / `recent.empty` (paket ikiz cümle ailesi), `ors:*` (Server aynası), `info.json`. EN çıplak forge web'de m4 dışında 25 satır daha (agent, appbar, community «forge KEYS», legend, fx, liveAccount, liveForge, liveGrowth, terminalScreen, transparency, account) — çoğu Server/iOS ikizli; ayrı süpürme, orkestraya liste.
- 🔴 `41a781c` `tests/w-zar-475.test.ts` Z1–Z4 4/4 kırmızı · 🟢 `45e896a` + `e6e3a56`.
- Kanıt: vitest `SK_SERVER_DIR=../Server-sk-448n SK_SERVER_REF=72e1835b` **163 süit · 1747 geçti · 10 atlandı · 0 kırmızı** · eslint 0 hata · `npm run build` (tsc + vite + crowd-guard 0 isabet) 0 · ad taraması 0.
- **Onay 120 kapandı** (`DENETIM-TR-ONAY-120-WEB-475-ZAR-2026-10-26.md`, bağımsız okur): **6 ONAY · 0 DÜZELT**. `d963f42` kayıt `karne/web/w-zar-475/okuma.json` (6 satır, sevk edilen baytın sha256'sı; `listedOrRead` okur) · `tr-onaysiz.json` `{}` · `BLOK_475_ROWS` / `ledgerBut475` kaldırıldı, boş defter kilitleri 903bcdf hâline döndü · Z4 kaydı ve kaldırmayı kilitler. Kanıt: vitest aynı env **163 süit · 1747 geçti · 10 atlandı · 0 kırmızı** · `npm run build` (tsc + vite + crowd-guard 0 isabet) 0 · ad taraması 0. Kalan iki madde (packs zar→atış dört depo; KARAR 57 f «forge KEYS») orkestra kuyruğunda ayrı dilim.
- Kare: **ölçülemedi** — beş yüzey (Packs son açılışlar, ServerLfk kayıt/kapalı reforge, MergeFall PENDING_M2, liveForge ⓘ) sunucu durumuna bağlı; sahte veri yok, yerel Server + oturumlu hesap bu dilimde açılmadı.

## 2026-10-24 · Web Blok 452 — dal `w-en-marka-452` (taban `origin/main` d4f87a8) · KARAR 22 / 90 marka adları + pilin mod adı + KARAR 97 yaş paritesi · orkestra local_187f4a64 · **main'e orkestra alır**

- (a) **Marka:** Metaplex üç mint toast'unda (fx `transform.minted`, inventory `toast.cosmeticMinted`, lfk `toast.minted`) → «Core NFT» (kardeşi `toast.scrollMinted` zaten öyle); Metaplex marka desenine girdi. Jupiter: `info:arcade.page.tradeoffs.2` + `launch.page.tradeoffs.1` lisans cümlesi (KARAR 22 c feragat · KARAR 90 «lisans satırları kararın dışında») → `legal` istisnası kalır. `terminalScreen:token.verified` "Jupiter verified" `dataSource` istisnasıydı, ama kart hiçbir kaynak okumuyor (`TokenCard.tokenFacts` → null, OFFLINE); KARAR 90 istisnayı yalnız okunan kaynağa verir → "Swap-router verified" (Server vote ⓘ rol adı), istisna silindi.
- (b) **Pil:** EN 7 satır "Play/Craft battery" → "Fun/Ranked battery" (agent `count.playBattery(ies)`, liveAccount `gold.playBattery · gold.craftBattery · sol.craftFee`, liveTerminal `battery.play · battery.craft`). TR (Fun/Ranked bataryası) ve Server `ajan.json` zaten öyle; iOS/RN'de pil sözü yok (0 satır, ölçüldü). TR baytı değişmedi.
- (c) **Yaş:** 🔴 `924a644` `tests/w-yas-parite-452.test.ts` Y1 sınır tablosu · Y2 NaN/±∞ → 0 · Y3 gün yok · Y4 = iOS 9fb04b7c guard `SINIR` · Y5 = RN 87ffedd8 `SINIR`. Kırmızı: Y2 (`fmtAgoT(NaN)` = «NaNh NaNm», ∞ = «Infinityh NaNm»). 🟢 `58b5c36` `ago.ts` sonlu olmayan girdi 0.
- TR taslak (onaysız, gönderilmez): `karne/web/tr-taslak/terminalScreen.json token.verified` tr «Swap yönlendiricisinde doğrulandı» — onay okumasına; `inventory toast.cosmeticMinted` taslağının `en`i yeni İngilizceye taşındı (tr «Zincirde basıldı» aynı).
- Mutasyon `karne/web/w-marka-452/mutasyon.py` **14/14 HELD** (12 RED + 2 kontrol).
- Kanıt: vitest **151 süit · 1640 geçti · 8 atlandı · 1 kırmızı** = `i18n-parite` «tr/ors differs from the server» (`durum.kapali`: Server sk bf4a04bb Blok 426 «reforge işlemi», web aynası yok); main d4f87a8'de de aynı kırmızı (w-soz-436 ağacında ölçüldü) — bu dilimin değil. `npm run build` 0 · ad taraması 0. Kare: uygulanmaz (metin baytı; yerleşim değişmedi).
## 2026-10-24 · Web Blok 449-W — dal `w-soz-449` (taban `w-trial-440` a486fb1; `origin/main` d4f87a8'den ilerlemedi) · Server 426 TR aynası (KARAR 123 S2, onay 94-S) · orkestra local_e4b8f147 · **main'e orkestra alır, 440-W'den SONRA (ff)**

- Tam liste: Server grup katalogları (19 grup, EN+TR) web ↔ 5453afec tek fark `tr/ors:durum.kapali`; ⓘ aynası ebdff89a'daydı ve Server 426 (bf4a04bb) ondan sonra → 21 TR ⓘ satırı daha. Toplam **22 satır**, hepsi Server'ın onaylı baytı (`scripts/info-tr-al.ts` yalnız `onayli` TR'yi yazar; pending 0). Server 426'nın 23. alanı `arena.page.connects.here`: web'in kendi onaylı override'ı kazanır, değişmedi.
- 🔴 `35d972e` 9 ayna nöbetinin sabiti ebdff89a → 5453afec: 10 süitte 14 kırmızı.
- 🟢 `db58c1b` betik 5453afec'te: `source.json` + `tr/info.json` 21 satır + `tr/ors.json` 1 satır; `w-rol-322` R4 adlı yeniden yazımlara 3 anahtar (44'ün içinden: bar.standard.connects.here, landing.keyboard.connects.here, transparency.stock.how.0); `w-soz-436` H2-2 «ayna 436'nın kendisi» yerine «ayna 436'yı kapsar». `1ef0526` `w-kesme-330` K3 `tr/ors.json durum.kapali`'yı adlandırır (info satırları 376'nın hesaplanan listesinde).
- Yazılmadı (Server'da karşılığı yok, web'in kendi baytı; aynı KARAR 123 S2 ailesi): `appbar:guide.step.forge.title` «İlk reforge'un» · `strike:board.empty.why` «strike'larıyla» · `strike:result.noField` «strike'ları» · `arena:header.lead` «battle royale'de» · `arena:royale.banner.winner` «Royale'i» · `arena:royale.yourStartsIn` «royale'in» · `arena:royale.outClosed`/`toast.out` «Royale'den» · `arena:royale.toast.won` «Battle royale'i» · `arena:royale.error.noPlayers` «royale'de» · override `arena.page`/`arena.royale` connects.here «royale başlamaz». Orkestraya liste olarak gitti.
- Mutasyon `karne/web/w-soz-449/mutasyon.py` **6/6 HELD** (5 RED + 1 kontrol; her biri varsayılan ve 5453afec'te).
- Kanıt: vitest `SK_SERVER_DIR=../Server` varsayılan ve `SK_SERVER_REF=5453afec`: ikisinde de **149 süit · 1607 geçti · 5 atlandı · 0 kırmızı** · `npm run build` 0 · ad taraması 0. (İlk koşuda `w-kalib-435` K3-3 yük 50'de 5 sn zaman aşımı verdi; tek başına ve ikinci tam koşuda yeşil.)

## 2026-10-24 · Web Blok 440-W — dal `w-trial-440` (taban `origin/main` d4f87a8) · test altyapısı, ürün kodu yok · orkestra local_3b2e4438 · **main'e orkestra alır, önkoşul yok**

- Kök neden (436-W yan bulgusu düzeltildi): K4'ün kırmızısı REF'ten değil, testin regex'inden. Server 5453afec'te de **4** tekrar ret kodu var (UNKNOWN_TIER · TRIAL_NOT_STARTED · TRIAL_BUSY · REPLAY_USED). KARAR 91 commit'i f93d06c5 `REPLAY_USED` mesajını çift tırnağa aldı («Today's replay is used»); `'[^']*'` kalıbı o satırı göremedi → 3 sayıldı.
- 🔴 d4f87a8 üstünde: varsayılan 18/18 · `SK_SERVER_DIR=../Server SK_SERVER_REF=5453afec` → K4 «expected 3 to be greater than or equal to 4».
- 🟢 `a3a5297` K4 mesajı her tırnakta okur (`'…'` · `"…"` · `` `…` ``) ve servisteki her `new HttpError(` bir kod vermek zorunda (sessiz düşme kırmızı); taban ≥ 4 kaldı. Pin 02904ccb · 5453afec · origin/sk üçünde 18/18.
- Seçim gerekçesi: ayrı env adı (sabit pin) testi hep 02904ccb'ye kilitler, Server bir kodu gerçekten düşürse ya da web satırı eksilse görmezdi. Kodları ölçülen Server'dan sayıp her birinin EN/TR satırını istemek gerçek sözleşmeyi ölçer; global REF'i okumak burada doğru davranış.
- Tarama (`git grep "SK_SERVER_REF ??"`): kendi sabitini global REF'ten alan iki nöbet daha var — `w-beat-247` (02904ccb) ve `w-strike-sunucu` (9a2ed6a2). İkisi 5453afec'te yeşil; kırılgan tırnak kalıbı (`'[^']*'`) başka testte yok. Öteki 12 nöbetin varsayılanı `origin/sk` (ayna nöbeti, `serverNote` ile); 9 test REF'i kendisi verir (kendi pini).
- Mutasyon `karne/web/w-trial-440/mutasyon.py` **6/6 HELD** (5 RED + 1 kontrol; her biri pin ve 5453afec'te koşar; M1 eski kalıp yalnız 5453afec'te kırmızı = bulgunun kendisi).
- Kanıt: vitest `SK_SERVER_DIR=../Server` varsayılan ve `SK_SERVER_REF=5453afec`: ikisinde de **149 süit · 1606 geçti · 5 atlandı · 1 kırmızı** = `i18n-parite` «tr/ors differs from the server» `durum.kapali` (web «reforge'u» · Server bf4a04bb Blok 426 «reforge işlemi»). Bu dilimin değil: test REF'i değil Server çalışma ağacını okur; Server 426'nın TR aynası web'e inmemiş. `npm run build` 0 · ad taraması 0.

## 2026-10-23 · Web Blok 436-W — dal `w-soz-436` (taban `origin/main` b6f254c) · DERSLER KARAR 131 aynası · orkestra local_3b2e4438 · **main'e orkestra alır, Server 436 ile aynı dalgada**

- Server 436 (`origin/sk-server-soz-436` 1fc47b3d → defter commit'i ebdff89a, bayt aynı; onay 100: 7 ONAY) dört oyuncu cümlesini iki fiile ayırdı: malzeme tüketilir / used up, bedel harcanır / spent. Web baytları kopyaladı, yeniden yazmadı.
- 🔴 `08e9339` `tests/w-soz-436.test.ts` H1 `recipe.failNote` = Server `KAYIP_BEYANI` (sha 0dba066155dd / 6b5fe845b145) · H2 üç ⓘ satırı = Server katalogu 1fc47b3d (sha f764512977f6 · 8ab15f1f1dae / 3175fd5e3062 · f82e9df3bf02) · H3 iki rol iki fiil, consumed/tükenir/bedeller yok · H4 TR Server ikizi okumasıyla ONAY — 7/7 kırmızı.
- 🟢 `16dbfdc` `forge.json` failNote EN/TR elle kopya («bedeller» → «maliyetler») · ⓘ satırları `scripts/info-tr-al.ts` ile üretildi; `96e1da3` iniş ucu ebdff89a'ya taşındı (`source.json` 3db04970 → ebdff89a; yalnız 3 satır EN+TR, pending 0) · `karne/web/w-soz-436/okuma.json` (onay 100 Server ikizi, Blok 401 kalıbı; defter 0) · ayna sabitleri ebdff89a'ya taşındı (146 · 180 · 213 · 104 · 325 · kaynak-2 · 322 · 128 · web6; ⊇ zinciri uzadı) · `w-kesme-330` failNote'u adıyla sayar · `ekonomi-contract` KARAR 131 EN baytını `SOZ_436_SHA` ucunda okur.
- Mutasyon `karne/web/w-soz-436/mutasyon.py` **11/11 HELD** (9 RED + 2 kontrol).
- Kanıt: vitest `SK_SERVER_DIR=../Server-soz-436` **149 süit · 1605 geçti · 5 atlandı · 2 kırmızı** = `w-ayna-166`/`w-ayna-180` A1 «Server origin/sk (1f720110) ebdff89a'yı tutmuyor»: tasarım gereği iniş kırmızısı, Server 436 `origin/sk`'ye inince kapanır. `SK_SERVER_REF=ebdff89a` ile bu ikisi yeşil (14/14); global REF verilen koşuda tek kırmızı `w-trial-221` K4, main b6f254c'de de var (ayrıntı aşağıda; bu dilimin değil) · `npm run build` 0 · sk-core tsc 0 · ad taraması 0. Kare: uygulanmaz (metin baytı; ekran yerleşimi değişmedi).
- Yan bulgu: `w-trial-221` kendi sabitini (02904ccb) `SK_SERVER_REF`'ten alıyor. Ortak değişken yeni bir Server'a ayarlanınca K4 «deneme yeniden başlatma ret kodu ≥ 4» kırmızı oluyor (Server'da 3 kod). Ayrı dilim.

## 2026-10-23 · Web Blok 435-W — dal `w-kalib-435` (taban `origin/main` c8b4646) · DERSLER KARAR 115 + 128 · orkestra local_3b2e4438 · **main'e orkestra alır**

- Server 421 (sk 33ee0e40) yeni para satırı `SEFER_KALIBRASYON` yazıyor (kalibrasyon bedeli, `deltaP1x`); iz türü değil → `/sk/wallet` etkinliğinde görünür, web «Game activity» okuyordu.
- 🔴 `5852448` `tests/w-kalib-435.test.ts` K1 satır EN/TR · K2 bir kez adlı, fallback değil, ad paylaşılmaz · K3 iOS 433 baytı (onay 97 sha `6bca84a2f82e` / `f83249979990`) + iOS sayfası 65 tür aynı bayt · K4 Server 33ee0e40 para satırı + gösterilen her tür adlı · K5 TR iOS ikizi okumasıyla ONAY · K6 canlı dil — 8/10 kırmızı.
- 🟢 `ed6f010` `ACTIVITY_KINDS` + `SEFER_KALIBRASYON` (65) · `account.json` EN «Outbound calibration» / TR «Sefer kalibrasyonu» iOS'tan bayt bayt (yeniden yazılmadı) · `karne/web/w-kalib-435/okuma.json` (onay 97 iOS ikizi, Blok 401 kalıbı; defter 0) · `w-gecmis-362` G5-3/G7-1 sabit uçlarından sonra gelen türü `LATER_KINDS` adıyla sayar · `w-kesme-330` `ADDED_435`.
- Mutasyon `karne/web/w-kalib-435/mutasyon.py` **14/14 HELD** (12 RED + 2 kontrol).
- Kanıt: vitest **148 süit · 1603 geçti · 2 atlandı · 0 kırmızı** (`SK_SERVER_DIR=../Server`, `SK_IOS_DIR=../IOS`) · `npm run build` 0 (tsc + vite + crowd-guard 0) · sk-core tsc 0 · ad taraması 0. Kare: ölçülemedi (oturum yok: `VITE_FIREBASE_*` yok); Server bayrağı kapalıyken satır gelmez, zararsız.
- RN 432-R aynı baytı ekliyor: üç istemci aynı söz.

## 2026-10-23 · Web Blok 430 — dal `w-pazar-430` (taban `origin/main` 48cb655) · DERSLER KARAR 130 (a) istemci aynası · orkestra local_571a6c0f · **main'e orkestra alır**

- Ölçüm: web'de pazara giden yol **yok** — `POST /store/items` (ilan), `POST /marketplace/deployments` (eşya emri), `/market/sell|buy|quote` çağrısı 0; envanter "Sat" menüsü ve toplu satış da yok. Coin kasası (`/marketplace/coins/vault/trade`) ev masasıdır, pazar değil. `Packs` sell-back paket açılışının geri alımıdır.
- Bu yüzden `isSellable` eklenecek yer yok; uydurma süzgeç yazılmadı. Yerine **tuzak** `tests/w-pazar-430.test.ts`: `src` + `sk-core` içinde pazar yolu açan her dosya `level == 0` süzgecini taşımalı (iOS/RN aynası). Mutasyon: `coins.ts`'e `apiPost('/store/items', …)` → 🔴 (`src/api/coins.ts`), geri alındı.
- Hata metni: yeni bayt yok (Server 425a `LEVELED_ITEM_NOT_TRADABLE` beklenir; web'de gösterecek yüzey yok).
- Kanıt: `npm run build` 0 (tsc + vite + crowd-guard 0) · sk-core tsc 0 · vitest **147 süit · 1587 geçti · 8 atlandı** (+1 süit, 3 test). Kare: uygulanmaz (pazar ekranı yok).

## 2026-10-23 · Web Blok 391 — dal `w-ek-391` (taban `origin/main` 49d4eb2 + ed129a4 `--no-ff`) · KARAR 121 dalga 1 · orkestra local_571a6c0f · **main'e orkestra alır, Server 391'den SONRA**

- 1. `b3541d7` 🔴 nöbet `tools/ek391/ek_391_guard.py` + `tests/w-ek-391.test.ts` → `9f11b0e` metin (web'in kendi satırları + ⓘ aynası) — Blok 391 oturumu; devir `DEVIR-WEB-391-2026-10-22.md` (bu oturum devraldı).
- 2. **onay 87** (`DENETIM-TR-ONAY-87-EK-2026-10-22.md`; D-8 orkestra kararıyla kapandı, DERSLER 121 eki): `0913eb1` #107 `manipulation:market.emptyBody` = okuyanın baytı (230 B · sha256 `0eccecaed3ed`, `==`); 58 ONAY + #107 `ek391_onaysiz_tr.txt` → `ek391_onayli.txt`; mutasyon defter çapaları ters kurala göre.
- 3. `5b6a04d` merge `origin/main` ed129a4 `--no-ff` (çakışma yalnız üretilen `source.json` → yeniden üretildi); ⓘ aynası Server `sk-server-ek-391` **3db04970** (⊇ b0455aec: 387'nin «Teçhizat»ı korundu); #33 `btcfall.page.how.0` Server baytıyla geldi (89 B · `04c22a846dd6`, `==`) → onaylı deftere; **ek391 defteri 0**, `tr-onaysiz.json` `{}`.
- 4. `18e7e03` pinler b0455aec → 3db04970 (9 test; w-ayna-393 A1 "b0455aec ya da sonrası"); w-kesme-330 K3 + w-rol-322 R5b 391 satırlarını `ek391_capa.json`'dan adıyla okur.
- 5. Kanıt: `SK_SERVER_DIR=../Server-ek-391` tam süit **1575 geçti · 2 kırmızı** (w-ayna-166/180 A1: `origin/sk` 3db04970'i taşımıyor) · varsayılan `../Server` **1571 · 3 kırmızı** (+ i18n-parite: Server HEAD b0455aec) — üçü de **iniş sırası kırmızısı**, Server 391 `sk`ye inince kapanır (Server-ek-391 köküyle üç dosya 24/24) · ek391 nöbet ✅ (çapa 60/60, defter 0) · mutasyon 15/15 · tsc 0 · build OK, crowd-guard 0 · ad / ev yolu 0.

## 2026-10-22 · Web Blok 393 — dal `w-ayna-393` (taban `origin/main` 49d4eb2) · Server 387 aynası · orkestra local_571a6c0f · **main'e orkestra alır**

- 1. Ölçüm: Server a79230ba..b0455aec üç söz: ⓘ `ch.activity.loadout.baslik` «Kuşanım» → «Teçhizat» · Sefer `kirilimTabanTr` «TEMEL ORAN» → «TABAN ORAN» · yemin penceresi «kuşanım değişti» → «teçhizat değişti». Web'de Sefer kırılımı ve yemin penceresi yüzeyi **yok** (src'de eski/yeni söz 0; «sefer» geçen satırlar Train ⓘ aynası) → yalnız ⓘ satırı gelir.
- 2. 🔴 `ff449ec` `tests/w-ayna-393.test.ts` A/L — 4 kırmızı / 6.
- 3. 🟢 `4ec3bb1`: `info-tr-al` b0455aec → `tr/info.json ch.activity.loadout.title` «Teçhizat» (Server onay 83). Pinler a79230ba → b0455aec (9 test); w-ayna-386 A1 "a79230ba ya da sonrası".
- 4. Yeni yerel TR satırı 0, defter `{}`. Kanıt: taban 49d4eb2 yeni test dışında 0 kırmızı → dal **0 kırmızı · 1573 geçti · 8 atlandı** · mutasyon `karne/web/w-ayna-393/mutasyon.py` **4/4 KILLED** · tsc 0 · build OK, crowd-guard 0 · ad / ev yolu 0. Kare ölçülemedi (tek ⓘ başlığı).

## 2026-10-22 · Web Blok 388 — dal `w-soz-388` (taban `origin/main` 4f0b306) · web'in kendi 3 TR satırı · orkestra local_571a6c0f · **main'e orkestra alır**

- 1. 🔴 `719c738` `tests/w-soz-388.test.ts` S/D — 6 kırmızı / 7 · `tests/helpers/tr-onay.ts` `BLOK_388_ROWS`.
- 2. 🟢 `480e5f5`, her satırda tek söz, cümlenin kalanı bayt bayt aynı:
  - `agent:says.bigLiquidation` «Kaldıraç ekipmandır.» → «Kaldıraç teçhizattır.» (KARAR 118 a; Server `sozluk.leverage` kalıbı).
  - `eventsScreen:header.intro` «Fiyat ihtimaldir» → «Fiyat şanstır».
  - override `events.page.connects.here` (+ info.json aynası) «hesaplanan bir ihtimaldir» → «hesaplanan bir şanstır».
  - **Söz seçimi:** orkestra «oran» dedi. KARAR 59 (e) "odds **oran** / EN chance **şans**; bu iki rolde ihtimal 0" diyor. İki satırın EN'i "chance" → «şans». Orkestra/onay 84 «oran» derse iki satırlık değişiklik.
- 3. Defter: `tr-onaysiz.json` = tam bu 3 satır (KARAR 81), override TR durumu `onaysiz` → **onay 84** okur. Boş defter isteyen 11 test `ledgerBut388()` ile bu 3 satırı adıyla dışarıda sayar (başka satır sızıntıdır). w-kesme-330 K3 + w-rol-322 R5b'de adlı değişiklik.
- 4. Kanıt: taban 4f0b306 yeni test dışında 0 kırmızı → dal **0 kırmızı · 1560 geçti · 8 atlandı** · mutasyon `karne/web/w-soz-388/mutasyon.py` **9/9 KILLED** (M3: «orandır» da kırmızı) · tsc 0 (uygulama + sk-core) · build OK, crowd-guard 0 · ad / ev yolu 0. Kare ölçülemedi (metin; yüzey aynı).

- 5. **onay 84: 2 ONAY · 1 DÜZELT** (`DENETIM-TR-ONAY-84-WEB-2026-10-22.md`; kayıt `karne/web/tr-onay-84/okuma.json`). «şans» kararı doğrulandı. `6479852`: `eventsScreen:header.intro` = okuyanın baytı «… Fiyat, kazanma şansıdır ve doğru çıkan bir pay $1 öder.» (122 bayt, sha256 `bb0f132a108a`, Python ile eşit). Orkestra kuralı 10-22: okuyanın baytı eşitse satır çıkar → üç satır da çıktı, defter `{}`, override `onayli`; `BLOK_388_ROWS` + yardımcıları silindi. Tam süit 1561/0 · mutasyon 9/9.
- 6. **§D-1** `b75ebe6`, her satırda tek söz: `forge:log.empty` «şansı» → «oranı» · `forge:log.col.odds` «ŞANS» → «ORAN» (KARAR 59 e odds) · `livePlay:drops.chanceAt` «şansı» → «düşüş oranı» (KARAR 118 d; iOS ikizi yok) · `mergeFall:ladder.foot` = iOS `mf.ladder.foot` baytı («kozmetik düşüş oranı», onay 82 #42). Defter = bu 4 satır (`BLOK_388D_ROWS`) → **onay 86**. Kırmızı commit'siz ölçüldü (6/14), sonra yeşil. Tam süit **1567 geçti · 0 kırmızı** · mutasyon **14/14** · tsc 0 · build OK · ad / ev yolu 0.
- 7. **onay 86: 4 ONAY** (`DENETIM-TR-ONAY-86-WEB-2026-10-22.md`; kayıt `karne/web/tr-onay-86/okuma.json`). Metin değişmedi; defter `{}`; `BLOK_388D_ROWS` + `ledgerBesides388D` / `ledgerOf388D` ve onlara bağlı 11 test istisnası geri alındı (testler 6479852 hâline döndü). w-soz-388 E2: kayıt = gönderilen metin, defterde satır 0. Ters kural mutasyonu: onaylı satır defterde kalırsa kırmızı (M14 dört satır · M15 tek satır · M16 kayıtta DÜZELT). Tam süit **1567 geçti · 0 kırmızı**. D-1/D-2 (isteğe bağlı söz dizimi) yapılmadı; D-3 RN 389'a.
- Ders (bu oturum): mutasyon betiği `git checkout -- src` ile geri yükler → koşmadan önce commit şart (bir kez commit'siz koşuldu, src geri gitti, yeniden uygulandı).

## 2026-10-22 · Web Blok 386 — dal `w-ayna-386` (taban `origin/main` 82d1ff3) · Server 372/374/377 ayna dalgası · orkestra local_571a6c0f · **main'e orkestra alır**

**İş:** ⓘ + UI kopyası + sözlük + yasal yedek aynası Server `origin/sk` **a79230ba** (⊇ 372 · 374 · 377) köküne (ana `Server/`, yalnız `git show`).
- 1. 🔴 `a073f2c` `tests/w-ayna-386.test.ts` A/G/L — 6 kırmızı / 7 (L1 boş defter baştan yeşil).
- 2. 🟢 `d263a1d`: `info-tr-al` a79230ba → info.json TR 40 · EN 1 satır («Quantum Reforge vuruşları» · «teçhizat» · doktrin «hat» · düşüş «oranı» · packs «Açık oranlar»); UI kopyası `terminal` EN+TR 2 yeni anahtar (`grafik.sonGorulen`, `sonGorulenOnce`) · `ors:defter.bos` «oranı»; ajan sözlüğü `glossary.leverage` = Server `sozluk.leverage` + web `{{now}}` («teçhizattır») · `glossary.packs` = Server `sozluk.packs`; `yasal-ayna` → `disclaimer.mirror.json` Server 377 baytı («teçhizat», «aynı seviye feda»); LFK `base.sigil.passive`/`describe` + `affix.drop` = iOS `origin/sk` SKLfk «düşüş oranı» (KARAR 118 d).
- 3. Pinler 16c91987 → a79230ba (w-ayna-146/180/213 · w-boards-104 · w-tr-klavye-128 · web6-tr · w-kaynak-2 · w-rol-322 · w-crowd-325; w-ayna-376 A1 artık "16c91987 ya da sonrası"). Anahtar kümesini donmuş commit'ten okuyan iki test (w-ns-ayrim N1, w-paket-113 F1) artık aynalanan commit'i okur. Adlı yeniden yazımlar: w-rol-322 +`landing.keyboard.how.2` · w-kesme-330 K3 `REWORDED_376` + 6 satır, `ADDED_386` 2 anahtar. w-tr-lfk-odul «düşüş oranı». w-ayna-166/180 A1'e 60 sn süre (yük altında 5 sn aşıldı).
- 4. **Yeni yerel TR satırı 0** — `tr-onaysiz.json` `{}`. Gelen satırlar Server'da onaylı (onay 72–79); LFK üç satırı iOS `sk` baytı.
- 5. **Dokunulmayan, aynı rolde web'in kendi satırları (yeni yerel TR doğardı → ayrı dilim adayı):** `agent:says.bigLiquidation` «Kaldıraç ekipmandır» (KARAR 118 a) · `eventsScreen:header.intro` «Fiyat ihtimaldir» ve web override `events.page.connects.here` «ihtimaldir» (KARAR 59 e kapsamı ölçülmeli: olasılık rolü).
- 6. Kanıt: taban `origin/main` 82d1ff3 (Server a79230ba'da) vitest yeni test dışında **3 kırmızı** (i18n-parite ors · legal yasal-ayna · w-tr-lfk-odul L3) → dal **0 kırmızı · 1553 geçti · 8 atlandı** · mutasyon `karne/web/w-ayna-386/mutasyon.py` **9/9 KILLED** · tsc 0 (uygulama + sk-core) · build OK, crowd-guard 0 · ad / ev yolu 0. `node_modules` kendi `npm ci`'ımdan (komşu kilit dosyaları farklıydı). Kare ölçülemedi (metin aynası, yeni yüzey yok).

## 2026-10-22 · Web Blok 376 — dal `w-ayna-376` (taban `origin/main` 003f14b) · Server `sk` ayna dalgası · orkestra local_571a6c0f

**İş:** ⓘ + sözlük aynası Server `origin/sk` **16c91987** (Blok 1022-S ⊇ 241 · 251 · 276 · 318 · 359 · 361 · 366) köküne (ana `Server/`, yalnız `git show`). 372/374 ⓘ'si `sk`'de değil → bu dalgada yok.
- 1. 🔴 `a0add71` `tests/w-ayna-376.test.ts` A/O/G/L — 7 kırmızı / 8 (L1 boş defter baştan yeşil).
- 2. 🟢 `60fc232`: `info-tr-al` 16c91987 → info.json EN 30 · TR 54 satır Server'ın onaylı metni (LASER · «Sanal $» · `wallet.activity` · «koruyucu» · deneme saati …); **web 325 override'ı `ch.item.offers` kendini kapattı** (Server aynı iki satırı yazıyor; araç "write null" ile durdu) → web-overrides.json'dan çıktı; `tr/agent.json glossary.keeper` = Server `ajan:sozluk.keeper` («koruyucunun», onay 66/68). Kasa adı ve «Günlük Görevler» web'de aynalanmıyor (Server çalışma anında yollar) — değişiklik yok.
- 3. Pinler 02904ccb → 16c91987: w-ayna-146/180/213 · w-boards-104 · w-tr-klavye-128 · web6-tr · w-kaynak-2 · w-rol-322 R4d. Kapanan istisnalar silindi: w-laser-349 `INFO_UNTIL_SERVER_352` → `[]` · w-rol-322 `REWRITTEN_241` (yerine adlı 3 Server yeniden yazımı) · w-crowd-325 B2 (override yok; B4 mekanizması 02904ccb/f3fd4ccc'de dar sayfayla ölçülür). w-kesme-330 K3: `REWORDED_376` = 003f14b aynasından değişen info anahtarları + glossary.keeper. w-ayna-166/180 A1: `--check` source.json etiketine (16c91987) karşı + `origin/sk` aynalanan commit'i taşıyor (serverNote '') → **taban kırmızısı kapandı**.
- 4. **Yeni yerel TR satırı 0** — `tr-onaysiz.json` `{}` (L1). Server'dan gelen her satır Server'da onaylı.
- 5. Kanıt: taban `origin/main` 003f14b vitest **2 kırmızı** (w-ayna-166 A1 · w-ayna-180 A1) · 1538 geçti · 6 atlandı → dal **0 kırmızı · 1548 geçti · 6 atlandı** · mutasyon `karne/web/w-ayna-376/mutasyon.py` **6/6 KILLED** · tsc 0 (uygulama + sk-core) · `npm run build` OK, crowd-guard 0 · ad / ev yolu 0. Kare ölçülemedi (yalnız metin aynası; yeni yüzey yok). iOS/RN ⓘ aynaları bu bloğun dışında.

## 2026-10-22 · Birleşim 1022-W — dal `w-birlesim-1022` (taban `origin/main` 8c6fb61) · orkestra local_571a6c0f · **`main`e birleşmedi (Reader komutu BIRLESIM-BETIGI-2 › Blok 1022-W)**

**Alınan:** `w-laser-349` **642364c** ff (⊇ 221 · 247 · 325-r2) → `w-kesme-252` **15a2de2** `--no-ff` (⊇ 213 · 220 · 239) = `63b99ae`. Dışarıda: `w-crowd-325` 13c2d40 (r2 onu yeniden tabanladı). **Ek (orkestra 10-22):** `w-saat-yilsonu` **c96ad37** (Web Blok 149, yalnız test/karne/DURUM) `--no-ff` = `dea1e38`; çakışma yalnız DURUM.md, iki bölüm kaldı.
**Çakışma (11 dosya, hepsi bir tarafı yalnız KARAR 91 kesme ’→' olan ya da notlu):** DURUM.md iki bölüm · `en/account.json` server.signedOut/offline → 239 (blok notu) · `en/forge.json` ladder.real.pal + surface-map Jupiter izni → 213 G-5 · `en/lfk.json` items.empty → 349 LASER · 6 test yorum/pin satırı (aynı SHA 02904ccb) → 349.
**fix(birlesim) `f43fe71`:** w-kesme-330 K3 252'nin 10 yeniden yazılmış + 7 eklenmiş anahtarını adıyla tanır · w-paket-113 F2 borcu kapandı (pin Server 216 6f7d7cb9 düz kesme; test kendi yorumundaki gibi kırmızıya döndü).
**Kanıt:** tsc 0 (uygulama + sk-core) · `npm run build` OK, crowd-guard 0 · vitest **138 süit · 1538 geçti · 3 kırmızı · 1 atlandı** (149 sonrası **139 süit · 1542 geçti · aynı 3 kırmızı**, build OK, crowd-guard 0); 3 kırmızı tabanda da var (origin/main ölçümü 7: api-live klines [API 3000 kapalı] · w-ayna-166/180 A1 · btcfall server-parity ×2 · w-details-125 D2 · w-paket-113 L1 — son dördü birleşimde yeşil). Kare/deneyim ölçülemedi (birleşim işi, yeni yüzey yok).

## 2026-10-15 · Web Blok 349 (dal `w-laser-349` ← w-crowd-325-r2 **2c823c7**; iniş 247 → 325 → 349): LFA Laser Server katmanı — Laser Verimi kartı cüzdan sayfasında (KARAR 112 D-3) (orkestra 571a6c0f; Opus 5.5) — main push YOK
- 1. Ölçüm (kodsuz): 2b7ffe7 ve 2c823c7'de `git grep -i "tycoon|overload"` src+tests = **0** — web `/v3/tycoon/overload` ve `/preview` çağırmıyordu; LFA Laser yüzeyi yok. Web'deki "LASER" = SK LFK refleks koşusu (`api/m4.ts:395-396` `/sk/lfk/laser/*`, `/lfk` sayfası `screens/Lfa.tsx`) — ayrı ürün. Kimlik: `api/session.ts` (Firebase token) + `api/client.ts:101-115` (`auth:true` → Bearer, 401'de bir tazeleme) + `api/poll.ts holdPoll`; cüzdan `store/sunucu/ekonomi.ts` `refresh('wallet')` (30 sn yoklama + WS `sk:wallet` dürtüsü); bağlama `components/wallet/WalletSheet.tsx` (Apple/Google); KARAR 36 tek metni `terminal:hata.hesapBagla` (Server kataloğu aynası). Server `sk-cuzdan/cuzdan.service.ts:308` `usdCents = MemoryCore.p1xBalance` = hasadın yazdığı MAIN havuzu.
- 2. Yüzey: **cüzdan sayfası** (`screens/Wallet.tsx`, sanal $ bakiyesinin hemen altı). Gerekçe: hasat bu bakiyeye öder (kart ve etkisi aynı ekranda); sayfa zaten oturumlu ve Server cüzdanını okur; bağlama sayfası aynı bileşen; `/lfk`'ye koymak aynı sözü iki ürüne verirdi (KARAR 113 D9/D10); yeni sayfa/rota yok.
- 3. 🔴 `5a29112` `tests/w-laser-349.test.ts` K/P/V/F/R/C/N/S — 25 kırmızı / 32 (K1–K3 Server 02904ccb, C6 iOS a250a961 eşliği, S2 baştan yeşil).
- 4. 🟢 `a8a5471`: `api/tycoon.ts` (önizleme GET + claim POST, sekiz alan zorunlu, okunamadı ≠ boş) · `store/sunucu/tycoon.ts` (dakikada bir yoklama, tek claim, ödenmiş claim → cüzdan + önizleme yeniden okunur, 403 `ACCOUNT_LINK_REQUIRED` → bağlama, oturum değişince unutulur; `laserYieldView` = iOS `LaserHasatGorunumu`) · `components/wallet/LaserYieldCard.tsx` (durumlar: hazır / bekleyen yok / tavan (saat DTO `maxHours`) / OFFLINE rozeti sayısız / `canClaim:false` → KARAR 36 duvarı + WalletSheet; zil yalnız `claimed:true`) · tutar `api/coins.ts p1xToUsd` (depo tek P1X biçimleyicisi). Oran/tavan literal 0 (N1). EN+TR = iOS `lfa.laser.*` bayt bayt (10 anahtar, `account` ad alanı); TR 10 satır `tr-onaysiz.json › account`, boş defter çivileri adıyla sayar (`helpers/tr-onay.ts BLOK_349_ROWS`: 221 I2 · 168 O2 · 322 R3 · 330 K3 + defter · 325 B3); yeni metinlerde ’ 0.
- 5. Kanıt: tsc 0 · eslint yeni dosyalarda 0 · w-laser-349 32/32 · mutasyon `karne/web/w-laser-349/mutasyon.py` **22/22 HELD** (NOT APPLIED 0, NO COMPILE 0, ağaç temiz) · tam `vitest run` (5 dk load 10.5 < 40, xcodebuild 0) **1461 geçti · 3 kırmızı · 1 atlandı / 1465** (3 = taban: `api-live` klines + `w-ayna-166/180 A1`). Kare **ölçülemedi**: kart yalnız oturumlu cüzdanda çizilir; bu worktree'de `VITE_FIREBASE_*` yok (oturum yok) ve ilk açılış hukuki onayı tıklanmadı (onay kullanıcıda). Dev sunucu 5349 açıldı/kapandı (kendi PID).
- 6. **onay 55: 10/10 ONAY** (`DENETIM-TR-ONAY-55-WEB-2026-10-15.md` §A #1–#10, §L): kayıt `karne/web/tr-onay-55/okuma.json` (anlık fa63b15, defter sırası) · `tr-onaysiz.json` → `{}` · `BLOK_349_ROWS` kalktı, `listedOrRead` 55'i de okur; boş defter çivileri saf hâline döndü (221 I2 · 168 O2 · 322 R3 · 325 B3 = 2c823c7 baytı · 330 defter testi saf; 330 K3'te eklenen 10 anahtar kendi adlı listesiyle `ADDED_349`) · C6 iOS çivisi a250a961 → 5b2a25ca (onay 53 yalnız blurb). Önce kırmızı 6/110; sonra hedefli 8 dosya 125/125. Mutasyon M15/M20 boş deftere göre: onaylı satır geri döner / başka satır sızar.
- 7. **D-2 (orkestra KARARI; plan §0.3 Canlı dil "LIVE DATA · VIRTUAL $" + KARAR 52 g «sanal $»):** cüzdan bakiye etiketi `account:game.usd` EN "VIRTUAL DOLLARS" → **"VIRTUAL $"**, TR «SANAL DOLAR» → **«SANAL $»**. Ölçüm (Python, büyük harf etiket): web kataloglarında "VIRTUAL DOLLARS" 1 + «SANAL DOLAR» 1 = yalnız bu anahtar (küçük harf «sanal dolar»/"virtual dollars" düzyazı cümleleri etiket değil, kaldı); iOS 5b2a25ca `currency.p1x.name` + `sk.rozet.sanal` + `sim.badge` = "VIRTUAL $" / «SANAL $», cüzdan `wallet.p1x` "VIRTUAL $ WALLET" / «SANAL $ CÜZDAN»; RN fb23d71c `sk.rozet.sanal` + `caravan.tab.usd` = "VIRTUAL $" / «SANAL $»; büyük harf "VIRTUAL DOLLARS"/«SANAL DOLAR» iOS 0 · RN 0. Yeni TR satırı `tr-onaysiz.json › account: game.usd` (sonraki onay), boş defter çivileri adıyla sayar (`BLOK_349_D2_ROWS`), 330 K3 yeniden sözlenen etiketi `REWORDED_349` ile adlar. Önce kırmızı 5/114 (`47c6191`), sonra hedefli 12 dosya 180/180. Mutasyon **25/25 HELD** (+M21/M22 etiket geri · M23 TR satırı defterde değil; M15/M20 tek satırlık deftere göre), ağaç temiz · tam `vitest run` (5 dk load 17.9 < 40, xcodebuild 0) **1465 geçti · 3 kırmızı · 1 atlandı / 1469** (3 = taban). Gözlem (dokunulmadı): TR `account:wallet.eyebrow` «CÜZDAN · VIRTUAL $» — TR'de EN rol terimi; ayrı karar.
- 8. **D-2 EK (orkestra KARARI, aynı kural: TR'de rol terimi «SANAL $», EN'de "VIRTUAL $"):** Python sayımı TR kataloglarında "virtual" geçen değer **2** → ikisi de çekildi: `account:wallet.eyebrow` «CÜZDAN · VIRTUAL $» → **«CÜZDAN · SANAL $»** (iOS `wallet.p1x` «SANAL $ CÜZDAN») · `liveForge:recipe.usd` «Virtual $» → **«Sanal $»** (başlık harfi; «Canlı veri · Sanal $» kalıbı). EN değişmedi. Defter `account: game.usd, wallet.eyebrow` + `liveForge: recipe.usd` (`BLOK_349_D2_ROWS` 3 satır); 330 K3 `REWORDED_349` 4 değer. Nöbet D5 (TR'de "virtual" 0). Hedefli 14 dosya 196/196; mutasyon **28/28 HELD** (+M24/M25 TR değeri yine "VIRTUAL" · M26 yeni satır defterde değil), ağaç temiz.
- 9. **KARAR 114 (a) L4 (`DENETIM-ROL-SOZU-4-2026-10-16.md` §L, bayt bayt):** web `/lfk` SK koşusunun tek adı "LASER". `lfk.json` 4 anahtar × 2 dil: `tab.reflex` "REFLEX"/«REFLEKS» → "LASER"/«LASER» · `runs.reflex` "Reflex · combo {{combo}}"/«Refleks · kombo {{combo}}» → "LASER · combo {{combo}}"/«LASER · kombo {{combo}}» · `focus.reflexOnly` "reflex only"/«yalnız refleks» → "LASER only"/«yalnız LASER» · `focus.banner.reflexOnly` "… WORKS IN REFLEX RUNS"/«… REFLEKS KOŞULARINDA ÇALIŞIR» → "… WORKS IN LASER RUNS"/«… LASER KOŞULARINDA ÇALIŞIR». ⓘ aynası `info.json` (Server'ın) **dokunulmadı**: `lfa.reflex.title` · `lfa.page.how.0` · `lfa.drops.how.0` · `lfa.grade.how.0` adlı geçici istisna (`INFO_UNTIL_SERVER_352`; kendiliğinden kapanır: Server 352 aynalanınca nöbet kırmızı verir, liste boşalır). Küçük harf betimleme ("reflex game", «refleks oyunu», "reflex run(s)") ve LFA Laser kartı aynen. TR 4 satır deftere (`lfk`, `BLOK_349_D2_ROWS` 7 satır); 330 K3 `REWORDED_349` +8. Nöbet L1–L4 (bu rolde REFLEX/REFLEKS 0). Önce kırmızı 3/41 (`0b7f46d`), sonra hedefli 14 dosya 206/206 · mutasyon **33/33 HELD** (+M27–M31: REFLEKS/REFLEX geri · adlı istisna bayat · lfk satırı defterde değil · LASER'a TR ek), ağaç temiz · tam `vitest run` (5 dk load 18.0 < 40, xcodebuild 0) **1470 geçti · 3 kırmızı · 1 atlandı / 1474** (3 = taban). Gözlem: `livePlay:grade.reflex` "{{grade}} · reflex run"/«… refleks koşusu» ve `drops.nextReflexRoll` küçük harf betimleme kaldı (§L L4 listesinde yok).
- 10. **onay 57: 7/7 ONAY** (`DENETIM-TR-ONAY-57-2026-10-16.md` §A.4 #14–#20, §L; başka göz, KARAR 81 c): kayıt `karne/web/tr-onay-57/okuma.json` (anlık 6e6f983, defter sırası: `account` game.usd + wallet.eyebrow · `lfk` 4 · `liveForge` recipe.usd) · `tr-onaysiz.json` → `{}` · `BLOK_349_D2_ROWS` (KARAR 114 `lfk` satırlarıyla) kalktı, `listedOrRead` 57'yi de okur; boş defter çivileri saf (221 I2 · 168 O2 · 322 R3 · 325 B3 = c7d9bfb baytı · 330 defter testi saf; 330 K3 `REWORDED_349` metin kuralı olarak kalır) · w-laser-349 D2/L3 kaydı okur, O1/O2 yeni. Önce kırmızı 8/133 (`409fff7`); sonra defteri okuyan 16 dosya 292/292. Mutasyon M15/M20/M23/M26/M30 boş deftere yazar (onaylı satır geri döner / başka satır sızar).
- 11. **onay 57 §B-2 (KARAR 114 a + 57, koşu adı; `DENETIM-TR-ONAY-57-2026-10-16.md` §B-2 bayt bayt):** `lfk:items.empty` EN "… your first LASER roll is a sure item." / TR «Henüz eşya yok. Kombo kur: bir koşunun kombosu 10, 20, 30 ve 40'a ilk ulaştığında bir düşüş atılır; ilk LASER atışın kesin eşyadır.» · `livePlay:drops.nextReflexRoll` "next LASER roll" / «sonraki LASER zarı» · `livePlay:grade.reflex` "{{grade}} · LASER run" / «{{grade}} · LASER koşusu» (= Server `lfa.reflex.baslik`). Kod adları değişmedi (114 c). TR 3 satır deftere (`lfk` 1 · `livePlay` 2; `BLOK_349_B2_ROWS`, boş defter çivileri adıyla sayar); 330 K3 `REWORDED_349` +6. Nöbet B1–B4: ⓘ aynası (`info.json`, D-1) dışında katalogda reflex/refleks **0**, adlı betimleme `agent:glossary.lfa` hariç (kendiliğinden kapanır). Önce kırmızı 3/296 (`de2addb`), sonra 16 dosya 296/296 (`c98fc82`) · mutasyon **40/40 HELD** (+M32–M38; defter mutasyonları §B-2 satırlarının yanına yazar), ağaç temiz.
- 12. **D-2 çift anahtar (onay 57 §D D-2, orkestra KARARI: kopya satır temizliği, eksiltme değil):** `src/i18n/tr/appbar.json` `badge.virtual` iki kez tanımlıydı — satır 24 «VIRTUAL $» (ölü; JSON.parse sonuncuyu tutar) ve son satır «CANLI VERİ · SANAL $» (oyuncunun gördüğü). Ölü ilk tanım silindi. Davranış aynı: ayrıştırılmış TR appbar = 6e6f983'teki (aynı anahtar, aynı değer; `w-cift-anahtar` A2), rozet «CANLI VERİ · SANAL $» / EN "LIVE DATA · VIRTUAL $" (canli-dil + urun-yuzeyi çivileri yeşil). Anahtarın ayrıştırma sırası sona kaydı → 330 K3 adlı `DEDUPED_349`. Nöbet `tests/w-cift-anahtar.test.ts` A1: `src/i18n` + `src/content` altındaki her JSON'da, her derinlikte yinelenen anahtar **0** (önce 1); A3 tarayıcının kendisi. Önce kırmızı 2/3 (`cdedecb`), sonra 19 dosya 333/333 (`0abff0a`) · mutasyon **43/43 HELD** (+M39 ölü tanım geri · M40 başka katalogda aynı değerli kopya anahtar · M41 TR rozet değeri değişir), ağaç temiz · tam `vitest run` (5 dk load 15.7 < 40) **1479 geçti · 3 kırmızı · 1 atlandı / 1483** (3 = taban: `api-live` klines + `w-ayna-166/180 A1`). Kare ölçülemedi (oturum yok).
- 13. **onay 58 (`DENETIM-TR-ONAY-58-2026-10-16.md` §A #3–#5, §L; başka göz, KARAR 81 c):** `lfk:items.empty` ONAY · `livePlay:grade.reflex` ONAY → defterden çıktı; `livePlay:drops.nextReflexRoll` DÜZELT (§B-2) → defterde kalır. Kayıt `karne/web/tr-onay-58/okuma.json` (anlık 2e21ed1, defter sırası, hükümle); `listedOrRead` 58'i de okur; `BLOK_349_B2_ROWS` tek satıra indi. Önce kırmızı 7/299 (onay 58 red commit'i), sonra 17 dosya 299/299. Defter mutasyonları yeni deftere çapalandı (M35 DÜZELT satırı düşer · M36 onaylı satır geri döner).
- 14. **onay 58 §B-2 (orkestra KARARI, KARAR 57 + 58 b: "drop roll" TR = «atış»):** `livePlay:drops.nextReflexRoll` TR «sonraki LASER zarı» → **«sonraki LASER atışı»** (EN "next LASER roll" değişmedi; Server ⓘ `lfa.drops.nasil[3]` «sonraki LASER düşüş atışın» ile aynı söz). Defterde kalır (DÜZELT, sonraki okuma). Önce kırmızı 1/47, sonra 17 dosya 299/299; mutasyon +M34b («zar» geri).
- 15. **onay 58 §B-3 (orkestra KARARI, KARAR 57 + 58 b; iOS `laser.hud.nextDrop(.done)` §B-3 baytı):** `lfk:reflex.nextRoll` «SIRADAKİ DÜŞÜŞ ZARI» → **«SIRADAKİ DÜŞÜŞ ATIŞI»** · `lfk:reflex.rollsDone` «4 zarın hepsi atıldı» → **«4 atışın hepsi yapıldı»** (EN değişmedi; etiket `<Info id="lfa.drops">` yanında, ⓘ ile aynı söz). TR 2 satır deftere (`BLOK_349_B3_ROWS`; boş defter çivileri B2 + B3'ü adıyla sayar); 330 K3 +2. Nöbet Z1–Z3: ⓘ aynası dışında TR'de «zar» (zarar değil) yalnız 19 adlı forge/paket zarı satırında (kendiliğinden kapanır); beş drop-roll satırı «atış» der, «zar» 0. iOS eşliği ölçülmedi (iOS 0f1f68c0'da hâlâ «ZARI»; iOS dilimi ayrı). Önce kırmızı 3/302, sonra 17 dosya 302/302 · mutasyon **50/50 HELD** (+M34b, M42–M47), ağaç temiz · tam `vitest run` (5 dk load 22.3 < 40) **1482 geçti · 3 kırmızı · 1 atlandı / 1486** (3 = taban). Defter: `lfk` reflex.nextRoll + reflex.rollsDone · `livePlay` drops.nextReflexRoll (3 satır, sonraki okuma).
- 16. **onay 59: 3/3 ONAY** (`DENETIM-TR-ONAY-59-2026-10-16.md` §A #4–#6, §L; başka göz, KARAR 81 c): kayıt `karne/web/tr-onay-59/okuma.json` (anlık cebc292, defter sırası) · `tr-onaysiz.json` → `{}` · `BLOK_349_B2_ROWS` + `BLOK_349_B3_ROWS` kalktı, `listedOrRead` 59'u da okur; boş defter çivileri saf (221 I2 · 168 O2 · 322 R3 · 325 B3 = c7d9bfb baytı · 330 defter testi saf). w-laser-349 O2/B3/Z3 kayıtları okur. Önce kırmızı 8/302, sonra 17 dosya 302/302. Mutasyonun defter düzenlemeleri artık defterin o anki hâline satır ekler (`_ledger`), defter değiştikçe çapa kırılmaz.
- 17. **onay 59 D-1 (orkestra KARARI, KARAR 57: bir rol bir cümle, iOS ile bayt bayt):** `lfk:items.empty` TR «… kombosu 10, 20, 30 ve 40'a ilk ulaştığında …» → **«Henüz eşya yok. Kombo kur: bir koşunun kombosu ilk kez 10, 20, 30 ve 40'a ulaştığında bir düşüş atılır; ilk LASER atışın kesin eşyadır.»** — web başı «Henüz eşya yok. » korunur, kalanı iOS `lfk.items.empty` (1ab8b21b) baytı (iOS başlığı ayrı anahtarda). EN değişmedi (zaten aynıydı). Defter 1 satır (`lfk` items.empty, onay 60; `BLOK_349_D1_ROWS`). Nöbet D1i-1…3 (iOS 1ab8b21b'ye karşı EN+TR ölçüldü). Önce kırmızı 4/305, sonra 17 dosya 305/305 · mutasyon **53/53 HELD** (+M48–M50), ağaç temiz · tam `vitest run` (5 dk load 14.0 < 40) **1485 geçti · 3 kırmızı · 1 atlandı / 1489** (3 = taban).
- 18. **onay 60: 1/1 ONAY** (`DENETIM-TR-ONAY-60-WEB-2026-10-16.md` §A #1, §L; başka göz, KARAR 81 c): kayıt `karne/web/tr-onay-60/okuma.json` (anlık ae2b8cd) · `tr-onaysiz.json` → `{}` · `BLOK_349_D1_ROWS` kalktı, `listedOrRead` 60'ı da okur; boş defter çivileri saf (221 I2 · 168 O2 · 322 R3 · 325 B3 = c7d9bfb baytı · 330 defter testi saf · w-laser-349 O2 `{}`); D1i-1/-2 (iOS ile bayt bayt) kalır, D1i-3 ters kural (satır 60'ta ONAY, defterde yok). Mutasyon M49 ters: onaylı `items.empty` deftere dönerse kırmızı. Hedefli 17 dosya 305/305 · mutasyon **53/53 HELD**, ağaç temiz. Defter boş.
- 19. **Blok 358 (orkestra 571a6c0f, Opus 5.5): `LFA_HARVEST` etkinlik adı — ölçüldü, iş yok.** Web eşlemesi `src/screens/Wallet.tsx:17-23` `ACTIVITY_KINDS` (36 `SK_*`) → `:68` `activity.kind.<KIND>`, listede yoksa `activity.kind.other` "Game activity" / «Oyun hareketi» (`src/i18n/en/account.json:104`). Ama Server `/sk/wallet` etkinliği yalnız `SK_*` okur: `src/features/sk-cuzdan/cuzdan.service.ts:324` `where: { userId: uid, kind: { startsWith: 'SK_' } }` — origin/sk 02904ccb ve 30 uzak Server dalının hepsinde + yerel her `Server*` worktree'de aynı (git log -S: filtre 5577df7c'den beri tek). Hasat `src/features/v3-tycoon/tycoon.service.ts:210-217` `kind: 'LFA_HARVEST'`, anahtar `tycoon:<uid>:…` → ne cüzdan etkinliğine (SK_ filtresi) ne şeffaflık defterine (`sk-` önek, `sk-seffaflik/seffaflik.service.ts:45`) girer. Yani web'de "Game activity" satırı olarak **görünmez**; eski ⏸ notu (aşağıda) masa başı çıkarımdı. iOS (sk-ios-kesme-317 b46e3e51) ve RN (sk-rn-laser-hasat-340 bdd283b0) `/sk/wallet` etkinlik türü adlandırmıyor (SK_* eşlemesi 0); hasadın adı yalnız kartta: iOS `lfa.laser.yieldTitle` "Laser Yield"/«Laser Verimi» · `harvestTitle` "Laser Yield — Server Harvest"/«Laser Verimi — Sunucu Hasadı»; RN aynı söz (`en.json:1024,1045` / `tr.json:1060,1081`). Etiket eklenmedi (Server göndermediği türe ad = ölü kod); kod, test, i18n değişmedi. Oyuncu hasattan sonra etkinlikte satır görmüyor — isteniyorsa Server filtresi genişler (Server dilimi; o gün etiket "Laser Yield"/«Laser Verimi», KARAR 112 + 113 b).
- 20. **Web Blok 360 (orkestra 571a6c0f, Opus 5.5; KARAR 112 + 113 b): `LFA_HARVEST` etkinlik satırı «Laser Verimi».** Server 359 (`origin/sk-server-hasat-359` 78a644fd) `/sk/wallet` etkinliğine `SK_*` yanında `ETKINLIK_EK_TURLERI = ['LFA_HARVEST']` ekliyor → web bugün onu "Game activity" çizerdi. 🔴 `5e03a69` `tests/w-hasat-360.test.ts` H1 (cüzdan sayfası SSR: satır EN "Laser Yield" / TR «Laser Verimi»; bilinmeyen tür "Game activity"/«Oyun hareketi» kalır) · H2 (tek ad: `activity.kind.LFA_HARVEST` = `lfa.laser.yieldTitle`; TR satırı defterde, `BLOK_360_ROWS`) · H3 (Server 78a644fd'nin her ek türü web'de adlı) — 5 kırmızı / 137; boş defter çivileri (221 I2 · 168 O2 · 322 R3 · 325 B3 · 330 · 349 O2) adlı satırı sayım dışı tutar. 🟢 `bb9b770` `screens/Wallet.tsx` `ACTIVITY_KINDS` + `'LFA_HARVEST'` · `account.json` EN "Laser Yield" / TR «Laser Verimi» · `tr-onaysiz.json` `account: [activity.kind.LFA_HARVEST]` (KARAR 81, sıradaki TR okuması) · 330 K3 `ADDED_360`. Server 359 inmeden zararsız (satır gelmez). Kanıt: tsc 0 · hedefli 12 dosya 194/194 · mutasyon `karne/web/w-hasat-360/mutasyon.py` **10/10 HELD** · 349 mutasyonu yeni çivilerle **53/53** · tam `vitest run` (5 dk load 15.3 < 40, xcodebuild 0) **1491 geçti · 3 kırmızı · 1 atlandı / 1495** (3 = taban: `api-live` klines + `w-ayna-166/180 A1`). Kare ölçülemedi (oturum yok: `VITE_FIREBASE_*` yok). Defter 1 satır → TR onay okuması bekler.
- 21. **Web Blok 362 (orkestra 571a6c0f, Opus 5.5; KARAR 115 S2): defterin para taşıyan her satırı kaynağın adıyla.** Server 361 (`origin/sk-server-hasat-359` cdd24ec6) `/sk/wallet` etkinliğini `SK_*` izin listesinden "para taşıyan her EconomyMutation satırı"na çeviriyor (iz türleri `ETKINLIK_DISI_TURLERI` adıyla dışarıda) → 19 öneksiz tür gelir, web yalnız `LFA_HARVEST`'ı adlandırıyordu. 🔴 `1b9d6cb` `tests/w-gecmis-362.test.ts` G1 (SSR satırlar EN/TR) · G2 (bir kez adlı, fallback değil, iki tür bir ad yok — Daily Streak hariç) · G3 (web'in kendi sözü: Daily Op/«Günlük Operasyon», Daily Streak, Laser Yield) · G4 (`BLOK_362_ROWS` 18 satır defterde, pending değil) · G5 (Server cdd24ec6: enum − iz − `SK_*` = 19; A-1 türlerinin birden çok yazanı) · G6 (canlı dil) — 10/13 kırmızı; boş defter çivileri `NAMED_LATER_ROWS` (360 + 362) sayar. 🟢 `a855ac9` `ACTIVITY_KINDS` + 18 tür, `account.json` 18 EN/TR etiket, `tr-onaysiz.json` 18 satır (KARAR 81), 330 K3 `ADDED_362`; kırmızıdaki «Günlük Görev ödülü» canli-dil KARAR 65 çivisine takıldı (tekil «Günlük Görev» eski Daily Op adı) → «Günlük Görevler ödülü» / "Daily Quests reward". `900e486` KARAR 59 m: «Convergence kazancı» → «Convergence galibiyeti» (kazanç yalnız kâr; onay 61 §B-2 ii ile aynı okuma), G3-4. A-1: `GENERIC_REWARD` (SEFER $ · WHAT REMAINS gold) "Reward"/«Ödül» · `MINIGAME_REWARD` (First Strike · Fight Arena · Merge Fall) "Game reward"/«Oyun ödülü». `ADMIN_ADJUSTMENT` = havuz-toplam onarımı → "Balance correction"/«Bakiye düzeltmesi». Yazanı olmayan 3 tür (`SEASON_PASS_GRANT` · `TRADE_SETTLEMENT` · `SUBSCRIPTION_STIPEND`) kind adının ürün karşılığıyla. Kanıt: tsc 0 · hedefli 9 dosya yeşil · mutasyon `karne/web/w-gecmis-362/mutasyon.py` **18/18 HELD**. Server 361 inmeden zararsız (satır gelmez). Kare ölçülemedi (oturum yok: `VITE_FIREBASE_*` yok). Açık: 9 `SK_*` → madde 23'te kapandı · ⓘ `wallet.activity` aynası Server 361 + onay 61 §B'nin gerisinde (D-1; `info-tr-al` §B sonrası).
- 22. **onay 61: web 1/1 ONAY** (`DENETIM-TR-ONAY-61-2026-10-16.md` §A #3, §L; başka göz, KARAR 81 c): kayıt `karne/web/tr-onay-61/okuma.json` (anlık 8f16e60) · `a19dd70` `account:activity.kind.LFA_HARVEST` defterden çıktı, `BLOK_360_ROWS` kalktı, `NAMED_LATER_ROWS` = `BLOK_362_ROWS` · w-hasat-360 H2-2 ters (defterde yok, pending yok, `listedOrRead` ONAY) · 360 mutasyonu M4 ters, M5 362'nin son satırına çapa.
- 23. **Web Blok 362 iOS eşliği (orkestra, KARAR 57 + 103 a; iOS 363 `origin/sk-ios-gecmis-363` 293dcad6 `uyanis.cuzdan.hareket.*` + onay 63 §B/§L L3):** 🔴 `e32c24b` G7 (iOS ile aynı 64 tür, EN+TR bayt bayt; §B'nin 4 satırı yeni baytla) · G5-3 (Server enum 71 − 7 iz = 64 = `ACTIVITY_KINDS`) — 10/18 kırmızı. 🟢 `5e97147` web'de adı olmayan 9 `SK_*` iOS adıyla (SK_LEGEND_SHIELD "Daily shield"/«Günlük kalkan» · SK_EVENT_PAYOUT «Olay piyasası ödemesi» · SK_LFK_FORGE_COST «LFK + ve reforge vuruşu» · SK_M4_COSMETIC «Kozmetik ödülü» · SK_TRAIN_REWARD «Train ödülü» · SK_H2O_TOPUP «H2O alımı» · SK_AD_H2O «Reklam H2O ödülü» · SK_COIN_KASA_BUY/SELL «Canlı fiyat masası alımı/satışı», orkestra KARAR 22 d) · EVENT_REWARD "Live Events reward"/«Canlı Etkinlikler ödülü» · TRADE_SETTLEMENT «İşlem kapanışı» (KARAR 103 a) · defter 27 satır (362'nin; sonraki web okuması) · 330 K3 `ADDED_362` 27. Kanıt: tsc 0 · hedefli 9 dosya 171/171 · mutasyon 362 **22/22** · 360 **10/10** · 349 **53/53** · tam `vitest run` (5 dk load 28.5 < 40, xcodebuild 1) **1509 geçti · 3 kırmızı · 1 atlandı / 1513** (3 = taban: `api-live` klines + `w-ayna-166/180 A1`). Kare ölçülemedi (oturum yok). Orkestranın gördüğü `tycoon.ts` / `account.json.MUTYEDEK` değişiklikleri bu oturumun o an koşan mutasyon betiklerinin yedekli düzenlemesiydi; betik bitince geri yüklendi, ağaç HEAD ile temiz (artık yok).
- 24. **onay 65: web 27/27 ONAY** (`DENETIM-TR-ONAY-65-WEB-2026-10-16.md` §A, §L L1; başka göz, KARAR 81 c): kayıt `karne/web/tr-onay-65/okuma.json` (anlık 2bb5ac6) · `279b50f` `tr-onaysiz.json` → `{}`, `BLOK_362_ROWS` + `NAMED_LATER_ROWS` kalktı, boş-defter çivileri saf (221 I2 · 168 O2 · 322 R3 · 325 B3 · 349 O2 = 7b88299 baytı; 330 defter testi saf) · w-gecmis-362 G4 ters · G7 iOS ucu 8041f2a3 (onay 63 §B indi), 64 türde katı bayt eşitliği. Metin değişmedi. Kanıt: tsc 0 · hedefli 9 dosya 171/171 · mutasyon 362 **22/22** · 360 **10/10** · 349 **53/53** · tam `vitest run` (5 dk load 15.5 < 40, xcodebuild 1) **1509 geçti · 3 kırmızı · 1 atlandı / 1513** (3 = taban). Defter boş.
- ⏸ ~~TR 10 satır onay okuması bekler~~ → onay 55 ONAY (madde 6). ~~LFA_HARVEST cüzdan etkinliğinde "Game activity" adıyla görünür~~ → ölçülünce görünmez (madde 19).

## 2026-10-16 · Web Blok 325 (dal `w-crowd-325-r2` ← w-beat-247 **2b7ffe7**; ilk taban e8f98c3, eski dal `w-crowd-325` 13c2d40): `crowdCount()` hep null (onay 29 E-2) + ⓘ `ch.item.offers.how.1` «alış teklifi» iki rol (KARAR 104 b) (orkestra 571a6c0f; Opus 5.5) — main push YOK
- 1. 🔴 nöbet `tests/crowd-strike-325.test.ts` (product: canlı sayı + alan yok → «sıralama yok» satırı; «Sıralanıyorsun…» yalnız o strike'ın alanı yoldayken; build'de sıçrama hiçbir şeyi bekletmez) **3 kırmızı / 6** · `tests/w-crowd-325.test.ts` (K1/K2 Server 02904ccb + 313 7e0b755d ölçümü yeşil · S1 · J1 · B1–B4) **10 kırmızı / 15**.
- 2. 🟢 **(a)** ölçüm: `crowdCount()` (`store/crowd.ts:36-39`) = WS `onlineCount` karesi (`presence` konusu, `crowd.ts:49-50`, `api/sk.ts:339`), yalnız `VITE_SK_CROWD=server` ile açık (`api/config.ts:10`); `scripts/deploy.sh` bu anahtarı hiç vermez → üründe hep null. Server bu kareyi veriyor (`wssOnline.ts` sk 02904ccb :583/:1303 · 313 7e0b755d :583/:1321 · main :559/:1176) ama o **bağlı oyuncu sayısı**, sıralamanın kaynağı değil: sıralama strike sonucunun kendi `field`'ı (`strike.service.ts:176-178` sk + 313: her SETTLED cevapta, aynı istekte `alanOlc` + `playersLive`). Sayıyı bağlamak «Sıralanıyorsun…» dedirtip hiç gelmeyecek bir sıralama vaat ederdi → bağlanmadı. Kart artık sayıya bakmaz: `onboarding.ts` `fieldPending` (alanı yolda olan strike id) — yalnız sunumcu sıçramasının üretici dalı (SIM_CROWD, `jump.ts`) kurar, alan inince siler; ürün yolu hiç beklemez → kazandı ∧ alan yok = dürüst `noField`. İki satır + `{{h}}` yerinde (eksiltme yok). **(b)** KARAR 104 (b): eşyaya teklif «teklif» · defter tarafı «alış» — "alış teklifi" ikisini kaynaştırıyordu. Python eşdeğeri Unicode tarama: 3 satır → ⓘ `ch.item.offers.what` «İlanlar, teklifler, …» · `how.1` «Teklif, defterde senin fiyatında bir alış emridir; …» (Server'ın metni → web override, TR durumu **`onaysiz`**: KARAR 81, gösterilir + `tr-onaysiz.json › info`'da; öteki TR satırları ve EN Server 02904ccb ile bayt bayt) · `transparency:today.queue` «… şirketin alış emrini …». EN değişmedi (EN'de rol başına tek söz: "bid" / "buy order"). `scripts/info-tr-al.ts` üçüncü durum `onaysiz` + defter denetimi (değişen TR satırı defterde değilse ya da defterde değişmeyen satır varsa yazmaz, çıkış 1); ayna `SK_SERVER_REF=02904ccb` ile yeniden üretildi (TR 2 anahtar). Dar, adlı güncellemeler: `info.test.ts` override testi `onaysiz`'ı da gösterir · `web6-tr` geçici kopyaya defteri de koyar · `w-rol-322` R3 + R5b Blok 325 satırlarını/sayfasını adıyla dışarıda sayar (`helpers/tr-onay.ts BLOK_325_ROWS`). Hedefli 5 dosya 57/57; i18n/onboarding dokunan 71 dosya **924/926** (kalan 2 = taban `w-ayna-166/180 A1`); tsc 0.
- 3. Kanıt: mutasyon `karne/web/w-crowd-325/mutasyon.py` **22/22 HELD** (M1 sayı satırı yine seçer · M2 kart bekleyen alanı yok sayar · M3 başka strike'ın bekleyeni sayılır · M4–M6 sıçrama: kurmaz / build'de kurar / silmez · M7–M9 «alış teklifi» geri (override · ayna elle · transparency) · M10 override kendini onaylar · M11 taslak (gizli) · M12–M14 defter eksik/fazla · M15–M17 `info-tr-al` onaysiz'ı gizler / iki defter denetiminden biri yok · M18 EN override Server'dan sapar · M19 başka bir TR satırı rolleri kaynaştırır · M20 satırlar LATER_ROWS'tan çıkar · C1–C2 kontrol yeşil), NOT APPLIED 0, NO COMPILE 0, ağaç temiz (`mutasyon-karnesi.txt`, `../Server-180`). İlk tam koşu `w-saat-test` C2/C3'te 2 yeni dosyanın duvar saatini buldu → testler oyun saatini (`clock.now()`) okur, bitiş anı adlı sabit (`a974f84`). Tam `vitest run` `SK_SERVER_DIR=../Server-180` (5 dk load 32.2 < 40, xcodebuild 0, ölçülerek) **1414 geçti · 3 kırmızı · 1 atlandı / 1418** (3 = taban: `api-live` klines (canlı 3000) + `w-ayna-166/180 A1`; +21 test = 325). Kare: **ölçülemedi** — kazandı ∧ alan yok kartı Server yolunda oluşmaz (alan her SETTLED cevapta); ⓘ sayfası için bu dilimde tarayıcı açılmadı. Deneyim kabulü: (1) animasyon değişmedi, hitch ölçülemedi · (2) ses/haptik değişmedi · (3) anatomi: ⓘ satır «Alış teklifi …» → «Teklif, …», `what` «alış teklifleri» → «teklifler», transparency «alış teklifini» → «alış emrini» (hepsi kısalır); 393'te sarma ölçülemedi · (4) akış değişmedi (ürün yolu aynı satırı gösterir; sunumcu sıçraması üretici dalda alan inene dek «Sıralanıyorsun…»). **Açık:** Server ⓘ `ch.icerik.tr.json` aynı 2 satır (Server dilimi; iOS `ayna.py --i18n` + RN ⓘ aynası) → inince web override kalkar · 3 yeni TR satırı sonraki onay okumasına.
- 4. **Yeniden taban 2b7ffe7** (orkestra: 247 ucu = onay 41 §L defter `{}` + `LATER_ROWS` kalktı · Blok 330 web kataloğu düz '). Boş defter çivileri gevşemedi; Blok 325'in 3 satırı **adıyla** dışarıda sayılır (`helpers/tr-onay.ts BLOK_325_ROWS`; başka satır = sızıntı): `w-trial-221` I2 · `w-tr-onay-168` O2 · `w-rol-322` R3 «ledger is empty» (+ R5b override sayfası/`note`/`source` eki) · `w-kesme-330` K3 (o 3 TR anahtar rol sözüyle değişti; geri kalan her değer «taban, ’ → '» kuralında; defter testi aynı adlı istisna). `w-crowd-325` B3 `LATER_ROWS` yerine `BLOK_325_ROWS`; EN `today.queue` çivisi düz ' (330). Yeni metinlerde ’ 0. Mutasyon betiği: M20 bir satır adını yitirir · +M21 başka satır deftere sızar · +M22 325 TR satırına ’ girer; `w-kesme-330` test listesine.
- 5. Kanıt (2b7ffe7 üstünde): hedefli 9 dosya 109/109 (+1 atlandı) · tsc 0 · mutasyon **24/24 HELD**, NOT APPLIED 0, NO COMPILE 0, ağaç temiz · tam `vitest run` `SK_SERVER_DIR=../Server-180` (5 dk load 37.2 < 40, xcodebuild 0) **1427 geçti · 3 kırmızı · 1 atlandı / 1431** (3 = taban: `api-live` klines + `w-ayna-166/180 A1`).
- 6. **onay 45: 3/3** (`DENETIM-TR-ONAY-45-RN-WEB-2026-10-15.md` #5–#7 ONAY, §L web): kayıt `karne/web/tr-onay-45/okuma.json` (anlık d2ee428, defter sırası) · `tr-onaysiz.json` → `{}` · override `tr.durum` → `onayli` · `BLOK_325_ROWS` kalktı, boş defter çivileri saf hâline döndü (`w-trial-221` I2 · `w-tr-onay-168` O2 · `w-rol-322` R3 · `w-kesme-330` defter testi = 2b7ffe7 baytı); `listedOrRead` 45'i de okur. `w-kesme-330` K3'te 3 yeniden sözlenmiş TR değeri adıyla (`REWORDED_325`; değer değişimi, defter satırı değil). **D-4:** override `how` dizisinin tamamı `how.0` «Trades:»ı 02904ccb'de donduruyordu; Server 241 f3fd4ccc «İşlemler:» inince web onu ezecekti. Seçilen yol **daraltma** (Server 241 baytını kopyalamak değil): kopya, öteki satırları yine bir anlık görüntüye çivilerdi; `info-tr-al` kalıbının tek kaynak kuralı (ⓘ metninin evi Server) satırın Server'dan akmasını ister. `info-tr-al.ts`: override'da `null` (alan ya da liste satırı) = Server'ın o yerdeki metni (EN/TR); `null` taşıyan sayfa «daraltılmış»tır: listesi Server'ın satır sayısını korur, Server'la aynı yazılmış değer çalışmayı durdurur (kendiliğinden kapanma: Server aynı sözü söylediği gün override kalkmak zorunda). Eski tam-alan override'lar (W3-fiyat · K9 · BTC Fall) değişmedi. `ch.item.offers` = EN `what`/`how` tümü null · TR `what` + `how.1` yazılı, öteki null. Ölçüm: aynı girdilerle Server 241 f3fd4ccc kökünde ayna `how.0` = «İşlemler: …», `how.1`/`what` bizim satırlar (B4 D-4 çivisi). `info.json` 02904ccb'de bayt bayt aynı (0 dosya yazıldı). Önce kırmızı: d2ee428 kaynaklarıyla yeni testler **10 kırmızı / 78** (`9b8559a`).
- 7. Kanıt (onay 45 + D-4): hedefli 9 dosya yeşil · tsc 0 · mutasyon **26/26 HELD** (M10–M12 onay geri: taslak / onaysiz + boş defter / deftere satır döner · M13 D-4 donması (TR `how.0` 02904ccb satırı yazılır) · M14 EN `what` Server'ın kendisi yazılır · M18 null satır Server'ınki değil · M20/M21/M23 satır sayısı / satır / dize kendiliğinden-kapanma denetimi yok · M24 adlı üçün dışında bir TR değeri yeniden sözlenir (330 K3)), NOT APPLIED 0, NO COMPILE 0, ağaç temiz · tam `vitest run` `SK_SERVER_DIR=../Server-180` (5 dk load 21.3 < 40, xcodebuild 0) **1429 geçti · 3 kırmızı · 1 atlandı / 1433** (3 = taban).

## 2026-10-16 · Blok 330 (dal `w-beat-247` ← 3c67973): KARAR 91 web'in kendi kataloğu düz ' (EN + TR; onay 41 §I c) (orkestra 571a6c0f; Opus 5.5) — main push YOK
- 1. 🔴 nöbet `tests/w-kesme-330.test.ts` (K1 `src/i18n/{en,tr}/*.json` hiçbir değerde ’ yok, `info.json` dahil · K2 hukuki metin istisnası adıyla: yalnız `surface-map.json` `why: "legal"` keep'i kıvrık kalabilir, bugün gereken 0 (ilk açılış uyarısı / Terms / Privacy Server'ın, `src/api/legal.ts`; iki lisans keep'i zaten düz) — liste boş, kendiliğinden kapanır · K3 e8f98c3'te ’ taşıyan dizeler yalnız kesmeyle değişir, başka anahtar/değer kımıldamaz; TR 13 işaret / 11 anahtar / 7 dosya (marka "Satoshi's Keyboard" 10 — büyük harfli `card.title` dahil — + `forge` «Master'ın/ı/a» 3), EN 149 işaret / 135 anahtar / 24 dosya; yalnız işaret değişen TR satırı onaysız deftere girmez · K4 `surface-map.json` yerine yazdığı metin ve keep'ler düz): **5 kırmızı / 10**, tsc 0. Sayım Python `json` (UTF-8), değer bazında.
- 2. 🟢 ’ → ' bayt bayt (Python): TR 13 (account 2 · agent 2 · appbar 1 · forge 3 · fx 1 · legend 3 · terminalScreen 1) · EN 149 (24 dosya) · `surface-map.json` 5 (4 EN yerine-yazma + `forge:ladder.real.pal` keep "Jupiter Perps' cap"); eşleme kalıplarındaki `['’]` kalır (okur, yazmaz; adıyla). Karar: yalnız işaret değişimi metin değişimi sayılmaz → onaysız defter boş kalır (KARAR 91 onaylı kural; onay 41 "kıvrık kesme" ölçütü; 322 R4b/R5b emsali "yalnız kesmeyle değişti" çivisi). Çiviler: `w-d1-baglama` · `w-kucuk-161` B3 · `w-tr-motor-toast` M4 düz kesmeye; `w-tr-onay-forge` `asWeb` iOS'un düz kesmesini artık kıvırmaz; `karne/web/tr-taslak` 4 dosya 11 işaret (EN 10 bugünkü İngilizceye, D4 · TR taslak `fx:cutoff.shielded` 1). **Adlı istisna (Server borcu):** Server `src/features/sk-forge/engel.rules.ts` hâlâ kıvrık (7 işaret; 6e300d8a · 02904ccb · c3c6ef87 · 7e0b755d hepsi) → `w-paket-113` F2 + `w-info-101` F1 karşılaştırması kesme düzleştirilerek, F2'de "borç" çivisi (pinli Server ’ yazar, web yazmaz). Kapsam dışı, adıyla: `src/presenter` (yalnız EN sunum aracı, ürün yüzeyi değil) 2 · `sayiEki.ts` / `surface.ts` iki işareti de okuyan kalıplar. i18n'e dokunan + ’ taşıyan 90 dosya **1137/1139** (`SK_SERVER_DIR=../Server-180`; kalan 2 = `w-ayna-166/180 A1` taban), tsc 0.
- 3. Kanıt: mutasyon `karne/web/w-kesme-330/mutasyon.py` (M1–M3 TR'ye ’ döner · M4–M5 EN'e ’ döner (keep ile) · M6–M7 kesme dışı söz değişir · M8 hiç ’ taşımamış anahtar değişir · M9 surface tablosu ’ yazar · M10 hukuki olmayan anahtar istisnaya yazılır · M11 TR `info.json`a ’ · M12 yalnız işaret değişen satır onaysız deftere · C1–C2 kontrol) **14/14 HELD**, NOT APPLIED 0, NO COMPILE 0, ağaç temiz (`mutasyon-karnesi.txt`, temiz ağaç 5853ae9) · `w-rol-322` betiği temiz ağaçta yeniden **22/22 HELD** (onay 41 adımının kaydı) · tam `vitest run` `SK_SERVER_DIR=../Server-180` (5 dk load 23.8 < 40, xcodebuild 0) **1406 geçti · 3 kırmızı · 1 atlandı / 1410** (aynı 3 taban: `api-live` klines + `w-ayna-166/180 A1`). Kare: **ölçülmedi** (yalnız işaret değişti; 393'te genişlik farkı ’ ↔ ' ölçülemedi). Deneyim kabulü: (1) animasyon değişmedi · (2) ses/haptik değişmedi · (3) anatomi: aynı söz, yalnız kesme glifi · (4) akış değişmedi. iOS/RN: web'i okuyan RN `toren.test.tsx` C4 / iOS `sk_deneme_toreni_guard` C4 anahtarlarında ’ yok (etkilenmez). **Server borcu (ayrı dilim adayı):** `engel.rules.ts` 7 kıvrık ’ (KARAR 91 katalog süpürmesinin dışında kalan .ts).

## 2026-10-16 · Blok 322 (dal `w-beat-247` ← 5bffdf1): KARAR 110 L4 — çevrimdışı «son görülen» · «Sonuçlanmış PnL» · ⓘ TR düz ' (orkestra 571a6c0f; Opus 5.5) — main push YOK
- 1. 🔴 nöbet `tests/w-rol-322.test.ts` (R1 `chart.offline.lastPrice` EN «· last seen …» / TR «· son görülen …» + terminalScreen TR «son fiyat» 0 · R2 `events.settled` «Sonuçlanmış PnL» + `manip.realizedToday` «Bugün sonuçlanan» + web-own TR'de «Kapanmış/Gerçekleşmiş/Gerçekleşmemiş PnL»·«gerçekleşen» 0 · R3 onaysız defter = tam bu 3 satır · R4 `info.json` TR ’ 0, 5bffdf1'deki 44 anahtar/51 geçiş yalnız kesmeyle değişir ve Server info-tr ile bayt bayt: 02904ccb 44/44, 241 71bac92e 43 + adlı istisna `strike.trial.how.3` (241 sayfayı EN dahil yeniden yazdı, ceee0b82; tam aynayla iner, kendiliğinden kapanır)) · `price-feed` EN çivisi "last seen" · 221 I2 + 168 O2 adlı istisna `helpers/tr-onay.ts LATER_ROWS` (Blok 322'nin 3 satırı; başka satır = sızıntı): **10 kırmızı / 58** (4 dosya), tsc 0.
- 2. 🟢 `chart.offline.lastPrice` EN «· last seen ${{price}} · {{age}} ago» / TR «· son görülen ${{price}} · {{age}} önce» · `liveTerminal:events.settled` TR «Sonuçlanmış PnL» · `liveGrowth:manip.realizedToday` TR «Bugün sonuçlanan» (EN aynen) · 3 satır `tr-onaysiz.json`'da (KARAR 81). **ⓘ aynası elle değil, betikle:** `info-tr-al.ts` `SK_SERVER_REF=02904ccb` (Server origin/sk, 220571a1'i içerir; KARAR 91 220fabf4 EN+TR düz ') — elle 44 satır düzeltmek `--check`'i 220571a1 pinli 3 nöbette kırmızıya düşürüyordu (dosya "Do not edit; re-run the script" der). Aynanın getirdiği: TR 44 anahtar yalnız kesme (Server 02904ccb 44/44 bayt bayt; 241 71bac92e 43 + adlı istisna `strike.trial.how.3`) · EN 363 anahtar yalnız kesme · 2 Server satırı EN+TR (`arcade.pool.how.4` «gerçek bir tahmin piyasası» · `vote.markets.how.0` "Pyth" yerine «Zincir üstü bir fiyat oracle'ından fiyat») · `source.json` 02904ccb. Pinler aynayı izler: w-ayna-146 · w-ayna-180 A2 · w-boards-104 · web6-tr · w-tr-klavye-128 · w-kaynak-2 → 02904ccb; EN düz ' çivileri: w-info-101 · w-tr-ayna-2 `CH_GAME` · `surface-map.json` keep "Jupiter's license". **Ölçülen, kapsam dışı:** web'in kendi EN override satırları (`web-overrides.json`) 35 anahtarda kıvrık ’ (KARAR 91; sonraki dilim). i18n'e dokunan 65 dosya **808/810** (`SK_SERVER_DIR=../Server-180`); kalan 2 = `w-ayna-166/180 A1` taban kırmızısı, artık yalnız `source.json` `ref` yazımı ("02904ccb" / origin/sk) — `SK_SERVER_REF=02904ccb` ile 14/14. tsc 0.
- 3. Kanıt: mutasyon `karne/web/w-rol-322/mutasyon.py` **18/18 HELD** (M1–M3 kapsül sözü geri: "last price" / «son fiyat» / «son bilinen» · M4–M6 «Kapanmış» / «Gerçekleşmiş» / «gerçekleşen» · M7 satır defterden çıkar · M8 başka satır deftere sızar → R3 + 221 I2 + 168 O2 (`LATER_ROWS` yutmaz) · M9 TR ayna satırına ’ döner · M10 ayna satırı elle değişir · M11 EN ayna satırına ’ döner · M12 `source.json` 220571a1'e döner · M13–M14 ekran anahtarı çizmez · M15 web 241'in deneme satırını tutar → adlı istisna bayatlar (R4c) · M16 web-own TR satırı «Gerçekleşmiş PnL» der (R2c genişliği) · C1–C2 kontrol yeşil), NOT APPLIED 0, NO COMPILE 0, ağaç temiz (`mutasyon-karnesi.txt`; varsayılan kök `../Server-180`, yoksa "NOT MEASURED" + çıkış 2).
- 4. Tam `vitest run` `SK_SERVER_DIR=../Server-180` (5 dk load 36.9 < 40, ölçülerek) **1391 geçti · 3 kırmızı · 1 atlandı / 1395** (3 = taban: `api-live` klines (canlı 3000) + `w-ayna-166/180 A1`, ikincisi artık yalnız `source.json` `ref` yazımı; +14 test = w-rol-322). tsc 0. Kare: **ölçülemedi** — Vite 5322 açıldı (kendi PID'iyle kapatıldı), Browser pane görünmüyordu (kare üretmedi) ve sayfa önce yasal onay perdesi ister (onay tıklaması yapılmadı); çevrimdışı kapsül feed kesilince, PnL satırları ⓘ canlı panelde oyun durumuyla görünür. Deneyim kabulü: (1) animasyon değişmedi, hitch ölçülemedi · (2) ses/haptik değişmedi · (3) anatomi: kapsül sözü «son fiyat» → «son görülen» (+3 harf; EN "last price" → "last seen" −1 harf), PnL satırı «Kapanmış PnL» → «Sonuçlanmış PnL» (+3 harf), «Bugün gerçekleşen» → «Bugün sonuçlanan» (−1 harf); 393'te sarma **ölçülemedi** · (4) akış değişmedi (aynı anahtar, aynı değerler; ⓘ içerik yalnız kesme + 2 Server satırı). iOS/RN: değişiklik gerekmez (iOS 258 / RN 259 zaten «son görülen»).
- 5. 🔴 orkestra eki (onay: ayna 02904ccb doğru yol; 3 TR satırı onay 39'a): KARAR 91 web'in kendi ⓘ EN'inde — nöbet R5 (`web-overrides.json` EN+TR kıvrık ’ 0 · 27873ab'deki 35 dize / 50 işaret, hepsi EN, yalnız kesmeyle değişir, başka dize kımıldamaz) + R4a sıkılaştı (`info.json` EN'de override istisnası kalktı): **3 kırmızı / 16**.
- 6. 🟢 `web-overrides.json` 35 EN dizesinde ’ → ' (Python, bayt bayt; metin aynı; TR override'larda ’ zaten 0) + ayna yeniden `info-tr-al.ts` `SK_SERVER_REF=02904ccb` (EN `info.json` 35 anahtar). Kıvrık kesmeyi çivileyen testler düz kesmeye: yok (hiçbir test override'ın kıvrık metnini çivilemiyordu). i18n'e dokunan dosyalar 67 dosya **852/854** (`SK_SERVER_DIR=../Server-180`; kalan 2 = `w-ayna-166/180 A1` taban, `ref` yazımı); tsc 0.
- 7. Kanıt (ek): mutasyon **21/21 HELD** (+M17 EN override'a ’ döner → R5a/R5b/R4a + `--check` pinleri · M18 override sözü kesme dışında değişir → R5b + pinler · M19 TR override'a ’ girer → R5a/R5b), ağaç temiz · tam `vitest run` `SK_SERVER_DIR=../Server-180` (5 dk load 24.2 < 40) **1393 geçti · 3 kırmızı · 1 atlandı / 1397** (aynı 3 taban). Web ⓘ'de kıvrık ’ artık 0 (TR + EN + override).
- 8. **onay 41: 3/3 ONAY** (`DENETIM-TR-ONAY-41-SERVER-WEB-2026-10-15.md` §F #11–#13 · §L web; kayıt `karne/web/tr-onay-41/okuma.json`, anlık e8f98c3): `tr-onaysiz.json` → `{}` (web onaysız defteri 0) · adlı istisna `helpers/tr-onay.ts LATER_ROWS` kalktı, `listedOrRead` onay 41 kaydını okur · `w-rol-322` R3 ters kural (kayıt 3/3 ONAY + e8f98c3 defteriyle bayt sıra · defter boş · pending değil · `LATER_ROWS` yok) · `w-tr-onay-168` O2 + `w-trial-221` I2 → defter `[]` (istisnasız). Önce 🔴 3/51 (R3 · O2 · I2), sonra 🟢; ledger'ı okuyan 11 dosya **190/190** (`SK_SERVER_DIR=../Server-180`). Mutasyon betiği: M7 okunan satır boş deftere döner · M8 başka satır sızar · +M20 `LATER_ROWS` geri gelir → **22/22 HELD** (kirli ağaçta ölçüldü; temiz ağaçta 5853ae9 yeniden 22/22, kayıt `karne/web/w-rol-322/mutasyon-karnesi.txt`).

## 2026-10-15 · Blok 293 (dal `w-beat-247` ← 17a7a85): deneme bitiş sineması "Forge" → "Quantum Reforge" (KARAR 57 f; iOS c0b55249 EN+TR bayt bayt) (orkestra 571a6c0f; Opus 5.5) — main push YOK
- 1. 🔴 nöbet `tests/w-forge-293.test.ts` F1–F5 (EN üç satır = iOS · TR üç satır = iOS, `goToForge` pending değil + onaysız defterde + taslak satırı yok · sinemada "Forge them"/"the forge" yok · bileşen üç anahtarı çiziyor · iOS c0b55249 kanonu): **4 kırmızı / 5** (F4 yeşil).
- 2. 🟢 EN `fx:trialEnd.aiPlus/aiZero` "Forge them" → **"Reforge them"**, `trialEnd.goToForge` "Go to the forge" → **"Go to Quantum Reforge"** · TR `goToForge` **"Quantum Reforge'a git"** pending'den çıkıp `tr/fx.json`'a girdi (iOS `deneme269_onaysiz_tr.txt` ile aynı söz) + `tr-onaysiz.json › fx` (KARAR 81; yazan onaylamaz) + taslak satırı `karne/web/tr-taslak/fx.json`'dan kalktı (D3). aiPlus/aiZero TR zaten iOS ile aynıydı. Defteri sayıyla çivileyen iki arşiv nöbeti dar ve adlı istisnayla: `w-trial-221` I2 + `w-tr-onay-168` O2 "sonraki blokların satırı" (`fx:trialEnd.goToForge`) dışarıda sayar. Hedefli 6 dosya 87/87; tsc 0; i18n dokunan 59 dosya 757/761 — kalan 2 kırmızı `w-ayna-166/180 A1` (`info-tr-al --check`) **tabanda da kırmızı** (stash ile ölçüldü; 221'in bildirdiği Server 02904ccb ⓘ aynası).
- 3. Kanıt: mutasyon `karne/web/w-forge-293/mutasyon.py` **13/13 HELD** (M1–M4 EN eski/yanlış ad · M5 TR pending'e döner · M6/M9 TR "Forge" · M7 defterden çıkar · M8 taslak satırı döner · M10 sinema anahtarı çizmez · M11 deftere başka satır sızar → 221 I2 + 168 O2 kırmızı (adlı istisna yutmaz) · C1–C2 kontrol yeşil), NOT APPLIED 0, NO COMPILE 0, ağaç temiz (`mutasyon-karnesi.txt`). Tam `vitest run` (5 dk load 23.3 < 40) **1374 geçti · 1 atlandı · 4 kırmızı / 1379**: `w-ayna-166/180 A1` (tabanda da) · `api-live` klines (canlı 3000, web kodu değil; 221'de de) · **`w-saat-test` C2 = Blok 247'nin kaçağı** (`tests/w-beat-247.test.ts` stub `serverNow: new Date()` REAL_CLOCK tablosunda yoktu; 247 tam süiti ölçememişti) → `REAL_CLOCK`'a 1 satır, gerekçesiyle (göreli: stub sunucu saati = testin kendi saati, trial null); kaydırılmış anlarda yeşil olduğu **ölçülmedi**. Sonra 16/16 (+1 atlandı). Kare: **ölçülemedi** — deneme bitiş sineması oturum + sunucu denemesi ister (`SK_TRIAL_ENABLED` Reader 0α + `VITE_FIREBASE_*` yok); metin F1–F5 ile bayt bayt. Deneyim kabulü: (1) animasyon değişmedi, hitch ölçülemedi · (2) ses/haptik değişmedi · (3) anatomi: düğme sözü uzadı ("Go to Quantum Reforge" 21 harf / "Quantum Reforge'a git" 21 harf); 393'te sarma **ölçülemedi** (kare yok) · (4) akış değişmedi (düğme yine Forge rotasına gider). **iOS/RN istisnası kalkmalı:** iOS `sk_deneme_toreni_guard.py` `AD_YASASI` + RN `toren.test.tsx` 348–350 web değerini ("Forge them" / "Go to the forge") çiviliyor → bu dal birleşince kırmızı verir, silinmeli.
- 4. 🔴 onay 27 eki (orkestra; `DENETIM-TR-ONAY-27-2026-10-15.md` §A #1 · §L web): nöbet F6 — TR `fx:trialUnlock.aria` «{{tier}} deneme klavyesi açıldı» (iOS 945ee167 ile bayt bayt, `%@` = `{{tier}}`), EN aynen, onaysız defterde: **2 kırmızı / 7**.
- 5. 🟢 TR `fx:trialUnlock.aria` «Deneme {{tier}} açıldı» → **«{{tier}} deneme klavyesi açıldı»** (2a258de'nin onayı onay 27 ile yeniden açıldı) + `tr-onaysiz.json › fx` (KARAR 81); 221 I2 + 168 O2 adlı istisnasına bu satır da eklendi. Hedefli 6 dosya 89/89.
- 6. Kanıt (onay 27 sonrası): mutasyon **15/15 HELD** (+M12 aria eski söz → F6 · M13 aria defterden çıkar → F6; M7/M11 çapası iki satırlı deftere taşındı), ağaç temiz · tsc 0 · tam süit `SK_SERVER_DIR=../Server-180` (5 dk load 33.6 < 40) **1377 geçti · 3 kırmızı · 1 atlandı / 1381** (3 = 221'in taban kırmızıları). VoiceOver'ın yeni satırı okuyuşu **ölçülemedi** (kare yok).
- 7. 🔴 onay 28 (`DENETIM-TR-ONAY-28-2026-10-15.md`: ONAY 2 — aria · goToForge): F2/F6 ters kural (`not.toContain`; TR sözleri çivili kalır) → **2 kırmızı / 7** (defter henüz eski).
- 8. 🟢 **onay 28 + 29 tek commit** (`DENETIM-TR-ONAY-28-2026-10-15.md` fx ONAY 2 · `DENETIM-TR-ONAY-29-WEB-2026-10-15.md` strike 3 + wallet 2 ONAY 5 · DÜZELT 0 · SOR 0; iOS feda-266 = RN rol-272 = web bayt, 3 satır; noField/closed.build yalnız web rolü): `tr-onaysiz.json` → **`{}`** (dosya kalır; web defteri 0). Kayıt `karne/web/tr-onay-29/okuma.json` (7 ONAY, 168 biçimi + satır başına `kaynak`); `helpers/tr-onay.ts › listedOrRead` bu kaydı da okur. `w-tr-onay-168` O2 ters: beş satır onay 29'da ONAY ve defter `[]` (O3/O5 metin çivileri kalır) · `w-trial-221` I2 `toHaveLength(0)` · 293'ün adlı istisnaları gereksizleşti, silindi. Hedefli 10 dosya 172/172; tsc 0.
- 9. Kanıt (onay 28 + 29): `w-forge-293` mutasyonu **15/15** (M7/M13 ters: goToForge/aria deftere döner → 🔴; M11 boş deftere satır sızar → 221 I2 + 168 O2 🔴) · `w-tr-onay-168` mutasyonu **16/16** (M1–M3 ters: okunmuş satır deftere döner → 🔴; +M14 `identity.ai`; kök `SK_SERVER_DIR=../Server-180 SK_SERVER_REF=220571a1` — betiğin varsayılan Server-146 @ 6e300d8a kökünde `i18n-parite` tabanda 🔴, test kendisi 220571a1'i istiyor) · tam süit `SK_SERVER_DIR=../Server-180` (5 dk load 36.2 < 40, ölçülerek) **1377 geçti · 3 kırmızı · 1 atlandı / 1381** (3 = taban). Web onaysız defteri **0**.
- 10. `karne/web/w-tr-onay-168/mutasyon.py` varsayılan kökü `../Server-180` @ 220571a1 (orkestra onayı); kök yoksa ya da HEAD ref'i taşımıyorsa "NOT MEASURED" + çıkış 2 (sessiz yeşil yok; iki yol elle sınandı: `../yok` ve Server-146 @ 220571a1 → 2).

## 2026-10-15 · Blok 247 (dal `w-beat-247` ← w-trial-221 d34b9c1): uyanış vuruşları (beat) sunucuya — web-only hesapta `complete` 409 `ONBOARDING_NOT_STARTED` kapanır (orkestra; Opus 5.5) — main push YOK

- 1. 🔴 nöbet `tests/w-beat-247.test.ts` (K1-K3 Server 02904ccb sözleşmesi · A1-A4 akış · E1 eksiltme yok): 9 testte 5 kırmızı (K1 A1 A3 A3b A4), 4 yeşil (K2 K3 A2 E1).
- 2. 🟢 `src/api/strike.ts` +`postOnboardingBeat` · `src/screens/onboarding/complete.ts` beat aboneliği (ateşle-unut, oturumla) + "Open the terminal"da `arcade-result` beklenip sonra `complete` (uid değişirse durur). 9/9; w-trial-221 18/18; tsc 0; eslint 0 hata (dokunulan dosyalar 0 uyarı).
- 3. Kanıt: mutasyon **4/4** (M1 abonelik yok → A1 · M2 sıra yok → A3 A3b A4 · M3 uid denetimi yok → A4 · M4 beat ucu yanlış → K1 A1 A3 A3b A4); M5 (`postBeatOnServer` oturum denetimi yok) yeşil kaldı = eşdeğer mutant, `api/client.ts` `auth` kapısı oturumsuz isteği `signed-out` ile zaten durduruyor (A2 iki kat korunur). Tam `vitest run` **ölçülemedi — 5 dk load 50 dk boyunca 40 altına inmedi (44.9–555, son 81.2)**; karşılaştırma tabanı 221: 1361 · 1 atlandı · 3 kırmızı. Kare: görünmez kayıt; ölçülemedi — `SK_TRIAL_ENABLED` Reader 0α + `VITE_FIREBASE_*` yok. Deneyim kabulü: (1) animasyon ölçülemedi — görünür yüzey değişmedi, istek ateşle-unut, oyuncu akışını beklemez (yalnız "Open the terminal" sonrası `complete` bir beat isteği kadar geç gider, ekran geçişi beklemez) · (2) ses/haptik değişmedi · (3) anatomi değişmedi (metin, düğme, rol yok) · (4) akış: web-only hesapta `complete` artık 409 almaz (A3 stub kanıtı); gerçek sunucuyla elle ölçülemedi (sign-in env yok). Sıra seçimi: son beat (`arcade-result`) beklenir, sonra `complete` — 409 sonrası yeniden deneme yerine; tek sabit sıra, hata kodu ayrıştırma yok.

## 2026-10-15 · Blok 221 (dal `w-trial-221` ← main 8c6fb61): deneme (trial) saati sunucuya — `StrikeStage.pick → grantTrial` yerel KALIR, kaynak Server `guide.trial` (orkestra 60d975c2; Fable 5.1 · High) — main push YOK

**Mimari notu:** `WEB-TRIAL-MIMARI-NOTU.md` (ilk tur, kodsuz; §4–§8 uygulandı). **Server değişikliği yok** (uçlar 02904ccb'de var).
- 🔴 `4ad10aa` nöbet `tests/w-trial-221.test.ts` K1–K4 (Server kaynağı 02904ccb: `DenemeDurumu` alan adları · `/onboarding/complete` route · WS `'trial'` sebebi · replay kodlarının EN+TR satırı) · A1–A8 akış · E1–E3 eksiltme yok · I sözcükler (18 test).
- ✅ `b660a26` ürün: `api/strike.ts postOnboardingComplete` · `screens/onboarding/complete.ts` ("Open the terminal" → `POST /sk/onboarding/complete`, iOS `tamamlaYaz` paritesi; kaybolursa oturum başına bir kez `GET /sk/onboarding completed:false` → yeniden) · `store/sunucu/ilerleme.ts refreshGuide` · **`store/sunucu/deneme.ts`** (faz yok/canlı/bitiyor/bitti/replay sunucu anlarından **oyun saatiyle** — `core/clock.ts` zaten `GET /sk/time` kaymasını taşıyor, ayrı `serverNow` skew gerekmedi; geçiş dedektörü: `unlocked` büyüdü (atMs>0) → sinema 1, `ended` → sinema 2, replay klavyesi geldi/gitti → aynı sinemalar `replay:true`; ilk cevapta sinema yok; `dueAtMs` anında bir `fetchGuide`; WS `sk:wallet {reason:'trial'}` → `fetchGuide` + `refreshKeyboardSlots`; `chipTrial`: **sunucu `trial` cevapladıysa tek kaynak sunucu, cevaplamadıysa (null/404/offline) bugünkü yerel yol**) · `AppBar` çipi `chipTrial` okur · `TrialUnlockCinematic` sunucu tetiğinde "Equip" → `equipKeyboard` (S2-b' slot; red = `serverRefusal` satırı) · `TrialEndCinematic` sunucu tetiği · `engine.ts`: sunucu cevaplıyken yerel fazlar sessiz (`localTrialShows`).
- ✅ `6023f32` A7 engine'i de tutar (mutasyon M7 yeşildi → kapatıldı) · `4a06f94` theme-lint sızıntı satırı 198→205.
- **Eksiltme yok:** `StrikeStage.tsx:117 grantTrial`, `engine.ts` deneme bloğu, yerel `replayTrial`/presenter, `tests/trial.test.ts` olduğu gibi. **Kalkış ölçütü** (ayrı blok, Reader "ilerle"): notun §5 — dev `SK_TRIAL_ENABLED` açık + web hesabında `GET /sk/path › trial ≠ null` + bu nöbet yeşil + elle deneme + sunucuda `sk-trial:<uid>` mutasyonu.
- **Kanıt:** tsc 0 · eslint 0 hata (ArcadeStage'in 8 uyarısı önceden var) · ad-tarama 0 · `vitest run tests/w-trial-221.test.ts` **18/18** · mutasyon **8/8 kırmızı** (saat→Date.now · ilk cevap sinema · grantTrial sil · dürtü 'trial' yok say · sunucu bitti ama yerel çip · complete POST'u sil · engine sessizliği · bitiş tetiği sil; kontrol 18/18) · tam süit `SK_SERVER_DIR=../Server-180 SK_SERVER_REF=220571a1` **1361 geçti · 1 atlandı · 3 kırmızı / 1365** = `w-ayna-166 A1` + `w-ayna-180 A1` (`info-tr-al --check` 3 bayat: ../Server origin/sk **02904ccb = Server 206 ⓘ** indi, web aynası ayrı dilim) + `api-live` klines (canlı 3000 `fetchKlines('BTC')` red — web kodu değil); varsayılan kök aynı 3 (benim theme-lint kırmızım düzeltildi).
- **Kareler** `karne/web/w-trial-221/kareler/` (`kare.mjs` + `kare.json`; kendi PID'li Vite **5251** → gerçek yerel API 3000 ve Vite **5252** → kapalı port 9 (gerçek bağlantı kesimi), başsız Chrome **9251**; üçü `kill <PID>` ile kapatıldı, portlar 000 doğrulandı), 393 EN/TR, 12 kare, taşma 0, konsol hatası 0: `guide-real` (oturum yok → çip GUIDE/REHBER, sunucu sorulmaz) · `chip-local` "TRIAL 23:57 · Paragon" / "DENEME 23:57 · Paragon" · `chip-ending` "TRIAL ENDS 0:21 · Legendary" / "DENEME BİTİYOR 0:21 · Legendary" · `unlock-cinema` "MINUTE 10 · TRIAL KEYBOARD UNLOCKED · Ancient · Equip it" / "10. DAKİKA · … · Kuşan" (çip "TRIAL 19:57 · Ancient") · `end-cinema` "The trial ends · MINUTE 30" / "Deneme biter · 30. DAKİKA" · `offline` (kapalı port → çip GUIDE/REHBER, uydurma yok). Kareler **yerel yolun** kareleridir (store'un presenter setter'larıyla dakikaya kondu; sahte sunucu cevabı yok).
- **ÖLÇÜLEMEDİ:** sunucu denemesinin kendisi (`GET /sk/path › trial ≠ null` ile çip/sinema) — bu build'de sign-in env yok (`VITE_FIREBASE_*` yok → oturum yok) **ve** 3000'de `SK_TRIAL_ENABLED` global **false** (`/sk/bootstrap`); Reader'da 0α (bayrak açılınca + oturumla elle deneme). Deneyim kabulü: (1) animasyon/efekt: yeni hareket yok (sinemalar aynı bileşen), hitch **ölçülemedi** (başsız) · (2) ses: değişiklik yok (`thock` artık sunucu kuşanma cevabından sonra), **ölçülemedi** · (3) anatomi: çip aynı yerde, EN/TR taşma 0; M0 taslağı yan yana **ölçülemedi** (M0 html'de deneme saati durumuna geçiş yolu bu oturumda aranmadı) · (4) oynanış: sunucu yolu elle **ölçülemedi** (yukarıdaki iki sebep).
- **Aynalar (ayrı dilim):** Server ⓘ `bar.icerik.json:64 bar.trial.prototip` + `strike.icerik.json:31 strike.trial.prototip` ("30 dakikalık deneme ve saati henüz oyunda değil") web'de yanlışlanıyor → Server kataloğu + info-tr (EN+TR) güncellenir, web `info-tr-al` ile alır · iOS: çubukta deneme saati yok (`SKDenemeToreni` boş yuva) · RN: `/sk/onboarding/complete` çağrısı yok — ikisi de ayrı dilim.
- **Açık hüküm (DURUM istisnası):** misafir ("Not now", bağlanmamış) sunucu denemesi görmez (Server D6 tasarımı); bugün yerel Paragon'u görüyor; kalkıştan sonra çipte deneme görmez.
## 2026-10-15 · Blok 252 (dal `w-kesme-252` ← origin/w-hal-239 6c4055d + merge origin/w-ayna-213 0ac2848): KARAR 91 kıvrık ’ aynası ← Server 216 6f7d7cb9 (orkestra local_2bbb2327; Opus 5.5 · High) — main push YOK

**Ölçüm:** 239 ucunda harf arası ’ = **605 satır / 47 dosya** — 213 (5202f88) bunları zaten süpürmüştü ama 239 zincirinde 213 yok. 252 yeniden süpürmek yerine 213'ü birleştirdi (0c833dd; çakışma DURUM.md iki bölüm de kalır · en/account.json `server.signedOut`/`offline` 239'dan, `server.malformed` düz kesmesi 213'ten). Birleşik ağaçta kalan **15**: forge 2 (Server kopyası: EN `MATERIAL_NOT_IDENTICAL` · TR `MASTER_LEVEL`) · sk-core `rules/chat.ts` 3 (web-yerli kalabalık sohbeti) · `rules/agent.ts` 2 (oyuncunun yazdığını eşleyen regex, metin değil — istisna) · sk-core test başlıkları 8 (gönderilmez, kapsam dışı). Server 216 diff'indeki 87 kesmeli parçadan 14'ü web'de var; 12'si zaten düz, kıvrık kalan yalnız iki forge satırı. `index.html` · `public` 0.
**Değişiklik (49c4570):** forge 2 satır = Server 216 `engel.rules.ts` baytı (düz ') · chat.ts 3 satır düz ' (çift tırnaklı dizgi) · `w-ayna-213` SERVER_CURLY istisnası kapandı (boş) · `w-paket-113` ENGEL_REF 6e300d8a → 6f7d7cb9. Yeni metin yazılmadı.
**Kanıt:** tsc 0 · eslint 0 · nöbet `tests/w-kesme-252.test.ts` 3/3 (K1 harf’harf 0 + istisna tam 2 · K2 Server 216 dosyasından git ile) · w-ayna-213 + w-paket-113 + 252 = 55/55 · **mutasyon 7/7** (`karne/web/w-kesme-252/mutasyon.py`; ilk koşu 6/7 → istisna sayımı sıkılaştı) · ad / ev yolu 0.
**Tam vitest** (load 5 dk < 40, `SK_SERVER_DIR=../Server SK_SERVER_REF=origin/sk`): ilk koşu 4 kırmızı — 3 bilinen (w-ayna-166/180 A1 pin · api-live klines) + `w-info-101` F1 tr MASTER_LEVEL (ENGEL_REF 6e300d8a hâlâ ’ yazıyordu) → pin 6f7d7cb9; w-info-101 + w-details-125 + w-paket-113 + 252 = 111/111. Tam süit: **1372 geçti · 1 atlandı · 4 kırmızı / 1377** (ilk koşu; 4. kırmızı pinle kapandı → kalan 3 bilinen). İkinci tam koşu (6a3885b; koşu sırasında load 1 dk 113): 1369 · 1 atlandı · 7 kırmızı = 3 bilinen + kaynak-izi · w-details-125 D2 · btcfall/server-parity ×2 → tek başına 48/48 ve 7/7 yeşil (yük altında zaman aşımı).
**Kare:** görünen değişiklik tek harf (’ → ') ve iki yerde: forge reddi yalnız gerçek bir reddedilen vuruşta (oturum = canlı Firebase misafiri, Reader alanı) · kalabalık sohbeti yalnız sunum build'inde (SIM_CROWD) → **ölçülemedi**; dört başlık: (1) animasyon yok · (2) ses/haptik yok · (3) anatomi değişmez (aynı uzunluk) · (4) akış değişmez.

## 2026-10-15 · Blok 239 (dal `w-hal-239` ← origin/w-defter-220 64b3039): KARAR 93 "bağlı değil" iki hâl — ServerLine (orkestra local_84ed88f2; Opus 5.5 · High) — main push YOK

**Değişiklik (0f4fa6c):** `src/screens/forge/ServerLine.tsx` signed-out dalı → `server.accountRequired` ("Connect your account with Apple or Google first." / "Önce hesabını Apple ya da Google ile bağla."); `account:server.signedOut` anahtarı kalır, EN/TR metni accountRequired ile bayt bayt (Coins · Packs · Anvil bu anahtarı okur → aynı söz). `account:server.offline` EN/TR = Server `m3:durum.offline` "OFFLINE · NOT CONNECTED" / "ÇEVRİMDIŞI · BAĞLI DEĞİL" (uzun açıklama ⓘ `terminal.feed.how.1`'de). **Aynı rol (git grep):** BTC Fall başlık rozeti oturumdan bağımsız hep "OFFLINE" basıyordu, notu "Not connected to your account" → rozet yalnız oturumsuzken, metni hesap cümlesi (`btcfall:status.offline` anahtarı kalır). Taranıp temiz bulunan: AppBar `balances.offline` (yalnız offline/malformed) · community ServerLine (`server.signed-out` kendi cümlesi) · StatusBadge/feed (fiyat akışı, oturumsuz çağrı) · kaynak izi (oturumsuz çağrı; signed-out olamaz) · Terminal/OrderPanel `terminalScreen:server.signedOut` (OFFLINE yok).
**Kanıt:** tsc 0 · eslint 0 · `tests/w-hal-239.test.ts` 4/4 (Server kataloğu `git show origin/sk:src/content/sk/i18n/{en,tr}/m3.json` ile okunur) · **mutasyon 7/7** (`karne/web/w-hal-239/mutasyon.py`) · ilgili süit (i18n-parite · canlı-dil · btcfall · w-defter-220) 82/82 · ad / ev yolu taraması 0.
**Ek (load 5 dk 39.8, 04:23):** tam vitest (`SK_SERVER_DIR=../Server SK_SERVER_REF=origin/sk`) **1355 · 1 atlandı · 3 kırmızı / 1359** — üçü bilinen: w-ayna-166/180 A1 (ayna pini 220571a1) + api-live klines (API 3000 cevapsız). **Kareler** (`karne/web/w-hal-239/kareler/`, başsız Chrome 393, Vite /sk-api → 3000; API 3000 o an cevapsızdı, oturumsuz hâlde istek çıkmaz → kare aynı): `manip-live-signedout-{en,tr}` ENSTRÜMANLAR = hesap cümlesi (ÖNCE: 220 karesi "isn't signed in" cümlesi) · `btcfall-signedout-{en,tr}` başlıkta OFFLINE yok, hesap cümlesi başlığın altında satır (ilk denemede rozet içinde cümle "BTC FALL"ı iki satıra kırdı → rozet yerine `role=status` satırı; mutasyon 8/8) · taşma 0 · konsol hatası 0 · M0 aynı ekran `m0-manip-defter-393.png` (220'den).
**Dört başlık:** (1) animasyon/efekt: yeni animasyon yok; hitch ölçülemedi (başsız Chrome) · (2) ses/haptik: dokunulmadı, web'de haptik yok · (3) anatomi: kart iç düzeni değişmedi; BTC Fall başlık satırı kicker → başlık → durum satırı, M0'da BTC Fall ekranı yok (ölçülemedi) · (4) oynanış/akış: oturumsuz oyuncu her iki yüzeyde aynı eylemi (Apple/Google bağla) okur, AppBar "Hesabı bağla" tuşuyla aynı; BAŞLA çalışır, yerel koşu notu değişmedi.

## 2026-10-15 · Blok 220 (dal `w-defter-220` ← main 8c6fb61): Manipulation Server'ın gerçek emir defterini okur (+ iOS EMPTY BOOK) (orkestra local_d359141b; Opus 5.5 · High) — main push YOK

**Bulgu:** üretim build'inde yerel kopya listesi boş (SIM_CROWD kapalı) → ekran Server ne tutarsa tutsun "BOŞ · PİYASADA HENÜZ TOKEN YOK" diyordu; defter kartı hiç çizilmiyordu.
**Değişiklik:** `src/api/manip.ts` + `fetchManipInstruments` (GET /sk/manip/instruments) + `fetchManipBook` (GET /sk/manip/:inst/book, Server DefterDto alan alan; iOS SKPiyasaServisi ile aynı yollar) · `src/screens/manipBook.ts` (marketView/bookView: asking · ServerLine hâlleri · empty · levels, 8 kademe) · `Manipulation.tsx` gerçek build'de `ServerManipulation`: Server listesi (ticker · ad · durum rozeti `launch:status.*` · eğri fiyatı) + seçili tokenın defteri, 5 sn'de bir (iOS yedek okuması). Boş defter iOS sözü `book.empty` EN "EMPTY BOOK · NO OPEN LIMIT ORDERS" / TR "BOŞ DEFTER · AÇIK LİMİT EMRİ YOK"; orta satır eğri fiyatı + `book.curve` (CURVE/EĞRİ) + `book.spreadLabel` (SPREAD/MAKAS) dolar makas. Hata hâlleri ortak `ServerLine` (oturum yok · OFFLINE · kapalı 404 · uyuşmayan cevap); yerine defter uydurulmaz. Sunum build'i (SIM_CROWD) eski üç sütun, dokunulmadı. Yeni TR 0 (iOS sk onaylı `sk.m3.piyasa.defter.bos/.egri/.makas`).
**Events kapanış paritesi:** Blok 200'de main'e indi (0c46829: 00:00 UTC aç / 12:00 UTC kilit + LOCKED); `w-parite-200` nöbeti bu dalda yeşil — yeniden yazılmadı.
**Kanıt:** tsc 0 · build ✓ crowd-guard 0 isabet (ilk koşu poll anahtarı `manip:book:` yüzünden 1 isabet → 6e07f75) · eslint yeni hata 0 · `tests/w-defter-220.test.ts` 6 kırmızı → 8/8 yeşil (Server DefterDto alanları + rota 02904ccb'den, iOS EN/TR sözü IOS origin/sk'den git ile okunur) · **mutasyon 11/11** (`karne/web/w-defter-220/mutasyon.py`) · tam vitest (SK_SERVER_DIR=../Server SK_SERVER_REF=02904ccb, 6e07f75 öncesi HEAD) **1351 · 1 atlandı · 3 kırmızı / 1355** — 3'ü dal dışı: w-ayna-166/180 A1 (ayna pini 220571a1; o pinle 34/34 yeşil; 02904ccb aynası Blok 213) + api-live klines (canlı API 3000 BTC 1m cevabı; dosyaya dokunulmadı) · ad / ev yolu taraması 0.
**Kareler** (`karne/web/w-defter-220/kareler/`, başsız Chrome 393, canlı API 3000): EN+TR `manip-live-signedout` — ENSTRÜMANLAR kartı ServerLine "oturum yok" cümlesi, eski "token yok" sözü yok, OYUN İÇİ defter yok, taşma 0, konsol hatası 0 · M0 aynı ekran `m0-manip-defter.png`.
**Ölçülemedi:** boş defter / kademe / kapalı (404) / OFFLINE kareleri — yerel API'de `SK_MANIP_ENABLED` kapalı ve tarayıcı oturumu canlı Firebase misafir hesabı açar (Reader alanı); oturumsuz ortak poll hiç sormaz, kapalı port da "oturum yok" der.
**Deneyim kabulü:** (1) animasyon — yeni animasyon yok; kart 5 sn'de yeniden çizilir, hitch ölçülemedi · (2) ses/haptik — yok (iOS kartında da yok) · (3) anatomi — M0 ile aynı yerleşim (başlık · günün tablosu · ENSTRÜMANLAR kartı · pozisyonlar · kayıtlar); M0'da defter kartı yok → M0 ayna dilimi · (4) akış — oturumsuz: dürüst cümle; oturumlu akış ölçülemedi.
**iOS farkı (rapor):** iOS `SKManipDefterKarti` makası `oranYuzde` ile yazıyor, Server `spread` = ask − bid dolar → iOS'ta birim hatası adayı; iOS `SKTokenDurum.rozet` küçük harf bekliyor, Server ACTIVE/GRADUATED/RUGGED büyük harf → iOS'ta hepsi "ON THE CURVE".

## 2026-10-15 · Web Blok 213 — ayna ← Server 206 (sk 02904ccb) + TR onay 4 §L WEB (1)–(6), dal `w-ayna-213` ← `main` 8c6fb61 (Opus 5.5 · High; orkestra local_d359141b dilimi) · **`main`e birleşmedi**

**Ayna:** `info-tr-al` ← Server 02904ccb (`SK_SERVER_REF=02904ccb`, pin önceki bloklar gibi SHA): 267 sayfa · EN 1866 · TR 1866 · pending 0. F1 «a real prediction market takes 1%» / «gerçek bir tahmin piyasası %1 alır» · F13 · KARAR 91 düz kesme gelir. Ayna testlerinin pin'i 220571a1 → 02904ccb (w-ayna-146/180 · w-boards-104 · w-tr-klavye-128 · web6-tr · w-kaynak-2; `helpers/server.ts` notu artık `../Server`).
**§L WEB:** (1) `tr-onaysiz` W1–W5 çıktı (5 → 0) · (2) `terminalScreen order.optional` TR = iOS E1 onaylı sözü «Zarar durdur, kâr al ve izleyen stop isteğe bağlıdır», pending'den çıktı, taslağı kalktı · (3) G-5 EN `ladder.real.pal` «An on-chain perps exchange's cap» (Server ⓘ terminal sözü), `surface-map` sourceTrail keep kalktı; TR üç satır «tavanı» → onaysız deftere girdi (defter = yalnız bu 3) · (4) G-6 `sk-core/rules/community.ts` 6 satır «Bar: on-chain oracle price · verified on the swap router · …»; `urun-yuzeyi` "Jupiter verified" keep'i kalktı · (5) G-7 `surface-map › outside`'dan Pyth düştü · (6) KARAR 91: web katalogları en 149 + tr 13 karakter, `web-overrides.json` 50, `surface-map` rol çıktıları 5, gösterilen kod dizeleri 7 (community 3 · growth 1 · trial 2 · Presenter 2) ’ → '. TR taslakları bugünkü EN'e uydu (9 satır).
**Dar istisna (kendiliğinden kapanır):** `forge:strike.refused.MATERIAL_NOT_IDENTICAL` EN + `MASTER_LEVEL` TR ’ korur — Server `engel.rules.ts` 02904ccb'de hâlâ ’ yazıyor ve web satırı onunla bayt bayt (w-paket-113 F2). `w-ayna-213` L6 iki satırı adıyla tutar; Server süpürünce test kırmızıya düşer → kaldırılır. `demo-zincir`: merdivenin gerçek dünya satırı (yalnız bu anahtar, yalnız bu tam söz) "on-chain" kontrolünden muaf — demo'nun zincirde olduğunu değil başka borsanın tavanını söyler.
**10-15 EK (orkestra local_959cdf00):** `DENETIM-TR-ONAY-6-2026-10-15.md` §C üç forge merdiveni satırını ONAY'ladı (W1 ancientLegendary · W2 primal · W3 pal "…tavanı") → `tr-onaysiz.json` forge 3 → **0** (`{}`). Okuma kaydı `karne/web/tr-onay-6/okuma.json` (0048665, 3 satır, EN/TR = katalog bayt bayt); nöbet `tests/w-tr-onay-6.test.ts` (iOS 229 D1 emsali): önce kırmızı ölçüldü (defter doluyken R2 + R3 ✕), defter boşalınca 3/3 yeşil; `w-ayna-213` L1 artık boş defter ister. Kanıt: tsc 0 · lint 0 hata · 252 (= taban) · vitest 1359 geçti · 1 atlandı · 2 kırmızı (`api-live` klines = canlı API 3000, ortam · `w-info-sunucu-sayac` tam koşuda bir kez, tek başına 7/7 yeşil — bu commit dokunmadı) · mutasyon **12/12** (+M1b onaylı forge satırı defterde → kırmızı) · ad taraması 0.
**Kanıt:** tsc 0 (uygulama + sk-core) · lint 0 hata · 252 (= taban 8c6fb61) · `vite build` ✓ + crowd-guard 0 · vitest (`SK_SERVER_DIR=../Server SK_SERVER_REF=02904ccb`) **123 dosya · 1355 geçti · 1 atlandı · 3 kırmızı** → w-ayna-166/180 A1 yük altında 5 sn zaman aşımı (load 44; üç dosya tek başına koşulunca 166 + 180 yeşil, kalan tek kırmızı api-live) · `api-live` klines: canlı API 3000'de `/market/klines` 10 sn'de cevap vermiyor (bootstrap 2 ms) — ortam, bu dal dokunmadı · yeni `tests/w-ayna-213.test.ts` · mutasyon **11/11 kırmızı**, kontrol önce/sonra yeşil (`karne/web/w-ayna-213/mutasyon.{py,txt}`) · ad taraması 0.
**Kareler** `karne/web/w-ayna-213/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5213 + başsız Chrome 9413, kapatıldı) Forge · Vote · Terminal EN/TR × 393/1440: taşma 0, konsol hatası 0, ekranda ’ 0; Forge merdiveni EN «An on-chain perps exchange's cap» · «50x is Hyperliquid's cap», TR üç «tavanı» çizildi.
**Deneyim kabulü:** animasyon/efekt — değişmedi (yalnız metin) · ses/haptik — kod yolu değişmedi, çıkış **ölçülemedi** (başsız) · anatomi — Forge merdiveni yerleşimi değişmedi; M0 yan yana kare **çekilmedi** · oynanış — değişmedi.
**Ölçülemedi:** Vote aday satırı — web Vote ekranı adayları Server listesinden çizer (D8; oturum ister); `community.ts proposals()` yalnız SIM_CROWD kalabalığında kullanılıyor → ürün ekranında bu metin çizilmiyor, metin yine düzeltildi · Terminal `order.optional` — emir paneli kuşanılmış klavye ister (oturumsuz kare: "Kuşanılı klavye yok") + canlı fiyat ÇEVRİMDIŞI (klines takılı).
**Görüldü, bu dilimde yapılmadı (orkestraya):** (a) Server `src/content/sk/kaynak-izi/kayit.json:4619-4620` hâlâ «Pyth fiyatı, Jupiter verified» / «A Pyth price, verified on Jupiter» (kaynak izi kaydı; G-6/G-7'nin Server tarafı) · (b) Server kod dizelerinde ’ 28 dosyada (ör. `engel.rules.ts` 4, `kavsak.katalog.ts` 15, `kanit-raflari.katalog.ts` 17) — KARAR 91 Server kod süpürmesi; web'in iki istisnası buna bağlı · (c) web Vote/Topluluk adaylarının başlık/etiket metni (sk-core) yalnız EN — kalabalık kipinde TR ekranda İngilizce.

## 2026-10-11 · Blok 200 (dal `w-parite-200` ← w-ayna-180 3b7ebd2): web ↔ Server/iOS parite — Events kapanış günü + defter rozeti (orkestra; Opus 5.5) — main push YOK

**Ölçüm (işten önce):** Server-180 @ 220571a1 `sk-etkinlik/etkinlik.rules.ts` `gununPiyasasi`: openAt = UTC gece yarısı, lockAt = +12 sa (12:00 UTC), resolvesAt = +24 sa (ertesi 00:00 UTC); `etkinlik.service.ts piyasalariKur` kilitten sonra o günün çizgisini kurmaz (`sebep: 'locked'`). iOS origin/sk 50dffdc9 `SK/Ekranlar/Events/SKEventKarti.swift`: "closes in" = `lockAt`'a kalan, kilitliyken `sk.events.kilitli` LOCKED rozeti + tuşlar kapalı, soru saati = `resolvesAt` (00:00). Web 3b7ebd2: `events.ts:53` kapanış = sonraki tam saat + 1 (giriş ve sonuç aynı an). Web'in `/sk/events` istemcisi (`store/events.ts useServerEvents`) vardı ama Events ekranı okumuyordu. Defter: iOS `SKManipDefterKarti.swift:22-23` başlık `sk.m3.piyasa.defter` + rozet `sk.m3.piyasa.defter.gercek` = EN "ORDER BOOK" · "REAL ORDERS ONLY" / TR "EMİR DEFTERİ" · "YALNIZ GERÇEK EMİRLER" (`git -C IOS show origin/sk:CryptoHighway/Localization/{en,tr}.lproj/Localizable.strings` :4566/:4569 · :4392/:4395); web `manipulation:book.title` "ORDER BOOK · IN-GAME" / "EMİR DEFTERİ · OYUN İÇİ".
- 🔴 `d511429` nöbet `tests/w-parite-200.test.ts` E1–E8 · B1–B4 (11 kırmızı, E1 Server kuralı yeşil).
- ✅ `0c46829` Events: sk-core `dayWindow` (= `gununPiyasasi`) · `EventMarket.locksAt` (yoksa = closesAt; eski kayıtlı pazarlar bozulmaz) · `entryClosesAt` · `cryptoMarket(…, window)` closesAt = resolvesAt, locksAt = lockAt. `src/screens/eventLines.ts`: `lineWindow` sunucunun OPEN/LOCKED pazarı varsa onun openAt/lockAt/resolvesAt'ini alır, yoksa kural; `lineToList` kilitten sonra çizgi açmaz (Server `locked`), sunum panelinin erken çözdüğü gün → ertesi gün. Events kartı: sayaç `entryClosesAt`, kilitliyken `events:kilitli` rozeti, EVET/HAYIR + bilet kapalı. `store.buyEvent` kilitten sonra `closed`; motor çözümü `closesAt`'te (00:00). ⓘ `events.page.connects.here` (web-overrides) "full hour after next / saat başı" → Server cümlesi birebir "entries close at 12:00 UTC and each line resolves at 00:00 UTC the next day" / "girişler 12:00 UTC'de kapanır, her çizgi ertesi gün 00:00 UTC'de sonuçlanır" (`info-tr-al` 220571a1, 0 bayat). Pinler kuralı izler: `w-paket-113` soru saati 23:00/01:00 → 00:00 · sk-core `m5` 16:00 → kilit 12:00 + sonuç 00:00.
- ✅ `cb417fb` Defter rozeti: `manipulation:book.title` EN "ORDER BOOK · REAL ORDERS ONLY" / TR "EMİR DEFTERİ · YALNIZ GERÇEK EMİRLER" (iOS sözü birebir; TR iOS tr.lproj'dan, yeni yazılmış TR yok). Doğru olduğu yer: üretim build'i `SIM_CROWD` kapalı → `bookAt` boş defter (KARAR 29, uydurma derinlik yok). Sunum build'inin üretilmiş defteri eski onaylı sözü `book.titleSim` "ORDER BOOK · IN-GAME" / "EMİR DEFTERİ · OYUN İÇİ" ile söyler (eksiltme yok). eslint 0 hata (252 uyarı = taban).
- **Görüldü (önemli):** üretim build'inde (`__SK_SIM_CROWD__` false) `MANIP_INSTRUMENTS` boş → Manipulation `EmptyManipulation` çizer, **defter kartı hiç çizilmez** (kare `manip-empty-*`: sayfada "ORDER BOOK/EMİR DEFTERİ" başlığı 0). Yeni söz web sunucunun gerçek defterini okuduğu gün görünür; bugün oyuncuya görünen yer yok. Sunum build'inde kart çizilir ama defter üretilmiştir → orada "IN-GAME" kalır (doğru söz). iOS boş defterde "EMPTY BOOK · NO OPEN LIMIT ORDERS" der; web'de bu durum yok (defter kartı yok) — ayrı dilim.
- **Kareler** `karne/web/w-parite-200/kareler/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5241 `SK_API_TARGET=http://127.0.0.1:9` + başsız Chrome 9241, ikisi `kill <PID>` ile kapatıldı, kapalı doğrulandı), 393 EN/TR, sayfa saati Date kaydırmasıyla: `events-open` (09:00 UTC: "closes in 2:59:55" / "kapanış 2:59:…", soru "at 00:00 UTC?" / "00:00 UTC'de", EVET/HAYIR açık) · `events-locked` (15:00 UTC: LOCKED / KİLİTLİ rozeti, tuşlar sönük) · `manip-empty`. **6/6 söz bulundu, taşma 0, konsol hatası 0, eski "IN-GAME" defter sözü 0.** Fiyat akışı yok (sunucu yok) → "now $" satırı yok, oran 50¢ (çizgi fiyatı yedeği); BTC çizgisi uygulamanın kendi deposuna sk-core `cryptoMarket` ile yazıldı.
**Deneyim kabulü:** (1) animasyon/efekt: yeni hareket yok; hitch **ölçülemedi** (başsız) · (2) ses/haptik: değişiklik yok; **ölçülemedi** · (3) anatomi: KİLİTLİ rozeti sayaç yerinde, çerçeveli (iOS `SKRozet .cerceve`); EN/TR taşma 0; iOS karesiyle yan yana **ölçülemedi** (sim build koşulmadı) · (4) oynanış: 12:00 UTC'den sonra yeni çizgi açılmaz, kilitli çizgi 00:00'da çözülür (E5/E6 testleri); oturumlu sunucu pazarından saat okuma **ölçülemedi** (Firebase config/sunucu yok, E4 birim testiyle ölçüldü).
**Kanıt:** tsc 0 · vitest (SK_SERVER_DIR=../Server-180 SK_SERVER_REF=220571a1) **122 dosya · 1346 geçti · 1 atlandı · 0 kırmızı / 1347** · varsayılan kök (`../Server` origin/sk) 3 kırmızı = i18n-parite + w-ayna-166 A1 + w-ayna-180 A1 (Server 180 sk'ye inince kapanır; taban 4) · eslint 0 hata (252 uyarı = taban) · `npm run build` ✓ crowd-guard 0 · eklenen satırlarda ad + kullanıcı yolu 0. Mutasyon koşusu bu blokta yapılmadı.
- **TR notu:** yeni TR yazılmadı: rozet iOS tr.lproj'dan, ⓘ cümlesi Server TR `events.page.prototip` parçasıyla mevcut onaylı web cümlesinin birleşimi (web-overrides `durum: onayli` korundu; `tr-onaysiz.json` defteri w-tr-onay-168 O2 ile sabit, dokunulmadı) — bağımsız TR okumasına önerilir.

## 2026-10-10 · Blok 186 (dal `w-ayna-180` ← w-ayna-166 538f836): web ayna ← Server 180 (220571a1) (orkestra 0cfd5750; Opus 5.5 · High) — main push YOK

**Taban** (538f836, Server-180 @ 220571a1): `info-tr-al --check` 3 bayat dosya (en/tr info.json + source.json). Server 180 SOR-J: 11 ⓘ `urun` satırı (web aynalamaz, yapımcı notu) + oyuncuya görünen tek satır `terminal.feed.tradeoffs.1` EN+TR.
- 🔴 nöbet `tests/w-ayna-180.test.ts` A1–A2 · T1–T4 (6 kırmızı).
- ✅ ayna (`info-tr-al.ts`, SK_SERVER_REF=220571a1): `terminal.feed.tradeoffs.1` EN "If Binance goes quiet for 5 seconds, the price shows OFFLINE and trading waits: there is no backup source." / TR "Binance 5 saniye sessiz kalırsa fiyat ÇEVRİMDIŞI görünür ve işlem bekler: yedek kaynak yoktur." · source.json → 220571a1. `--check` 0 bayat. Öbür 10 SOR-J satırı `urun` (aynalanmaz) → fark yok.
- ✅ KARAR 22: `info:terminal.feed.tradeoffs.1` "kept phrase" istisnası (EN "Jupiter prices" + TR "Jupiter fiyatları") bayatladı → silindi (urun-yuzeyi "stale exception fails"); Server 180 `marka/sozluk.json koru` aynı satırı EN+TR sildi (birebir). "Binance" KARAR 22 (c) canlı fiyat kaynağı, istisna gerekmez (urun-yuzeyi yeşil).
- ✅ pinler aynayı izler (169 kuralı): w-ayna-146 · w-boards-104 · w-kaynak-2 · w-tr-klavye-128 · web6-tr (b8bba9fa → 220571a1) · helpers/server.ts "Server-180". w-ns-ayrim · w-paket-113 sabit commit okur (b8bba9fa, içerik 180'de aynı) → yeşil, dokunulmadı.
- **Kareler** `karne/web/w-ayna-180/kareler/info-{en,tr}-393.png`: ⓘ terminal.feed gerçek `InfoSheetBody` (`renderToStaticMarkup`, Dialog.Root açık), build CSS'i, başsız Chrome (file://, kendiliğinden kapanır). DENGELER 2. satır EN/TR yeni metin, taşma 0.
- Mutasyon koşusu bu blokta yapılmadı (değişiklik tek katalog satırı + istisna silme; nöbet T1–T4 doğrudan metni ve istisnayı kilitler).
**Deneyim kabulü:** (1) animasyon/efekt: değişen yüzey metin; hitch **ölçülemedi** (başsız) · (2) ses/haptik: değişiklik yok; **ölçülemedi** · (3) anatomi: ⓘ gövdesi aynı bileşen, EN/TR taşma 0; M0'da bu ⓘ metinleri yok · (4) oynanış: canlı fiyat kesintisi (5 sn → OFFLINE) web'de **ölçülemedi** (sunucu oturumu yok).
**Kanıt:** tsc 0 · vitest (SK_SERVER_DIR=../Server-180 SK_SERVER_REF=220571a1) **121 dosya · 1334 geçti · 1 atlandı · 0 kırmızı / 1335** · varsayılan kök (`../Server` origin/sk, 166/180 yok) 4 kırmızı = i18n-parite + w-ayna-166 A1/A2 + w-ayna-180 A1 (Server 180 sk'ye inince kapanır) · eslint 0 hata (252 uyarı = taban) · `npm run build` ✓ crowd-guard 0 · eklenen satırlarda ad + kullanıcı yolu 0.

## 2026-10-09 · Blok 176 (dal `w-ayna-166` ← w-kucuk-173 82b92db): web ayna ← Server 166 (b8bba9fa) (orkestra local_cad5a3e8; Opus 5.5 · High) — main push YOK

**Taban** (82b92db, Server-166 @ b8bba9fa): 1 kırmızı `i18n-parite` + `info-tr-al --check` 9 bayat dosya.
- 🔴 `5833340` nöbet `tests/w-ayna-166.test.ts` A1–A2 · P1–P2 · G1 · F1–F3 (6 kırmızı).
- ✅ `583707e` ayna (`info-tr-al.ts`, SK_SERVER_REF=b8bba9fa): info EN/TR J1–J9 rol adları (transparency.referral.how.1 · arcade.pool.how.4 · vote.weight.how.1 · vote.company.how.0 · vote.markets.how.0/1 · token.card.how.1 · terminal.leverage.how.6 · events.page.what) · terminal.equip/battery "Quantum Reforge" · strike.offer.how.3/4 TR · arcade/boards/ors `_one/_other` (8 anahtarın 7'si; `train` web'de kopyalanmıyor) · source.json → b8bba9fa. `--check` 0 bayat.
- ✅ `ed7a27b` çoğul çağrı: web 8 anahtardan yalnız `boards:puan`ı çağırıyor → `pointsText(n: number)` = `t('boards:puan', { p1, count: n })` (Server `i18n.cogul` "boards:puan": "p1"); EN "1 pt"/"1,250 pts". Öbür 7 anahtarın web'de çağıranı yok (ölçüldü). Web'in kendi `terminal:tahta.oyuncuTek/Cok` elle çoğulu yerinde.
- ✅ `dfdbd56` G-6: `forge.json` :30 :35 :73 :74 zaten düz (Blok 169); kalan tek kıvrık `inventory.json:67` keyboard.trialNote → "can't".
- ✅ `a6958f7` ilk strike gold'u: `parseOnboardingGate` `firstStrikeRewarded`/`firstStrikeGold` okur (eski sunucuda null) · `loadStrikeGate` hesabın cevabını `firstStrikePaid {uid,…}` olarak tutar · `serverProgress().firstStrike`: SETTLED sonuç → defter cevabı (yalnız aynı uid) → eski kanıtlar (trades). ⓘ strike.offer gold satırı artık sunucu defterinden.
- ✅ `c149e50` KARAR 22: J1–J9'un 18 "kept phrase" istisnası (EN 9 + TR 9) bayatladı → silindi (urun-yuzeyi "stale exception fails").
- ✅ `b4c2866` pinler aynayı izler (169 kuralı): w-ayna-146 · w-boards-104 · w-kaynak-2 · web6-tr · w-tr-klavye-128 · w-paket-113 (ors kopyası; 113 anahtar kümesinde çoğul çift çıplak anahtar sayılır) · w-ns-ayrim (67f42daf → b8bba9fa) · helpers/server.ts "Server-166".
- **Mutasyon ✓** `karne/web/w-ayna-166/mutasyon.py` 10 + 2 kontrol → **12/12 HELD**, NO COMPILE 0, ağaç temiz.
- **Kareler** `karne/web/w-ayna-166/kareler/info-{en,tr}-393.png`: ⓘ arcade.pool (J2 rol adı) gerçek `InfoSheetBody`, build CSS'i, başsız Chrome (kendi PID'li http.server 5273, kapatıldı). Leaderboards puan satırı karede değil (sunucu oturumu yok) → P1/P2 testinde ölçüldü.
**Deneyim kabulü:** (1) animasyon/efekt: değişen yüzey metin; hitch **ölçülemedi** (başsız) · (2) ses/haptik: değişiklik yok; **ölçülemedi** · (3) anatomi: ⓘ gövdesi aynı bileşen, EN/TR taşma 0; M0'da bu ⓘ metinleri yok (M0 ⓘ gövdesi taşımaz) · (4) oynanış: oturumlu strike/leaderboards **ölçülemedi** (Firebase config yok).
**Kanıt:** tsc 0 · vitest (SK_SERVER_DIR=../Server-166 SK_SERVER_REF=b8bba9fa) **120 dosya · 1328 geçti · 1 atlandı · 0 kırmızı / 1329** · varsayılan kök (`../Server` origin/sk, 166 yok) 3 kırmızı = i18n-parite + w-ayna-166 A1/A2 (Server 166 sk'ye inince kapanır) · eslint 0 hata (252 uyarı = taban) · `npm run build` ✓ crowd-guard 0 · eklenen satırlarda ad + kullanıcı yolu 0.
**Görüldü, yapılmadı (mimari, ayrı dilim önerisi):** `StrikeStage.pick → grantTrial` yerel Paragon, web'in yerel 30 dk deneme düzenini başlatıyor (üst çubuk DENEME saati `AppBar` yerel `keyboards`tan · engine `trialPhase` Ancient 10/Legendary 20 açılışı · `TrialUnlockCinematic` · agent/chat çapası). Sunucu denemesi (`deneme.service trialBaslat`, uyanış sonunda) yalnız ⓘ satırlarında (`guide.trial`). Yerel grant'ı kaldırmak sinemayı ve saati düşürür (eksiltme) → önce AppBar + sinema + engine `guide.trial`'a bağlanmalı. `forge.nft` kapalı kaldı.

## 2026-10-09 · Blok 173 (dal `w-kucuk-173` ← w-ayna-146 c7bb1b6): web küçük dilim — Connect account · Forge ⓘ forge.trial · ücret fikstürleri (orkestra local_cad5a3e8; Opus 5.5 · High) — main push YOK

**Ölçüm (işten önce):** (1) `wallet:offer.connect` zaten "Connect account" / "Hesabı bağla" (Blok 160 D1, a008ebe); appbar `connect` aynı. Aynı roldeki son "wallet" sözü: `store.ts openPack` yerel ret cümlesi "Connect a wallet to open packs." (bugün hiçbir ekran okumuyor — Packs sunucuda; okunduğu gün eski sözü çıkarırdı). (2) iOS'ta `forge.trial` ⓘ **düğmesi yok** (`grep -rn forge.trial IOS-ayna-165/` Swift 0; yalnız `forge.icerik.json` sayfası) — M0'da da yok. Web'de sayfa var, çağıran yok: Forge ailesinde tek yetim (öbür yetimler CH/overlay/train, dinamik çağrılı). `forge.nft` de çağıransız ama **bilerek kapalı** (canlı satırları yerel NFT fiyatı + tarayıcı bakiyesi; demo-zincir `CHAIN_INFO_IDS`, KARAR 75 a). DEV `jump.ts grantTrial` yalnız `import.meta.env.DEV` sunucu paneli ve onun `replay` bayrağından erişilir ✓. (3) `SK_FEE_BPS = 10` tek kaynak zaten (Blok 161 F); `openFeeBps: 6` yalnız sk-core'un kendi test fikstürlerinde (perps BTC, trade-log SOL).
- 🔴 `4acf9fe` nöbet `tests/w-kucuk-173.test.ts` C1–C2 · T1–T5 · F1 (6 kırmızı).
- ✅ `0763ac3` (1) ret cümlesi "Connect your account to open packs." (24 kapı satırıyla aynı söz).
- ✅ `c1f92f4` + `5a6ce3f` (2) Forge seçicisi klavye başlığı: liste deneme klavyesi tutuyorsa sağda "TRIAL/DENEME ⓘ forge.trial" (satır kendisi düğme; ⓘ iç içe değil). İlk denemede forge.nft de bağlandı → tam süit demo-zincir 3 kırmızı yakaladı → geri alındı, T5 kapalı kalmasını kilitler.
- ✅ `6381bec` (3) sk-core perps/trade-log fikstürleri `MARKET_BY_ID` okur; açılış ücreti beklentisi 6 → 10 (10 000 × 10 bps). Diğer sabit ücretler tarandı: `DESK_FEE_BPS 10n` (= Server KASA_UCRET_BPS, ayrı kural, 161'de aynalı) · `CURVE.feeBps 100` (launch bonding curve, ayrı kural) · i18n'de "6 bps/0,06 %" 0.
- **Mutasyon ✓** `karne/web/w-kucuk-173/mutasyon.py` 8 + 2 kontrol → **10/10 HELD**, NO COMPILE 0, ağaç temiz.
- **Kareler** `karne/web/w-kucuk-173/kareler/picker-{en,tr}-393.png`: ItemPicker gerçek bileşen, `renderToStaticMarkup` + build CSS'i, başsız Chrome (kendi PID'li http.server 5273, kapatıldı). Firebase config yok → oturumlu Forge ekranı **ölçülemedi**.
**Deneyim kabulü:** (1) animasyon/efekt: yeni hareket yok; ⓘ `infoMode` nabzı mevcut bileşen; hitch **ölçülemedi** (başsız) · (2) ses/haptik: ⓘ sesi yok (mevcut Info ile aynı); **ölçülemedi** · (3) anatomi: başlık + ⓘ = üstteki Master başlığıyla aynı kalıp; EN "TRIAL ⓘ" / TR "DENEME ⓘ" sığar, taşma 0; M0'da seçicide deneme satırı/ⓘ yok (grep 0) · (4) oynanış: ⓘ yalnız deneme klavyesi listelendiğinde; deneme satırı seçilemez kalır.
**Kanıt:** tsc 0 · vitest (SK_SERVER_DIR=../Server-146 SK_SERVER_REF=6e300d8a) **119 dosya · 1320 geçti · 1 atlandı · 0 kırmızı / 1321** · varsayılan kök 1 kırmızı = bilinen `i18n-parite` (eski Server ağacı) · eslint 0 hata (252 uyarı = taban) · `npm run build` ✓ crowd-guard 0 · eklenen satırlarda ad + kullanıcı yolu 0.
**Görüldü, yapılmadı:** (a) iOS'ta da `forge.trial` ⓘ düğmesi yok → iOS dilimi (SKOrsKlavyeSecici kart başlığı) · (b) web/iOS `forge.nft` sunucu satırları gelince açılır · (c) üretim yolunda ilk strike `grantTrial` yerel Paragon ödüncü (StrikeStage.pick) — sunucu deneme ucu Server 166 sonrası ayrı dilim (strike.offer ile aynı kapsam dışı).

## 2026-10-09 · Blok 169 EK (aynı dal `w-ayna-146`): TR onay okuması 3 uygulaması — Denetim Blok 168 §L WEB (1)–(5), (7) + §D + §E, DERSLER KARAR 89 (orkestra local_af16d957; Opus 5.5 · High) — main push YOK

**Kaynak:** `DENETIM-TR-ONAY-3-2026-10-09.md` §A (82 satır: 79 ONAY · 3 DÜZELT W33/W42/W56) · §D (sonuç kartı tek kanon = iOS; "Başa baş" yalnız break-even) · §E (`identity.ai` = iOS `uyanis.kimlik.ai`) · iOS `IOS-i18n-163` 851cba42 `SKUyanis.strings` (salt okunur). (6) info.json J1–J9 / "düz dahil" / "Gold'u" → Server 166 sonrası ayrı dilim, bu turda yok.
- Okuma kaydı `karne/web/tr-onay-168/okuma.json`: 82 satır, 6e84d2d defter sırası, W-numarası + hüküm (denetimin §A tablosundan çıkarıldı; defterle küme ve sıra birebir).
- 🔴 nöbet `tests/w-tr-onay-168.test.ts` O1–O5: 15 test, **13 kırmızı** (O1 kayıt yeşil).
- ✅ kod (`4828586`): `tr-onaysiz.json` **82 → 5** — 79 ONAY çıktı; kalan W33 `strike:result.noField` · W42 `wallet:closed.build` · W56 `wallet:identity.ai` (yeni metinle) + KARAR 89'un yazdığı `strike:result.flat` · `result.lost` (KARAR 81: yazan onaylamaz). Metinler: noField TR "…diğer oyuncuların strike'ları oyun sunucusundan gelir." · closed.build TR "Giriş bu sürümde kurulu değil." · identity.ai EN "The Paragon was on loan for the strike. Reforge your own to keep it." / TR "Paragon strike için ödünçtü. Kalıcı olsun istiyorsan kendininkini reforge et." (= iOS `uyanis.kimlik.ai`; eski "30 dakika benim" bayrak kapalıyken yanlış vaatti) · result.flat EN "Flat: the price held still." / TR "Düz: fiyat yerinde durdu." · result.lost EN "Virtual money — no real money moved." / TR "Sanal para — gerçek para hareket etmedi." (= iOS `uyanis.sonuc.duz` / `.sanal`; "Nothing burned / yanmadı" kalktı, KARAR 10/89). "Başa baş" artık yalnız break-even rolünde (`strike:result.breakEven` · `terminal:karne.basaBas` · ⓘ strike.costs 2 satır).
- ✅ eski nöbetler (`fe54145`): yazan dilimlerin "satırım defterde" iddiası `tests/helpers/tr-onay.ts › ledgerAsWritten()` ile okuma anındaki deftere bakar (w-d1-baglama · w-details-125 · w-kimlik · w-kucuk-161 · w-strike-sunucu); bugünkü defter w-tr-onay-168'in. Eski söz çapaları W33/W42'yi izledi (w-details-125 · w-kimlik · w-strike-sunucu ×2).
- **Mutasyon ✓** `karne/web/w-tr-onay-168/mutasyon.py` (8 test dosyası, 147 test): 13 + 2 kontrol → **15/15 HELD**, NO COMPILE 0, ağaç temiz (M13: yardımcı bugünkü defteri okursa 6 tarihsel test kırmızı).
- **Kanıt:** tsc 0 · `vitest run` (SK_SERVER_DIR=../Server-146 SK_SERVER_REF=6e300d8a) **118 dosya · 1312 geçti · 1 atlandı · 0 kırmızı / 1313** · eslint 0 hata · build ✓ crowd-guard 0 · ad + ev yolu 0.
- **Kareler** `karne/web/w-tr-onay-168/kareler/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5237 giriş yapılandırmasız + `SK_API_TARGET=http://127.0.0.1:9`, başsız Chrome 9417, ikisi kapatıldı), 393 EN/TR, **10/10 söz bulundu, taşma 0, konsol hatası 0, ham anahtar 0, "Nothing burned/yanmadı" 0, "Başa baş: fiyat" 0, "30 dakika benim" 0**: `offer-closed` (closed.build) · `identity` (identity.ai, sunum atlaması) · `result-lost` · `result-flat` · `result-nofield` (Server biçimli SETTLED sonuç CDP ile depoya yazıldı — fiyat akışı yok, oturum yok; gerçek sunucu sonucu değil) · `m0-landing`.
- **Dört başlık:** (1) animasyon/efekt — değişmedi · (2) ses/haptik — değişmedi · (3) anatomi — değişmedi; sonuç kartı alt satırı tek satır daha kısa (flat) / büyük harfle başlıyor (lost), M0 landing yanında · (4) oynanış/akış — aynı; okunan söz: kayıpta "Sanal para — gerçek para hareket etmedi.", düzde "Düz: …", bağlanma sahnesinde Paragon "strike için ödünçtü" (30 dk vaadi yok).
- **Gözlem (bu dilim değil):** sunum atlaması (`jump.ts` identity/strike) `grantTrial` ile üst çubukta "DENEME 29:54 · Paragon" gösterir; gerçek akışta 30 dk deneme yalnız Server `deneme.service.ts` koşullarıyla açılır. Sunum yolu DEV; rapora.

## 2026-10-09 · `w-ayna-146` ← `w-kucuk-161` 6e84d2d: info-tr-al / ors aynası + Server pin ← Server Blok 146 (6e300d8a), worktree `CryptoHighwayApp-w-ayna-146` (orkestra local_af16d957, Web Blok 169; Opus 5.5 · High) — main push YOK

**Kaynak:** Server `Server-146` @ 6e300d8a (salt okunur; ⊇ 136 9a2ed6a2) — Blok 140 TR onay okuması 2 (SOR-2 MASTER_TIER "klavye için" · SOR-3 `ors:secici.trial` "edilemez" · Not-3 engel EN "can't" + ⓘ forge.trial prototip). Ölçüm ortamı her komutta açık: `SK_SERVER_DIR=../Server-146 SK_SERVER_REF=6e300d8a`.
- **Taban** (6e84d2d, Server-146 @ 6e300d8a): 116 dosya · 1285 test · **1 kırmızı** · 1 atlandı. Kırmızı = `i18n-parite` "server group names are used only as verbatim copies": web `tr/ors` `secici.trial` hâlâ "reforge edilmez", Server 146 "edilemez" (aynanın açığı; işin kendisi).
- 🔴 nöbet `tests/w-ayna-146.test.ts` A1–A5: 13 test, **10 kırmızı** (MASTER_TIER TR web'de zaten "klavye için" · Server 146 şablonu "klavye" · edilemez taban sayısı yeşil).
- ✅ (1) ayna + pin: `node scripts/info-tr-al.ts` (SK_SERVER_DIR=../Server-146 SK_SERVER_REF=6e300d8a) → 3 dosya: `source.json` server 9a2ed6a2 → **6e300d8a** (`SERVER_PIN` onu okur) · `tr/ors.json` `secici.trial` "Deneme · reforge **edilemez**" (SOR-3) · `en/info.json` `forge.trial.connects.here` alıntısı düz "can't" (Not-3, KARAR 58 b). 267 sayfa · EN 1866 · TR 1866 · pending 0. `--check` temiz. `tests/helpers/server.ts` "şimdi ölç" ipucu `../Server-136` → `../Server-146`.
- ✅ (2) aynı rol, tek cümle: web'in kendi Forge satırları Server `ors` satırının bayt bayt aynısı — EN `strike.refused.TRIAL` = `ors:engel.trial`, `LEGEND_LOST` = `ors:engel.kayip`, `picker.keyboard.trial` = `ors:secici.trial` (kıvrık ’ → düz '; Not-3'ün web eşi) + kardeşi `picker.keyboard.trialEnded` aynı kesme. TR'ler zaten eşitti. MASTER_TIER TR "{{tier}} klavye için" (web 141'den beri; Server 146'da da) → `w-info-101` + `w-paket-113`'teki dar istisna `aheadOfServer` kendi yazdığı gibi kırmızıya döndü ve **silindi** (her ret yine `engelMetni` bayt bayt).
- ✅ pinler aynayla 146'ya: `w-boards-104` MIRROR · `w-tr-klavye-128` SHA (+ K2: Server şablonu artık "klavye", `ISTISNA_KADEME` yok) · `web6-tr` SHA · `w-kaynak-2` ref · `w-info-101`/`w-paket-113` ENGEL_REF + ors kopyası.
- **(3) Aynı rol taraması (web TR, paket + taslak):** "reforge edilmez" **0** · "reforge edilemez" 13 satır: `ors` engel.kayip · engel.trial · secici.kayipnosuz · secici.trial · `forge` strike.refused.TRIAL · LEGEND_LOST · picker.keyboard.trial · trialEnded · `inventory` keyboard.trialNote · `info` bar.trial.how.1 · forge.master.how.0 · forge.trial.connects.here · strike.trial.how.2 · trial.unlock.how.1. Öğe "Keyboard" (TR) 0 (K1). EN kıvrık "can’t be reforged" kalanlar başka rol, Server da dokunmadı: `inventory:keyboard.trialNote` (web'in kendi notu, Server eşi yok) · ⓘ `bar.trial`/`trial.unlock` (Server aynası).
- **Mutasyon ✓** `karne/web/w-ayna-146/mutasyon.py` (Server-146@6e300d8a, 9 test dosyası, 171 test): 11 + 2 kontrol → **13/13 HELD**, NO COMPILE 0, ağaç temiz.
- **Kanıt:** tsc 0 (src + tests) · `vitest run` (SK_SERVER_DIR=../Server-146 SK_SERVER_REF=6e300d8a) **117 dosya · 1297 geçti · 1 atlandı · 0 kırmızı / 1298** (taban 1285 + yeni 13) · varsayılan kök (`../Server` sk 2676bc5e) 1 kırmızı = `i18n-parite` (eski Server çalışma ağacı; Server 146 + ../Server güncellenince kapanır) · eslint 0 hata (252 uyarı, taban) · build ✓ crowd-guard 0 · eklenen satırlarda ad + ev yolu 0.
- **Kareler** `karne/web/w-ayna-146/kareler/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5236 render-only `VITE_FIREBASE_*=render-only` + `SK_API_TARGET=http://127.0.0.1:9`, başsız Chrome 9416, ikisi kendi PID'iyle kapatıldı), 393 EN/TR, **taşma 0, konsol hatası 0, ham anahtar 0**: `forge-trial-info` (ⓘ forge.trial açık: EN "BU OYUNDA … “Trial keyboards can't be reforged.”" / TR "“Deneme klavyeleri reforge edilemez.”") · `forge` (oturumsuz Forge: merdiven; seçici sunucu ister) · `m0-forge`. **Ölçülemedi:** deneme rozeti ("Trial · can't be reforged" / "Deneme · reforge edilemez") ve TRIAL ret cümlesi ekranda — oturum + deneme klavyesi ister (render-only Vite'ta hesap yok); metinleri testte bayt bayt sınandı. Not: web Forge'da ⓘ forge.trial için düğme yok (sayfa yalnız id ile açılıyor; kare uygulamanın kendi info deposuyla açtı) — ayrı iş adayı, rapora.
- **Dört başlık:** (1) animasyon/efekt — değişmedi (yalnız söz) · (2) ses/haptik — değişmedi · (3) anatomi — değişmedi; ⓘ sayfası M0 forge yanında, satır sayısı aynı · (4) oynanış/akış — aynı; okunan söz: TR deneme rozeti "edilemez" (Server kopyası), EN ret/rozet kesmesi düz (göze neredeyse fark yok).

## 2026-10-09 · `w-kucuk-161` ← `w-taban-160` 7a343c0 (152+151+160): dört küçük düzeltme (ücret 10 bps · strike gold satırı sunucudan · "Reforge" · KARAR 22 kaynak katalogları) + "FKEZ4MKK" teşhisi, worktree `CryptoHighwayApp-w161`, Vite 5227 · başsız Chrome 9407 (orkestra local_bd1189df, Web Blok 161; Opus 5.5 · High) — main push YOK

**Kaynak:** Server `Server-136` @ 9a2ed6a2 + `../Server` origin/sk 2676bc5e (salt okunur; `sk.config.ts` SK_UCRET_BPS 10, `coin-kasa.ts` KASA_UCRET_BPS 10, `strike.service.ts` gold) · iOS `IOS-sozluk-155` 7eba4f03 `uyanis.kimlik.ai` · M0 `DEGISIKLIK-159.md` · DERSLER KARAR 3, 10, 22, 57 (f), 81, 88 · plan §0.3 KAYNAK İZİ + Canlı dil + rol kuralları.
- 🔴 nöbet `tests/w-kucuk-161.test.ts` F1–F4 · G1–G6 · R1–R2 · B1–B4: 17 test, **15 kırmızı** (G1 ve F4 kasa aynası zaten doğru).
- ✅ (1) ücret: sk-core `config/markets.ts` yeni `SK_FEE_BPS = 10` (KARAR 3; Server `SK_UCRET_BPS` aynası, F4 Server kaynağından okur); BTC · ETH · SOL · JUP açılış + kapanış 6 → **10 bps** (dört satır, yerel Terminal · LFA odak · düello · royale · sunum strike'ı aynı tabloyu okur); `jump.ts` `PRESENTER_FEE_BPS = SK_FEE_BPS` (literal 10 ve "6 bps" notu gitti). Aynı rol taraması: `api/coins.ts` `DESK_FEE_BPS 10n` = Server `KASA_UCRET_BPS 10` (F4 ayna; ayrı Server sabiti, değişmedi) · bonding-curve `feeBps 100` başka rol (lansman eğrisi, Server da 100). F1–F4 yeşil, öteki 1273 test değişmedi.
- ✅ (2) ⓘ `strike.offer` gold satırı: yerel `firstStrikeRewarded` (151'den beri kimse yazmıyor) yerine `ServerProgress.firstStrike` (`store/sunucu/ilerleme.ts` `firstStrikeGold`): **paid** = sunucunun bu oturumda cevapladığı SETTLED sonuç (`useOnboarding.outcome`, strikeFlow `settle`) ya da hesabın kaydında `source: 'first-strike'` satırı (`/sk/terminal/trades`) · **open** = oturum yok (hesap yok → strike yok; basış misafiri yapar) ya da kaydın tamamı (`next: null`) strike'sız · **null → "—"** = oturum var, web bilmiyor (VOID gold ödemez, kanıt da değildir). Server'da "ilk strike ödendi mi" alanı yok (`GET /sk/onboarding` yalnız beat), bu yüzden üç kaynak. Yerel bayrak deposu kalır (eksiltme yok), ⓘ okumaz. G1–G6 yeşil.
- ✅ (3) `wallet:identity.ai` EN "Forge your own" → **"Reforge your own"** (iOS 155 `uyanis.kimlik.ai` fiili, KARAR 57 f) · TR "kendininkini forge et" → **"kendininkini reforge et"** (ⓘ `trial.end.how.2` ile aynı söz); TR satırı `tr-onaysiz.json › wallet` (KARAR 81). Cümlenin geri kalanı değişmedi (iOS "The Paragon was on loan for the strike." diyor — ayrı söz farkı, raporda). R1–R2 yeşil.
- ✅ (4) KARAR 22 kaynak katalogları: web'in kendi kataloglarında (info aynası ve brands hariç) ifade tablosunun (`surface-map.json`) yükte yeniden yazdığı **27 EN satır** kaynağında rol adıyla yazıldı — her biri tablonun çizdiği metnin **bayt bayt aynısı**, ekranda değişen söz 0: `account` walletKind.phantom/jupiter/metamask → "Browser extension wallet" · jupiterMobile → "Mobile wallet" · token.solNote · phantom.title/body · `wallet` confirm.passkey.note + confirm.social.body → "…the wallet-connection provider’s infrastructure." · qr.scan "Scan with a mobile wallet" · `launch` page.intro "Bonding-curve launch rules, …" (M0 159 sözleri) + aynı rol: `agent` 7 (swap/perps), `community` vote.lockNote, `growth` 4 (gift), `terminalScreen` 4 (ağ ücreti ödeyicisi · zincir üstü perps borsası · LEVERAGED FLOW). TR'de marka 0'dı; TR walletKind.phantom/jupiter/metamask "Tarayıcı eklentisi cüzdanı" (pending → TR + `tr-onaysiz.json › account`, taslak satırı `karne/web/tr-taslak/account.json`'dan çıktı; `agent` taslağının 3 `en` alanı bugünkü EN'e). KARAR 22 (c) kalanlar: `terminalScreen:token.verified` "Jupiter verified" (veri kaynağı) · `forge:ladder.real.pal` "Jupiter Perps’ cap" (kaynak izi) · varlık adı `name: 'Jupiter'` (JUP). Kod adları (`phantom`, `jupiter-mobile`, `order.jupiterCompare`) kaldı. `urun-yuzeyi` "table changes EN > 0" iddiası → **0** (tablo ağ olarak kalır, kuralları düz dizelerde sınanır). B1–B4 yeşil.
- **Mutasyon ✓** `karne/web/w-kucuk-161/mutasyon.py` (Server-136@9a2ed6a2, 6 test dosyası): 16 + 2 kontrol → **18/18 HELD**, NO COMPILE 0, ağaç temiz (M1–M4 ücret · M5–M9 gold satırı · M10–M12 reforge · M13–M16 marka).
- **Kareler** `karne/web/w-kucuk-161/kareler/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5227 render-only `VITE_SK_WALLET_TILES=on` + `VITE_FIREBASE_*` + `SK_API_TARGET=http://127.0.0.1:9`, başsız Chrome 9407, ikisi kendi PID'iyle kapatıldı), 393 EN/TR, **taşma 0, konsol hatası 0, marka 0**: `offer-info` (ⓘ strike.offer canlı satırlar: oturumsuz "Strike gold = +50 win · +25 otherwise" / "kazanırsan +50 · kazanmazsan +25") · `identity` ("Reforge your own" / "kendininkini reforge et") · `sheet` (karolar: "Browser extension wallet" + "Mobile wallet" / "Tarayıcı eklentisi cüzdanı" + "Mobil cüzdan") · `confirm` (Passkey karosu: "…the wallet-connection provider’s infrastructure." / "…cüzdan bağlantı sağlayıcısının altyapısı tutar.") · `qr` ("Scan with a mobile wallet" / "Mobil cüzdanla tara") · `launch` ("Bonding-curve launch rules, …" / "Bağlanma eğrisiyle lansman kuralları, …") · `price-trace-tap` (iz kodunun 1. dokunuşu) · M0 aynı yüzeyler (`m0-offer-info` · `m0-identity` · `m0-wallet-sheet` · `m0-launch`).
- **(5) Teşhis "FKEZ4MKK" (kod yok):** BTC/USDT kartının altındaki 8 harf **KAYNAK İZİ kodu** — `Landing.tsx:257` `<TraceCode code="FKEZ4MKK">`, kayıt Server `src/content/sk/kaynak-izi/kayit.json` (Binance kamu piyasa verisi), web `content/info/trace.json` 5 sayfa; iOS aynı yerde aynı kod (`IOS-sozluk-155` `NewComponents/Crypto/CoinValue.swift:89` `SKIzKodu("FKEZ4MKK")`). Misafir adı ya da oturum kimliği DEĞİL. Plan §0.3 "KAYNAK İZİ": her gerçek-dünya sayısının yanında 8 karakterlik kod, 1. dokunuş kısa balon, 2. dokunuş kaynak → **anatomiye uygun, hata değil, dokunulmadı**. Ölçüm: düğme (aria "Source trace F K E Z 4 M K K" / "Kaynak izi …"), kutu 66×38 px; kayıt yokken 1. dokunuş "OFFLINE · SOURCE TRACE WHEN CONNECTED" / "ÇEVRİMDIŞI · KAYNAK İZİ BAĞLANTI GELİNCE" (dürüst). M0 `ch-sk-m0.html` aynı kartta kod **yok** (dosyada iz kodu 0) → M0 taslağı plan §0.3'ün gerisinde.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulan yüzeylerde hareket kodu değişmedi (identity satırı aynı daktilo, sheet aynı geçiş); hitch **ölçülemedi** (başsız Chrome) · (2) ses/haptik: identity daktilo tıkları ve karo sesi aynı kod yolu; **ölçülemedi** (başsız, ses çıkışı yok) · (3) anatomi: ⓘ sayfası aynı roller (NEDİR · NASIL ÇALIŞIR · BU OYUNDA · CANLI DEĞERLER · KAYNAK İZİ), gold satırı değer sütununda tek satır; sheet karoları rol başına bir (M0 159 ile aynı: "Browser extension wallet" + "Mobile wallet"); M0 farkları: M0 ⓘ "other players are in-game bots" (KARAR 21 öncesi taslak) ve identity "Forge your own" (KARAR 57 f öncesi), M0 fiyat kartında iz kodu yok · (4) oynanış/akış: teklif → ⓘ → kapat; bağla → karo → onay/QR → geri; /fun/launch açılır. Oturumlu gold satırı ("already paid" / "—") karede **ölçülemedi** (Firebase config + sunucu yok); G2–G5 vitest'te ölçüldü.
**Kanıt:** tsc 0 · eslint 0 hata (252 uyarı = taban) · `npm run build` ✓ crowd-guard 0 · vitest Server-136@9a2ed6a2 **1284 · 1 atlandı · 0 kırmızı / 1285** · varsayılan kök (../Server origin/sk 2676bc5e) **8 kırmızı = bilinen 8 "not merged"** (w-87-ayna 4 · w-odul-kalan 2 · w-keys-hane 1 · i18n-parite 1) · mutasyon 18/18 · eklenen satırlarda ad + kullanıcı yolu 0.
**Görüldü, bu dilimde yapılmadı:** (a) iOS `uyanis.kimlik.ai` cümlenin başı farklı ("The Paragon was on loan for the strike." ↔ web "Paragon is mine for 30 minutes."); yalnız fiil istendi · (b) M0: identity "Forge your own" → "Reforge", ⓘ strike.offer "in-game bots" satırı, fiyat kartına iz kodu (M0 çipi) · (c) Server'da "ilk strike gold'u ödendi mi" alanı yok; oturumlu ve kaydı yüklenmemiş web "—" der — `GET /sk/onboarding`'a `firstStrikeGold` gibi bir alan eklenirse satır her zaman bilir (Server dilimi önerisi) · (d) karo kipinde (`VITE_SK_WALLET_TILES=on`, geliştirici) sheet başlığı "Connect in 3 seconds" / grup "NEW TO CRYPTO" — ürün derlemesinde karolar kapalı, D1 hesap kipi değişmedi.
i18n: Server metni değişmedi → iOS `ayna.py` gerekmez. Web: EN 28 değer (27 marka + identity.ai) · TR 1 değer + 3 anahtar (onaysız defter +4) · pending −3.

## 2026-10-09 · `w-taban-160` ← `w-strike-sunucu` 2a3f556 (151 ⊇ 152): (A) 7 taban kırmızısının teşhisi + sessiz atlama kapandı · (B) D1 bağlama metni "account", worktree `CryptoHighwayApp-taban-160`, Vite 5226 · başsız Chrome 9406 (orkestra local_bd1189df, Web Blok 160; Opus 5.5 · High) — main push YOK

**Kaynak:** Server `Server-136` @ 9a2ed6a2 (salt okunur) · iOS 72a330b9 `SKUyanis.strings` (`uyanis.cuzdan.baslik`, `uyanis.baglanti.bagla`) · ⓘ `info:wallet.connect.title` · DERSLER KARAR 22 (d), 57, 81, 88 · plan §0.3 Uyanış + Canlı dil + rol kuralları.
- **(A) ölçüm:** `origin/sk` (Server ana deposu) = 2676bc5e (10-07), web'in aynaladığı 9a2ed6a2'nin **206 commit gerisinde** (iOS `origin/sk` de 72a330b9'un 377 gerisinde). İki kök, tam süit: **varsayılan kök** (../Server, `origin/sk`) önce 8 / sonra **8 kırmızı** (w-87-ayna 4 · w-odul-kalan 2 · w-keys-hane 1 + i18n-parite 1: ../Server çalışma ağacı) · **Server-136@9a2ed6a2** önce 0 / sonra **0** (1267 · 1 atlandı / 1268). Üç dosya Server-136@pin ile 8/8 koşu 37/37. Orkestra kararı: web kodu eski Server'a göre değişmez, varsayılan `origin/sk` kalır; Server birleşince kırmızılar kendiliğinden kapanır.
- **(A) 15 atlama:** `SK_SERVER_DIR` var olmayan bir yolu gösterince (ör. zsh'de tek değişkende iki atama bölünmez) `PRESENT=false` → w-87-ayna K1/K2 9 + w-odul-kalan I4/C1/C2 5 + w-keys-hane H3 1 = **15 sessiz atlama**, sonuç "22 geçti · 15 atlandı · 0 kırmızı" (ölçüldü, `../Server-YOK` ile birebir). Server karşılaştırması hiç koşmuyordu = sessiz boşluk.
- 🔴 `e0cae9c` nöbet `tests/w-taban-160.test.ts` S1–S4 (S2/S3 kırmızı) → `c0a9a02` `tests/helpers/server.ts`: `serverNote(dir, ref)` (ref aynalanan commit'i içermiyorsa tek cümle: "Server origin/sk (2676bc5e) does not hold 9a2ed6a2 … not merged … closes when it is. Measure the web now with SK_SERVER_DIR=../Server-136 SK_SERVER_REF=9a2ed6a2.") · `serverPresent(dir)` (verilen yol checkout değilse **hata**, verilmemişse CI'da atla). w-87-ayna (artık "manipReasons is not iterable" yok) · w-odul-kalan · w-keys-hane (eski yanıltıcı "web needs the old copy back" yerine) · i18n-parite NOTE taşır. **İddialar ve `origin/sk` varsayılanı değişmedi** (S4 kilitler). `1bb0b86` S3 fırlatmayı ve NOTE kaynağını sınar.
- **(B) D1:** 🔴 `186a979` `tests/w-d1-baglama.test.ts` B1–B6 (6/6 kırmızı; B5 taraması 50 isabet) → `a008ebe`: CTA (üst çubuk + teklif kartı) **"Connect account" / "Hesabı bağla"** · sheet başlığı hesap kipinde yeni `sheet.title.account` = ⓘ başlığı **"Connect your account" / "Hesabını bağla"** (iOS `uyanis.cuzdan.baslik`) · grup başlığı "New to crypto" → açtığı ⓘ'nin başlığı **"Apple or Google" / "Apple ya da Google"** · 24 kapı satırı "Connect a wallet to …" → **"Connect your account to …" / "… için hesabını bağla"** (arcade · arena 2 · vote · events · forge 2 · inventory · launch 3 · lfk 2 · manipulation · packs · chat · terminalScreen 4 · agent 2 · `account:wallet.none` · `liveAccount:starter.waiting`) · `account:wallet.connectHint` EN düğmeyi ekrandaki adıyla anar (TR taslağı güncellendi, pending kaldı) · cüzdan sözleri (başlık, açıklama, New to crypto) + **Passkey karosu ve `confirm.passkey.*` onayı yalnız `WALLET_TILES` arkasında geri** (152'de okuyucusu kalmamıştı) — `sheetCopy(tiles)` / `confirmCopy(kind, tile)`. 27 yeni TR satırı `tr-onaysiz.json`'da; w-details-125 `WRITTEN_LATER` forge 2 satır (T5 tam eşitlik korunur). `634e6ba` eslint tabanı.
  **Dayanak (KARAR 16):** `(Masters kökü) strategic-marketing/Live-Captions&Screens/Strategic Marketing/2 - Full Marketing Project Walkthroughs (2026)/Full Marketing Project Walkthroughs (2026)/Full Marketing Project Walkthroughs (2026)/FULL GMB + SEO PROJECT WALKTHROUGH (2026)/02-ALTYAZI.md` satır 446–453 (ad, yapılan işi söyler) · `…/Strategic Marketing/Live Call Recordings /Student Q&A/COPY DOMINATION CALLS/Replay COPY DOMINATION CALL # 11 - Home Page Design/02-ALTYAZI.md` [2850–2880 sn] (arkasındakini söylemeyen etiket kafa karıştırır) · KARAR 57/88 (bir rol tek söz; iOS/ⓘ kanonu).
- **Mutasyon ✓** `karne/web/w-taban-160/mutasyon.py` (Server-136@9a2ed6a2, 11 test dosyası): 13 + 2 kontrol → **15/15 HELD**, NO COMPILE 0, ağaç temiz (M1 not hep boş · M2 sessiz atlama geri · M3 NOTE boşalır · M4 varsayılan pinlenir · M5–M6 web Server'dan sapar · M7–M13 D1).
- **Kareler** `karne/web/w-taban-160/kareler/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5226 render-only `VITE_FIREBASE_*` + başsız Chrome 9406, ikisi kapatıldı), 393 EN/TR, taşma 0, konsol hatası 0, cüzdan sözü 0: teklif kartı · sheet (hesap kipi) · onay (Apple; passkey sözü yok) · `/fun/forge` üst çubuk (EN 119 px · TR 99 px, kırpılma yok) · M0 aynı sheet + üst çubuk. Kapı satırı karede görülmedi (oturumsuz Forge sunucu satırını gösteriyor); 24 satır B1/B5'te katalogdan ölçüldü.
**Deneyim kabulü:** (1) animasyon/efekt: sheet aynı bileşen, adım geçişi değişmedi; hitch **ölçülemedi** (başsız) · (2) ses/haptik: Passkey karosu eski click/chime kalıbı; **ölçülemedi** · (3) anatomi: M0 ile aynı roller (başlık · açıklama + ⓘ · grup etiketi + ⓘ · seçenek kartı); TR "Hesabı bağla" üst çubukta sığar, sheet açıklaması 2 satır (M0'da da) · (4) oynanış: teklif → sheet → Apple → onay → (canlı Firebase **ölçülemedi**, config yok); "Not now" çalışır.
**Kanıt:** tsc 0 · vitest yukarıda (iki kök) · eslint 0 hata (252 uyarı = taban) · `npm run build` ✓ crowd-guard 0 · eklenen satırlarda ad + kullanıcı yolu 0.
**Görüldü, bu dilimde yapılmadı:** (a) iOS teklif düğmesi `uyanis.baglanti.bagla` "Connect" / "Bağla" — web artık "Connect account"; bir rol tek söz için iOS'un da geçmesi önerilir (iOS dilimi) · (b) yerel `w-taban-160-pin` dalı (push yok): varsayılanı web pinine bağlayan alternatif (A) — orkestra kararıyla uygulanmadı, öneri olarak duruyor · (c) `growth:gift.lead` TR/EN hâlâ mobil cüzdan anlatıyor (KARAR 22 marka satırı ayrı) · (d) kapı satırı oturumlu ekran karesi Firebase config gelince.
i18n: Server metni değişmedi → iOS `ayna.py` gerekmez. Web: EN 27 değer + 1 anahtar · TR 26 değer + 1 anahtar (onaysız defter +27) · pending 0.


## 2026-10-09 · `w-strike-sunucu` ← `w-details-125` 5bff048: First Strike sunucuya (`POST/GET /sk/onboarding/strike`, close), worktree `CryptoHighwayApp-w-strike-sunucu`, Vite 5225 · başsız Chrome 9405 (orkestra local_e43779f3, Web Blok 151 = 148-kod; Opus 5.5 · High) — main push YOK

**Kaynak:** `MIMARI-NOT-WEB-FIRST-STRIKE-2026-10-09.md` §1 sözleşme + §4 plan · Server `Server-136` @ 9a2ed6a2 · iOS `IOS-k88` @ b139eef4 (SKUyanis.strings kanon) · RN `RN-activity-2` @ e5ce519 · DERSLER KARAR 3 · 10 · 81 · 85 · 88. Paralel: web Blok 152 (G · W3-kimlik) — `auth.ts`, `realTx.ts`, `WalletSheet.tsx`, Firebase'e dokunulmaz; oturum yalnız `session.ts` okuyucusundan. Taban: tsc 0 · `vitest run` (Server-136 9a2ed6a2) **1197 geçti · 1 atlandı · 0 kırmızı**.
- 🔴 nöbet `tests/w-strike-sunucu.test.ts` (K1–K4 · A0–A7 · R1–R6 · D1–D2 · I · J): dosya kırmızı (modüller yok: `api/strike.ts`, `onboarding/strikeFlow.ts`).
- **(1) sözleşme ✓** `api/strike.ts`: Server arayüz adlarıyla tipli parser (`parseStrikeOpen` · `parseStrikeState` OPEN/sonuç · `parseStrikeResult` · `parseOnboardingGate`), `| null` yalnız Server'ın null dediği alanda, `waived` yalnız `false` · uçlar `postStrike` / `fetchStrike` / `postStrikeClose` / `fetchOnboardingGate` (`GET /sk/onboarding`, iOS kapısı; `/sk/bootstrap` değil) hepsi `auth: true` · `STRIKE_CODES` · `strikeFailure` (iOS `SKStrikeHatasi.sinifla` / RN `strikeHatasi` bire bir) · `nextPollMs` (1000, son uyanış `remainingMs`). sk-core `StrikeField` = Server alanı (`percentile: number | null`, `top: {handle, pnlPct}[]`, `playersLive`); `strikeField()` üreticisi aynı biçim, `SIM_CROWD` arkasında. LeaderboardSlide tier hücresi kalktı (tip artık taşımıyor; bugünkü `tierName(undefined)` çöküşü).
- **(2) depo + akış ✓** `onboarding.ts`: `gate` (unknown/asking/open/closed) · `strike: { open, live, endsAtMs }` (kalan süre sunucunun `remainingMs`i bu cihazın saatinde) · `outcome: StrikeResult` (yerel `ClosedTrade` kalktı) · `strikeNote` · `closing`. Yeni `onboarding/strikeFlow.ts`: `loadStrikeGate` (oturum yoksa istek 0, kapalı) · `startStrike` (dönüşümden 900 ms sonra POST; ret → teklife dön + not, `modulKapali` kapıyı kapatır) · 1/sn yoklama (cevap yok → kart OFFLINE, sayı null; oturum düştü → teklif + kapalı) · `closeStrike` (uçuşta ikinci basış istek değil; 409 PRICE_OFFLINE → açık kalır + not) · sonuç → `strike-result` + `refresh('wallet')` (gold sunucu defterinde, yerel depo değişmez). Eski çağrı (eski run) cevabı düşer.
- **(3)+(4) StrikeStage + kart + sözler ✓** teklif: kapı açık değilse iki tuş `disabled` + neden satırı (`strike:offer.closed` ya da son retin notu: `error.price` · `error.open` · `error.net`), oturum değişince kapı yeniden sorulur · canlı kart: rozet/giriş/boyut sunucunun açılışından, PnL sunucunun 1/sn işaretinden (`live=false` → "—" + `live.offline`), ısı/kombo/tık sunucu fiyatı değişince, sayaç `endsAtMs`, CLOSE NOW → `closeStrike` (`live.closing`), 409 → `live.noClose` · ücret satırı `live.fee` (`feeBps` + `openFee`, ⓘ `strike.costs` canlı değerleri) · sonuç kartı: `won` → `percentile` null ise `result.first`, sayıysa `result.beat` · KARAR 10 dökümü (`result.gross` · `result.costs` · `result.net` · `result.moved` · `result.breakEven`; sunucunun sayısı, toplama yok) · VOID → `result.void`, döküm/gold yok, "Again?" · **"Costs on us" satırı ve `live.costs` / eski `result.costs` kalktı (KARAR 3)** · sonuç sesi/partikülü sonuç gelince bir kez. i18n: 20 yeni anahtar EN+TR (iOS `SKUyanis.strings` b139eef4 kanonu bayt bayt, yer tutucu hariç; `live.closing` CLOSE NOW rolünde büyük harf), TR'leri `tr-onaysiz.json` `strike`'ta (KARAR 81), pending 0.
- **(5) tablo ✓** `LeaderboardSlide.tsx`: satır `{handle, pnlPct}` (tier sütunu yok) · "players live" = `field.playersLive` (null → satır yok; `useCrowdCount` bu panelden çıktı) · boş alan → `board.empty` + `board.empty.why` + "How it works" (ⓘ `strike.leaderboard` açar) · kendi satırı `getSession()?.handle` ∥ YOU/SEN (yerel üretilmiş cüzdan adı değil; KARAR 88 c "hesap bağlıysa") · sohbet `SIM_CROWD` arkasında aynen. Eski nöbetler yeni biçime: w-details-125 S4 (oturum adı) + T5 (defter = Blok 141 satırları + `WRITTEN_LATER` Blok 151 satırları, tam eşitlik korunur) · w-tr-taslak B1 (oturum adı).
- **(6) sunum yolu ✓** `jump.ts` (`?presenter=1`, DEV): ürün yolu değil; Server biçimini sk-core'dan kurar — `strike-live` durağan kart (açılış + atlama anının işareti; süre bitince kendi sonucuna geçer), `strike-result`/`leaderboard` SETTLED sonuç: gerçek maliyet KARAR 3 oranıyla (`PRESENTER_FEE_BPS` 10 = Server `sk.config` `SK_UCRET_BPS`, J nöbeti kaynaktan okur; web'in yerel piyasa satırı hâlâ 6 bps), `waived: false`, `gross = net + costs`, **gold 0** (hiçbir şey yatırılmaz; `finishFirstStrike` çağrısı kalktı), alan null (SIM_CROWD geliştirici dalında üretici aynı biçimi verir). Atlama koşan sunucu takibini durdurur. Nöbet: SSR çizimi için test içi zustand sarmalayıcısı (sunucu anlık görüntüsü = güncel durum) · J (3 test) · w-saat-test `REAL_CLOCK` += w-strike-sunucu 3 (sahte saat, göreli). **Ara kanıt:** tsc 0 · w-strike-sunucu **31/31** · 24 dosya (w-details-125 · w-tr-taslak · w-saat-test · crowd-* · sk-core) yeşil.
- **Mutasyon ✓** `karne/web/w-strike-sunucu/mutasyon.py` (Server-136 @ 9a2ed6a2, 4 test dosyası: w-strike-sunucu · w-details-125 · w-tr-taslak · crowd-gate): 24 + 2 kontrol → **26/26 HELD**, NO COMPILE 0, NOT APPLIED 0. Koşunun "tree DIRTY" satırı = koşudan önce commit'lenmemiş A3 (önce ağ kopması sırası) + R7 (sohbet SIM_CROWD arkasında) düzenlemesi; fark elle okundu, mutant kalıntısı yok (bu commit'le girdi). M1 yerel `openPosition` · M2 `waived: true` kabul · M3 null yüzde · M4 tier sütunu · M5 ayna 1 saat · M6 THIS MINUTE · M7 okunamayan players live · M8 250 ms · M9 409'da yerel kapanış · M10 gold yerel depoya · M11 sohbet SIM_CROWD dışı · M12 defterden yazan onaylar · M13 VOID'de döküm · M14 kendi satırı hep YOU · M15 brüt burada toplanır · M16 "costs on us" · M17 cevapsızlıkta eski işaret · M18 kapı `/sk/bootstrap` · M19 son yoklama hizasız · M20 STRIKE_OPEN eşlenmez · M21 cihaz sunucunun `endsAt`ini sayar · M22 sunum gold'u · M23 sunum 6 bps · M24 uçuştaki CLOSE iki kez.
- **5 an ✓** `karne/web/w-strike-sunucu/saat-noktalari.txt` (`SK_TEST_NOW`, Blok 135 betiği, Server-136 env): gerçek **1229 · 1 atlandı · 0 kırmızı** · 23:59:30 · 00:00:30 · ay sonu · yıl sonu · +10 gün **1228 · 2 atlandı · 0 kırmızı** (Blok 141'in yıl sonu sallantısı bu koşuda yok).
- **Kareler ✓** `karne/web/w-strike-sunucu/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5225 + başsız Chrome 9405, ikisi de PID ile kapatıldı), 393 EN+TR, 12 kare: taşma 0 · ham anahtar 0 · konsol hatası 0 (401 hariç) · "costs on us/bizden" 0 · "this minute/bu dakika" 0 · boş yüzde 0. **offer-closed** (oturum yok → iki tuş `disabled`, "First strike isn't open yet." / "İlk strike henüz açık değil.") · **result** (sunum atlaması, canlı BTC: döküm gerçek maliyetle, gold yok) · **board-pct** (Server biçimli sonuç CDP ile depoya: "You beat 75% …", döküm +$10.00 / -$7.00 / +$3.00 / +0.161% / 0.140%, tablo 3 tier'sız satır, "3 players live", #2 YOU) · **board-empty** ("Son 24 saatte senden başka strike yapan yok — ilk sensin.", boş tablo + sebep + "Nasıl işler", players live satırı yok) · **void** · **live-offline** ("—" + "Price offline — …", "Real costs: 0.10% per fill · opening paid $5.00"). M0 yanında: `m0-landing.png`.
**Deneyim kabulü:** (1) animasyon/efekt: kart/tablo yayları ve sonuç partikülü aynı bileşenler; ısı/kombo artık saniyede bir sunucu işaretiyle (önceden her tik) — hitch **ölçülemedi** (başsız) · (2) ses/haptik: aynı sesler (tık sunucu işaretinde, sonuç sesi sonuç gelince bir kez); **ölçülemedi** (başsız, web'de haptik yok) · (3) anatomi: 393'te kart döküm satırlarıyla uzadı (5 satır, iOS `SKStrikeDokumu` ile aynı), TR "ilk sensin" satırı 2 satıra sarıyor, taşma 0; M0 kartı "Costs on us" taşıyor (KARAR 3 öncesi taslak — M0 küçük çipi) · (4) oynanış/akış: oturumsuz web'de First Strike tuşları kapalı + neden (iOS/RN ile aynı dürüst hâl); oturum + modül açıkken aç → 1/sn → sonuç → tablo sunucudan. **Uçtan uca gerçek sunucuyla ölçülemedi (G + Firebase config):** web'de oturum yok; G (W3-kimlik, Blok 152) + Reader'ın Firebase web config'i gelince Blok "148-e2e" (yerel 3000, `SK_ONBOARDING_ENABLED allowUserIds`, `GUEST_ENABLED`).
**Görüldü, bu dilimde yapılmadı:** (a) web'in yerel piyasa tablosu (`sk-core/config/markets.ts` BTC `openFeeBps: 6`) Server'ın KARAR 3 oranı 10 ile çelişiyor — sunum yolu Server oranını kullanıyor (J nöbeti), tablonun kendisi başka yüzeyleri besliyor → ayrı dilim · (b) ⓘ `strike.offer` canlı satırı "gold" durumunu yerel `firstStrikeRewarded`'dan okuyor; sunucu gold'u yazdığı için bu bayrak artık dönmüyor → satır sunucu bakiyesine/defterine bağlanmalı (ayrı küçük dilim) · (c) RN kendi satırı hep SEN (KARAR 88 c, mimari not §4 RN küçük) · (d) M0 `resultCard()` "Costs on us" + `leaderboardSlide()` tier/sohbet taslak notu (M0 küçük çip).
i18n: Server metni değişmedi → iOS `ayna.py` gerekmez. Web `strike` EN+TR +20 anahtar (iOS kanonu), −1 (`live.costs`), `result.costs` anlamı "Costs"/"Maliyetler" oldu; onaysız +20; pending 0.
- **Yeniden taban ✓** 151 → `sk-w3-kimlik` 7c4596c (Blok 152, orkestra local_bd1189df: birleşme sırası G → 151). Çakışma yalnız DURUM.md (iki bölüm de kaldı, 151 üstte); `tr-onaysiz.json` kendiliğinden birleşti (forge 3 · strike 24 · wallet 20). `node_modules` 152 worktree'sinden APFS klon (`firebase`). Tam süit tabanda **1 kırmızı**: w-kimlik R5 ("Blok 151 dosyaları bu dalda değişmedi" çalışma ağacından ölçüyordu; 151 inince kırmızı olması beklenen kendini kapatan nöbet).
- 🔴 **(7) basışta misafir** nöbeti: w-strike-sunucu A0 (girişsiz derleme → "Sign-in isn't set up on this build.") + G1–G5 (giriş kurulu + oturum yok → tuşlar açık, basış `ensureGuestSession` → kapı → strike; her `reason` tek oyuncu cümlesi EN+TR; modül kapalı → "isn't open yet"; yeni satırlar onaysız + canlı dil) · w-kimlik R5 iddiası 152'nin kendi ucundan (5bff048..7c4596c) ölçülür: **6 kırmızı**.
- **(7) basışta misafir ✓** `strikeFlow.ts`: oturum yok + giriş kurulu (`authStatus() !== 'unconfigured'`) → kapı `guest`, tuşlar açık, basışta istek 0 · dönüşümden sonra `ensureGuestSession()` → başarısızsa teklife dön + `guestNote` (unconfigured → kapı kapalı) → misafir açıldıysa `GET /sk/onboarding` → kapalıysa teklif + `modulKapali` → açıksa POST strike. Oturum zaten varsa ikinci misafir yok. `api/strike.ts › GUEST_NOTE_KEY`: her `reason` tek cümle — `unconfigured` = cüzdanın kendi satırı `wallet:closed.build` (aynı rol tek söz), `offline` = `strike:error.net` (iOS kanonu, cüzdanın `error.unreachable`'ı ile aynı söz), yeni 4: `guest.closed` · `guest.signedOut` · `guest.refused` · `guest.malformed` (EN+TR, TR'ler onaysız defterde; canlı dil: offline/simulated/stale/bayat 0). Girişsiz derlemede teklif nedeni artık "Sign-in isn't set up on this build." (A0); oturumlu ama modül kapalı → "First strike isn't open yet." (A1/G4). Teklif `useAuth` değişince kapıyı yeniden sorar. w-details-125 T5 `WRITTEN_LATER` += 4.
  **Kanıt:** tsc 0 · `vitest run` (Server-136 9a2ed6a2) **113 dosya · 1257 geçti · 1 atlandı · 0 kırmızı** (orkestranın bildirdiği taban kırmızısı 7 — w-87-ayna 4 · w-odul-kalan 2 · w-keys-hane 1 — varsayılan `../Server` kökünde; Server-136 env ile koşuda yok) · eslint 0 hata / 252 uyarı · build ✓ crowd-guard 0 · mutasyon M25–M28 + C1 → **5/5 HELD** (`mutasyon-karnesi-152.txt`; "tree DIRTY" = koşudan önce sahnelenmiş bu commit'in değişikliği, sahnelenmemiş fark 0). Canlı uçtan uca: Firebase web config yok → **ölçülemedi**.

## 2026-10-09 · `sk-w3-kimlik` ← `w-details-125` 5bff048: W3-kimlik — web oturumu (Firebase Web SDK, misafir + Apple/Google bağlama), worktree `CryptoHighwayApp-kimlik`, Vite 5190 · başsız Chrome 9407 (orkestra local_e43779f3, Web Blok 152; Fable 5.1 · High) — main push YOK

**Kaynak:** Server `Server-136` @ 9a2ed6a2 (S-web-1 **yapılmış**: WEB misafirinde `birthDate` isteğe bağlı, WEB kapsamı GUEST_ENABLED + SK_BOOTSTRAP_ENABLED + SK_WEB_ENABLED) · `WEB-MIMARI-NOTU.md` §8 G · `MIMARI-NOT-WEB-FIRST-STRIKE-2026-10-09.md` · DERSLER KARAR 16 · 22 · 36 · 81 · 88 · plan §0.3 Uyanış + Canlı dil. **Ek mimari not:** `MIMARI-NOT-WEB-KIMLIK-2026-10-09.md` (kökte; 09-28 notuyla dört fark: S-web-1 bitmiş · bağlama ucu `POST /sk/wallet/link` zaten web'de (`/users/me/link` çağrılmaz) · oturum okuyucuları hazır · `firebase` 13.0.0 eklendi).
- 🔴 `9bd9b70` nöbet `tests/w-kimlik.test.ts` (K1–K4 Server kaynağından · A1–A13 Firebase sahte · R1–R5): **22/22 kırmızı** (`src/api/auth.ts` yok). `firebase` 13.0.0 · `.env.example` yalnız dört `VITE_FIREBASE_*` adı (değer yok; `.gitignore` `!.env.example`).
- **(1) kod ✓** `7b19d2f`: `src/api/auth.ts` (yeni) — `startAuth` (`onAuthStateChanged` → `setSession` uid + canlı token; `GET /users/{uid}` → `username` → `setSessionHandle`) · **`ensureGuestSession()`** (strike basışının giriş noktası; `signInAnonymously` bir kez → `POST /users/guest { platform: 'WEB' }`, doğum tarihi gönderilmez; 403 GUEST_DISABLED / 404 → `closed`, ağ → `offline`) · `linkProvider(kind, birthDate?)` (`linkWithPopup` Apple `OAuthProvider('apple.com')` email+name | Google → `getIdToken(true)` → `linkWallet` = `POST /sk/wallet/link { provider, birthDate? }` → `accountLinked`; `credential-already-in-use` → `signInWithCredential` o hesaba geçer (§8 G), kimlik bilgisi yoksa `identityTaken`; hata eşlemesi iOS `SKCuzdanHatasi.sinifla` bire bir: proof · emailTaken · birthDate · underage · closed · cancelled · popupBlocked · unreachable). Config dört değer de yoksa hiçbir Firebase çağrısı yok, `status: 'unconfigured'`. `session.ts`: `setSessionHandle` (dinleyici uyanmaz) + `useSession.handle`; imza değişmedi. `WalletSheet.tsx` yalnız bağlama mantığı: Passkey → **Sign in with Apple**, Social → **Google** (`ACCOUNT_OPTIONS`), onay adımı, doğum tarihi alanı yalnız Server BIRTH_DATE_REQUIRED dedikten sonra, başka hesaba geçişte "Continue" adımı; X + cüzdan karoları + QR `WALLET_TILES` (kapalı doğar, `api/config.ts`) arkasında. `main.tsx` `startAuth()` · `Wallet.tsx` handle'ı `useSession`den. i18n `wallet` EN +20 (iOS `SKUyanis.strings` kanonu: kapali · apple · google · alt · hata.iptal/baska/kanit/eposta · strike.hata.ag) + TR +20 → `tr/wallet.json` + `tr-onaysiz.json › wallet` (KARAR 81). **Dokunulmadı:** `StrikeStage.tsx` · `LeaderboardSlide.tsx` · `api/strike.ts` · `sk-core field.ts` (R5 nöbeti). 151'e geçiş notu: `setSession/getSession/subscribeSession` aynen; `useSession` artık `{ uid, handle }`.
- **Mutasyon ✓** `karne/web/w-kimlik/mutasyon.py` (+ `mutasyon.log`): **18/18 RED**, K0 kontrol yeşil, ANCHOR? 0 (M1 misafir gövdesinde doğum tarihi · M2 IOS · M3 üç değer yeter · M4 configsiz anonim giriş · M5 Passkey→Google · M6 Apple email scope'suz · M7 bayat token · M8 GUEST_DISABLED refused · M9 EMAIL_TAKEN→proof · M10 hesaba geçiş yok · M11 kapanan pencere unreachable · M12 handle dinleyici uyandırır · M13 X karosu · M14 karolar açık doğar · M15 uydurma kod · M16 OFFLINE sözü · M17 onaysız defterden düşen TR · M18 çıkışta oturum kalır).
- **Kanıt:** tsc 0 · `vitest run` (SK_SERVER_DIR=../Server-136) **1210 geçti · 1 atlandı · 7 kırmızı / 1220** — 7'si **taban kırmızısı** (`w-87-ayna` 4 · `w-odul-kalan` 2 · `w-keys-hane` 1; 5bff048 `CryptoHighwayApp-w-details-125`te aynı 7, Server-136 ve `../Server` ile; Server aynası, bu dilimin dışı) · eslint **0 hata** (252 uyarı, `no-literal-string` tabanı) · `npm run build` ✓ crowd-guard 0 (38 JS · 40 işaret) · ad-tarama 0 · kişisel yol taraması 0.
- **Kareler** `karne/web/w-kimlik/kareler/` (`kare.mjs` + `kare-A/B/M0.json`; kendi PID'li Vite 5190 + başsız Chrome 9407, ikisi kapatıldı), 393 EN/TR, taşma 0, konsol hatası 0: **A (config yok)** `closed-*`: Connect → sheet tek satır "Sign-in isn't set up on this build." / "Giriş bu derlemede kurulu değil." + Not now · **B (render-only `VITE_FIREBASE_*` değerleri, canlı değil)** `signed-out-*` iki seçenek (Apple · Google, not satırı) · `confirm-*` "Are you sure?" + "Yes, use Apple" · `guest-*` (CDP ile `useAuth` guest + oturum enjekte) aynı seçenekler · `account-*` (enjekte) üst çubukta sunucu adı `ember_line` · `m0-wallet-sheet.png` M0 aynı sheet (taslak: Passkey/Google/X/Apple + cüzdan karoları; web: Apple + Google — KARAR 22 d, §9 D3). **Canlı uçtan uca (gerçek Apple/Google penceresi, gerçek `POST /users/guest`, gerçek bağlama) ölçülemedi:** Reader'ın Firebase web config'i yok (kart Reader maddesi 5).
**Deneyim kabulü:** (1) animasyon/efekt: sheet adımları aynı bileşen; gerçek yolda satırlar olay oldukça gelir (zamanlayıcı yalnız kapanışta 420 ms); hitch **ölçülemedi** (başsız) · (2) ses/haptik: adım başı click, bağlanınca chime (eski kalıp); **ölçülemedi** · (3) anatomi: Option rolü (14 px kalın başlık · 11 px not) ve kapalı satırı (`role=status`, panel-2 kutu) M0'daki sheet ile aynı; 393'te taşma 0, TR not satırı 2 satıra sarıyor (M0'da da) · (4) oynanış: config yok → tek satır + Not now; config var → Apple | Google → onay → gerçek pencere; "Not now" her hâlde çalışır; canlı akış ölçülemedi.
**Görüldü, bu dilimde yapılmadı (D1 metin dilimi):** (a) `wallet:sheet.description` "In-game wallet · nothing is created…" + `confirm.passkey.*` + `confirm.yesPasskey` + `sheet.social.note` artık yalnız `WALLET_TILES` arkasında; `offer.connect` "Connect wallet" / AppBar "Connect" sözü hesap bağlamayı anlatmıyor — D1 karar verir · (b) `roles` okunuyor, presenter kapısı bağlanmadı (W1-adres) · (c) StrikeStage'de `ensureGuestSession()` çağrısı → 151 birleşince ayrı küçük commit · (d) `Reown` sözü `confirm.social.body` EN kaynağında (surface-map yüzeyde değiştiriyor; KARAR 22 nöbeti yeşil).
**Reader'a (canlı deneme için):** Firebase konsolunda web app → `CryptoHighwayApp/.env.local` dört `VITE_FIREBASE_*`; Authentication › Sign-in method: **Anonymous + Google + Apple** açık; Authorized domains'e yerel/alan adı; Apple Services ID + dönüş URL'si. Server yerelde: `GUEST_ENABLED` + `SK_BOOTSTRAP_ENABLED` + `SK_WEB_ENABLED` + `SK_WALLET_ENABLED`.
i18n: Server metni değişmedi → iOS `ayna.py` gerekmez. Web: `wallet` EN +20 · TR +20 (onaysız defter), pending 0.

## 2026-10-09 · `w-saat-yilsonu` ← `w-details-125` 5bff048: yıl sonu test sallantısı (`w-info-sunucu-sayac`) ölçüldü, kökü bulundu, testler sabitlendi, worktree `CryptoHighwayApp-w-saat-yilsonu` (Vite/Chrome yok; orkestra local_e43779f3, Blok 149; Opus 5.5 · High) — main push YOK, **ürün kodu değişmedi**

**Kaynak:** 141 DURUM (b) · Blok 135 `SK_TEST_NOW` düzeneği + 5 an betiği · emsal Blok 134 `w-kaynak-2` (`competition.windowStart` fikstür gününe sabit). Server `Server-136` @ 9a2ed6a2.
- **(1) ölçüm:** düzeltmeden önce yıl sonu anında (`SK_TEST_NOW=2026-12-31T23:59:30Z`) tam süit **13/13 koşu 0 kırmızı** (1196 · 2 atlandı). Test tek başına yıl sınırının iki yanında (12-31 23:59:59.5 · 01-01 00:00:00.5 · 01-01 00:00:30 · 12-31 00:00:30) 4/4 yeşil → yıl sınırı kök **değil**.
- **(2) kök (a) — rastgele dünya tohumu:** `store.ts:93/698` `newWorldSeed()` = `randomSeedHex(8)`, her koşuda başka · `content/info/live/forge.ts:145` `council.seats` son koltuğun (21) gün sayısını bu tohumdan çizer · test `w-info-sunucu-sayac` satırlarda `/\b77\b|\b100\b/` (tarayıcının sayaçları) arar. 20 000 rastgele tohumda son koltuk 41 kez 77, 140 kez 100 → **koşu başına %0,91 kırmızı**; ölçülen kırmızı tohum `39727687048bbdf1` (koltuk 21 = 100 gün). 141'deki tek kırmızı bu: yıl sonu tesadüf.
- **(2) kök (b) — saatli bomba (bulundu, aynı kalıp):** store `competition.windowStart`'ı koşunun (kaydırılmış) saatinden kurar · `live/terminal.ts:41` `cutoffIn` = `nextCutoffAt(windowStart) - ctx.now`, test ise sabit `NOW` (10-08 12:00) verir → "Next cutoff in" gün sayısı takvimle büyür · `w-info-cutoff-klavye:186` `/77|LOCAL/` (sınırsız) → **2026-12-24'te kesin kırmızı** (ölçüldü: `craft.cutoff: expected '77 days 12:00:00' not to match /77|LOCAL/`; gerçek takvimde de aynı gün kırmızı olurdu).
- 🔴 `a3e4066` nöbet `tests/w-saat-yilsonu.test.ts`: Y1 sayac `worldSeed` sabitler + o dünyada koltuk 21 tarayıcı sayacı (77/100/6) değil · Y2 klavye `windowStart` = NOW'ın UTC günü, geri sayım 77 okumaz · Y3 canlı satırları sayı-yokluğu için tarayan her test (sabit NOW + `useGame.getState()`) ikisini de sabitler; liste tam bu iki dosya · Y4 sentetik ısırma. Düzeltmeden önce **Y1–Y3 kırmızı**, Y4 yeşil.
- **(3) düzeltme** `3d8cbb0` (yalnız test): iki dosyanın `beforeEach`'i `worldSeed` (dosya adı) + `competition.windowStart: Date.UTC(2026, 9, 8)` (NOW'ın günü) sabitler · `w-saat-test` `FIXED_DAY`: klavye 1 (yeni) · sayac 1 → 2, gerekçeleriyle. Sonra eski kırmızı anlarında (12-24 · 12-31 23:59:30 · 2027-04-03 = 177. gün) üç dosya **22/22 yeşil**.
- **(4) tarama (bir örnek → hepsi):** tüm `INFO_LIVE` satırları 3 tohum × 4 anda döküldü: 30 satır tohuma ya da ana bağlı. Bunları okuyan testler: `council.seats` (sayac ✓ düzeldi) · `craft.cutoff`/`boards.play` (klavye ✓ düzeldi; `w-info-yerel-kalan` yalnız sabit 2. sütunu okur) · `arcade.page` (yerel-kalan, sabit sütun) · `lfa.board` (w-kaynak-2, 134'te sabit) · `w-info-tr` tüm satırları gezer → 300 rastgele tohumda **0** kırmızı. Sayı-yokluğu iddiası (`not.toMatch(/…\d/)`) yalnız bu iki dosyada.
- **(5) 5 an** `karne/web/w-saat-yilsonu/saat-noktalari.{sh,txt}` (Blok 135 anları + yıl sonu 10 tekrar): gerçek **1201 · 1 atlandı · 0 kırmızı / 1202** · 5 an + 10 yıl sonu tekrar **1200 · 2 atlandı · 0 kırmızı** (16/16).
- **Mutasyon ✓** `karne/web/w-saat-yilsonu/mutasyon.py` (4 test dosyası): 9 + 2 kontrol → **11/11 HELD**, NO COMPILE 0, NOT APPLIED 0, ağaç temiz. M1 ölçülen kırmızı tohum · M2/M3 sayac pinleri gider · M4/M6 klavye pinleri gider · M5 pencere 77 gün ileri · M7 pinsiz yeni tarayıcı test · M8 ürün: koltuk satırı tarayıcı serisi · M9 ürün: son kesim tarayıcı kaydından.
**Kanıt:** tsc 0 · `vitest run` (Server-136 9a2ed6a2) 1201 · 1 atlandı · 0 kırmızı · eslint 0 hata (253 uyarı = taban) · `npm run build` ✓ crowd-guard 0 (38 JS · 40 işaret) · eklenen satırlarda kişisel ad + kullanıcı yolu 0.
**Görüldü, bu dilimde yapılmadı:** (a) `store.ts` `worldSeed` ve `windowStart` test koşusunda da rastgele/gerçek saatli: yeni bir "sabit NOW + store" testi Y3'e takılır (kalıp nöbette) · (b) ürün `cutoffIn` tarayıcının `windowStart`'ını okur; üründe `ctx.now` gerçek saat olduğundan doğru, dokunulmadı.


## 2026-10-09 · `w-details-125` ← `w-saat-test` fefc4fe: Server 125/136 aynası (KARAR 85 `details`) + TR onay okuması 2 (§E/§K web) + KARAR 88 (b)(c), worktree `CryptoHighwayApp-w-details-125`, Vite 5223 · başsız Chrome 9403 (orkestra local_1ba99a12, Blok 141; Opus 5.5 · High) — main push YOK

**Kaynak:** Server `Server-136` @ 9a2ed6a2 (Blok 136 ⊇ 125 details-acik + 127 + 128; `src/content` + `engel.rules.ts` 8ec9b5c8 ile bayt bayt aynı) · `DENETIM-TR-ONAY-2-2026-10-09.md` §E, §G, §K · DERSLER KARAR 23, 81, 85, 88. Taban: `vitest run` (SK_SERVER_DIR=../Server-136 SK_SERVER_REF=9a2ed6a2) **1171 geçti · 1 atlandı · 0 kırmızı**.
- **(0) pin ✓** 🔴 `fee0038` (4 kırmızı: w-boards-104 · w-kaynak-2 · w-tr-klavye-128 K3 · web6-tr `--check`) → `b246a1a` `info-tr-al` ← 9a2ed6a2: yalnız `source.json` pini değişti (ⓘ/ors/boards içeriği aynı). Pinler: w-boards-104 MIRROR · web6-tr · w-kaynak-2 · w-paket-113 ors kopyası + ENGEL_REF · w-info-101 ENGEL_REF · w-tr-klavye-128. Arşiv karneleri (`karne/web/*/mutasyon.py`, `saat-noktalari.sh`) kendi pinlerinde kaldı; bu dilimin koşuları env ile.
- 🔴 `7e0ec2e` nöbet `tests/w-details-125.test.ts` (D1–D5 · T1–T5 · S1–S5): **18 kırmızı / 8 yeşil** (yeşiller: Server kaynak satırları 9a2ed6a2'de + EN sırası + SIM_CROWD kapısı + kendi satırı kuralı zaten doğru).
- **(1) KARAR 85 aynası ✓** `031612b`: `api/client.ts › saidByServer(r, lang)` (iki dil de doluysa `details.<dil>`, yoksa null) tek okuyucu · Forge `strikeRefusal` **her kodda önce** sunucu sözü (`details.blocker === code`; önizlemeden de önce — vuruş anındaki söz daha taze), sonra önizleme `blockerText`, sonra web kataloğu / `ors` (MASTER_LEVEL/TIER sözsüzse artık `ors:engel.masterseviye/masterkademe`, "refused CODE" değil) · `orsEngel.ts` bayat yorum ("sends no details") düzeldi · Packs `packRefusal` `PACK_CURRENCY_CLOSED` → `details.<dil>`, yoksa genel ret (uydurma sebep yok) · Legend `refusalText` `details.reason === code` → söz, **yeniden çekme yok**; sözsüzse eski yeniden çekme yedeği · Terminal `MATCH_MARKET` `details.marketId` (Server 136) → "Bu maç ETH üzerinde oynanıyor."; yoksa "—" yerine genel ret satırı. Yan: `theme-lint` sızıntı listesinde Legend satır no 135 → 139 (satır kaydı, renk aynı).
- **(2) TR onay okuması 2 ✓** `a3e6010`: ONAY `arcadeScreen:board.empty` · `manipulation:chart.simBadge` "OYUN İÇİ" → TR dosyası (EN sırası), pending + taslaktan çıktı · ÖLÜ `forge:fairness.override` EN + pending + taslaktan silindi (`git grep` src/packages 0; `forge.json` taslağı boşaldı → kalktı) · `transparency:eyebrow/addresses` TR = EN, KARAR 23 (b) **adıyla** (`ON_PURPOSE_EN`, gerekçe SIM_CROWD geliştirici dalı; nöbet: `vite.config.ts` `__SK_SIM_CROWD__: 'false'` + `Transparency.tsx` çizimi `if (!SIM_CROWD) return null`'dan sonra). Eski nöbetler okumaya uydu (w-tr-onay-forge O1/O2, w-tr-taslak D5, w-tr-pano ROLE, w-forge-kademe taslak dosyası yoksa boş).
- **(2) SOR-2/3 ✓** `65317c0`: `forge:strike.refused.MASTER_TIER` TR "{{tier}} klavye için önce {{tier}} Master gerekir." · `picker.keyboard.trial/trialEnded` "… reforge edilemez". **Karar (KARAR 81):** yeni TR satırları `tr-pending`'e DEĞİL, TR dosyasına + yeni **onaysız defter `src/i18n/tr-onaysiz.json`**'a (Server `i18n.onaysiz.tr` ikizi) — pending TR ekranı İngilizceye düşürür ve w-info-101 "TR hiç EN cevap vermez" nöbetini kırardı (eksiltme). Web, Server `engel.rules:220`'den bir adım önde → w-info-101 F1 + w-paket-113 F2'de **dar, kendiliğinden kapanan istisna** `aheadOfServer` (yalnız MASTER_TIER tr; Server pini "klavye" dediği gün kırmızı → silinir). w-tr-klavye-128 K2: web istisnası kalmadı.
- **(3) KARAR 88 (b)(c) ✓** `248f015`: `strike:board.title` "FIRST STRIKE · LAST {{h}} H" / "İLK STRIKE · SON {{h}} SAAT" · `result.beat` "… (last {{h}} h)" / "Oyuncuların <b>%{{pct}}</b> kadarını geçtin (son {{h}} saat)" (iOS `uyanis.sonuc.yuzdelik` kanonu) · `result.ranking` / `result.noField` aynı pencereyle. `h` kaynağı: alan varsa `field.windowHours` (StrikeField'a Server DTO alanı eklendi), alan yokken (üründe hep: web First Strike sunucu ucunu çağırmıyor, SIM_CROWD kapalı → alan null) `STRIKE_WINDOW_HOURS` = Server `ALAN_PENCERE_MS` aynası (S3 Server kaynağından ölçer). Kendi satırı `wallet?.handle ?? YOU/SEN` zaten doğruydu (S4 kilitledi). 4 yeni TR satırı onaysız defterde. **Kanıt (ara):** tsc 0 · core tsc 0 · `vitest run` (Server-136 9a2ed6a2) **111 dosya · 1197 geçti · 1 atlandı · 0 kırmızı** · eslint 0 hata (253 uyarı, taban 253) · eklenen satırlarda kişisel ad + kullanıcı yolu 0.
- **Mutasyon ✓** `fd5d02f` `karne/web/w-details-125/mutasyon.py` (Server-136 @ 9a2ed6a2, 12 test dosyası): 27 + 2 kontrol → **29/29 HELD**, NO COMPILE 0, NOT APPLIED 0, sonra ağaç temiz. M1a–d forge (bayat önizleme kazanır · başka kodun sözü · yalnız MASTER_* · sözsüz MASTER_LEVEL "refused CODE") · M2 paket sözü düşer · M3a–b legend (söz atlanır → yeniden çekme · başka sebebin sözü) · M4a–b MATCH_MARKET "—" / ekranın piyasası · M5a–c `saidByServer` hep EN · boş TR sayılır · bayat yorum · M6–M9 TR okuması (onaylı söz değişir · SIM · ölü anahtar doğar · bilerek EN çevrilir · SIM_CROWD üründe açık · Keyboard · edilmez · defterden yazan onaylar) · M10a–e First Strike (THIS MINUTE · "Bu dakika" · `h` alanın değil · ayna 1 saat · kendi satırı hep YOU) · M11 istisna EN'e genişler · M12 ayna pini 128'e döner.
- **5 an ✓** `karne/web/w-details-125/saat-noktalari.txt` (`SK_TEST_NOW`, Blok 135 betiği, env ile): gerçek **1197 · 1 atlandı · 0 kırmızı** · 23:59:30 · 00:00:30 · ay sonu · +10 gün **1196 · 2 atlandı · 0 kırmızı** · yıl sonu ilk koşu **1 kırmızı** (`w-info-sunucu-sayac` "without the server’s answer: —") → aynı anda tam süit yeniden **0 kırmızı**, test tek başına 3/3 yeşil; bu dilim o teste ve satırlarına dokunmadı (sallantı, aşağıda (b)).
- **Build ✓** `npm run build` (tsc + vite) · crowd-guard **0** (38 JS · 40 işaret).
- **Kareler** `4348422` `karne/web/w-details-125/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5223 + başsız Chrome 9403, kapatıldı), 393 EN/TR, taşma 0, ham anahtar 0, konsol hatası 0: **First Strike sonuç kartı** (sunum atlaması, canlı BTC) EN "No ranking for the last 24 h yet: …" / TR "Son 24 saatin sıralaması henüz yok: …", "this minute/bu dakika" 0 · **Forge / Packs / Legend / Terminal ret toast'ı** gerçek ekranda, ekranın kendi işleviyle (`strikeRefusal` · `packRefusal` · `refusalText` · `serverRefusal`), Server 9a2ed6a2 biçimli gövde + Server kaynağından okunan söz: hepsi sunucunun sözü (Legend "Koruyucu sonraki kesime dek kalkanlı.", Terminal "Bu maç ETH üzerinde oynanıyor."). M0 yanında: landing (First Strike, M0 zaten "LAST ${STRIKE_WINDOW_H} H") · forge · packs · legend · fun-terminal. **Oturumsuz uçtan uca ölçülemedi:** dört ret gerçek bir 409 ile (oturum + envanter/KEYS/taht durumu gerekir); First Strike tablosu (LeaderboardSlide) üründe hiç çizilmez (alan yalnız SIM_CROWD'da) → karesi yok.
**Deneyim kabulü:** (1) animasyon/efekt: toast + sonuç kartı aynı bileşen, değişmedi; hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı; **ölçülemedi** · (3) anatomi: TR ret satırları 393'te 2 satıra sarıyor (Forge, Packs), taşma 0; sonuç kartı satırı 3 satır (eskisi "Bu dakika sıralama yok…" ile aynı rol, aynı yer); M0 yan yana · (4) oynanış/akış: ret anında söz artık sunucunun (Legend'de ikinci istek kalktı); First Strike sonucu sunucunun 24 saatlik penceresini adlandırıyor.
**Görüldü, bu dilimde yapılmadı:** (a) TR Forge reddi şu an Server sözüyle **"Paragon Keyboard için …"** (Server 9a2ed6a2 `engel.rules:220`; KARAR 85 gereği sunucu sözü önce) — web yedeği "klavye"; Server SOR-2 dilimi inince ikisi bir, `aheadOfServer` istisnası o pinde kırmızı verir → silinir · (b) `w-info-sunucu-sayac` yıl sonu anında bir kez kırmızı, yeniden 0 — tam süitte kaydırılmış saatin ilerlemesine bağlı olabilir, ölçülmedi · (c) arşiv karneleri (`karne/web/w-tr-onay-forge`, `w-tr-taslak-temiz`, `w-tr-klavye-128` M5a…) bu dilimin değiştirdiği satırlara çapa atıyor → olduğu gibi koşmaz (arşiv, değiştirilmedi) · (d) web First Strike sunucu ucunu (`POST /sk/onboarding/strike`) çağırmıyor; alan üründe hep boş → `STRIKE_WINDOW_HOURS` aynası; sunucu alanını okuyan dilim gelince `field.windowHours` kendiliğinden kazanır · (e) `tr-onaysiz.json` web'in ilk onaysız defteri: 7 satır yeni TR okumasına.
i18n: Server metni değişmedi → iOS `ayna.py --i18n`/`--yaz` gerekmez. Web: `arcadeScreen` TR +1 · `manipulation` TR +1 · `transparency` TR +2 (= EN) · `forge` EN −1 + TR 3 değer · `strike` EN 4 + TR 4 değer; pending −5 (forge 1 ölü · arcadeScreen 1 · manipulation 1 · transparency 2); onaysız +7.

## 2026-10-09 · `w-saat-test` ← `w-tr-klavye-128` 3ef5660: saat bağımlı web testi taraması, worktree `CryptoHighwayApp-w-saat-test` (Vite/Chrome yok; orkestra local_1ba99a12, Blok 135; Opus 5.5 · High) — main push YOK, **ürün kodu değişmedi**

**Emsal:** Blok 134 `bc92fa9` (w-kaynak-2 LFK fikstürü 10-08 gününde, mağaza günü gerçek UTC'de döner → 00:00 UTC'den beri kırmızı). Server kökü `Server-tr-keyboard` @ 8ec9b5c8.
- **(2) önce düzenek** `7ff5899` `tests/setup/saat.ts`: `SK_TEST_NOW=<ISO an>` verilirse koşudaki her `Date` (`Date.now()`, argümansız `new Date()`) o andan başlar ve işler (faketime karşılığı; `vi.useFakeTimers` kuran test yine kendi saatini kullanır); verilmezse hiçbir şey yapmaz. İki vitest yapılandırması da (kök + `packages/sk-core`) ilk iş onu yükler = test saatinin tek kaynağı.
- **(2) kanıt — tam süit 5 anda** (taban 1164/1164): UTC 23:59:30 (10-09) · 00:00:30 (10-10) · ay sonu 10-31 23:59:30 · yıl sonu 12-31 23:59:30 · +10 gün (10-19 12:00) → her birinde **1163/1164, tek kırılan** `api-live` "server clock … agrees with this machine" (canlı 3000 sunucusunun gerçek saatini makinenin gerçek saatiyle karşılaştırır; kaydırılmış saatte ölçecek şey yok). Sabit gün fikstürü + gerçek gün karşılaştırması kalıbı (134 türü) bugün **0** kırılma.
- **(1) tablo (statik):** gerçek saati okuyan test 3 dosya: `api-live` 4 (yoklama süresi + iki gerçek saat) · `ilerleme-sunucu` 3 (`serverNow` = testin şimdisi, göreli) · `w-info-101` 1 (`trialEndsAt` = şimdi + 1e6, göreli). Gün/pencere alanına sabit takvim günü yazan fikstür 13 dosya · 21 yer (sk-core field · m5 · crowd-gate 2 · ilerleme-sunucu 5 · m6 · m7 · m8 · m9 · w-info-sunucu-sayac · w-kaynak-2 (134'te iki taraf sabitlendi) · w-odul-kalan · web4-sunucu 2 · web5-sunucu 3) → 5 anda hepsi yeşil. Başka sabit tarih (37 dosya, ör. mum zamanı, sürüm tarihi) gün alanı değil.
- **(3) düzeltme** (aynı commit): `api-live` saat karşılaştırması `SK_TEST_NOW` varken atlanır (ölçülmedi sayılır, yeşil değil). Başka test değişmedi.
- **(4) nöbet** `25a9cc2` `tests/w-saat-test.test.ts`: C1 iki yapılandırma saat düzeneğini önce yükler; `SK_TEST_NOW` yokken saat gerçek, varken o andan işler · C2 gerçek saat okuyan test `REAL_CLOCK`'ta dosya + sayı + gerekçe ile · C3 gün/pencere alanına (`windowStart`, `claimDay`, `serverNow`, `endsAt`, `day` …) sabit gün yazan fikstür `FIXED_DAY`'de sayısıyla · yeni ya da büyüyen 🔴, sayısı tutmayan/kalkan ad bayat 🔴, gerekçesiz 🔴 · C4 `api-live` saat testi kaydırmada atlar · sentetik ısırma.
- **Mutasyon ✓** `f2f601f` `karne/web/w-saat-test/mutasyon.py`: 10 + 2 kontrol → **12/12 HELD**, NO COMPILE 0, NOT APPLIED 0 (M1 yeni `Date.now()` / büyüyen istisna · M2 yeni `windowStart` / `claimDay` fikstürü · M3 bayat ad ×2 + gerekçesiz · M4 düzenek iki yapılandırmadan sökülür · M5 canlı saat testi kaydırmada koşar · C1 gün alanı olmayan sabit tarih · C2 yorum). İlk koşuda M2a NO COMPILE (ekleme nesne içine düştü) → dosya başına taşındı.
**Kanıt:** tsc 0 · `vitest run` (SK_SERVER_DIR=../Server-tr-keyboard SK_SERVER_REF=8ec9b5c8) gerçek saatte **1171 geçti · 1 atlandı (C1 kaydırma dalı) · 0 kırmızı / 1172**; 5 anda **1170 · 2 atlandı · 0 kırmızı** (`karne/web/w-saat-test/saat-noktalari.sh` → `saat-noktalari.txt`) · eslint 0 hata (253 uyarı, taban 253; yeni test dosyaları 0 hata) · eklenen satırlarda kişisel ad + kullanıcı yolu 0.
**Deneyim kabulü:** ürün kodu değişmedi → (1) animasyon (2) ses/haptik (3) anatomi (4) oynanış: dokunulmadı; kare gerekmedi.
**Görüldü, bu dilimde yapılmadı:** (a) Server'da aynı sınıf (`sk-kesim-tohum` UTC 23:xx) → Server dilimi; bu düzenek (`SK_TEST_NOW` + 5 an betiği) Jest'e de taşınabilir · (b) saat düzeneği `Intl`/`performance.now` kaydırmaz (yalnız `Date`); sayaç testleri `performance` okumuyor (tarama 0).

## 2026-10-09 · `w-tr-klavye-128` ← `w-tr-taslak-temiz` 6e965ab: Server 127/128 aynası — eşya "Keyboard" → klavye (KARAR 57 d) + `boards` TR, worktree `CryptoHighwayApp-w-tr-klavye-128`, Vite 5222 · başsız Chrome 9402 (orkestra local_1ba99a12, Blok 134; Opus 5.5 · High) — main push YOK

**Kaynak:** Server `Server-tr-keyboard` @ 8ec9b5c8 (Blok 128 ⊇ 127 da66ca27 ⊇ 118 a527bcc7; SK_SERVER_DIR/SK_SERVER_REF).
- 🔴 `3848c11` nöbet `tests/w-tr-klavye-128.test.ts` (K1–K6): **4 kırmızı** — K1 web TR'de eşya "Keyboard" **39** satır (ⓘ ch 18 + forge 6 · `ors` 9 · forge 4: TRIAL, LEGEND_LOST, picker ×2 · `account:nftKind.keyboard` · `inventory:tabs.keyboards`; taslak 0) · K3 kopyalar a527bcc7'de · K4 Forge seçici web kopyası · K5 57 d biçimleri. K2 (istisna MASTER_TIER canlı, Server şablonu) + K6 tabanda yeşil.
- **(1)+(3) Server kopyası ✓** `f643d7a` `info-tr-al` ← 8ec9b5c8 (elle yazım yok): ⓘ `info` TR ch 18 + forge 6 satır klavye · `ors` 9 satır (KLAVYELER, SENİN KLAVYEN, Deneme klavyeleri …) · `boards` `kulvar.play` "Kripto piyasası" + `sirada` "{{p1}} SIRALANDI". **(3) ölçüm:** web `boards` ad alanı Server'ın birebir kopyası (`scripts/info-tr-al.ts` UI_COPIES, Blok 112'den beri; web'in kendi satırları `leaderboards`'ta) → ayrı karar gerekmedi, kopya Server 127 sözünü getirdi; Leaderboards ekranı `leaderboardLabels.ts` üzerinden çizer (= iOS `sk.boards.*` rolü). Eski pinler ileri: w-boards-104 MIRROR a527bcc7 → 8ec9b5c8 (kopya karşılaştırması ayna commit'ine; 4636f503 ⊂ MIRROR denetimi kaldı) · web6-tr · w-kaynak-2 · w-paket-113 `ors` kopyası.
- **Yan bulgu ✓** `bc92fa9` w-kaynak-2 "LFK sheet … browser's game" **UTC 00:00'dan beri kırmızıydı** (131 ağacında da; 00:07 UTC ölçüldü): fikstür 10-08 günü, mağaza penceresi gerçek UTC gece yarısında döner → tarayıcı koşusu "bugün"den düşer. Fikstür gününü (`competition.windowStart`) yazdı; ürün kodu değişmedi.
- **(2)+(4) kod ✓** `aca0451`: aynı rol taraması web TR (bundle + taslak; pending TR göstermez) — eşya "Keyboard" Server kopyası dışında **6**: `account:nftKind.keyboard` → "Klavye" · `inventory:tabs.keyboards` → "KLAVYELER" (KARAR 57 d'nin kendi biçimi; çoğul eşya listesi, dünya/sekme adı değil) · Forge seçici `picker.keyboards.title/empty` → **Server `ors:secici.klavyeler` / `ors:secici.klavyeyok`'a bağlandı** (EN aynı, aynı seçici; web forge anahtarı EN+TR kalktı; Envanter boş rafı da aynı Server satırı) · `strike.refused.TRIAL` "Deneme klavyeleri reforge edilemez." + `LEGEND_LOST` 2. cümle "Kaybedilen klavye …" = Server 128 `engelMetni` (F1/F2 nöbetleri `engelMetni`'yi 8ec9b5c8'den okur). **İstisna** (Server K4 ile aynı): `strike.refused.MASTER_TIER` "{{tier}} Keyboard için önce {{tier}} Master gerekir." (RC-I9); Server K1'in dünya/bölüm/çip/çekmece/sekme adlarının web TR karşılığı yok. `{{keyboard}}` yer tutucuları ve "Satoshi's Keyboard" kapsam dışı. **Not (KARAR 81):** `account:nftKind.keyboard` ve `inventory:tabs.keyboards` TR'sini bu oturum yazdı (söz KARAR 57 d'nin) — web'de onaysız defteri yok → yeni TR okumasına. K1–K6 yeşil; tam süit (8ec9b5c8) 109 · 1164/1164.
- **Mutasyon ✓** `7bb4d64` `karne/web/w-tr-klavye-128/mutasyon.py` (Server-tr-keyboard @ 8ec9b5c8, 9 test dosyası): 17 + 3 kontrol → **20/20 HELD**, NO COMPILE 0, NOT APPLIED 0, sonra ağaç temiz. M1a–d Server kopyası 118'e döner (ⓘ ch başlığı · ors başlığı · boards ×2) · M2a–c web'in eşya satırları (NFT türü · envanter sekmesi · taslak satırı) · M3a–c seçici bağı (başlık · envanter rafı · web anahtarı geri doğar) · M4a–b ret cümleleri · M5a–d istisna ölür + dedektörler (büyük/küçük harf · ek · boş yükleme) · M6 ayna commit'i 118 · C1 "Satoshi's Keyboard" anan TR satırı · C2 yorum · C3 `{{keyboard}}` yer tutucusu → YEŞİL.
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-tr-keyboard SK_SERVER_REF=8ec9b5c8) **109 dosya · 1164/1164** · varsayılan (`../Server`) 8 ✕ = 129/131'in aynı beklenen 8'i · build ✓ crowd-guard 0 · eslint 0 hata (253 uyarı, taban 253) · eklenen satırlarda kişisel ad + kullanıcı yolu 0.
**Kareler** `5bfc189` `karne/web/w-tr-klavye-128/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5222 + başsız Chrome 9402, kapatıldı): Leaderboards 393 EN/TR — Fun kulvar çipi EN "Cryptomarket" / TR **"Kripto piyasası"** · Forge · Envanter · Envanter `forge.copy` ⓘ denemesi 393 EN/TR → hepsinde taşma 0, ham anahtar 0, konsol hatası 0, TR sayfa metninde eşya "Keyboard" 0 (nöbetin dedektörüyle); M0 `forge` · `ch-inventory` · `ch-boards` yanında. **Oturumsuz ölçülemedi:** Forge seçicisi (KLAVYELER / Henüz klavye yok.), Envanter sekmesi + boş raf, `forge.copy` ⓘ (raf kartında), hesap NFT türü, Forge ret cümleleri, "{{p1}} SIRALANDI" (sıralı oyuncu sayısı) — oyun sunucusu oturum ister (401), canlı API'de hesap açmak Reader'da → K1–K5 + mutasyon tutar. **Ölçüm:** değişen ⓘ sayfalarından web'de çizilen yalnız `forge.copy` (Envanter, Forge tarifi); `ch.*` (CH Pro/Activity) ve `forge.trial` sayfalarını web hiç açmıyor.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı; **ölçülemedi** · (3) anatomi: Leaderboards çip satırı aynı (Kripto piyasası 2 sözcük, 393'te sarma yok); seçici/sekme başlığı satır sayısı aynı (tek sözcük) · (4) oynanış/akış: değişmedi; TR'de eşya adı her yüzeyde klavye.
**Görüldü, bu dilimde yapılmadı:** (a) `account:nftKind.keyboard` "Klavye" + `inventory:tabs.keyboards` "KLAVYELER" TR'sini bu oturum yazdı (söz KARAR 57 d'nin) — web'de onaysız defteri yok → yeni TR okumasına · (b) `TR-ONAY-2026-10-08.md` 863–864 kalkan `forge:picker.keyboards.*` satırlarını anıyor (defter arşivi, değiştirilmedi) · (c) w-kaynak-2 LFK testi saat bağımlıydı (düzeltildi); başka saat bağımlı web testi taranmadı.
i18n: Server metni değişmedi (iOS ayna Server 128'de yapıldı: `IOS-olcum-128`). Web: `info` TR 24 · `ors` TR 9 · `boards` TR 2 (Server kopyası) · `forge` −2 anahtar EN+TR + 2 TR · `account` 1 TR · `inventory` 1 TR; pending değişmedi.

## 2026-10-09 · `w-tr-taslak-temiz` ← `w-tr-onay-forge` 8c8aab8: TR taslak temizliği (bayat anahtar · dosya adı = ad alanı · yayındaki satır · eski EN) + `strike:board.you` rol ölçümü, worktree `CryptoHighwayApp-w-tr-taslak-temiz`, Vite 5221 · başsız Chrome 9401 (orkestra local_1ba99a12, Blok 131; Opus 5.5 · High) — main push YOK

**Kaynak:** Blok 129 "görüldü, yapılmadı" (b)(c) · Server `Server-tr-tek-cumle` @ a527bcc7 (vitest kökü) · iOS ac30b063 (salt okundu).
- 🔴 `ecad9df` nöbet `tests/w-tr-taslak.test.ts` (D1–D6 · B1): **5 kırmızı** (D1 ad ×4 · D2 bayat 18 · D3 yayında 98 · D4 eski EN 6 · D5 dokunulmaz satırlar `arcadeScreen` dosyasında yok); B1 ilk koşuda yeşil (metin doğru, aşağıda).
- **(1) forge `strike.refused.NO_FUNDS` ✓** taslaktan kalktı (anahtar Blok 119 / KARAR 83'te EN+TR'den kalkmıştı; ret artık Server `ors` + `hata.yetersiz`). Taslak `forge` = yalnız `fairness.override` (SOR, dokunulmadı).
- **(2) dosya adı = ad alanı ✓** `arcade.json` → `arcadeScreen.json` **ve aynı rolde 3 dosya daha** (Blok 112/114 ad ayrımından kalma): `boards.json` → `leaderboards.json` · `events.json` → `eventsScreen.json` · `terminal.json` → `terminalScreen.json` (anahtarları web ekran ad alanının; aynı adlı `arcade`/`events`/`terminal` artık Server grubu). Yol birlikte değişti: w-tr-pano ROLE `taslak/arcadeScreen:board.empty` · `scripts/tr-pano-mutasyon.mjs` · w-tr-onay-forge O2 · `karne/web/w-tr-onay-forge/mutasyon.py` (129 arşivi koşabilir kalsın). D1 yeşil.
- **(4) aynı rol taraması ✓** 21 taslak JSON'u (`info` dahil) tek tek: (a) **yayındaki satır 82** — pending'de olmayan, TR'si `src/i18n/tr/`'de çizilen satır taslakta beklemeye devam ediyordu: `info` 64 (ⓘ TR'si Server aynasından; 51'inde taslak sözü yayındakinden farklı) · `account` 4 · `launch` 4 · `lfk` 3 · `m4` 5 · `arcadeScreen › desk.nextLocksIn` · `terminalScreen › ai.typing` → taslaktan çıktı (4 dosya boşaldı: info/launch/lfk/m4); yayındaki söz değişmedi, farklı taslak sözler git 8c8aab8'de · (b) **eski EN 6** — `fx` 3 (− → -, KEYS 0.21 → 0.2100; TR 0,2100) · `manipulation › chart.simBadge` EN "IN-GAME" → TR taslağı "OYUN İÇİ" (onaylı aynı rol: `forge › picker.badge.inGame`, `inventory › badge.inGame`; eski "SIM" canlı dile aykırı) · `transparency › eyebrow/addresses` EN "GENERATED" → TR = EN (eski de EN kopyasıydı; rol çatışması #7, çeviri yeni okumanın). Hepsi pending'de kaldı (yazan onaylamaz). w-tr-pano ROLE `taslak/m4:source.local` → `tr/m4:source.local` (aynı söz yayında). README'ye Blok 131 bölümü. D2–D5 yeşil; taslak 17 dosya · 70 satır.
- **(3) `strike:board.you` ölçüldü — metin doğru, nöbetin bağı yanlış rol ✓** (ürün kodu ve metin değişmedi): web'de **tek** çizim yeri onboarding First Strike sonuç tablosu (`LeaderboardSlide.tsx:87`, oyuncunun satırı: cüzdan adı, yoksa "YOU"/"SEN"); M0 `leaderboardSlide()` aynı (`G.wallet ? handle : 'YOU'`); iOS aynı rolü kendi uyanış tablosundan çiziyor: `uyanis.tablo.sen` "You"/"Sen" (`SKUyanisStrikeSahnesi.swift:448`, ad yok, hep "Sen"). TR **var** (SEN). Server `m3:piyasa.board.sen` (YOU/SEN) = iOS **Manipulation** tablosunun satırı (`SKManipulationEkrani.swift:421`) — aynı söz, **başka rol**; 119 A1 ve 116 S1 yorumu onu "Server ikizi" sayıyordu → yorumlar düzeltildi, eşitlik iddiası (söz) kaldı. B1: tek çizim yeri · M0 aynı · iOS rol anahtarı · web = iOS (harf büyüklüğü dışında; M0 büyük harf, iOS ilk harf büyük) EN+TR. Arayüz dokunulmadı → kare gerekmez.
- **Mutasyon ✓** `62be27f` `karne/web/w-tr-taslak-temiz/mutasyon.py` (Server-tr-tek-cumle @ a527bcc7, 8 test dosyası; dosya yaratan/silen mutant desteği): 19 + 3 kontrol → **22/22 HELD**, NO COMPILE 0, NOT APPLIED 0, koşu sonrası ağaç temiz (`mutasyon-karnesi.txt`). M1a–b bayat anahtar · M2a–b eski dosya adı · M3a–b yayındaki satır taslağa döner / yazan onaylar ama taslakta bırakır · M4a–b eski EN · M5a–b dokunulmaz iki satır · M6a–d dedektörler (ad, pending, boş yükleme, EN karşılaştırması) · M7a–e `board.you` (ikinci çizim yeri · ad önce gelmez · TR "BEN" · EN "You" · iOS'ta başka satır) · C1 satır sırası · C2 pending bir anahtar için yeni ad alanı dosyası (coins) · C3 yorum → YEŞİL. İlk koşuda M1b NOT APPLIED (çapa `{` dosyada birden çok) → çapa düzeltildi.
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-tr-tek-cumle SK_SERVER_REF=a527bcc7) **108 dosya · 1155/1155** · varsayılan (`../Server`) 8 ✕ = Blok 129'un aynı beklenen 8'i (w-87-ayna ×4 · i18n-parite · w-keys-hane · w-odul-kalan ×2) · build ✓ crowd-guard 0 · eslint 0 hata (253 uyarı, taban 253) · eklenen satırlarda kişisel ad + kullanıcı yolu 0.
**Kare:** yok — ürün kodu ve ekrana çıkan metin değişmedi (taslaklar bundle dışında; `board.you` yalnız ölçüldü). Vite 5221 / Chrome 9401 açılmadı.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; **ölçülemedi** (kare/oynatma yok) · (2) ses/haptik: dokunulmadı; **ölçülemedi** · (3) anatomi: değişmedi; First Strike sonuç tablosunun "senin satırın" anatomisi M0 `leaderboardSlide()` ile kod düzeyinde aynı (ad, yoksa YOU) — B1 nöbeti · (4) oynanış/akış: değişmedi.
**Görüldü, bu dilimde yapılmadı:** (a) iOS uyanış tablosu satırı hep "Sen" yazar (ad yok), web/M0 önce cüzdan adını; iOS büyük/küçük harf "You" vs M0 "YOU" → iOS kararı · (b) iOS tablo başlığı "First strike · last %@ h" (sunucu penceresi) vs web/M0 "FIRST STRIKE · THIS MINUTE" → aynı rol iki söz, iOS/Server kararı · (c) taslaktan çıkan 82 satırın 57'sinde taslak sözü yayındakinden farklıydı (`info` 51 Server aynası; `account` 3, `desk.nextLocksIn`, `m4 › preview` "ön izleme"/"önizleme", `ai.typing` "bant"/"şerit") — yayındaki söz değişmedi; farklar yeni TR okumasına girdi olabilir (git 8c8aab8) · (d) `transparency › eyebrow/addresses` TR taslağı = EN (çeviri yok) + `manipulation › chart.simBadge` yeni taslak "OYUN İÇİ" → yeni TR onay okumasına.
i18n: Server metni değişmedi (iOS ayna gerekmez). Web: bundle (`src/i18n/en|tr`) ve pending **değişmedi**; yalnız taslak klasörü: 4 dosya adı · −1 bayat · −82 yayındaki · 6 satır bugünkü EN'e.

## 2026-10-09 · `w-tr-onay-forge` ← `w-paket-113` d47bb13: Forge TR onaylı 9 satır + `board.empty` TR taslağı + TR sayı eki yasası S6/S7 aynası (iOS 122) + `strike:arcade.youreIn` rol ölçümü, worktree `CryptoHighwayApp-w-tr-onay-forge`, Vite 5220 · başsız Chrome 9400 (orkestra local_b0792b2c, Blok 129; Opus 5.5 · High) — main push YOK

**Kaynak:** Blok 124 denetimi `DENETIM-TR-ONAY-2026-10-09.md` §E/§G (yazmayan oturum, Fable 5.1) · iOS `sk-ios-tr-ek-soru` **ac30b063** (Blok 122, probe `// Canlı şablonlar (Blok 122)`) · Server `Server-tr-tek-cumle` @ a527bcc7 (Blok 118; vitest kökü).
- 🔴 `c667146` nöbet `tests/w-tr-onay-forge.test.ts` (O1 O2 Y1) + `tests/w-sayi-eki.test.ts` (E1 → ac30b063, I1, S6, S7): **6 kırmızı** (O1 ×5 + O2 taslak); E1/I1/S6/S7/Y1 ilk koşuda yeşil (aşağıda neden).
- **(1) Forge onaylı 9 satır ✓** `3042541`: §E F1–F9 ONAY (`tier.look.*` 8 + `log.kind.keyboard` "Klavye") taslaktan (`karne/web/tr-taslak/forge.json`) `src/i18n/tr/forge.json`'a **taşındı** (EN anahtar sırasıyla, kelimesi kelimesine), `tr-pending.json › forge`'tan çıktı. KARAR 81 c: onay = okuyanın eylemi; bu satırları bu oturum yazmadı. **F10 `fairness.override` SOR → pending'de ve taslakta kaldı** (TR = EN "· {{n}} presenter override"). Ölçüm: kodda bu anahtarı çizen yer **0** (`Fairness.tsx` yalnız `fairness.match`'i çiziyor) → TR'si ekrana hiç çıkmaz; Server/iOS karşılığı yok (124 de bulamadı); presenter dizeleri KARAR 59 notunda "KARAR 23 b'de bilerek EN · araç" — hüküm (bilerek EN mi, çeviri mi, ölü satır mı) yeni okumanın. `w-forge-kademe` T2/T3 yeni duruma geçti (TR sayfa Türkçe çizer; yedek EN sınaması onaylı satırı geri koyar).
- **(2) `arcadeScreen:board.empty` ✓** `0fdb547`: web'in KARAR 23/81 karşılığı **ölçüldü** = taslak klasörü + `tr-pending.json` (parite testi pending anahtarın TR dosyasında durmasını yasaklıyor; Server'daki "TR yazılı + onaysız listesi" web'de yok). 124 önerisi "Henüz kimse sıralanmadı. Tablo oyun sunucusundan gelir." taslağa yazıldı (eskisi "Henüz sıralanan yok. …"); anahtar pending'de, TR sayfa EN satırı gösterir (ham anahtar değil). Taslak dosya adı `arcade.json` Blok 114 öncesi (anahtarlar `arcadeScreen`'in) — w-tr-pano + mutasyon betiği bu yolu okuyor, ad değişmedi. `README.md`'ye 124 → 129 notu.
- **(3) S6/S7 aynası ✓** (yalnız test; ürün kodu ve TR metni değişmedi): **Ölçüm:** web TR kataloglarında `{{x}}'ek` şablonu **0**; `.ts/.tsx` içinde sayı+ek kuran TR metni 0. E1 pin 1c68141c → **ac30b063**: 163 `bak` + 3 `bakCogul` = **166 iddia**, web yardımcısı hepsini bayt bayt üretiyor (çoğul yolu artık her çağrı ayrı ayrıştırılıyor). **I1** (yeni): probun Blok 122 bölümündeki 19 canlı şablon (iOS'un 23'ünün 4'ü eski satırlarda, E1 koşuyor) web biçimine (`{{pN}}'ek`) çevrilip **i18next'in kendi katmanından** (post-processor, Swift portu değil) geçirildi → iOS baytları, yanlış 0. **S6** CANLI ŞABLON: TR'deki her `{{x}}'ek` satırı `W_LIVE` tablosunda birebir, ≥ 3 iddia, ≥ 2 ek biçimi, iddialar `i18n.t` TR'den; iOS'ta da olan şablon iOS'un her iddiasını aynı beklenenle taşır; satırı kalkan girdi bayat 🔴. Bugün tablo boş (web'de canlı şablon 0) → yasa yeni şablonda ısırır (mutasyon M3a–e, C3). E3'ün "bugün 0" iddiası S6'ya bağlandı (C3 ilk koşuda E3'e takıldı). **S7** KAPI: `{{x}}'ek` satırı yalnız `t`/`i18n.t`/`msg`/`<Trans values>` ile değerleriyle basılır; çıplak anahtar, değersiz çağrı, TR kaynağı okuma (`resources.tr`, `getResource*`, `getFixedT`), ekran içi `postProcess` 🔴; istisna adıyla (`GATE_EXCEPTIONS`: `src/i18n/caps.ts` — yalnız dil tespiti, çizmez), bayat istisna 🔴; sentetik ısırma testi.
- **(4) `strike:arcade.youreIn` ölçüldü, bağlanmadı ✓** (Y1): rol = First Strike giriş satırı. iOS aynı rolü kendi uyanış tablosundan çiziyor: `uyanis.arcade.icindesin` ("You're in: %@ %@. No cancel after entry." / "İçindesin: %@ %@. Girişten sonra iptal yok.", `SKUyanisArcadeSahnesi.swift:239`) — web satırı bununla aynı söz (yalnız kesme ’). Server `arcade:icindesin` ("You're in the next round" / "Sonraki turdasın") **ayrı rol**: Arcade masasında SONRAKİ tura sıra (iOS `SKTurMasasi.swift:210`, web `Arcade.tsx:329` zaten Server anahtarını çiziyor). → bağlamak yanlış rol olurdu; Y1 nöbeti web satırını iOS uyanış satırına (git ac30b063) ve Arcade satırını Server'a bağlı tutar.
- **Mutasyon ✓** `c913c30` `karne/web/w-tr-onay-forge/mutasyon.py` (Server-tr-tek-cumle @ a527bcc7, 6 test dosyası): 21 + 3 kontrol → **24/24 HELD**, NO COMPILE 0, NOT APPLIED 0 (`mutasyon-karnesi.txt`). M1a–e onaylı Forge TR (pending'e dönüş · kelime · kopya kalır · SOR satırını yazan onaylar · "Keyboard") · M2a–b board.empty (yazan onaylar · eski öneri) · M3a–l S6/S7/E1/I1 · M4a–b youreIn (Server sözü · Arcade satırı) · C3 kontrolü: iddialarıyla gelen yeni canlı şablon YEŞİL kalır. Not: `karne/web/w-paket-113/mutasyon.py` M8e (pin 1c68141c → a97b2142) artık NOT APPLIED verir (pin ac30b063); o betik Blok 119'un arşividir.
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-tr-tek-cumle SK_SERVER_REF=a527bcc7) **107 dosya · 1142/1142** · varsayılan (`../Server` origin/sk) 8 ✕ = Blok 119'un aynı beklenen 8'i (w-87-ayna ×4 · i18n-parite · w-keys-hane · w-odul-kalan ×2) · build ✓ crowd-guard 0 · eslint 0 hata (253 uyarı, taban 253) · eklenen satırlarda kişisel ad + kullanıcı yolu 0.
**Kareler** `e2f2e3c` `karne/web/w-tr-onay-forge/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5220 + başsız Chrome 9400, kapatıldı): Forge 393 EN/TR (merdiven kartları: EN "Faded plastic, no light." … / TR "Solmuş plastik, ışık yok." · "Çatlaklardan kalp atışı gibi atan bir ışık." · "İçindekini zor tutuyor; her ek yerinden kor sızıyor.") · Arcade 393 EN/TR (boş tablo satırı iki dilde EN — TR pending, ham anahtar 0) · First Strike çağrı 393 EN/TR → taşma 0, ham anahtar 0, konsol hatası 0; M0 `arcade` · `forge` yanında (M0 Forge ekranı usta/klavye seçimini gösteriyor, merdiven kartı yok). **Ölçülemedi:** "İçindesin" satırı ekranda — ziyaretçide gold yok, ▲'ye basınca kapı dürüstçe "Giriş için yeterli gold yok" der; sahte gold basılmaz. Satır bu dilimde değişmedi; metni Y1 (iOS ile bayt) + M4 tutar. Forge günlüğü ("Klavye") oturum ister (401) → O1 + M1e.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı; **ölçülemedi** · (3) anatomi: Forge merdiven kartı satır sayısı aynı (ad · oran/seviye · görünüm · gerçek sınır), TR görünüm satırı 2–4 satıra sarıyor, taşma 0; Arcade/Strike değişmedi · (4) oynanış/akış: değişmedi; TR Forge'da kademe görünümü artık Türkçe.
**Görüldü, bu dilimde yapılmadı:** (a) `fairness.override` çizen yer 0 (ölü katalog satırı mı, presenter aracı mı) → yeni okuma · (b) taslak `forge.json › strike.refused.NO_FUNDS` bayat (anahtar Blok 119'da EN'den kalktı) — taslak, onay işi değil · (c) taslak `arcade.json` adı `arcadeScreen.json` olmalı (w-tr-pano + tr-pano-mutasyon yolu birlikte değişir) · (d) iOS uyanış Arcade sahnesi kendi `uyanis.arcade.*` tablosunu çiziyor (ör. "Bitcoin went %@."), web Strike Blok 116'dan beri Server `arcade` sözünü ("Fiyat YUKARI gitti.") — aynı rol iki söz → iOS/Server kararı.
i18n: Server metni değişmedi (iOS ayna gerekmez). Web: `forge` TR +9 (onaylı), pending `forge` 10 → 1, `arcadeScreen` pending aynı (4), taslak `forge` −9, `arcade` 1 satır yeniden yazıldı.

## 2026-10-09 · `w-paket-113` ← `w-events-strike` b27cd77: Server 113 aynası (paket ad/oran · forge ret · Legend gerekçesi) + Arcade kopyaları + Strike alevi, worktree `CryptoHighwayApp-w-paket-113`, Vite 5219 · başsız Chrome 9399 (orkestra local_b0792b2c, Blok 119; Opus 5.5 · High) — main push YOK

**Kaynak:** Server `Server-tr-paket-forge` @ b59befa4 (Blok 113; SK_SERVER_DIR/SK_SERVER_REF); (8) için iOS `sk-ios-ayna-113` 1c68141c (Blok 117) + Server `Server-tr-tek-cumle` @ a527bcc7 (Blok 118 ⊇ 113), ikisi 01:4x origin'de.
- 🔴 nöbet `tests/w-paket-113.test.ts` (P1–P3 · F1–F2 · L1 · A1 · K1): 19 kırmızı / 18 yeşil.
- **(1) paket kopyası ✓** `info-tr-al` ← b59befa4: `paket` +11 anahtar (ad ×2 · oran ×9), `blurb.cosmetic` TR "Tuş kapakları…" → Y4 açık istisnası (`SERVER_COPY_OPEN`) silindi, satır artık tuş kapağı rolünün iddiasında; w-info-101 P1 karşılaştırması source.json commit'ine taşındı. P1 yeşil.
- **(2) Packs ad/oran ✓** kart başlığı `paket:ad.<id>`, oran satırı `paket:oran.<paket>.<oran>` (KARAR 82; katalogda yoksa id); DTO `name`/`label` çizilmez, Crate'in kullanılmayan `pack` prop'u kalktı. P2 yeşil.
- **(5) kasa başlığı ✓** `upper(packName(id))` (caps.ts: metnin kendi dili) → TR "KOZMETİK PAKETİ", EN "COSMETIC PACK". **Aynı rol taraması:** `src` içindeki 41 `toUpperCase()` alıcısı (i18n dışı) tek tek sınıflandı; çevrilen metin yalnız kasa başlığıydı, kalanlar doğası İngilizce (taraf/ticker kodu · piyasa, kademe, lig, eşya adı · tuş kodu) → nöbet P3 alıcı listesini tutar, yeni çevrilen alıcı kırmızı. P3 yeşil.
- **(3) forge NO_* ✓** (KARAR 83): web `forge:strike.refused.NO_GOLD/NO_FUNDS/NO_COPY_SCROLL/NO_BOOST_SCROLL/NO_KEYS` EN+TR kalktı. Vuruş reddi: önizlemenin aynı kodu varsa Server `blockerText` (bedelli cümle), yoksa Server katalog `ors` (yeni kopya, UI_COPIES + SERVER_GROUPS) — kod → anahtar tablosu iOS `SKOrsEngelMetni` ile aynı (`src/screens/forge/orsEngel.ts`; NO_FUNDS → `hata.yetersiz`, NO_KEYS → `engel.genel`, iOS gibi). Yerel önizleme (`forgeRules.ts`) ve `blockerLine`'ın yedeği (eskiden çıplak kod) aynı tablodan. **Aynı rol:** web'in kalan ret satırları engelMetni ile bayt bayt (F2) — `MATERIAL_IN_USE` TR farklıydı ("…pozisyon taşıyor") → Server "O kopyada açık bir pozisyon var.". w-info-101 F1 NO_* vakaları `ors`'a, w-boards-104 ayna pini 67f42daf → b59befa4 ((1)'den beri kırmızıydı). F1 + F2 yeşil.
- **(4) Legend gerekçesi ✓** (KARAR 84): `parseLegend` `claim.reasonText {en,tr} | null` okur (alanı göndermeyen eski Server'da EN `reason` iki dilde durur; bozuk biçim → malformed). Ekran gerekçeyi seçili dilde çizer; reddedilen devirde legend yeniden sorulur, aynı kod duruyorsa onun gerekçesi tost olur. Web kopyası kalktı: `legend:claim.noKeys/noKeyboards` + `claim.block.{ALREADY_KEEPER,WALLET_REQUIRED,KEEPER_PROTECTED,NOT_PAL_OWNER,NO_KEYS}` EN+TR (`claim.block.ACCOUNT_REQUIRED` kalır: Server gerekçesi değil, hesap kapısı). **Aynı rol (devir bedelinin KEYS karşılığı):** `legend:claim.price` · `legend:confirm.pay` · `fx:throne.burned` "0.21 KEYS" → "0.2100 KEYS" / "0,2100 KEYS" (= `fmtKeys`, Server `keysMetni`). web3-sunucu3 hesap cümlesi listesinden legend satırı çıktı (Server cümlesi). L1 yeşil.
- **(6) Arcade kopyaları ✓** (Blok 116 c): `strike:arcade.pool.up/down` → `arcadeScreen:desk.poolUp/Down` · `strike:arcade.toast.already` → `arcadeScreen:toast.alreadyIn` · `strike:arcade.toast.noGold` → `arcadeScreen:toast.noGold` (aynı metin, 116 listesinde yoktu) · iki yüzeyin bakiye tostu (`strike:arcade.toast.noFunds`, `arcadeScreen:toast.noFunds`) → Server `events:hata.bakiye` · seçim satırı (`strike:arcade.pick`, `arcadeScreen:desk.pick`) → Server `arcade:sec` + web'in tuş ipucu `arcadeScreen:desk.keysHint` (iOS'ta klavye yok; EN aynı görünür, TR iki kopyada "↑ ve ↓ da" / "de" ayrıydı → "da": ↓ = aşağı). Strike −6 anahtar, arcadeScreen −2 +1 (EN+TR). **Ölçüldü, bağlanmadı:** `strike:board.you` YOU/SEN = Server `m3:piyasa.board.sen` (m3 web'e kopyalanmıyor; nöbet A1 eşitliği tutar) · `strike:arcade.youreIn` ("You’re in: … No cancel after entry.") ≈ Server `arcade:icindesin` ("You're in the next round: …") — söz farklı, ayrı karar. A1 yeşil.
- **(7) Strike alevi (kod)** `FlameOnKey`: kutu tuş genişliğine sıkışıp tuşun %70'ini örtüyordu → `flameAnchor` (tuşun ortası, alt kenar = tuşun üst kenarı), dış kutu yerleşir (`-translate-x-1/2 -translate-y-full`), iç kutu tuştan yaylanır (`transformOrigin` alt orta), "Gün 1" `whitespace-nowrap`. Bileşen tek yerde (ArcadeLocked). K1 yeşil; karede ölçüm aşağıda.
- **(7) karede bulundu ✓** dikey kutu (alev 28 px + yazı) tuşun üstüne çıkınca bu kez fiyat panelinin "FKEZ4MKK" satırına bindi (393 TR karesi) → alev yatay tek satır (alev 16 px + "Gün 1", 18 px yükseklik). Ölçüm (`kare.json › flame`, 393 + 1280, EN+TR): satır 1 · tuşla kesişim 0 · tuş yazısıyla 0 · sayfadaki başka herhangi bir yazıyla 0 · tuşa göre merkez sapması 0 · ekranda.
- **Tam süitte bulundu — Server 113 F-2 aynası ✓** (KARAR 84 a): yerel kesim kaydının `summary`si gold'u kuralın iki haneli sonucuyla yazıyordu ("+106.03 gold"); Server artık VERİLEN gold'u yazar (`goldTamSayi` = `Math.round`, cüzdana giden) → web `Math.round(gold)` ("+106 gold"); `gold` alanı ve digest değişmedi. w-odul-kalan C1 (Server `buildCutoffRecord` ile alan alan) yeşil; w-keys-hane H3 Server deseni `gold: goldTamSayi(gold)`ı tanır.
- **Eski pinler ileri:** api-contract-topluluk 24b2d3c7 → b59befa4 (parseLegend `reasonText` okur) · canli-dil kaynak commit'i "67f42daf ya da onu tutan" · web6-tr + w-kaynak-2 ayna 67f42daf → b59befa4 · theme-lint Legend satır numarası 122 → 135 (bilinen sızıntı, kod aynı).
- **(8a) TR sayı eki — iOS 117 (1c68141c, origin'de; DURUM'da Blok 117) ✓ kırmızı:** `tests/w-sayi-eki.test.ts` E1 probu a97b2142 → 1c68141c (85 satır + çoğul = 86 iddia) → 🔴 12 düşen (iOS'un saydığı 12'nin aynısı: "1,00'den" ×3 · "%2,00'ü" · "0/6/10'dakı" · "6'DAKI" · "6'dakılar" · "2'sinki" · "6'sınkı" · "3'ünkü").
- **(8a) kod ✓** `src/i18n/sayiEki.ts` = iOS `TurkceSayiEki.swift` 1c68141c satır satır: ondalıkta virgülden sonrası kendi sayısı (nokta binlik; "1,00" → sıfır → 'dan · "1.000,40" → kırk) · -ki uyuma girmez ("k"dan sonraki dar ünlü hep i; arkası ona uyar: "6'dakiler") · ilgi + ki ("'inki" → "2'ninki", iyelik sanılmaz) → probe **86/86**, E3 (TR katalog sabit sayı+ek) yeşil. Mutasyon M8a–e **5/5** (virgül yine atılır · virgül binlik sayılır · -ki uyuma girer · ilgi+ki iyelik · prob eski tabloya döner).
- **(8b) `events:soru` — Server 118 (a527bcc7, origin'de; DURUM'da Blok 118) 🔴:** nöbet Q1 (events kopyası = 118; `eventQuestion` EN = sk-core başlığı, TR "Bitcoin, 23:00 UTC'de $81.750 üstünde mi?"; kart + pozisyon + çözülen satırı) + 116 E2 tersine ("çizilmez" → "çizilir") → 4 kırmızı.
- **(8b) kod ✓** `events` kopyası ← a527bcc7 (TR `soru` "{{p1}}, {{p3}} UTC'de {{p2}} üstünde mi?") · `src/screens/eventQuestion.ts`: kripto olayın sorusu Server cümlesi — varlık adı (`CRYPTO_LINES`), çizgi fiyat biçiminde (`$` + `fmtPrice` = iOS `SKSayi.fiyat`, web'in çözülen satırındaki fiyatla aynı: EN "$81,750.00", TR "$81.750,00"), kapanış UTC saati; çizgisiz (üretilmiş) olay kendi başlığını tutar. Events kartı + açık pozisyon satırı + çözülen satırı (aynı rol, üç yer) bundan okur. **Not:** EN cümlede çizgi "$81,750" → "$81,750.00" (iOS kartıyla aynı fiyat biçimi; elle `$` + `fmtInt` web7-sanal-dolar nöbetine takıldı). Pinler Server 118'e: w-boards-104 MIRROR · w-kaynak-2 · web6-tr → a527bcc7; w-ns-ayrim N1 kopyayı source.json commit'inde (67f42daf'ı tutan) karşılaştırır. Q1 + 116 E2 yeşil; tam süit (Server-tr-tek-cumle @ a527bcc7) **106 · 1121/1121**.
- **Mutasyon ✓** `karne/web/w-paket-113/mutasyon.py` (son koşu Server-tr-tek-cumle @ a527bcc7 ⊇ b59befa4, 9 test dosyası): 34 + 2 kontrol → **36/36 HELD** (M1–M7 Server 113 aynası + Arcade + alev, M8a–e sayı eki, M9a–d `events:soru`), NO COMPILE 0, NOT APPLIED 0 (`mutasyon-karnesi.txt`). İlk koşuda M5 kaçtı (mutasyon `fmtAmount(…, 0)` yuvarlamasıyla maskeleniyordu) → gerçek geri dönüşe (M5a) çevrildi + M5b (0,5'in altındaki gold yine yazılır) kaçtı → w-odul-kalan C1 matrisine 0,48 gold girdisi (`cutoff-gold-*`) eklendi, ikisi tuttu. Nöbete iki işlevsel iddia eklendi (blockerLine yedeği, Legend gerekçesinin dili) ve K1 alevin kendi `whitespace-nowrap`ına daraltıldı (dosyadaki başka satır da geçiriyordu).
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-tr-tek-cumle SK_SERVER_REF=a527bcc7) **106 dosya · 1121/1121** (b59befa4'e karşı (8)'den önce 1118/1118) · varsayılan (`../Server` origin/sk) 8 ✕ **beklenen** = 116'nın 7'si (w-87-ayna ×4 · i18n-parite · w-keys-hane · w-odul-kalan C1) + w-odul-kalan matris (gold < 0,5 satırı: origin/sk Server iki haneli gold yazar) → Server 113 + 118 `sk`ye girince yeşil · build ✓ crowd-guard 0 · eslint 0 hata (253 uyarı, taban 253) · eklenen satırlarda kişisel ad + kullanıcı yolu 0.
**Kareler** `karne/web/w-paket-113/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5219 + başsız Chrome 9399, kapatıldı): Strike kilitli kare 393 + 1280 EN/TR (alev ölçümü yukarıda) · Strike çağrı karesi 393 EN/TR · Packs · Forge · Legend 393 EN/TR · Events 393 EN/TR (soru: "Bitcoin above $82,000.00 at 00:00 UTC?" / "Bitcoin, 00:00 UTC'de $82.000,00 üstünde mi?") → taşma 0, ham anahtar 0, konsol hatası 0; M0 `arcade` · `packs` · `forge` · `legend` · `events` yanında. **Oturumsuz ölçülemedi:** paket kartı (ad + oran satırı), kasa başlığı, Forge vuruş reddi, Legend gerekçesi — oyun sunucusu 401 veriyor (bu tarayıcı oturumsuz; canlı API 3000'de hesap açmak Reader'da) → nöbet + mutasyonla kanıtlı.
**Deneyim kabulü:** (1) animasyon/efekt: alev aynı yayla (stiffness 420, damping 16) tuştan büyür, yay noktası alt orta; hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı (tost sesleri aynı yerde: hiss/stamp/click); **ölçülemedi** · (3) anatomi: Packs kartında satır sayısı aynı (ad + blurb + oran satırları), metin kaynağı anahtar; kasa başlığı TR noktalı İ; Strike alevi tuşun üstünde tek satır, panel ve tuş yazısıyla çakışma 0; M0 Packs/Forge/Legend kartlarıyla düzen aynı · (4) oynanış/akış: değişmedi; ret ve gerekçe cümleleri Server'ın (TR'de Server TR'si), reddedilen devirde legend yeniden sorulup güncel gerekçe tost olur; Events sorusu TR'de saat önce.
**Görüldü, bu dilimde yapılmadı:** (a) Server `sebepMetni` KAYNAKSIZ `noKeyboards` TR "…bu yüzden her koltuk boş." — EN "…so the throne cannot change hands." ile anlam farklı (eski web TR'si "…taht el değiştiremez." idi) → Server TR satırı (onaysız listede, KARAR 81 denetimi) · (b) Server `sebepMetni` kaynaksız yedeği yalnız ilgili blokta verir (NO_KEYS/NOT_PAL_OWNER); eski web kaynak yoksa her blokta "henüz oyunda değil" diyordu → artık Server'ın sırası · (c) forge vuruş hatası yalnız kod + EN `message` taşıyor; NO_GOLD/NO_FUNDS/NO_KEYS yarışlı ret katalogdan bedelsiz cümle (NO_KEYS → `engel.genel`, iOS gibi) — bedelli EN+TR hata gövdesi sözleşmesi Server kararı (KARAR 83 d) · (d) `strike:arcade.youreIn` ≈ Server `arcade:icindesin` (söz farklı) · (e) web forge `strike.refused.MATERIAL_*`, `TRIAL`, `MAX`, `MASTER_*`, `LEGEND_LOST` hâlâ web kopyası (engelMetni ile bayt bayt, F2 nöbeti); `ors` kataloğunun aynı koddaki satırları farklı söz (ör. MAX "The top of the ladder.") → tek kaynağa indirmek Server kararı.
i18n: Server metni değişmedi (iOS ayna gerekmez). Web: `paket` +11 (Server kopyası) · `ors` yeni Server kopyası (84 anahtar) · `forge` −5 (EN+TR) + 1 TR düzeltme · `legend` −7 (EN+TR) + 2 KEYS hanesi · `fx` 1 KEYS hanesi · `strike` −6 · `arcadeScreen` −2 +1 · `events` TR `soru` (Server 118 kopyası); pending değişmedi.

## 2026-10-09 · `w-events-strike` ← `w-ns-ayrim` 43af594: Events kripto `detail` TR + Strike `strike:arcade.*` → Server `arcade` tek kaynak, worktree `CryptoHighwayApp-w-events-strike`, Vite 5218 · başsız Chrome 9398 (orkestra local_8d536373, Blok 116; Opus 5.5 · High) — main push YOK

**Ölçüm (Server-keys-hane @ 67f42daf):** (1) "Resolves with the Binance price at the close." Server `events` grubunda yok (başlık `events:kategori` ve ⓘ `events.icerik` gövdesi başka rol); iOS `SKEventKarti` kartında detail satırı yok → web'in kendi satırı. (2) `strike:arcade.*` 38 satırın 9'u Server `arcade` ile aynı EN; 12'si aynı rol, iOS Server anahtarından çiziyor (`SKTurMasasi` kilitFiyati/simdi/sen/kapanis/kilitten/gitti, `SKArcadeBilesenleri` kilit; yan düğme ▲ + `arcade:up` Arcade.tsx'te). (3) `events:soru` dokunulmadı.
- 🔴 nöbet `tests/w-events-strike.test.ts` (E1 E2 S1 S2): 9 kırmızı / 5 yeşil (ölçüm + E2).
- **(1) Events detail ✓** `eventsScreen:market.cryptoDetail` EN = sk-core cümlesi (eksiltme yok), TR "Kapanıştaki Binance fiyatıyla çözülür." (başlık `events:kategori` TR "BINANCE FİYATIYLA ÇÖZÜLÜR" ile aynı söz); pending'e girmedi. Kart kripto satırında anahtarı çizer, sk-core `detail` yalnız üretilmiş kategoride (kalabalık kapısı kapalı → listelenmez). E1 yeşil.
- **(2) Strike Arcade turu ✓** `strike:arcade.*` 21 satır kalktı (EN+TR), `ArcadeStage.tsx` Server `arcade` anahtarını okur: havuz · kat · kazaniyor · kaybediyor · duz · jackpot · iade.duz · up/down (`arcadeSideKey`; yan düğme `▲ ${arcade:up}` Arcade.tsx gibi) + iOS'un çizdiği aynı rol: kilit (geri sayım) · kapanis · kilitFiyati/simdi/sen (masa etiketleri) · kilitten · gitti/gitti.kucuk (taraf sözüyle). Sayaçta kalın değer korunur (`BoldValue`, Server metninde işaret yok). TR değişen sözler Server lehine: "içinde başlar/kapanır" → "kilit 0:08"/"kapanış 0:42", "Kilitle aynı seviyede" → "Kilitle aynı", "Bitcoin yukarı gitti." → "Fiyat YUKARI gitti.", masa etiketleri büyük harf (KİLİT · ŞİMDİ · SEN). S1/S2 yeşil (14/14).
  - **Aynı rol taraması, bu dilimde yapılmadı:** `strike:board.you` "YOU" = Server `m3:piyasa.board.sen` (m3 grubu web'e kopyalanmıyor) · web↔web kopyalar: `strike:arcade.pick` = `arcadeScreen:desk.pick`, `strike:arcade.toast.already` = `arcadeScreen:toast.alreadyIn`, `strike:arcade.toast.noFunds` = `arcadeScreen:toast.noFunds` = Server `events:hata.bakiye` metni, `strike:arcade.pool.up/down` ≈ `arcadeScreen:desk.poolUp/Down` · başlıklar `strike:arcade.call/locked/result.title` ≈ Server `havuz.baslik`/`sonuc.baslik` (söz farklı) · `strike:arcade.entry` ≠ Server `giris` (web "stake in virtual $", Server "no cancel").
- **Mutasyon ✓** `karne/web/w-events-strike/mutasyon.py` (Server-keys-hane @ 67f42daf, 4 test dosyası): 12 + 2 kontrol → **14/14 HELD**, NO COMPILE 0, NOT APPLIED 0 (`mutasyon-karnesi.txt`). Nöbete taraf sözü üç yerde eklendi (M2g ilk taslakta kaçardı); M2h yan düğme tek satır.
- **Karede bulundu (aynı rol) ✓** 393 TR'de Strike'ın "▲ YUKARI" düğmesi iki satıra kırılıyordu, "▼ AŞAĞI" tek satır (metin ve sınıf bu dilimden önce de aynıydı; Arcade ekranında ikisi tek satır). Etiket `whitespace-nowrap`, 393'te `tracking-[0.2em]` (sm+ 0.25em) → TR 128/130 px, EN 64 · 96/130 px, iki düğme tek satır (`kare.json › sides`).
- **Tam süit zaman aşımı ✓** `w-ns-ayrim` R1 her `arcade:` eşleşmesinde ayrı `git show` açıyordu; Strike'ın ~17 yeni Server çağrısıyla tam süitte 5 sn'yi aştı (tek başına 1762 ms). Grup başına bir okuma (önbellek) → 8 ms, tam süit yeşil.
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-keys-hane SK_SERVER_REF=67f42daf) **105 dosya · 1081/1081** · varsayılan (`../Server` origin/sk) 7 ✕ = Blok 114'ün aynı 7 beklenen kırmızısı (w-87-ayna ×4 · w-odul-kalan · i18n-parite · w-keys-hane) · build ✓ crowd-guard 0 · eslint 0 hata (253 uyarı, taban 253) · eklenen satırlarda kişisel ad + kullanıcı yolu taraması 0.
**Kareler** `karne/web/w-events-strike/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5218 + Chrome 9398, kapatıldı): Events EN/TR (kripto kartı "Resolves with the Binance price at the close." / "Kapanıştaki Binance fiyatıyla çözülür.") · Strike Arcade turu call · locked · result EN/TR (sunum paneli "Jump to beat", sonra panel kapalı): kalın sayaç "locks 0:09"/"kilit 0:09", "closes in 0:56"/"kapanış 0:56"; LOCK·NOW·YOU / KİLİT·ŞİMDİ·SEN; "Winning right now"/"Şu an kazanıyorsun"; "Price went UP."/"Fiyat YUKARI gitti."; "lock $… → close $…"/"kilit $… → kapanış $…" → taşma 0, ham anahtar 0, konsol hatası 0. M0 `arcade` · `events` yanında (M0'da First Strike ekranı yok; tur masası Arcade'deki).
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı (sayaç, sparkline, sonuç yayı aynı); hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı (chime/clang/hiss aynı yerde); **ölçülemedi** · (3) anatomi: satır sayısı aynı; yan düğmeler 393 TR'de artık eşit (tek satır); masa etiketleri büyük harf (Server/iOS gibi) · (4) oynanış/akış: değişmedi; sonuç cümlesi "Bitcoin" yerine "Fiyat/Price" + taraf sözü (iOS `SKTurMasasi` ile aynı).
**Görüldü, bu dilimde yapılmadı:** (a) `events:soru` TR sırası (Blok 114 a) — Events soru satırı TR'de EN kalır · (b) kilitli karede "Gün 1"/"Day 1" alevi ESC tuşunun üstünde iki satıra kırılıp tuş yazısıyla çakışıyor (`FlameOnKey`, bu dilimden önce de var) · (c) yukarıdaki aynı rol listesi (board.you · web↔web kopyalar · başlıklar · entry).
i18n: Server metni değişmedi (iOS ayna gerekmez); web `eventsScreen` +1 anahtar (EN+TR), `strike` −21 anahtar (EN+TR); pending değişmedi.

## 2026-10-09 · `w-ns-ayrim` ← `w-boards-104` a4a4c91: arcade/events/terminal ad ayrımı + Leaderboards 393 + glossary.duel, worktree `CryptoHighwayApp-w-ns-ayrim`, Vite 5217 · başsız Chrome 9397 (orkestra local_8d536373, Blok 114; Opus 5.5 · High) — main push YOK

**(1) ad ayrımı ✓** (`0f27c61` 🔴 14/16 → kod): Server 67f42daf `arcade` 47 · `events` 23 · `terminal` 129 anahtar; web aynı adlı 54 · 27 · 282 anahtar, ortak anahtar **0**; aynı rol 82 satır (70 aynı EN + 12 yalnız yer tutucu adı farklı `{{n}}` ↔ `{{p1}}`). Web satırları `arcadeScreen` · `eventsScreen` · `terminalScreen` (ad = dosyanın tuttuğu iş, KARAR 22 d + AI Agents tek kaynak [00:16:46–00:17:05], ikisi diskten açıldı); üç grup Server bayt bayt kopyası (UI_COPIES + SERVER_GROUPS); 82 satır Server anahtarını okur (değerden kurulan: `serverLabels.ts` arcadeSideKey · eventSideKey · closeReasonKey). TR farkı Server lehine 4 satır: Boyut → Büyüklük ×2, "{{time}} içinde kapanır" → "kapanış {{p1}}", TOKEN RAPORU → TOKEN KARNESİ. Store göçü **gerekmedi** (kalıcı bildirimler growth/kesimKayit; toast kaydedilmez — S1). C1 istisnası kalktı (w-boards-104 C1 de boş liste). Eski 11 nöbet yeni adlara taşındı.
  - **Karede bulundu (aynı rol):** Events kripto kartı başlığı iki web satırıydı (`category.crypto` · `category.crypto.note`) → Server `events:kategori` tek satır (TR "KRİPTO · BINANCE FİYATIYLA ÇÖZÜLÜR"). Soru satırı da aynı rol (Server `events:soru`) ama **bağlanmadı**: iOS `sk.events.soru` sırasız `%@` → TR'de fiyat ile saat yer değiştirir ("Bitcoin, $81.750 UTC'de 23:00 üstünde mi?") → Server/iOS işi; web soru cümlesi sk-core'da EN kalır (taban).
**(2) Leaderboards 393 ✓** (red B1/B2 + önce karesi → kod): önce (393, EN+TR, `kare-once.json`) FUN satırı sarmıyordu, grup kutusu satır kadar genişliyordu → "Merge Fall" iki satır, "PvP Arena" ekran dışında (belge taşması 0, çip erişilmez). Aynı rol = seçici çip satırları: kulvar satırları + dönem satırı `flex-wrap`, grup kutusu `min-w-0 max-w-full`, her çip `whitespace-nowrap`. Sonra (`kare.json`): 393 ve 1280, EN+TR → gizli çip 0, iki satırlı çip 0, taşma 0, konsol hatası 0; M0 `ch-boards` yanında (M0'da çip yok, LANES kartı satır satır grup: Fun · Arcade · Manip · LFK · Merge · Arena — sarma o sırayı korur).
**(3) glossary.duel ✓** (red → kod): `agent` web'in kendi namespace'i (Server'da glossary grubu yok) → düzeltme web'de. TR "aynı piyasa ve bakiyede" → "aynı piyasa ve aynı yatırılanla" (KARAR 57 e / 59 k; Server ⓘ `arena.page.how.0` "aynı yatırılanla" ile aynı söz). Aynı rol taraması (EN "same … balance" = iki tarafın eşit $1.000'ı): 4 satır, yanlış kalan 0; öteki "bakiye"ler ortak bakiye rolü (ör. `info:arcade.page.how.1`, `lfk:focus.stakeLabel` "Bakiyenden yatırılan") → değişmedi. G1/G2 nöbeti.
**Mutasyon** (`karne/web/w-ns-ayrim/mutasyon.py`, Server-keys-hane @ 67f42daf, 10 test dosyası): 17 + 2 kontrol → **19/19 HELD**, NO COMPILE 0, NOT APPLIED 0.
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-keys-hane SK_SERVER_REF=67f42daf) **104 dosya · 1067/1067** · varsayılan (`../Server` origin/sk) 7 ✕ **beklenen**: taban 5 (w-87-ayna K1/K2 ×4 + w-odul-kalan C1) + `i18n-parite` server-group kopyası (origin/sk'de Server 104/105 yok: boards/kesimKayit + arcade/terminal farklı; events aynı) + w-keys-hane H3 → Server 95 + 101 + 104 + 105 sk'ye girince yeşil · build ✓ crowd-guard 0 · eslint 0 hata (253 uyarı, taban 253) · ad taraması 0.
**Kareler** `karne/web/w-ns-ayrim/` (`kare.mjs` + `kare.json`, önce `kare-once.json`; kendi PID'li Vite 5217 + Chrome 9397, kapatıldı): Leaderboards 393 + 1280 · Arcade · Events · Terminal EN/TR → taşma 0, ham anahtar 0, konsol hatası 0; TR'de Server satırları görünür (kazanırsa · havuz · SON TURLAR · ARCADE TABLOSU · KRİPTO · BINANCE FİYATIYLA ÇÖZÜLÜR · kapanış · TOKEN KARNESİ); M0 `ch-boards` · `arcade` · `fun-terminal` · `events` yanında. **Oturumsuz ölçülemedi:** tablo satırları, Arcade tur geçmişi, Events pozisyonları, Terminal emir/pozisyon/kayıt panelleri (sunucu 401 / klavye yok) → nöbet + mutasyonla kanıtlı.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı; **ölçülemedi** · (3) anatomi: Leaderboards çip satırları sarıyor (393'te FUN iki satır: 4 + 2 çip), metin kaynağı değişen ekranlarda satır sayısı aynı · (4) oynanış/akış: değişmedi; PvP Arena kulvarı 393'te artık seçilebilir.
**Görüldü, bu dilimde yapılmadı:** (a) Server/iOS `events:soru` TR yer tutucu sırası EN ile ters (iOS `sk.events.soru` sırasız `%@`; TR "{{p1}}, {{p2}} UTC'de {{p3}} üstünde mi?" EN sırasıyla doldurulunca fiyat ↔ saat) → Server + iOS (`%1$@` sıralı); web soru cümlesi sk-core'da EN kalır · (b) Events kripto `detail` "Resolves with the Binance price at the close." sk-core'da EN (Server'da karşılığı yok) · (c) `arcadeScreen:board.empty` TR pending (taban) — Arcade TR'de EN düşer · (d) `strike:arcade.*` (Strike içindeki Arcade turu) Server `arcade` ile aynı metinli 9 satır taşıyor (kazanıyor/kaybediyor/JACKPOT/iade…) — ayrı yüzey, ayrı dilim.
i18n: web'in `arcade`/`events`/`terminal` kopyası Server 105'in bayt içeriği (iOS ayna gerekmez: Server zaten iOS'tan); web'e özgü `agent` TR 1 satır değişti (iOS ayna gerekmez).

## 2026-10-08 · `w-boards-104` ← `w-info-101` 674208f: boards ad çakışması + TR sayı eki + Forge kademe TR, worktree `CryptoHighwayApp-w-boards-104`, Vite 5216 · başsız Chrome 9396 (orkestra local_8d536373, Blok 112; Opus 5.5 · High) — main push YOK

**(1) boards ✓** (`7cd40a5` 🔴 21/21 → `da46f20`): web'in 64 anahtarlık `boards`u Server 104 grubuyla aynı adı taşıyordu → web satırları `leaderboards`; `boards` + `kesimKayit` Server 4636f503 kopyası (UI_COPIES, SERVER_GROUPS); aynı rolün web kopyaları (Leaderboards 28 · Profile kesim 7 · tören kulvar adı 13 + ödül satırı 1 · ödülsüz cümle 1 · tahta ödül satırları 3) kalktı, ekranlar Server anahtarını okur; store v5 eski zil kaydını taşır. Ayna pin 75524aee → 4636f503. Açık: web `arcade` · `events` · `terminal` da Server grup adı (kopya değil) → C1 nöbeti üçünü adıyla tutar, orkestraya.
**(2) TR sayı eki ✓** (`13b5cd6` 🔴 6/9 → `ccae2eb`): `src/i18n/sayiEki.ts` = iOS a97b2142 / RN 109 yardımcısı; iOS probu (63 satır + çoğul = 64 iddia) git'ten okunup koşar → 64/64. i18next post-processor (`postProcessPassResolved`) TR satırındaki `{{x}}'ek`i değerin okunuşuna göre yeniden kurar; şablon ve EN değişmez. **Ölçüm:** web TR kataloglarında `{{x}}'ek` satırı **0** (katman nöbetle bekler); sabit sayı+ek (~50) yardımcıyla uyumlu. Yardımcının kapsamadığı iki durum (iOS/RN de aynı): TR ondalık "1,00'dan" (virgülü atıp "yüz" okur) ve uyuma girmeyen -ki ("0'daki" → "0'dakı" yazardı) → orkestraya.
**(3) Forge kademe ✓** (`645953f` 🔴 9/9 → `3365c46`): 7 kademe + efsane görünüm cümlesi `tierPalette.ts`ten `forge:tier.look.*`e; Forge merdiveni · Envanter kartı · deneme töreni · klavye çiziminin erişilebilir adı `tierLookLine`dan okur. EN bayt bayt aynı; 8 TR anahtarı **pending** (KARAR 23, yazan onaylamaz), taslak `karne/web/tr-taslak/forge.json` (Standard = Server onaylı info "solmuş plastik, ışık yok"; kasa = vault olduğundan case → "gövde"). Çizimin adı `lang="en"` ile İngilizce kalır (aynı katalog satırı, `lng: 'en'`).
**B · Server Blok 105 ✓** (`9dbbd8f` 🔴 7 → `62105ef`): Server `sk-keys-hane` 67f42daf (⊇ 104) kesim `summary`sini EN + `keysMetni` 4 hane saklıyor → web yerel kaydının 2 haneli kopyası (`serverSummaryKeys`, Blok 103 istisnası) **kapandı**: kayıt `fmtKeys(totalKey, 'en')` (w-odul-kalan C1 alan alan eşit; H2/H3 istisnasız). Kayıt dili EN kalır (Server da EN saklar; ekranlar `rewardSummary` ile uygulama dilinde). ⓘ aynası 4636f503 → **67f42daf**: legend · packs · vote · wallet'ta 10 satır/dil kesirli KEYS 4 hane (`0,2100 KEYS`, `1,5000 KEYS`).
**Mutasyon:** A `karne/web/w-boards-104/mutasyon.py` (Server-i18n-boards @ 4636f503) 17 + 2 kontrol → **19/19 HELD**; B `mutasyon-b.py` (Server-keys-hane @ 67f42daf) 4 + 1 kontrol → **5/5 HELD**; NO COMPILE 0, NOT APPLIED 0.
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-keys-hane SK_SERVER_REF=67f42daf) **101 dosya · 1043/1043** · varsayılan (`../Server` origin/sk) 7 ✕ **beklenen**: taban 5 (w-87-ayna K1/K2 ×4 + w-odul-kalan C1) + `i18n-parite` boards/kesimKayit (origin/sk'de Server 104 yok) + w-keys-hane H3 (Server 105 yok) → Server 95 + 101 + 104 + 105 sk'ye girince yeşil · build ✓ crowd-guard 0 · eslint 0 hata (253 uyarı, taban 254) · ad taraması 0.
**Kareler** `karne/web/w-boards-104/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5216 + Chrome 9396, kapatıldı): Leaderboards · Hall · Forge · Inventory · Profile · LFK EN/TR 393 → taşma 0, konsol hatası 0, ekranda ham anahtar 0; TR Leaderboards grup/kulvar/dönem satırları Server `boards` metni (RANKED · KEYS · ÖDÜLSÜZ · İşlem PnL ortalaması · GÜNLÜK…), Profile "KESİM ÖDÜLLERİ" (`kesimKayit`), Forge merdiveni TR'de EN kademe cümlesi (pending, beklenen), LFK TR "40'a" (sabit sayı eki); M0 `ch-boards` · `ch-me` · `lfa` · `ch-inventory` yanında. **Oturumsuz ölçülemedi:** tablo satırları ve ödül sütunu, Profile kesim rakamları, tören, zil, Envanter klavyeleri (sunucu 401) → nöbet + mutasyonla kanıtlı.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı; **ölçülemedi** · (3) anatomi: yalnız metin kaynağı değişti; satır sayısı aynı, taşma 0 · (4) oynanış/akış: değişmedi.
**Görüldü, bu dilimde yapılmadı:** (a) web `arcade` · `events` · `terminal` namespace'leri Server grup adı, kopya değil (54/47 · 27/23 · 282/129 anahtar) → C1 nöbeti üçünü adıyla tutar, yeniden adlandırma ayrı dilim · (b) Server içinde aynı rol iki TR: `kesimKayit:odulYok` "Bu kez ödüllü bir ilk 100'de sıran yok." ↔ Server 105 `BOS_KESIM_OZETI.tr` "Bu sefer ödenen bir ilk 100'de sıran yok." · (c) sayı eki yardımcısı (iOS/RN/web aynı) TR ondalığı "1,00" virgülü atıp "yüz" okur; -ki uyuma girmez ("0'daki" → "0'dakı" kurardı) → canlı şablonda yok, iOS/RN'ye · (d) Leaderboards 393'te FUN satırı sağa taşıyor ("Merge Fall" iki satır, PvP Arena görünmüyor; belge taşması 0, metinler tabandakiyle aynı) · (e) `leaderboards:hall.seeLeaders` TR pending (taban) · (f) `agent:glossary.duel` TR "aynı piyasa ve bakiyede" (KARAR 57 e yatırılan?) — web ajan sözlüğü.
i18n: ⓘ aynası Server 105'ten (iOS `ayna.py --i18n`/`--yaz` Server tarafında, Blok 105 notu); web'in `boards`/`kesimKayit` kopyası Server 104'ün bayt içeriği; `forge` 8 yeni EN anahtar + TR taslak (iOS ayna gerekmez, web kataloğu).


## 2026-10-08 · `w-info-101` ← `w-keys-hane` 85baa5f: ⓘ aynası ← Server Blok 101 + Packs `paket:blurb.<id>` + forge dili + Transparency `history.short` (KARAR 80), worktree `CryptoHighwayApp-w-info-101`, Vite 5216 · başsız Chrome 9396 (orkestra local_1593f526, Blok 107; Opus 5.5 · High) — main push YOK

**Ayna kaynağı:** Server **Blok 101** `sk-tr-info-3` **75524aee** (⊇ 95 881e7bd9; `sk`ye BİRLEŞMEDİ) → bu dal Server 101'den SONRA birleşir.
**Ölçüm:** (1) ⓘ farkı (`info-tr-al` 79694fd9 → 75524aee): EN **1** anahtar (`manip.position.how.0` legend-lost), TR **11** (Arena/bakiye "yatırılan" ×5, "pazar" ×4, "piyasa" ×1, legend-lost ×1); pending 0. (2) Packs kart satırı sunucu DTO'sunun EN `blurb`ıydı → TR'de İngilizce. (3) `forgeRules.ts` 4 sabit `'en'` + 8 İngilizce cümle (yerel motor; ekran çizmiyor, Forge sunucu önizlemesini EN/TR çiziyor); Anvil sunucunun `TRIAL · MAX · MASTER_* · LEGEND_LOST` retlerini "refused CODE" diye yazıyordu. `cutoff.ts` `'en'` = Server `summary` aynası (Blok 103 istisnası; dili Server Blok 105 / KARAR 79 b'nin) → dokunulmadı. (4) `history.short` aynı `{{short}}`u USDC ve KEYS adedi olarak iki kez kullanıyordu.
**(1) kırmızı → kod** (`250dfa3` 🔴 32 ✕ → `9bbf6c5` ayna + paket → `220ff61` forge → `e3a263f` KARAR 80 → `c7a24ac` Anvil sunucu sözü + mutasyon → `b19a684` basım anahtarı + Y4 istisnası → `b35f917` Arena yatırılan): `tests/w-info-101.test.ts` I1 I2 P1 F1 A1 C1 T1.
  - **Ayna:** `info-tr-al.ts` `UI_COPIES = ['iz', 'paket']` → `src/i18n/{en,tr}/paket.json` Server grubunun bayt bayt kopyası (52 anahtar, TR eksiksiz); `i18n-parite` SERVER_GROUPS'a `paket`. Pin'ler 79694fd9 → 75524aee (`web6-tr`, `canli-dil`, `w-kaynak-2`).
  - **Packs:** kart `paket:blurb.<id>` çizer (anahtar yoksa satır yok); `PackCatalogEntry`ten `blurb` kalktı (ayrıştırıcı yalnız varlığını denetler) → EN kopya ekrana gidemez.
  - **Forge:** `previewForge(s, a, lang = currentLang())`; kural kodları `forge:strike.refused.<KOD>` (yeni: TRIAL · MAX · MASTER_MISSING · MASTER_LEVEL `{{level}}` · MASTER_TIER `{{tier}}` · LEGEND_LOST = Server `engelMetni` EN+TR bayt bayt; NO_FUNDS TR'si yazıldı, pending forge 3 → 2); yerel basım satırı `forge:mint.needH2o` (ret şablonunun dışında — demo-zincir). sk-core `capBlocker` Master sınırını KOD döndürür, `capProblem` onu kullanır (kural tek yerde). Anvil: ret `details {blocker,en,tr}` taşıyorsa sunucunun kendi cümlesi sayfa dilinde (`serverWords`), yalnız aynı kod için.
  - **KARAR 80** (`DERSLER.md`): EN "Short by {{short}} USDC: {{left}} of that day’s {{need}} KEYS stayed in circulation." · TR "{{short}} USDC eksik: o günün {{need}} KEYS'inden {{left}} KEYS dolaşımda kaldı."; `left` = `fmtKeysNumber` (4 hane). (KARAR 79'u Server 105 aldı.)
  - **Aynı rol (karede bulundu):** Arena ekranının TR satırları yatırılan $1.000'ı "bakiye" diyordu (ⓘ artık "yatırılan", KARAR 57 e) → `header.lead`, `duel.newDuel`, `duel.balanceLabel`, `duel.rule.balance` "yatırılan"; canlı düello/royale bakiyesi (başka rol) "bakiye" kalır. I2 nöbeti.
**Açık istisna (dar, kendiliğinden kapanan):** `w-tr-yatirilan` Y4 — Server 101 `paket:blurb.cosmetic` TR "Klavye görünümleri" (kozmetik keycap = "tuş kapağı", KARAR 77). Web kopyası bayt bayt kalır; düzeltme Server metni (+ iOS ayna). Server TR "tuş kapa…" dediği gün istisna testi kırmızı olur.
**Mutasyon** (`karne/web/w-info-101/mutasyon.py`, Server-tr-info-3 @ 75524aee, 7 test dosyası): 15 + 2 kontrol → **17/17 HELD**, NO COMPILE 0, NOT APPLIED 0. İlk koşuda M2c KAÇTI (regex `i18n.exists` satırına da uyuyordu) → nöbet sıkılaştı, yeniden 17/17.
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-tr-info-3 SK_SERVER_REF=75524aee) **98 dosya · 1002/1002** · varsayılan (`../Server` origin/sk) 6 ✕ **beklenen**: taban 5 (w-87-ayna K1/K2 ×4 + w-odul-kalan C1) + `i18n-parite` paket (origin/sk'de Server 101 yok) → Server 95 + 101 sk'ye girince yeşil · build ✓ crowd-guard 0 · eslint 0 hata (254 uyarı, taban 254) · ad taraması 0.
**Kareler** `karne/web/w-info-101/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5216 + Chrome 9396, kapatıldı): ⓘ perps.flow (terminal) · arena.duel · manip.position · transparency.stock EN/TR 393 açıldı, TR'de yeni metin (yatırılan, piyasa/pazar, legend-lost) görünür; Packs · Forge · Transparency sayfaları; taşma 0, konsol hatası 0; M0 `m0-fun-terminal` · `m0-arena` · `m0-manip` yanında (M0'da Packs/Forge/Transparency yok). **Oturumsuz ölçülemedi:** Packs kartı ve blurb satırı (GET /sk/packs 401), Forge önizleme/örs retleri (sunucu), Transparency `history.short` (rakamlar Aşama 3, çizilmiyor), ⓘ `craft.fee` (oturumsuz terminalde düğme yok) → nöbet + mutasyonla kanıtlı.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı; **ölçülemedi** · (3) anatomi: yalnız metin; satır sayısı değişmedi, taşma 0 · (4) oynanış/akış: değişmedi; Anvil retleri artık sunucunun cümlesi.
**Görüldü, bu dilimde yapılmadı:** (a) Forge merdiveni TR'de kademe açıklamaları İngilizce (`components/keyboard/tierPalette.ts › describe`, ör. "Faded plastic, no light.") — katalog dışı, ayrı dil dilimi · (b) Server `paket:blurb.cosmetic` TR "tuş kapakları" olmalı (KARAR 77) → Server + iOS ayna · (c) Packs `pack.name` sunucunun EN adı ("Scroll Pack") — oyun adı mı çeviri mi, karar yok · (d) forge `strike.refused.NO_*` web cümleleri Server `engelMetni`nden farklı (tutar yok) — tek aile, iki metin kaynağı.
i18n: ⓘ + `paket` aynası Server 101'den (iOS `ayna.py --i18n`/`--yaz` Server tarafında zaten Blok 102); web'in kendi `forge`/`arena`/`transparency` TR'si değişti → iOS ayna gerekmez (web'e özgü katalog).

## 2026-10-08 · `w-keys-hane` ← `w-87-ayna` e37957c: KEYS tek biçim — 4 sabit hane, uygulamanın dili (KARAR 52 i), worktree `CryptoHighwayApp-w-keys-hane`, Vite 5215 · başsız Chrome 9395 (orkestra local_78b23f53, Blok 103; Opus 5.5 · High)

**Ölçüm:** web'de tek biçimleyici vardı (`sk-core/core/format.ts › fmtKeys`) ama hane çağrı başına seçiliyordu: 0 (Vote, kalkan) · 1 (Leaderboards takım ödülü) · 2 (tahta ödülü, cüzdan, Vote, Profile, Craft, kesim töreni, ⓘ) · 3 (ForgeLog) · 4 (Recipe, ⓘ forge). Altı yer biçimleyiciyi hiç kullanmıyordu (`${fmtInt(n)} KEYS` / `${fmtNum(n, 4)} KEYS`: ⓘ forge eğri + sezon ödülü, ⓘ hesap kira, Transparency stok/hazine/kilit/emir defteri); Transparency katalog argümanları (`{{need}} KEYS` vb.), emisyon sütunu ve `keysMinted` (8 hane) da öyle. Kural: iOS `SKKeysBicim` (IOS-k6-birlesim-6 d51ecb3c) **4 hane**, tam sayı keyUnits → 0,0001 KEYS yarım sıfırdan uzağa; Server `engel.rules › keysMetni` 4 hane (float); Server `kesim.rules › fmtKeys` **2 hane** (kesim `summary`, EN) — Server içinde iki biçim (orkestraya).
**(1) kırmızı → kod** (`ad7a6f0` 🔴 9/10 → `57b6a03`): `tests/w-keys-hane.test.ts` H1–H3. `fmtKeys(keyUnits, lang)` hane almaz; `fmtKeysNumber` katalog metinleri için (metin "KEYS"i kendi taşır); iOS'un tam sayı yuvarlaması (vektör 15000 → 0,0002; float 0,0001 verirdi). Bütün çağrılar iki argümanlı; " KEYS"e yapışık sayı biçimleyici dışında 0 (AST taraması). Kesim satırı: ekranlar (tören, Profile, ⓘ son kesim) Server'ın İngilizce 2 haneli `summary`sini değil kaydın sayılarını dilde yazar (`noticeText › rewardSummary`, zilin satırıyla aynı; gold = `goldPaid`).
**Açık istisna (dar, kendiliğinden kapanan):** `store/cutoff.ts › serverSummaryKeys` — yerel kesim kaydının `summary` alanı Server metniyle bayt eşit kalır (w-odul-kalan C1); hiçbir ekran çizmez. H3, Server `kesim.rules` 4 haneye geçtiği gün bu kopya duruyorsa kırmızı olur.
**Mutasyon** (`karne/web/w-keys-hane/mutasyon.py`, Server-birlesim-8 @ 881e7bd9): 15 + 2 kontrol → **17/17 HELD**, NO COMPILE 0, NOT APPLIED 0.
**Kanıt:** tsc 0 · core typecheck 0 · `vitest run` (SK_SERVER_DIR=../Server-birlesim-8 SK_SERVER_REF=881e7bd9) **97 dosya · 960/960** · varsayılan (`../Server` origin/sk) 5 ✕ **beklenen**, tabanla aynı (w-87-ayna K1/K2 ×4 + w-odul-kalan C1) · build ✓ crowd-guard 0 · eslint 0 hata (254 uyarı, taban 254) · ad taraması 0. Güncellenen eski beklentiler: core `0.21 → 0.2100 KEYS`, w-sunucu-deger `2.50 → 2.5000 KEYS`, w-info-cutoff-klavye son kesim satırı (Server dizesi → `rewardSummary`), theme-lint Profile satır kayması 238 → 239.
**Kareler** `karne/web/w-keys-hane/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5215 + Chrome 9395, kapatıldı): Leaderboards + Transparency + Wallet EN/TR 393 → taşma 0, konsol hatası 0; Transparency emisyon sütunu EN `1,875.0000` · TR `1.875,0000`; M0 `m0-ch-boards` · `m0-ch-wallet` yanında (M0'da Transparency yok). **Oturumsuz ölçülemedi:** Leaderboards takım/kulvar ödülü (satırlar oyun sunucusundan, 401 → "henüz gerçek oyuncu yok"), Wallet KEYS satırı (sunucu cüzdanı), kesim töreni, Profile kesimleri, Vote, Forge, Legend → nöbet + mutasyonla kanıtlı. Transparency'nin altı rakamı (stok, hazine, kilit…) oturumsuz "sayı gösterilmez" (Aşama 3) → çizilmiyor.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch **ölçülemedi** (başsız) · (2) ses/haptik: dokunulmadı; **ölçülemedi** · (3) anatomi: emisyon tablosu 393'te sağa kaydırmalı (`min-w-[420px]` + `overflow-x-auto` tabanda da vardı; 4 hane sütunu genişletti, BUYBACK sütunu kaydırınca görünür) · (4) oynanış/akış: değişmedi; yalnız sayının görünüşü.
**Görüldü, bu dilimde yapılmadı:** (a) Server `kesim.rules › fmtKeys` 2 hane + EN `summary` → Server dilimi (52 i); kapanınca web istisnası kalkar · (b) elle yazılmış ⓘ/katalog metinlerinde KEYS sayıları (`info.json` "0.21 KEYS", "1.5 KEYS", "625 KEYS" …) 4 haneye çevrilmedi — Server ⓘ kaynağı + iOS `ayna.py --i18n` ister; 52 (e) el metni kuralının KEYS karşılığı karar ister · (c) `store/forgeRules.ts` ve `store/cutoff.ts` yerel metinleri `'en'` sabit (dil ayrı dilim).
i18n: değişmedi (EN+TR katalog aynı) → iOS ayna gerekmez.

## 2026-10-08 · `w-87-ayna` ← `w-tr-motor-toast` 6c5b56e: Server Blok 87 aynası — m3 kapanış sebebi (DENEME BİTTİ · KLAVYE KAYBEDİLDİ) + tahta satırı `reward`, worktree `CryptoHighwayApp-w-87-ayna`, Vite 5214 · başsız Chrome 9394 (orkestra local_ccdc3cdf, Blok 98; Opus 5.5 · High) — main push YOK

**Ayna kaynağı:** Server **Blok 95** `sk-birlesim-8` **881e7bd9** (87 + 89 + 91; `sk`ye BİRLEŞMEDİ) → bu dal Server 95 ile aynı dalgada, **Server 95'ten SONRA** birleşir. `origin/sk`ye karşı 5 kırmızı beklenen (aşağıda).
**Ölçüm:** (a) Sunucu manip pozisyonunu dört sebeple kapatır (`MANIP_KAPANIS_SEBEPLERI` manual · liquidation · trial-ended · **legend-lost**), terminal işlemini de `legend-lost` ile; web iki ayrıştırıcıda da `legend-lost`u tanımıyordu → **tek bir `legend-lost` satırı bütün listeyi düşürüyordu** (GET /sk/manip/positions ve işlem geçmişi sayfası "sözleşme değil" diye null). sk-core `CloseReason` da (imzalı kayıt) eksikti. (b) Kapanan manip satırı sözünü ekran kendi üçlü ifadesiyle seçiyordu; KEYBOARD LOST yoktu. (c) Yerel motor: taht kaybında klavye silinince manip pozisyonu "deneme bitti" diye kapanıyordu. (d) Leaderboards satır ödülünü yerel `rankReward` tablosundan hesaplıyordu; sunucu artık satırda `reward` gönderiyor.
**(1) kırmızı → kod** (`fbd9a3b` 🔴 14/14 → `dd1a3a4`): `tests/w-87-ayna.test.ts` K1–K3 + T1. K1 web listeleri = sunucunun (`manip-market.rules` git'ten import; `TerminalKapanisSebebi` metinden), `legend-lost` satırı/işlemi listeyi düşürmez · K2 kapanan satır sözü tek yardımcıdan (`screens/manipCloseText.ts › manipCloseLabel`) = m3 `piyasa.pozisyon.kapandi · likide · denemeBitti · klavyeKaybedildi` EN+TR bayt bayt (büyük saklı); terminal geçmişi `history.reason.legend-lost` = sunucu `sebep.legendLost` ("keyboard lost" / "klavye kaybedildi") · K3 `loseThrone` o klavyedeki manip pozisyonlarını klavye gitmeden `closeManip(…, 'legend-lost')` ile kapatır (sunucu `pozisyonuEfsaneKaybiIleKapat` kuralı) · T1 `parseLaneRow` `reward {key,h2o,gold}` okur (yoksa null → ödül çizilmez, yerel yedek YOK; bozuksa satır sözleşme değil), `laneBoardView` taşır, Leaderboards satırı ve `me` ondan çizer.
  - Yeni katalog: `manipulation` `positions.keyboardLost` + `toast.close.legend-lost`, `terminal` `history.reason.legend-lost` + `toast.close.legend-lost` (EN+TR, pending 0). Toast'lar web'in kendi sözü (kardeşi `trial-ended` kalıbı), nöbette kontrol (C2).
  - **Yerel tablo kalır, nedenli:** Arcade tahtası `/sk/arcade/board` sunucuda henüz ödülsüz (Server 87 notu "ayrı dilim") → `store/boardRewards.ts` + `w-tahta-odul` O1 KULVARLAR eşitlik nöbeti korunur (yeşil). Leaderboards'tan `rankReward` kalktı (takım havuzu `keysPool` kaldı; takım satırları bugün boş `NO_TEAMS`).
  - Aynı dalga uyumu: `api-contract` `parseLaneRow`/`parseBoardReward` `BOARD_REWARD_SHA = 881e7bd9`e sabitlendi (gerisi 07838f36) · `store/cutoff.ts` yerel kesim kaydı etiketi `Play · LFA` → **`Play · LFK`** (Server 584807fc, Blok 83'ten beri; `w-odul-kalan` C1 Server-birlesim-8'e karşı kırmızıydı — tabanda da; etiket çizilmez, yalnız sunum paneli).
**Mutasyon** (`karne/web/w-87-ayna/mutasyon.py`, Server-birlesim-8 @ 881e7bd9): 15 + 2 kontrol → **17/17 HELD**, NO COMPILE 0, NOT APPLIED 0 (`mutasyon-karnesi.txt`).
**Kanıt:** tsc 0 · `vitest run` (SK_SERVER_DIR=../Server-birlesim-8 SK_SERVER_REF=881e7bd9) **96 dosya · 948/948** · varsayılan (`../Server` origin/sk) 5 ✕ **beklenen** (K1 manip ×2 + K2 manip EN/TR: origin/sk'de 87 yok · `w-odul-kalan` C1: origin/sk'de LFK etiketi yok) → Server 95 sk'ye girince yeşil · build ✓ crowd-guard 0 · eslint 0 hata (254 uyarı, taban) · ad taraması 0.
**Kareler** `karne/web/w-87-ayna/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5214 + Chrome 9394, kapatıldı): Manipulation + Leaderboards EN/TR 393 → taşma 0, konsol hatası 0, TR'de bu dilimin İngilizcesi 0; M0 `m0-manip` · `m0-ch-boards` yanında. **KEYBOARD LOST satırı ve satır `reward`u karede ölçülemedi:** manip pozisyonu kalabalığın karşı tarafını ister (KARAR 29), tahtı alan rakip kalabalıktır (build/dev'de kapalı); tahta oyun sunucusunun (oturumsuz 401) → nöbet + mutasyonla sabit.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch **ölçülemedi** · (2) ses/haptik: `legend-lost` manip kapanışı `closeManip` yolundan (taht kaybı töreni `throneShow` aynı; kapanış sesi/toast'ı motor yolundan değil → bu kapanışta ses yok, taht töreni var); elle **ölçülemedi** · (3) anatomi: M0 manip "POSITIONS" listesi ile aynı rol/yer; söz m3 ile aynı büyük harf; M0 boards ödül sütunu ile aynı yer · (4) akış: iki sayfa EN+TR açıldı; kapanış ve dolu tahta **ölçülemedi (oturum/kalabalık yok)**.
**Görüldü, bu dilimde yapılmadı:** (a) web Manipulation ekranı sunucu manip pozisyonlarını (GET /sk/manip/positions) çizmiyor, yalnız ⓘ sayımında okuyor → oturumlu oyuncunun gerçek kapanan satırı ekranda yok (ayrı dilim) · (b) yerel `loseThrone` terminal pozisyonlarını satmadan teminatı iade ediyor (sunucu `legend-lost` ile satar) · (c) Arcade tahtası sunucu `reward`u (Server 87 "ayrı dilim").
i18n: web `manipulation` +2, `terminal` +2 (EN+TR); Server ⓘ içeriği değişmedi → iOS ayna gerekmez.

## 2026-10-08 · `w-tr-motor-toast` ← `w-tr-yatirilan` d48e17f: motor toast'ları katalogdan (EN+TR) + TP/SL sebep sözü (KARAR 58 c) + TR sıra "5." + SK_LEGEND_CLAIM TR, worktree `CryptoHighwayApp-w-tr-motor-toast`, Vite 5213 · başsız Chrome 9393 (orkestra local_ccdc3cdf, Blok 96; Opus 5.5 · High) — main push YOK

**Ölçüm:** `store/engine.ts` her ekranda patlayan 24 toast sözünü İngilizce kuruyordu (`REASON_TITLE` 7 · `MANIP_TITLE` 4 · gövdeler · düello/royale/odak likide · balina alarmı · royale ve odak sonucu) ve sayıları `'en'` biçimliyordu. Rol kuralıyla aynı rolde: `agentRuntime.ts` AI izleme toast'ı (izleme motoru da çağırır) İngilizce; TR kapanış sebebi satırları `history.reason.*`, `position.trailingAt`, `liveTerminal orders.sl/tp` hâlâ "stop-loss · take-profit · trailing stop" (KARAR 58 c / RC-W5 uygulanmamıştı); royale sırası TR'de "5th" (`ArenaRoyale.tsx` + `ServerArena.tsx` `fmtOrdinal`). iOS eee94bd6'da bu toast'ların cümle eşi YOK; TR sözler iOS'un aynı rol sözlerinden: `sk.terminal.sebep.*` (likide edildi · zarar durdur · kâr al · izleyen stop · deneme bitti), `sk.m3.piyasa.alarm.*` (BALİNA ALARMI · TEK SEFERDE), web TR'nin kendi sözleri (düello/royale bakiyesi, odak seansı, not, puan, oyun içi piyasa). `SK_LEGEND_CLAIM`: iOS'ta TR söz yok, Server'da yalnız EN açıklama → web TR taslak denetimi (10-02) **Satoshi’s Keyboard alındı** (hareket satırları geçmiş zaman, legend ekranı "al").
**(1) kırmızı → kod** (`55c5412` 🔴 11/11 → `1e0d77a` → `8f97ebf`): `tests/w-tr-motor-toast.test.ts` M1–M5. `store/engineText.ts` toast'ları `Msg` olarak kurar (noticeText kalıbı), sayılar toast'ın yapıldığı dilde; `engine.ts`'te İngilizce cümle 0, `'en'` 0, `REASON_TITLE`/`MANIP_TITLE` kalktı. EN sözler bayt bayt aynı (nöbet M2). TR: "Likide edildi · BTC LONG", "Zarar durdur tetiklendi", "Kâr al tetiklendi", "İzleyen stop tetiklendi", gövde "Teminat gitti, batarya yandı. Zarar liderlik tablosuna sayılır." (59 a, n), "Balina alarmı · X", "Royale'den çıktın · 5.", "+$42,10 · 1.234 puan". `i18n/ordinal.ts` tek sıra biçimi (lt.ts da onu kullanır). AI izleme toast'ı `agent:toast.watchMove*`. Kapanış sebebi TR satırları KARAR 58 (c). `account` pending 1 → 0 (SK_LEGEND_CLAIM).
**Mutasyon** (`karne/web/w-tr-motor-toast/mutasyon.py`): 25 + 2 kontrol → **27/27 HELD**, NO COMPILE 0, NOT APPLIED 0 (ilk koşu 26/27: tek sözcüklü `${n} points` kaçtı → literal taraması "boşluk + harf" kuralına sıkılaştırıldı).
**Kanıt:** tsc 0 · `vitest run` **95 dosya · 933/933** (taban 94 · 921 + 12) · build ✓ crowd-guard 0 · eslint 0 hata (254 uyarı, taban 254) · ad taraması 0.
**Kareler** `karne/web/w-tr-motor-toast/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5213 + Chrome 9393, kapatıldı): oturumsuz tarayıcıda gerçekten çıkabilen tek motor toast'ı AI izleme uyarısı — sunum panelinin "AI watch alert"i izleme motorunun çağırdığı `demoWatchAlert`'i çağırır (gerçek fare girdisi; store'a elle yazım yok) → EN · TR · **EN'de yapılıp TR'de okunan** (TR çizer; yüzde yapıldığı dilde "+1.24%"); taşma 0, konsol hatası 0, TR'de İngilizce 0. Kapanış / manip / balina / Arena / odak toast'ları karede **ölçülemedi**: terminal ve Arena/odak oyun sunucusunun (oturumsuz 401), oyun içi piyasada token yok (pozisyon açılamıyor) → kanıt nöbet + mutasyon. M0 yanında `m0-arcade.png`; M0 toast'ı yalnız başarısız basışta çıkar (canlı fiyat + gold varken çıkmadı) → karede **ölçülemedi**, anatomi M0 `paintToasts` sınıf dizisiyle **bayt bayt aynı** (`rounded-md border bg-panel/95 px-3 py-2 font-mono text-xs shadow-xl backdrop-blur`, alt-sol, `kare.json` toastAnatomy).
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı (motion spring aynı, 4,5 sn); hitch **ölçülemedi** (başsız) · (2) ses/haptik: ses yolları aynı (`clang` likide, `chime`/`hiss` kapanış, `tick` AI uyarısı); **ölçülemedi** (başsız) · (3) anatomi: M0 ile aynı kutu; TR satırları 360 px kutuda taşmadan sarıyor (kare); yerleşim değişmedi, yalnız söz · (4) akış: sunum › AI watch alert → toast arcade'de alt-solda (EN+TR); diğer toast akışları **ölçülemedi** (yukarıdaki sebep).
**Not:** önceki dilimin `karne/web/w-tr-yatirilan/mutasyon.py` Y1d satırı `engine.ts`'teki eski İngilizce gövdeyi hedefliyor → bu dalda NOT APPLIED olur (o dilimin karnesi d48e17f'te koştu; yeniden koşulmaz, defter değişmez).
**Sıradaki (YAPILMADI):** (a) `tr/info.json` terminal ⓘ'de TP/SL sözü (RC-W5 "W1 ile üretilir", Server ⓘ kaynağı) · (b) tr-pending'de kalan 129 anahtar (`agent reply.trailingStop` vb.; KARAR 23 dil kapısı) · (c) RN/iOS'ta aynı motor toast'ları ayrı dilim.

## 2026-10-08 · `w-tr-yatirilan` ← `w-odul-kalan` 0fe1100: stake sözü (KARAR 59 k) + stake hareket satırları + bildirim zili TR + sözlük tuş / tuş kapağı / şerit (KARAR 77), worktree `CryptoHighwayApp-w-tr-yatirilan`, Vite 5212 · başsız Chrome 9392 (orkestra local_fc0343a3, Blok 92; Opus 5.5 · High) — main push YOK

**Ölçüm:** web TR zaten "yatırılan tutar" diyordu (Blok 85); EN m4'te 5 satır "bankroll" kalmıştı (odak/düello void, royale iptal, NO_FUNDS, sunucu notu). `account` `activity.kind.SK_ARENA_STAKE` / `SK_EVENT_BUY` / `SK_FOCUS_STAKE` TR pending. NoticeBell **tamamı** İngilizce sabitti (tür etiketi, başlık, boş satır, aria) ve bildirim metinleri `engine.ts`/`store.ts`'te İngilizce kuruluyordu → rol kuralıyla zilin her satırı. Sözlük: taş = "tuş" (25+ satır), kozmetik = "tuş kapağı" (5 satır) zaten ayrık; tape her yüzeyde "şerit", yalnız `terminal:ai.typing` TR pending (taslak "bant").
**(1) kırmızı → kod** (`8d0edbd` 🔴 9/14 → `3345330`): `tests/w-tr-yatirilan.test.ts` Y1–Y4. EN m4 beş satır **stake** (iOS tur 16 eee94bd6 sözü); TR üç hareket satırı **PvP Arena'ya / Olay piyasasına / Odak seansına yatırılan** (pending 0); zil `growth:notify.*` (iOS "LİKİDASYON" · ÖDÜL · SIRALAMA; iOS ajan sözlüğü "likidasyon yaklaşıyor, ödül indi, ilk 100'den düştün"); bildirimler `Msg` olarak saklanır (`store/noticeText.ts`), gösterildiği yerde çevrilir (eski kayıtlı düz metin aynen gösterilir); ⓘ `notify.page` son bildirimi de çevirir; sıralama düşüşünde ajan satırı kulvar adını sayfa dilinde alır; `ai.typing` TR **› şerit okunuyor…**. EN sözler bayt bayt aynı.
**(2) Sözlük KARAR 77** (`../KARAR-NOTU-SOZLUK-2026-10-08.md`, DERSLER 77; dayanak AI Automation Linear Dev Chanel + SM Uncomfortable Question + SM Meta Ads walkthrough): taş **tuş**, kozmetik **tuş kapağı**, tape **şerit**, "bant" yalnız EN band. Nöbet Y4. iOS/RN/Server farkı: tape her yerde zaten şerit; "bant" Server/web'de yalnız band (forge/deneme bandı); kozmetik TR satırı iOS/RN/Server'da yok → fark 0, yazıldığında (b) uygulanır.
**Mutasyon** (`karne/web/w-tr-yatirilan/mutasyon.py`): 20 + 2 kontrol → **22/22 HELD**, NO COMPILE 0, NOT APPLIED 0.
**Kanıt:** tsc 0 · `vitest run` **94 dosya · 921/921** (taban 93 · 907 + 14) · build ✓ crowd-guard 0 · eslint 0 hata (254 uyarı, taban 256) · ad taraması 0.
**Kareler** `karne/web/w-tr-yatirilan/` (`kare.mjs` + `kare.json`; kendi PID'li Vite 5212 + Chrome 9392, kapatıldı): yerel cüzdan (WalletSheet › tarayıcı cüzdanı, yerel kayıt) + sunum panelinin kesim fonksiyonu (`runCutoff`, "Cutoff now"un çağırdığı) gerçek bir ödül bildirimi üretti → zil EN · TR · **EN'de yapılıp TR'de okunan** (TR çiziliyor: "ÖDÜL · Kesim: bu kez ödül yok"); taşma 0, konsol hatası 0, TR'de İngilizce 0; M0 `ch-notifications` yanında. Stake satırları (odak/düello/royale sonucu) ve hareket listesi oyun sunucusunun (oturumsuz 401) → karede **ölçülemedi**, kanıt nöbet + mutasyon.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı (popover aynı); hitch **ölçülemedi** · (2) ses/haptik: likidasyon `heartbeat` sesi yolu aynı; **ölçülemedi** (başsız) · (3) anatomi: M0 bildirimleri tam ekran liste ("NOTIFICATIONS · Read All"), web açılır kutu — yerleşim bu dilimde değişmedi, yalnız söz; tür etiketi rengi aynı · (4) akış: cüzdan bağla → kesim → zil açıldı, okunmamış sayısı 1 → 0 (EN+TR); likidasyon ve sıralama bildirimi karede **ölçülemedi** (canlı fiyatta likidasyona yaklaşma/ilk 100 düşüşü kurulmadı; metin nöbette).
**Sıradaki (YAPILMADI):** (a) `engine.ts` yerel motor toast'ları (düello/royale/odak likide, balina alarmı, kapanış başlıkları `REASON_TITLE`/`MANIP_TITLE`, royale/odak sonucu) TR'de hâlâ İngilizce — plan "yalnız İngilizce kurucular" diye ayırmıştı; ayrı rol, ayrı dilim · (b) `account` `activity.kind.SK_LEGEND_CLAIM` pending (stake değil) · (c) RN Blok 93.

## 2026-10-08 · `w-odul-kalan` ← `w-tr-lfk-odul` 95233a9: Fun ödül sütunu gold + kozmetik TR + cutoff tek kaynak (Blok 85'in "kalan" listesi), worktree `CryptoHighwayApp-w-odul-kalan`, Vite 5211 · başsız Chrome 9391 (orkestra local_fc0343a3, Blok 88; Opus 5.5 · High) — main push YOK

**(1) Fun ödülü gold da gösterir** (`2a1e00c` 🔴 8/19 → `f75e6ca`; `19e7450` 🔴 → `a198ff5`; nöbet onarımı `7bbe479`). Server her Fun kulvarında H2O **ve** gold öder; web yalnız H2O yazıyordu. Yeni `boardRewards.ts › rankReward(lane, rank)` = Server `buildCutoffRecord` satırı (H2O + gold, kuruşa yuvarlı; KEYS key unit). Gösterim tek yardımcıdan (`screens/boardRewardText.ts`): Leaderboards satırı + oyuncunun kendi yeri (`preview`) "192.78 H2O · 96.39 gold"; Arcade tablosu iki satır (H2O üstte, gold altta — 393'te oyuncu adına yer kalsın). Aynı rolde taranan öteki yerler: Profile "CUTOFF REWARDS" kartı KEYS + H2O topluyordu → **GOLD EARNED** hücresi (`goldPaid`); ⓘ `wallet.activity` ödül sayımı gold ödeyen kaydı da sayar. Nöbet `tests/w-tahta-odul.test.ts` **O4**: her Fun kulvarı sıra 1…101 = Server kesim satırı (H2O + gold), KEYS kulvarları eğri × key unit; çizilen metin iki tutarı da taşır (EN+TR); board ekranları H2O'yu tek başına biçimlemez; Profile/ⓘ gold'u sayar.
**(2) Inventory kozmetik sözleri TR** (aynı rol: Inventory kart altyazısı + Packs açılış kartı). sk-core `KIND_LABEL` ve `blurb` doğrudan çiziliyordu → `screens/cosmeticText.ts` (`cosmeticKindLabel`, `cosmeticBlurb`) `common:cosmetic.kind.*` (5) + `common:cosmetic.blurb.*` (26). EN = sk-core bayt bayt. TR tür adları onaylı Server info-tr cümlesinden ("Klavye görünümleri, animasyonlar, rozetler, çerçeveler ve profil resimleri" → Klavye görünümü · Animasyon · Rozet · Çerçeve · Profil resmi). 26 satırın iOS/Server TR'si **yok** (arandı) → yeni yazıldı ve **bağımsız denetimden** geçti (ayrı ajan, Fable · High, SOZLUK + onaylı yüzeyler): 32 satır → 30 onay, 2 düzeltme uygulandı (`pfp-amber-owl` "the tape" = **şerit**, `manipulation:tape.title` gibi; `badge-streak-30` ad öbeği). Denetçinin açık rol notu: keycap oyun taşı = "tuş" (onaylı), kozmetik nesne = "tuş kapağı" — sözlüğe girmesi önerilir; karar "tuş" çıkarsa 5 satır yeniden yazılır. Ek bulgu: web kataloğu `frame-forge-iron` adı "Forge Iron", Server "Anvil Iron" (T18: oyuncuya Forge denmez) → düzeltildi. Inventory kart altyazısı TR'de en uzun 156 px / kart 162 px; `truncate` kaldırıldı, satır kırılır. Nöbet `tests/w-odul-kalan.test.ts` **I1–I4** (EN bayt, TR her tür/kozmetik dolu ve pending 0, tek tür sözü, ekran sk-core tablosunu çizmez, katalog = Server `sk-klavye/cosmetics.rules.ts`).
**(3) `store/cutoff.ts` tek kaynak.** Ölçüm: oyun kesimi zaten Server'dan okur (tören, Profile, Leaderboards = `/sk/cutoff/*` kayıtları); yerel `buildCutoffRecord` yalnız sunum paneli "Cutoff now" düğmesinde koşar ve çizilmez (`ilerleme-sunucu` nöbeti). **Server alanı mevcut** (kesim kaydı); yerel kopya sunum aracı olarak kalır ve nöbetle sabitlendi: `w-odul-kalan` **C1** 24 girdilik matris (her kulvar açık/kapalı, kira ödendi/ödenmedi, koruyucu kalkanı, ödenen 100'ün içi/dışı) web kaydı = Server `kesim.rules buildCutoffRecord` alan alan (satırlar, kira, kalkan, toplamlar, özet; web `txSignature`'ının kaynağı olan digest = Server digest) · **C2** `closesWeek/closesMonth/nextCutoffAt/utcMidnight/weekKey/monthKey` iki yıl saat taraması + `rentInKeys` + `protectionFor` = Server. Bulunan tek fark: yerel LFA satır etiketi "Play · LFK" ↔ Server "Play · LFA" → Server'ınki (görünen ad `fx:cutoff.lane.lfa` "Fun · LFK" olarak kalır).
**Mutasyon** (`karne/web/w-odul-kalan/mutasyon.py`): 27 mutasyon + 2 kontrol → **27/27 HELD**, NO COMPILE 0, NOT APPLIED 0 (`mutasyon-karnesi.txt`). İlk koşu 24/27'ydi: üç gerçek nöbet açığı bulundu ve kapatıldı (`7bbe479`) — C4 kalkan yalnız 1 KEYS altı ödülde "kira sonrası" ile "brüt"ü ayırır (matriste yoktu → 4 küçük ödül girdisi) · C5 test digest'i kendi alanlarından yeniden hesaplıyordu (artık web `txSignature`/`confirmMs` Server digest'inden türemeli) · C7 saat taraması hiç gece yarısına düşmüyordu (artık her gece yarısı ve 1 ms öncesi).
**Kanıt:** tsc 0 · `vitest run` **93 dosya · 907/907** (taban 92 · 891 + 16) · build ✓ crowd-guard 0 · eslint 0 hata (256 uyarı, taban) · ad taraması 0 · `theme-lint` bilinen sızıntı satırı Profile 237 → 238 (üstüne bir satır eklendi).
**Kareler** `karne/web/w-odul-kalan/` (kendi PID'li Vite 5211 + başsız Chrome 9391, kapatıldı; `kare.mjs` + `kare.json`): Leaderboards · Arcade · Profile · Inventory (kozmetik sekmesi) · Packs, EN+TR 393 → taşma 0, konsol hatası 0, TR'de bu dilimin İngilizce satırlarından kalan 0; M0 aynı ekranlar `m0-ch-boards` (M0 "Fun · … H2O · gold" — gold sütunu M0 ile aynı rol) · `m0-arcade` · `m0-ch-inventory` · `m0-ch-me`. **Yeni metinler oturumsuz çizilmiyor** (boards, kesim kayıtları, kozmetik rafı, paket açılışı Server'ın; 401) ve hesap açılmadı → karede **ölçülemedi**; yerine sayfanın kendi modülüyle üretilip sayfanın fontunda ölçüldü: Fun satırı en geniş 166 px (eski `w-40` 160 px'e sığmıyordu → `w-44` 176), Arcade iki satır en fazla 72 px (eski hücre 80), Inventory altyazı en fazla 156 / 162 px.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch **ölçülemedi** · (2) ses/haptik: dokunulmadı, **ölçülemedi** · (3) anatomi: M0 boards "Fun · Arcade · Manip · LFK · Merge · Arena → H2O · gold" ile aynı söz ve sıra; Arcade ödül hücresi iki satır (M0'da Arcade tablosu ödül sütunu yok → yan yana **ölçülemedi**); Inventory/Packs/Profile oturumsuz boş hâl ile yan yana, dolu hâl **ölçülemedi (oturum yok)** · (4) akış: beş sayfa EN+TR açıldı, Inventory kozmetik sekmesi tıklandı; dolu tablo/rafla oynanış **ölçülemedi (oturum yok)**.
**Sıradaki (ayrı dilimler, bu işte YAPILMADI):** (a) **Server:** tahta satırına `reward` alanı → web `BOARD_REWARDS`/`rankReward` kopyası ve O1/O4 Server okuması düşer (Blok 85'ten devreden) · (b) sözlük: keycap oyun taşı "tuş" ↔ kozmetik "tuş kapağı" (denetçi önerisi) ve "tape" = şerit/bant tek söz (`terminal ai.typing` taslağı "bant") · (c) NoticeBell `KIND_LABEL` (LIQUIDATION/REWARD/RANK) TR'de İngilizce — ayrı rol, bu dilimde dokunulmadı · (d) Packs `pack.blurb` Server kataloğunun İngilizce metni (Server TR alanı gerekir) · (e) `account` `activity.kind.SK_*_STAKE` 3 anahtar pending (Blok 85'ten).
i18n: web `common` +34 (reward 3 + cosmetic 31), `account` +2 (EN + TR); Server ⓘ içeriği değişmedi → iOS ayna gerekmez.

## 2026-10-08 · `w-tr-lfk-odul` ← `origin/w-kaynak-2` 8c0c32b: TR LFK karesinde İngilizce kalan satırlar (rol kuralı) + Leaderboards ödül havuzu web ↔ Server eşitlik nöbeti (DERSLER KARAR 76 b), worktree `CryptoHighwayApp-w-tr-lfk-odul`, Vite 5210 (orkestra local_0c43c830, Blok 85; Opus 5.5 · High) — main push YOK

**Ölçüm (1):** TR LFK'da İngilizce düşen iki aile. (a) `tr-pending`'de `lfk` 3 + `m4` 10 anahtar (oturumsuz not `source.local`, `preview`, `mf.dropsPending`, `code.FORGE_NOT_OPEN`, `items.log.title`, odak `stakeLabel` / `lockOnButton` / `error.noFunds`, Royale/tahta simge satırları). (b) sk-core'un İngilizce tabloları doğrudan çiziliyordu: `LFA_BASES` pasif etiketi + güç cümlesi, `LFA_AFFIXES` etiketi ("drop chance", "run gold"…), `RARITY_LABEL` (Common/Rare…); sunucu eşyasında da sunucunun İngilizce `label`ı. Aynı rol: LfaItems · ServerLfk · FocusSession · ReflexGame · MergeFall · Inventory · Packs (22 satır).
**(1) ✅ kırmızı → kod** (`1849333` 🔴 10/11 → `8a14fe3`): `tests/w-tr-lfk-odul.test.ts` L1–L4. Kaynaklar: eşya pasif/ikincil/güç cümlesi = iOS `tr.lproj/SKLfk.strings` (`origin/sk` 59799879) **bayt bayt** (nöbet iOS dosyasını git'ten okur; adlar Focus Lens / Lucky Strike iOS'taki gibi İngilizce); nadirlik = Server `paket.json nadirlik.*` (Sıradan · Nadir · Destansı · Kalıntı — aynı sayfanın LFK ⓘ'siyle aynı söz); kilit tuşu = iOS `lsa.start`; "varsayılan yuva" = Server info-tr; simge satırları TR = EN (KARAR 23 b); kalan 5 satır = `w-tr` taslakları (`karne/web/tr-taslak/m4.json`, bu oturumda denetlendi; "ön izleme" → TDK "önizleme"). **Stake iki satırı iOS'tan alınmadı:** iOS `lsa.stake` "Bakiyenden bankrol" / `lsa.error.funds` "…bankrol gerekir" KARAR 59 (k)'ye aykırı (`w-tr-ayna` (a) kırmızı yaktı) → web "Bakiyenden yatırılan" / "Seans için {{stake}} yatırmak gerekir". Kod: yeni `src/screens/lfa/lfaText.ts` (`passiveLabel` · `affixLabel` · `activeDescribe` · `rarityLabel` · `statLine` · `serverPassiveText` / `serverSecondaryText`; bilinmeyen sunucu taban/affix id'si sunucunun etiketini korur); yeni katalog anahtarları `lfk:base.<id>.passive|describe`, `lfk:affix.<id>`, `common:rarity.<id>`. sk-core'un tabloları silinmedi (kural ve sayı orada). `tr-pending` `lfk` + `m4` = 0.
**Ölçüm (2):** Leaderboards ödül sütunu kendi havuzlarını tutuyordu (`DEMO.rewards.*`, günlük `625` literal, takım satırı varsayılan havuz) + Arcade tahtası `DEMO.rewards.arcadeH2OPool`. Değerler Server'la eşit (önceki ölçüm doğrulandı) ama ayrı kopyalar.
**(2) ✅ kırmızı → kod** (`19003dd` 🔴 3/5 → `6f00be0`): yeni `src/store/boardRewards.ts › BOARD_REWARDS` = Server `KULVARLAR` (sk-kesim/kesim.rules.ts) kulvar kulvar; Leaderboards (`rewardText` + takım satırı) ve Arcade yalnız ondan okur; sayılar aynı. `tests/w-tahta-odul.test.ts`: Server kaynağını `git archive $SK_SERVER_REF src/features` ile geçici klasöre açıp import eder (çalışma ağacı durumundan bağımsız; Server yoksa ⚪ ölçülemedi) — O1 tablo = `KULVARLAR` · O2 `DEMO.rewards` = Server `sk.config.ts`, `LANE_POOL_KEYS`/`PAID_RANKS` ve `laneReward` her havuzda sıra 0…101 eşit · O3 ekranlar tablo dışı havuz okumaz.
**Mutasyon** (`karne/web/w-tr-lfk-odul/mutasyon.py`): 22 mutasyon + 2 kontrol → **24/24 HELD**, NO COMPILE 0, NOT APPLIED 0 (`mutasyon-karnesi.txt`).
**Kanıt:** tsc 0 · `vitest run` **92 dosya · 891/891** (taban 90 · 874 + 17) · build ✓ crowd-guard 0 · eslint 0 hata (256 uyarı, taban; ilk hâlde +3 `no-literal-string` → yardımcı bölündü, 256'ya döndü) · ad 0.
**Kareler** `karne/web/w-tr-lfk-odul/` (kendi PID'li Vite 5210 + başsız Chrome 9390, kapatıldı; `kare.mjs` + `kare.json`): LFK oturumsuz (eşya seçili) `lfk-esya-{en,tr}`, not `lfk-not-{en,tr}`, odak sekmesi `lfk-odak-{en,tr}`, Merge Fall notu `mf-not-{en,tr}`, M0 `m0-lsa.png`. TR karelerde avlanan 227 İngilizce parçadan (lfk/m4 EN değerleri + nadirlik; TR'de de geçen gold/KEYS gibi parçalar hariç) **0** kaldı; taşma 0, konsol hatası 0. Ödül sütunu: oturumsuz/kalabalıksız yerelde sunucu tahtası yok → Leaderboards ödül karesi **ölçülemedi** (nöbet + mutasyonla sabit). Oturumlu LFK (sunucu eşyası, `serverPassiveText`) **ölçülemedi (oturum yok)** → nöbet L3 + M7–M9. Kilit tuşu "… ÜZERİNE KİLİTLEN · … DK" cüzdansız çizilmez → karede **ölçülemedi** (nöbet L2 iOS bayt).
**Deneyim kabulü:** (1) animasyon/efekt dokunulmadı; hitch ölçülemedi · (2) ses/haptik dokunulmadı (düşüş bandı sesi aynı, elle dinlenmedi) · (3) anatomi: M0 LSA ile yan yana — COIN · LENGTH/SÜRE · stake · Keyboard/Klavye · Battery/Batarya · tuş aynı sıra ve rol; TR stake etiketi EN gibi iki satıra kırılır; M0'da LFK eşya ayrıntısı yok → eşya karesi için yan yana **ölçülemedi** · (4) akış: LFK aç / eşya seç / Refleks ↔ Odak sekmesi / Merge Fall aç, EN+TR.
**Sonraki adım (ayrı dilimler, bu işte YAPILMADI):** (a) **Server:** tahta satırına `reward` alanı (GET /sk/boards satırı kendi ödülünü taşır) → web onu okur, `BOARD_REWARDS` kopyası ve `w-tahta-odul` O1 düşer. (b) **iOS:** `SKLfk.strings` TR `lsa.stake` / `lsa.error.funds` "bankrol" → KARAR 59 (k) "yatırılan"; `lfk.rarity.*` / `arena.rarity.*` / `mf.rarity.*` TR "Yaygın · Epik" ↔ Server `paket.json` + ⓘ "Sıradan · Destansı" (aynı rol iki söz; öneri: Server'ın sözü). (c) **Web:** Leaderboards Fun ödül sütunu yalnız H2O gösterir, Server gold da öder (`goldPool`) — eksik gösterim, ayrı dilim; Inventory `KIND_LABEL` ve kozmetik `blurb`ları TR'de İngilizce (LFK dışı rol); `store/cutoff.ts` kesim önizlemesi Server `kesim.rules`un ikinci kopyası (aynı eşitlik nöbeti önerilir); `account` `activity.kind.SK_*_STAKE` 3 anahtar pending.
i18n: web `lfk` +14, `common` +4 anahtar (EN + TR); Server ⓘ içeriği değişmedi → iOS ayna gerekmez.

## 2026-10-08 · `w-kaynak-2` ← `origin/w-sunucu-deger` e405262: sunucunun söylemediği kalan değerler — LFK ⓘ'leri açan sayfanın kaynağından, cüzdan adresi satırı gizli (Kural 3, KARAR 75 a), worktree `CryptoHighwayApp-w-kaynak-2`, Vite 5209 (orkestra local_f482ec38 → local_0c43c830, Blok 80; Opus 5.5 · High) — main push YOK

**Ölçüm:** (1) `lfa.*` 10 ⓘ'yi hem yerel LFK sayfası hem oturumlu sayfa (`ServerLfk`, GET /sk/lfk/me) açıyordu; canlı satırlar yalnız tarayıcının `game.lfa` / `game.balances` / `game.dice`ından okuyordu → oturumlu oyuncu sayfada olmayan sayıları görüyordu. (2) `bar.wallet` ve aynı rol `wallet.handle` tarayıcının cüzdan adresini basıyordu; Server `sk-cuzdan`da adres alanı 0 (`Server-birlesim-6` c87231b6 grep).
**(1)+(2) ✅ kırmızı → kod** (`8b5e047` → `62ed68b`): `tests/w-kaynak-2.test.ts` eski kodda 🔴 13 (12 + `w-info-mint-gizle` bar.wallet satır listesi). Kod: `m4.ts › lfkSource(uid, s)` = sayfanın seçimi (`Lfa.tsx` `own && me ? me : null`); `ServerProgress.lfk` + `lfkBoard` (tablo sunucudan yalnız `server && crowd`). `play.ts` her `lfa.*` ⓘ'de sunucu cevabı varsa ondan okur: koşu sayısı / en iyi = sunucu tablosu `board.you.count/value` (20'lik koşu listesi kırpılır, sayılmaz) · eşya, yuva, güç = sunucu loadout'u · kombo/düşüş = ortak kural (`lfkItemStats` → `loadoutEffects`; ReflexGame ile tek eşleme) · garantili ilk eşya = sunucu kuralı (`lfk.service.ts:403 ilkEsya`) · gold = cüzdan · zar = `forge.seed.nonceCount`. Sunucunun söylemediği satır yok: önizleme kombo/puan, kapalı forge'da nonce, eski sunucuda reforge sayısı, VOID koşunun notu. Yeni anahtar `livePlay › focus.sessionCash` EN "Session cash" / TR "Seans nakdi" (ekranın `m4:focus.cash` sözcüğü). Adres satırı iki ⓘ'den çıktı; `address` anahtarı katalogda.
**(2′) ✅ mutasyon** (`100e6f9`, `karne/web/w-kaynak-2/mutasyon.py`): 19 mutasyon + 2 kontrol → **21/21 HELD**, NO COMPILE 0, NOT APPLIED 0 (ilk koşu M2'yi kaçırdı: oturum kapanınca store zaten temizleniyordu → test artık oturumsuz bayat cevabı da sınıyor).
**Kanıt:** tsc 0 · `vitest run` **89 dosya · 858/858** (taban 843 + 15) · build ✓ crowd-guard 0 · eslint 0 hata (256 uyarı, taban).
**(3) kareler** `karne/web/w-kaynak-2/` (393, kendi PID'li Vite 5209 + başsız Chrome 9389; konsol hatası 0, taşma 0): `lfa.page · board · items · drops · combo · powers · grade` EN+TR oturumsuz = tarayıcının oyunu (sayfa da öyle) · `bar.wallet` EN+TR yalnız KEYS + H2O (cüzdan uygulamanın kendi store'undan bağlandı; ⓘ metni de "henüz cüzdan adresi yok" der). Sunucu yolu (oturumlu LFK) **ölçülemedi (oturum yok)** → nöbet + mutasyonla sabit. `wallet.handle` Landing'de bu akışta çizilmedi → karede **ölçülemedi**.
**Deneyim kabulü:** (1) animasyon/efekt dokunulmadı, hitch ölçülemedi · (2) ses/haptik yok · (3) anatomi: CANLI DEĞERLER aynı rol ve yer, bar.wallet bir satır azaldı; M0'da ⓘ canlı değer tanımı yok · (4) akış: LFK aç / ⓘ / Escape / TAMAM, EN+TR.
i18n: web `livePlay` +1 anahtar; Server ⓘ içeriği değişmedi → iOS ayna gerekmez.
**(3) KARAR 76 — basım düğmesi** (`KARAR-NOTU-BASIM-2026-10-08.md`, DERSLER **KARAR 76**; dayanak 5 pasaj + 1 karşı ders, diskten): Server'da basım yolu yok (M2 D8), düğme yalnız web oturumsuz LFK rafında vardı (oturumlu raf, iOS, RN: 0) ve tarayıcının H2O'sunu `DEMO.nft` fiyatıyla kesip "Minted as a Metaplex Core NFT" diyordu. ✅ kırmızı → kod (`fd5b80d` 🔴 3 → `b5b236f`; mutasyon `fc76de1`): `api/config.ts › MINT_ON_SERVER` (`VITE_SK_MINT`, kapalı doğar) arkasında çizilmez: "To NFT / Zincirde bas" düğmesi · `inventory.nft` ⓘ'si · raf etiketi "· Core NFT" · ayrıntıdaki basım adresi satırı (aynı rol; kapalıyken "Oyun içi eşya"); SOL fiyatı yalnız basım için izlenir. Reforge düğmesi boşalan satırı doldurur (`col-span-2`). Silinen yok: `convertLfa`, `mintCostH2O`, `lfk` anahtarları yerinde. Mutasyon **28/28 HELD** (7 yeni, NO COMPILE 0). Kanıt: tsc 0 · vitest **89 · 863/863** · build ✓ crowd-guard 0 · eslint 0 hata (256, taban). Kare `lfk-esya-{en,tr}-393.png` + `kare-basim.json`: düğmeler Equip · +2 · Reforge (EN) / Kuşan · +2 · Reforge (TR), `toNft` false, `inventory.nft` ⓘ yok, taşma 0, konsol hatası 0. Deneyim kabulü: (1) animasyon dokunulmadı, hitch ölçülemedi · (2) ses: basım sesi/tostu artık tetiklenmez, öteki düğmelerin sesi aynı (elle dinlenmedi) · (3) anatomi: 4 düğmeli ızgara 3 düğme (Reforge tam satır); M0'da LFK eşya ayrıntısı yok → yan yana kare **ölçülemedi** · (4) akış: eşya seç / kuşan / + / reforge aynı.
**Aynı notta ölçüm (uygulama ayrı dilim):** Transparency H2O hazinesi ve `playersLive` ürün build'inde oyuncuya ulaşmıyor (`SIM_CROWD` kapılı) · Leaderboards ödül havuzları Server'la eşit (ölçüldü: sabitler + `laneReward` aynı) ama iki kopya → öneri eşitlik nöbeti.
**(4) Manip paritesi — web (d)** (KARAR-NOTU-MINT "Uygulanacak dilimler › Web (d)"; önkoşul Server Blok 73 `origin/sk-manip-klavye` **79694fd9**, `ls-remote` + Server DURUM kapanışı ölçüldü): ⓘ aynası `SK_SERVER_DIR=../Server-manip-klavye SK_SERVER_REF=79694fd9 npm run info:al` → yalnız `manip.position.how.0/.1` EN+TR değişti ("until keyboards arrive" düştü; kaldıraç kuşanılı klavyeden, deneme bitince kapanır; teminat dışı ödünç) — `0dc3679`; `canli-dil` + `web6-tr` aynası pin'i c87231b6 → 79694fd9. ✅ kırmızı → kod (`3cc38d6` 🔴 dosya → `1598d09`): yeni `api/manip.ts` (GET /sk/manip/positions; `keyboard` terminalin `KeyboardSummary`'si, yoksa/eski satırda null, bozuk biçim reddedilir; `closeReason` manual · liquidation · trial-ended) · `useServerTerminal.manipPositions` terminal pozisyonlarıyla aynı yaşam döngüsünde (`startServerTerminal`, oturum değişince temizlenir) · `ServerProgress.manipPositions` · ⓘ `trial.end` "Kapanacak pozisyonlar" = deneme klavyesindeki açık terminal + **açık manip** pozisyonları; iki cevaptan biri yoksa "—". `w-info-cutoff-klavye` nöbeti buna göre (`01d4624`); mutasyon `4325125`. Mutasyon **37/37 HELD** (9 yeni). Kanıt: tsc 0 · vitest **89 · 867/867** · build ✓ crowd-guard 0 · eslint 0 hata (256, taban). Kare `manip.position-{en,tr}-393.png` + `kare-manip.json` (açıldı, taşma 0, konsol hatası 0; canlı değerler oturumsuz yerel motor). `trial.end` ⓘ yalnız `TrialEndCinematic`ten açılır → oturumsuz karede **ölçülemedi**; sunucu cevaplı hâl **ölçülemedi (oturum yok)**. Web'de manip pozisyon satırı sunucudan çizilmiyor (manip ekranı yerel motor) → "klavye adı + trial-ended satırı" web'de yüzey yok; iOS/RN paritesi orkestranın dalgasında. Deneyim kabulü: (1) animasyon dokunulmadı · (2) ses yok · (3) anatomi: ⓘ bölümleri aynı, NASIL ÇALIŞIR iki madde uzadı · (4) akış: Manipülasyon › ⓘ › TAMAM EN+TR. **ⓘ metni değişti → iOS `ayna.py --i18n`/`--yaz` gerekir** (Server DURUM'unda da yazılı).
**(5) Blok 78 katlandı** (orkestra local_0c43c830): `git merge --no-ff origin/w-tr-pano` **dd47f39** → `7571e55`; çakışma yalnız DURUM.md (iki bölüm de kaldı); TR dosyalarında 78'e göre fark yalnız bu dilimin iki değişikliği (`livePlay` +1, `info.json` manip.position) → 78'in değerleri düşmedi. Birleşik ağaçta: tsc 0 · vitest **90 dosya · 874/874** (867 + 78'in 7'si) · `w-tr-pano` nöbeti 7/7 · build ✓ crowd-guard 0 · eslint 0 hata (256, taban) · bu dilimin mutasyonu yeniden **37/37 HELD** · kareler yeniden (bu dilimin 3 seti + `karne/web/w-tr-pano/kare.mjs` 9389/5209): 393 taşma 0, konsol hatası 0. 78'in mutasyon betiği dalda yok (yalnız karnesi 17/17) → birleşik ağaçta yeniden **koşulamadı**; nöbeti yeşil.
⏸ **Bu dilimin dışı, görüldü:** TR LFK karesinde İngilizce kalan satırlar — oturumsuz not "No game account on this page yet…", eşya güç açıklaması "The next drop roll has double the chance.", pasif/ikincil etiket "drop chance" / "run gold" (sk-core `LFA_BASES`/`LFA_AFFIXES` metinleri) → TR dilimi.

## 2026-10-08 · `w-sunucu-deger` ← `origin/w-info-mint-gizle` ff75fda: sunucunun söylemediği iki sayı — emir panelinin ağ ücreti ve ⓘ bakiyeleri sunucudan (Kural 3, KARAR 75 a), worktree `CryptoHighwayApp-w-sunucu-deger`, Vite 5207 (orkestra local_f482ec38, Blok 76; Opus 5.5 · High) — main push YOK

**Ölçüm (Server-birlesim-6 c87231b6):** (i) `OrderPanel.tsx` yerel motoru Ranked "Ağ ücreti"ni `networkFeeInH2O(… DEMO.nft …)` ile tasarım sabitlerinden hesaplıyor, bataryaya ekleyip yerel H2O'dan düşüyordu. Sunucu her teklifte `battery.networkFeeH2o` gönderiyor (`terminal.rules.ts:42` → 0, zincir adımı yok); sunucu paneli bu satırı hiç çizmiyordu. (ii) Ekonomi ekranları ve üst çubuğun açtığı ⓘ'lerden **11**'i bakiyeyi yerel `game.balances`tan okuyordu (ekranlar `GET /sk/wallet`ten): `wallet.page` · `bar.wallet` · `bar.h2o` (orkestranın üçü) + aynı rol `bar.usd` · `bar.gold` · `wallet.keys` · `wallet.connect` · `wallet.starter` · `forge.recipe` · `forge.keys` · `packs.currency`.
**(1) ✅ kırmızı → kod** (`7972759` → `7bb27db`): `tests/w-sunucu-deger.test.ts` önce 🔴 10/10; `demo-zincir` + iki blok (ekonomi ekranlarının açtığı ⓘ'de `game.balances` okuması 0 · emir panelinde `DEMO.nft`/`rules/nft` 0) önce 🔴. Kod: `serverNetworkFee(battery)` — satır yalnız sunucu ücret alırsa (> 0); yerel motor ücret hesaplamaz ve kesmez. `serverProgress().balances` = ekranın tuttuğu cüzdan cevabı; yardımcılar `content/info/live/balances.ts` (cevap yok → "—"; sunucu KEYS söylemiyorsa `keyUnits null` → KEYS satırı yok, cüzdan ekranı gibi).
**(2) ✅ mutasyon** (`44e7c97`, `karne/web/w-sunucu-deger/mutasyon.py`): 14 mutasyon + 2 kontrol → **16/16 HELD**, NO COMPILE 0, NOT APPLIED 0.
**Kanıt:** tsc 0 · `vitest run` **88 dosya · 843/843** (taban 829 + 14) · build ✓ crowd-guard 0 · eslint 0 hata (256 uyarı, taban).
**(3) kareler** `karne/web/w-sunucu-deger/` (393, kendi PID'li Vite 5207 + başsız Chrome 9387, ikisi de PID ile kapatıldı; konsol hatası 0, taşma 0): `wallet.page` EN+TR "KEYS —" / "H2O —" (oturumsuz ekran "hiçbir şey gösterilmiyor" der; önceden ⓘ yerel 40 H2O basıyordu) · `wallet.connect` EN+TR "gold waiting —" / "Bekleyen gold —" · `/ranked/terminal` EN+TR: ağ ücreti satırı yok. `bar.*` · `wallet.keys` · `packs.currency` · `forge.recipe` · `forge.keys` oturumsuz çizilmiyor; emir panelinin maliyet satırları klavyesiz çizilmiyor → karede **ölçülemedi** (nöbet + mutasyonla sabit). Sunucu cevaplı hâl: **ölçülemedi (oturum yok)**.
**Deneyim kabulü:** (1) animasyon/efekt dokunulmadı, hitch ölçülemedi · (2) ses/haptik: emir paneli sesleri aynı, ölçülmedi · (3) anatomi: CANLI DEĞERLER aynı rol ve yer; emir panelinde bir satır azaldı (M0'da ağ ücreti satırı yok) · (4) akış: aç / Escape / TAMAM, EN+TR; Ranked terminal açılıyor.
**Aynı rol taraması (`DEMO.*` / yerel değerden oyuncuya sayı):**

| Yer | Ne basıyor | Durum |
|---|---|---|
| `OrderPanel.tsx` Ranked ağ ücreti | `DEMO.nft` fiyatı | ✅ bu dilim (sunucu `battery.networkFeeH2o`) |
| 11 ⓘ bakiye satırı | yerel `game.balances` | ✅ bu dilim (sunucu cüzdanı) |
| `lfa/LfaItems.tsx:47` "NFT'ye çevir" basım H2O | `DEMO.nft` | ⏸ LFK yerel motor ekranı; Server'da basım yok (D8) → düğmenin kaderi KARAR ister (eksiltme yasağı) |
| `Transparency.tsx:484` H2O hazinesi | `DEMO.nft.h2oUsd` + tohumlu model | ⏸ ayrı dilim (sayfa yerel model + `ServerLedger`) |
| `Leaderboards.tsx:71-83` · `store/cutoff.ts:73-107` ödül havuzları, kira KEYS | `DEMO.rewards.*` | ⏸ yerel kesim; Server havuzlarıyla eşitliği **ölçülmedi** |
| `BoardPanel.tsx:111` · onboarding `playersLive` | `DEMO.field.playersLive` (3 000 bot alanı) | ⏸ yerel tahta simülasyonu, ayrı dilim |
| `ConnectStage.tsx:94` + ⓘ `wallet.connect` başlangıç paketi | `DEMO.starterPack` | ✔ Server aynı sabiti okur (`cuzdan.service.ts:132`), fark yok |
| Arcade / Launch / Manipulation bahis, ücret, süreler | `DEMO.arcade/manipulation` | ✔ yerel motor ekranı ve kuralı aynı kaynak |
| ⓘ `terminal.*` · `craft.*` · `manip.page` · `launch.page` · `lfa.*` · `vote.*` · `legend.handoff` · `gift.page` · `inventory.nft` bakiyeleri | yerel `game.balances` | ⏸ ekranları da yerel motordan okur (tek sayaç orada da); ekranla birlikte taşınır. `lfa.*` hem yerel hem `ServerLfk` açıyor → ⓘ kaynağı bilmeli, ayrı dilim |
| ⓘ `bar.usd` "pozisyonlarda" + "gün başı" · `bar.gold` batarya satırları · `bar.wallet` adres | yerel pozisyon / yarışma / klavye / cüzdan | ⏸ bakiye rolü değil; ayrı dilim (adres Server'da yok → KARAR 75 a adayı) |

i18n metni değişmedi (iOS ayna gerekmez; `order.costWithFee` anahtarı katalogda kaldı).

## 2026-10-08 · `w-tr-pano` ← `origin/w-info-mint-gizle` ff75fda: TR "tahta" rolüne göre — leaderboard → tablo, oyun alanı tahta kalır (KARAR 59 n + o; Server Blok 71 + RN Blok 77 aynası), worktree `CryptoHighwayApp-w-tr-pano`, Vite 5208 (orkestra local_f482ec38, Blok 78; Opus 5.5 · High)

**Ölçüm:** TR yüzeyinin tamamı: `src/i18n/tr/*.json` (Server'ın `info`/`iz` aynaları dahil) + bekleyen taslaklar `karne/web/tr-taslak/*.json` (`.tr`) + `src/**`/`packages/**` dize literalleri. "tahta" 12 değer: leaderboard 10 → **tablo**, oyun alanı 2 **kaldı** (`info:btcfall.page.tradeoffs.0` BTC Fall — Server ⓘ aynası, Server da bıraktı · `m4:mf.sending` Merge Fall "tahtanı yeniden kuruyor"). Görev panosu rolünde web TR satırı yok. Kare aynı rolde iki satır daha gösterdi (bir örnek → her yer): menü `appbar:nav.boards` "PANOLAR" (59 n: BOARDS → **TABLOLAR**) · `boards:eyebrow` "LEADERBOARDS" (59 n: TR'de "Leaderboard" 0 → **LİDERLİK TABLOLARI**).
**(1) ✅ kırmızı → kod** (`ba19782` → `09e89e1` · `f611f01` · `755387e`): `tests/w-tr-pano.test.ts` (P1 TR "tahta" yalnız oyun alanı istisnasında, taslak + kaynak literali dahil · P2 12 rol çapası, karşıt rol yok, silerek yeşil yok · P3 istisna canlı + EN'i board · P4 vakum · P5 TR "Leaderboard" 0 · dedektör kendini sınar) önce 🔴 2/6 (10 değer). Değişen 12 TR değer: `arcade:board.title` ARCADE TABLOSU · BUGÜN · `boards:loadingBoard` / `terminal:board.loading` Tablo yükleniyor… · `boards:empty` / `terminal:board.empty` Bu tabloda… Tablo oyun sunucusundan dolar · `terminal:board.connect` Tabloda görünmek… · `terminal:board.followedOpened` …tablodan kopyala · `terminal:ranked.noBoard` sunucudan tablo yok · `appbar:nav.boards` TABLOLAR · `boards:eyebrow` LİDERLİK TABLOLARI · taslak `arcade:board.empty` / `m4:source.local` (pending, ekrana çıkmaz; onaylanınca doğru sözle çıkar). EN ve anahtar dokunulmadı.
**(2) ✅ mutasyon** (`scripts/tr-pano-mutasyon.mjs`, karne `karne/web/w-tr-pano/tr-pano-mutasyon-karnesi.txt`): 14 mutant (her rol satırı geri · karşıt rol · silerek yeşil · çapasız TAHTASI İ/ı · kaynak literali · ölü istisna · istisna EN'i · dedektör küçük harf · vakum · menü PANOLAR · eyebrow LEADERBOARDS) + 3 kontrol (BTC Fall tahta kalır · yorum · yapışık kimlik `tahtaCanli`) → **17/17 HELD**, sonda ağaç temiz.
**Kanıt:** tsc 0 · `vitest run` **88 dosya · 836/836** (taban 829 + 7) · build ✓ crowd-guard 0 · eslint 0 hata (256 uyarı = taban; değişen dosyalar lint kapsamı dışında) · eklenen satırlarda ad / ev yolu 0.
**(3) kareler** `karne/web/w-tr-pano/` (`kare.mjs`, 393, kendi PID'li Vite 5208 + başsız Chrome 9380, ikisi de kapatıldı; konsol hatası 0, taşma 0): `leaderboards` · `arcade` · `terminal` EN+TR. TR: menü TABLOLAR · LİDERLİK TABLOLARI · ARCADE TABLOSU · BUGÜN · "Bu tabloda henüz gerçek oyuncu yok. Tablo…". Arcade tablosunun boş satırı TR'de İngilizce düşer ("Nobody ranked yet…") — anahtar pending (taslak onay bekliyor), bu dilimin değil.
**Deneyim kabulü:** (1) animasyon/efekt: yalnız dize, hitch ölçülemedi (perf izi alınmadı) · (2) ses/haptik: dokunulmadı · (3) anatomi: aynı yer, aynı rol; "TABLOLAR" "PANOLAR" ile aynı uzunluk, menü taşması 0; M0'da bu satırların TR karşılığı yok · (4) akış: yol ve kapı değişmedi.
**Kapsam dışı (adıyla):** BTC Fall ⓘ + Merge Fall oyun alanı · `TR-ONAY-2026-10-08.md` (w-tr2'nin tarihli onay tablosu, yeniden yazılmaz; eski değerleri taşır) · `DENETIM-2026-10-02.md` · kod adları (`tahtaCanli`, `tahta()` uç adı).
**Devir:** Server `src/content/sk/i18n/tr/cekmece.json` `boards` + iOS `sk.cekmece.boards` hâlâ "PANOLAR" (59 n TABLOLAR) — Server/iOS dilimi; RN aynı satırı `dil-ustune` ile taşıyor.

## 2026-10-08 · `w-info-mint-gizle` ← `origin/w-info-yerel-kalan` bad72e4: KARAR 75 (a) — kaynağı sunucuda olmayan ⓘ canlı satırları gizlenir, worktree `CryptoHighwayApp-w-info-mint-gizle`, Vite 5206 (orkestra local_e98061bc, Blok 74; Opus 5.5 · High) — main push YOK

**Ölçüm:** karar notu üç kapılı ⓘ saydı (`bar.wallet` NFTs · `wallet.page` NFTs + sabit fiyatlı $ · `wallet.activity` Item mints). Genişleyen `demo-zincir` nöbeti (kapısı olan **her** ⓘ, yardımcılar dahil) **11** buldu; ek sekizi aynı rol: `bar.h2o` H2O'nun tasarım fiyatıyla $ değeri · `bar.standard` + `forge.recipe` parşömen sayısına NFT'ye çevrilmiş parşömen eklenir · `inventory.cosmetics` NFT sayısı · `lfa.items` Core NFT sayısı · `inventory.nft` (LFK eşya sayfası açar) basım SOL fiyatı + basım maliyeti · `gift.page` + `craft.fee` H2O ağ ücreti. Server (`Server-birlesim-6` c87231b6): basım yolu 0, ağ ücreti `networkFeeH2o: 0` ve ⓘ'si "no on-chain step… sends the fee as 0 H2O", `h2oUsd` yalnız `sk.config` tasarım sabiti → hepsi KARAR 75 (a). Anahtarlar katalogda kaldı; kapısız `wallet.nfts/sol/rent/value` ve `forge.nft` satırları yerinde (silinmedi).
**(1) ✅ kırmızı → kod** (`6178c12`): `tests/w-info-mint-gizle.test.ts` önce 🔴 8/9; `demo-zincir` + "KARAR 75 (a)" bloğu (kapı = `src/content/info` dışında ⓘ id'sini adlandıran her literal; canlı fonksiyon + eriştiği yardımcılar dosyalar arası; `.nft` · `copyNft` · `boostNft` · `h2oPaid` · `DEMO.nft*` · `DEMO.rewards.keysUsd`) önce 🔴 11 id. `c448c3a`: `w-info-cutoff-klavye` nöbetinde satır sırası (`bar.h2o`, `wallet.activity` 2→1; anlam aynı).
**(2) ✅ mutasyon** (`c0082c9`, `karne/web/w-info-mint-gizle/mutasyon.py`): 13 mutasyon (11 satır geri + yardımcı arkasında başka etiketle sayaç + `wallet.nfts` kapısı açılır) + 2 kontrol → **15/15 HELD**, NO COMPILE 0.
**Kanıt:** tsc 0 · `vitest run` **87 dosya · 829/829** (taban 817 + 12) · build ✓ crowd-guard 0 · eslint 0 hata (256 uyarı, taban).
**(3) kareler** `karne/web/w-info-mint-gizle/` (393, kendi PID'li Vite + başsız Chrome, konsol hatası 0, taşma 0): `wallet.page` EN+TR yalnız KEYS + H2O · `gift.page` EN+TR ağ ücreti yok · `lfa.items` EN+TR Core NFT yok. `bar.wallet` · `bar.h2o` · `wallet.activity` · `forge.recipe` · `inventory.cosmetics` · `inventory.nft` · `craft.fee` oturumsuz çizilmiyor → karede **ölçülemedi** (nöbet + mutasyonla sabit).
**Deneyim kabulü:** (1) animasyon/efekt dokunulmadı, hitch ölçülemedi · (2) ses/haptik yok · (3) anatomi: CANLI DEĞERLER aynı rol ve yer, satır azaldı; M0'da ⓘ canlı değer tanımı yok · (4) akış: aç / Escape / TAMAM, EN+TR.
⏸ **Açık (bu dilimin dışında, aynı kök):** (i) Terminal Ranked emir paneli `OrderPanel.tsx:89/275` ekranda "Ağ ücreti" satırını `DEMO.nft`ten hesaplıyor (Server 0 H2O; Ranked sunucuda kapalı) — ⓘ değil ekran, ayrı web dilimi. (ii) `wallet.page` / `bar.wallet` / `bar.h2o` KEYS-H2O bakiyeleri hâlâ tarayıcının yerel `game.balances`ından (ekran sunucudan okur; Kural 3) — ayrı dilim. (d) `growth.ts trial.positionsClosing` manip pozisyonları: Server `sk-manip-klavye` (Blok 73) sonrası.

## 2026-10-08 · `w-info-yerel-kalan` ← `origin/w-info-cutoff-klavye` 90c04d6: ⓘ'de kalan yerel okumalar — sözleşmesi olanlar sunucudan, olmayanlar Server dilimine, worktree `CryptoHighwayApp-w-info-yerel-kalan`, Vite 5205 (orkestra local_e98061bc, Blok 70; Opus 5.5 · High) — main push YOK

**Ölçüm (Server-birlesim-6 c87231b6 sözleşmesi):** (a) "KEYS token hesabı" (`wallet.keys` · `wallet.rent` · `craft.cutoff`) yerel `competition.firstKeysPaid` → sunucu kuralı `kesim.service.ts dahaOnceKeysAldiMi` (daha önce `totalKey > 0` kesim kaydı); ayrı alan yok, `/sk/cutoff/history`ten okunur · (b) `boards.records` "İmzalı kayıtların" yerel `game.history` (kimsenin imzalamadığı tarayıcı kaydı) → sunucu `/sk/terminal/trades` satırlarının `signature`lısı · (c) `wallet.activity` "item mint" yerel NFT → **sözleşme yok**: Server'da Core NFT basımı yok (`forge.service.ts`, `paket.rules.ts` "M2 §9 D8") → dokunulmadı · (d) manipülasyon pozisyonları (`trial.end`) → **sözleşme yok**: `/sk/manip/positions` `PozisyonDto`da klavye alanı yok, deneme bitişi (`terminal.deneme denemesiBitenleriKapat`) yalnız terminal pozisyonlarını kapatır; web manipülasyonu sunucudan okumuyor → dokunulmadı (`trial.end` Blok 67'den beri yalnız terminal pozisyonlarını sayar).
**(1) ✅ kırmızı → kod** (`5a54a88`): nöbet `tests/w-info-yerel-kalan.test.ts` önce 🔴 6/7. `serverProgress()` + `keysAccountOpen` (kayıtta KEYS var → açık; her kayıt bu sayfada ve KEYS yok → henüz değil; daha eski sayfa var → null "—") + `trades` (terminal store). Cevap yok → "—". `wallet.rent` bilinmezken "token hesabı —" + "ödenen kira" (kayıt varsa toplam, yoksa "—").
**(2) ✅ mutasyon** (`karne/web/w-info-yerel-kalan/mutasyon.py`): 9 mutasyon + 1 kontrol → **10/10 HELD**, NO COMPILE 0.
**Kanıt:** tsc 0 · `vitest run` **86 dosya · 817/817** (taban 810 + 7) · build ✓ crowd-guard 0 · eslint 0 hata (256 uyarı, taban).
**(3) kareler** `karne/web/w-info-yerel-kalan/` (393, kendi PID'li başsız Chrome, konsol hatası 0, taşma 0): `craft.cutoff` EN+TR (boards + profile) "KEYS token account —" / "KEYS token hesabı —"; önceki hâl Blok 67 karesinde (`karne/web/w-info-cutoff-klavye/craft.cutoff-en-393.png`) yerel "opens with your first KEYS reward". `wallet.keys` · `wallet.rent` · `boards.records` oturumsuz çizilmiyor → karede **ölçülemedi** (nöbet + mutasyonla sabit). Sunucu cevaplı hâl: **ölçülemedi (W3 + Blok 60)**.
**Deneyim kabulü:** (1) animasyon/efekt dokunulmadı, hitch ölçülemedi · (2) ses/haptik yok · (3) anatomi: CANLI DEĞERLER satırı aynı rol ve yer, M0'da ⓘ canlı değer tanımı yok · (4) akış: aç / Escape / TAMAM, EN+TR.
**Server dilimi gerekir (c)+(d):** Server `sk-manip` `PozisyonDto`ya pozisyonun açıldığı klavyeyi (`keyboardId: string | null`, terminal `pozisyonDto.keyboard` gibi) eklemeli ve deneme bitişi manipülasyon pozisyonlarını da kapatıyorsa bunu `DenemeDurumu`nda saymalı; web ancak o zaman `/sk/manip/positions`ı store'a alıp `trial.end`e katar. NFT "item mint" için Server'da basım yok (D8): ya bir `/sk/…/mints` sayacı (oyuncunun bastığı öğe sayısı + son basım zamanı) açılır ya da satır KARAR'la "basım yok" olur — karar derslerden (KARAR 16).

## 2026-10-08 · `w-info-cutoff-klavye` ← `origin/w-info-sunucu-sayac` 78f863a: kesim kayıtları ve deneme klavyeleri ⓘ'leri de ekranın okuduğu sunucu store'undan (Kural 3), worktree `CryptoHighwayApp-w-info-cutoff-klavye`, Vite 5205 (orkestra local_e98061bc, Blok 67; Opus 5.5 · High) — main push YOK

**Ölçüm:** kesim kayıtları `game.cutoffs`tan okuyan 7 ⓘ satırı: `account.ts` `bar.h2o` · `wallet.keys` ("Won at cutoffs") · `wallet.rent` ("Rent paid") · `wallet.activity` (ödül transferi sayısı + son ödül) · `terminal.ts` `craft.cutoff` · `boards.play` · `boards.records` ("Last cutoff"). Deneme klavyeleri `game.keyboards`tan okuyan 3 ⓘ: `strike.trial` · `trial.unlock` · `trial.end`. Sözleşme Server-birlesim-6 c87231b6'dan okundu (tahmin yok): `kesim.service.ts kesimDto` (`totalKeyUnits`, `rentKeyUnits`, `h2o`, `goldPaid`, `summary`, `cutoffAt`, `paidAt`) · `deneme.service.ts DenemeDurumu.keyboards` (SkKeyboardDTO: `id`, `tier`, `plus`, `name`, `trialEndsAt`) — web parse'ı ile aynı.
**(1) ✅ kırmızı → kod** (`fdf8d75`): nöbet `tests/w-info-cutoff-klavye.test.ts` önce 🔴 11/11 (ör. "539 H2O ≠ 3.5 H2O", "LOCAL-77 ≠ Ranked #4"). `serverProgress()` + `cutoffs` (`/sk/cutoff/history` sayfası, Profile'ın topladığı) · `positions` (terminal store) · `keyboards` (forge rafı store); yeni fetch yok. Satırlar yalnız bunlardan; cevap yok → "—"; cevaplı boş geçmiş → "henüz yok". `trial.end`: kapanacak pozisyon = sunucu pozisyonlarından `keyboard.id`si deneme klavyesi olanlar; kendi klavyelerin = raftaki `trialEndsAt == null`. Son ödül satırı yalnız "ne zaman" der (sunucu kaydında zincir onay süresi yok): yeni `activity.lastRewardAgo` EN+TR; `activity.lastRewardValue` katalogda kalır (eksiltme yasak; `week.task.*` de kalır).
**(2) ✅ info:al** (`07a8e49`): `SK_SERVER_DIR=../Server-birlesim-6 SK_SERVER_REF=c87231b6 npm run info:al` → 5 TR ⓘ satırı (lansman "piyasaya sür" ×4, strike "Canlı tablo"); EN değişmedi, bekleyen 0, `--check` temiz. Aynayı sabitleyen iki test (`canli-dil`, `web6-tr`) f3c94050 → c87231b6.
**(3) ✅ mutasyon** (`2f1a304`): `karne/web/w-info-cutoff-klavye/mutasyon.py` 17 mutasyon + 2 kontrol → **19/19 HELD**, NO COMPILE 0.
**Kanıt:** tsc 0 · `vitest run` **85 dosya · 810/810** (taban 799 + 11) · build ✓ crowd-guard 0 · eslint 0 hata (256 uyarı, taban).
**(4) kareler `karne/web/w-info-cutoff-klavye/`** (`kare.mjs`, başsız Chrome CDP kendi PID'iyle, 393, konsol hatası 0, taşma 0): oturumsuz hâlde açılan ⓘ: `craft.cutoff` (boards + profile) · `boards.play` EN+TR → "Last cutoff —" / "Son kesim —". `bar.h2o` · `wallet.keys` · `wallet.activity` · `wallet.rent` · `boards.records` · `strike.trial` · `trial.unlock` · `trial.end` oturumsuz çizilmiyor → karede **ölçülemedi** (nöbet + mutasyonla sabit). Önceki hâlin karesi alınmadı (kırmızı koşu yerel değerleri gösterdi). Sunucu cevaplı hâl: **ölçülemedi (W3 kimlik + Blok 60)**.
**Deneyim kabulü:** (1) animasyon/efekt: ⓘ Radix Dialog aynen, 250 ms yenileme dokunulmadı; hitch ölçülemedi · (2) ses/haptik: yok, dokunulmadı · (3) anatomi: CANLI DEĞERLER / LIVE VALUES etiket–değer satırı aynı rol ve yer; M0'da ⓘ canlı değer tanımı yok → yerleşim değişmedi · (4) akış: ⓘ dokunuşu açar, Escape/TAMAM kapatır, 3 sayfada EN+TR tekrarlandı.
**Açık (ayrı dilim önerisi, başka kaynak):** `wallet.rent`/`craft.cutoff` "KEYS token hesabı" satırı hâlâ yerel `competition.firstKeysPaid` · `boards.records` "imzalı kayıtların" yerel `game.history` (işlem kaydı rolü; sunucu `trades`) · `wallet.activity` "item mint" yerel NFT · manipülasyon pozisyonlarının web'de sunucu kaynağı yok (`trial.end` yalnız terminal pozisyonlarını sayar). "Won at cutoffs" toplamı sunucunun en yeni sayfası (≤ 20 kayıt), Profile ekranıyla aynı. ⓘ TR değişti → **iOS `ayna.py --i18n`/`--yaz` gerekir** (aynı c87231b6 ⓘ'leri; orkestra kartında iOS ayna işi zaten bekliyor).

## 2026-10-08 · `w-info-sunucu-sayac` ← `origin/w-streak-gunler` 46d2417: ⓘ canlı değerleri ekranın okuduğu AYNI sunucu store'undan (Kural 3: bir rol, tek sayaç), worktree `CryptoHighwayApp-w-info-sunucu-sayac`, Vite 5208 (orkestra local_5ba8bb68, Blok 65; Opus 5.5 · High) — main push YOK

**Ölçüm (aynı rolde yerelden okuyan ⓘ canlı değerleri):** `content/info/live/growth.ts` `streak.page` · `streak.gold` · `streak.milestones` (`game.streak`, `game.streakMilestones`) · `quests.page` (`questSnapshot(game)`, `game.questsClaimed`, sk-core `QUESTS`) · `week.page` (`FIRST_WEEK` × `questSnapshot`) · `trial.path` (`game.trialStartedAt`, `pathCheck`, `visiblePath`); **growth.ts dışında** `account.ts` `bar.streak` (`c.game.streak`) + `bar.trial` (`trialPhase(game.trialStartedAt)`) · `forge.ts` `council.seats` ilk satırı (`game.streak.days`). Ekran bunların hepsini sunucudan çiziyordu → ⓘ ile ekran iki ayrı sayaç.
**(1) ✅ kırmızı → kod:** nöbet `tests/w-info-sunucu-sayac.test.ts` önce 🔴 7/7 (`serverProgress` yok). `store/sunucu/ilerleme.ts` `serverProgress()` (ekranın tuttuğu `/sk/streak` · `/sk/path` · `/quests/home` cevapları) → `LiveCtx.server` (`InfoSheetHost` her 250 ms) · dokuz satır yalnız `server`dan: Day N = `currentStreak`, kept = `todayCounted`, sonraki taş = `next`, ulaşılan = `milestones.reachedAt`, bugünkü gold = `goldToday` (claim bekliyorsa yeni `streak.todayClaim` "{{n}} gold alınmayı bekliyor"; "ödendi" yalnız `claimedToday`), görevler = sunucunun `sk.` satırları, ilk hafta = `week` (sunucunun başlığı; sayılmayan satır "sonraki" sayılmaz), deneme = `trial` saati + `progress`. Cevap yok → satır "—"; yerel sayaca geri düşüş YOK. `streakNow` ve yerel ithaller silindi. Nöbet 9 test yeşil; `w-info-tr` ctx'i `server` alanını alır.
**Bu dilimde dokunulmayan (başka rol, yerelden okuyor — ayrı dilim önerisi):** kesim kayıtları `game.cutoffs` (`account.ts` `bar.h2o` · `bar.keys`-tipi satırlar 229/244/262 · `terminal.ts` 245/269/277; sunucu `/sk/cutoff/history`) · deneme klavyeleri `strike.trial` · `trial.unlock` · `trial.end` (`game.keyboards`, sunucu `trial.keyboards`).
**Kanıt:** tsc 0 · `vitest run` **84 dosya · 799/799** · build ✓ crowd-guard 0 · eslint 0 hata.
**(2) ✅ mutasyon:** `karne/web/w-info-sunucu-sayac/mutasyon.py` (her mutasyon önce `tsc`) M1 Day N `game.streak`ten · M2 cevap yokken yerel seriye düşüş · M3 her taş ulaşılmış · M4 claim öncesi "ödendi" · M5/M6 alınmış görevler hazır/kalan sayılır · M7 sayılmayan hafta satırı bitmiş · M8 deneme yokken yerel deneme · M9 `bar.streak` yerel · M10 council satırı yerel · M11 host `server` vermez + K1–K2 → **13/13 HELD**, NO COMPILE 0.
**(3) kareler `karne/web/w-info-sunucu-sayac/`** (`kare.mjs`, başsız Chrome CDP kendi PID'iyle, 393, konsol hatası 0): `streak.page` · `quests.page` · `week.page` · `trial.path` EN+TR; `kare.json` dokuz ⓘ'nin canlı satırını okur. Oturumsuz hâlde (web'de kimlik W3 yok) yedi ⓘ açıldı, hepsinde tek satır "—" (ör. TR "CANLI DEĞERLER · Daily Streak —", "Biten adımlar —", council "Senin Daily Streak'in —"); önceki hâlin karesi alınmadı (kodda yerel oyun durumundan okuyordu — ölçülmedi, yalnız kod okuması). `bar.streak` · `bar.trial` üst çubukta oturumsuz çizilmiyor → karede **ölçülemedi** (nöbet M9 ile sabit). Sunucu cevaplı hâl: **ölçülemedi (W3 + Blok 60)**. Sayfa taşması 0 (EN+TR).
**Deneyim kabulü:** (1) animasyon/efekt: ⓘ Radix Dialog aynen, canlı satırlar 250 ms'de yenilenir (dokunulmadı); hitch ölçülemedi · (2) ses/haptik: yok, dokunulmadı · (3) anatomi: "CANLI DEĞERLER / LIVE VALUES" bölümü aynı yerde, etiket–değer satırı aynı rol; M0'da ⓘ canlı değer tanımı yok (iOS/Server ⓘ kalıbı) → yerleşim değişmedi · (4) akış: ⓘ dokunuşu sayfayı açar, Escape/TAMAM kapatır, yedi sayfada tekrarlandı.

## 2026-10-08 · `w-streak-gunler` ← `origin/w-tr-ayna-2` cf045c2: Streak LAST 28 DAYS + THE FIRST WEEK + YOUR FIRST STEPS tam liste sunucudan (Server `sk-birlesim-6` 791c3827 `days[28]` · `daysSince` · `week[4]` · `all[]`), worktree `CryptoHighwayApp-w-streak-gunler`, Vite 5207 (orkestra local_5ba8bb68, Blok 63; Opus 5.5 · High) — main push YOK

**Ölçüm:** 28 kutu istemci türetimiydi (`Streak.tsx` `lastKept = utcMidnight(now) − …`, tarayıcı saati × `currentStreak`); ilk hafta `FIRST_WEEK` × `doneFromServer(serverCounts(…))`, başlık TR'de de İngilizce; ilk adımlar yalnız pencere (≤ 3). Plan `../PLAN-WEB-STREAK-GUNLER-2026-10-08.md`.
**(1) ✅ kod + nöbet:** `api/ilerleme.ts` `parseStreak` `days`/`daysSince`, `parseGuide` `all`/`week` (alan yok → null; var ama bozuk/27 gün/son gün ≠ claimDay/`all` ≠ total → bütün cevap null) · `screens/streakView.ts` `calendarCells`/`weekRows` (yalnız sunucu alanı) · `Streak.tsx` üç hâl: cevap yok → `ServerLine` · alan yok → "oyun sunucusunda henüz sayılmadı" · alan var → 28 kutu (yanık / sönük / "—" kesikli) + "—" açıklama satırı; ilk hafta sunucunun başlığıyla (Accept-Language) · `FirstSteps full` Streak'te `all[]` (✓ bitmiş), üst çubuk pencerede · `serverCounts`/`doneFromServer` silindi (tek kullanıcısı Streak'ti) · i18n `calendar.notCounted|kept|notKept|unknownDay|unknown` EN+TR. Nöbet `tests/w-streak-gunler.test.ts` 13/13 (Server kaynak sözleşmesi 791c3827 dahil, ana `Server/` deposundan).
**(2) ✅ mutasyon:** `karne/web/w-streak-gunler/mutasyon.py` (her mutasyon önce `tsc --noEmit`) M1 kutular `currentStreak`ten · M2 ekran saatten `lastKept` · M3 ilk hafta başlığı sk-core `FIRST_WEEK` · M4 ilk hafta null → false · M5 parser null → false · M6 alan yokken boş dizi uydur · M7 28 → 27 · M8 `all` ≠ total kabul · M9 Streak pencereyi çizer · M10 `full` `all`ı yok sayar · M11 son gün ≠ claimDay kabul + K1–K2 kontrol → **13/13 HELD**, NO COMPILE 0, karne `mutasyon-karnesi.txt`.
**(3) kareler `karne/web/w-streak-gunler/`** (`kare.mjs`, başsız Chrome CDP kendi PID'iyle, 393, tam sayfa, konsol hatası 0): `streak-en-393.png` · `streak-tr-393.png` + M0 aynı ekran `m0-streak-1..4.png` (SK › Streak & Quests). Uygulama paneli çizim yapmadı (pencere arkada) → başsız Chrome. **Ulaşılan hâl yalnız "oturum yok":** web'de kimlik (W3) henüz takılı değil (`api/session.ts`), bu yüzden SON 28 GÜN, İLK HAFTA, İLK ADIMLARIN üçü de dürüst satırı çiziyor ("Oyun sunucusu bunu giriş yapmış bir oyuncu için tutar…"). **Yeni alanlı hâl (28 kutu, "—", ilk hafta satırları, 15 adımlık tam liste) ve "alan yok" hâli karede ölçülemedi:** kimlik yok + yerel API 3000 b6 değil (Blok 60 + dev DB göçü `20261011230000_sk_streak_gunler` bekliyor). O hâller nöbetle sabit (parser + görünüm vektörleri + mutasyon).
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı (alev yayı, kutu geçişi yok — bugünkü hâl); hitch ölçülemedi (perf izi alınmadı) · (2) ses/haptik: bu dilim sese dokunmadı (claim chime aynen); gold/görev claim'i oturumsuz denenemedi → ölçülemedi · (3) anatomi: blok sırası M0 ile birebir (metin okumasıyla): DAILY STREAK → YOUR FIRST STEPS → DAILY GOLD → LAST 28 DAYS → MILESTONES → QUESTS → THE FIRST WEEK → NOTIFICATIONS (TR: İLK ADIMLARIN · GÜNLÜK GOLD · SON 28 GÜN · KİLOMETRE TAŞLARI · GÖREVLER · İLK HAFTA · BİLDİRİMLER); tam listede M0 gibi sıra numarası + başlık önünde ✓ (kare sonrası düzeltildi: önce ✓ numaranın yerini alıyordu); 28 kutu M0 gibi 7×4, bugün çerçeveli; M0'da "—" yok (M0 her günü biliyor) → yalnız sunucu bilmediğinde kesikli "—" kutu + tek satır; 393'te yatay taşma 0 (EN+TR) · (4) akış: /fun/streak açılır, üç blok cevap yokken tek dürüst satır, sayfa kaydırılır, bildirim anahtarı kapalı; giriş/claim/adım rotası oturumsuz → ölçülemedi.
**Açık (ayrı dilim önerisi):** `content/info/live/growth.ts` ⓘ canlı değerleri (`streak.page` · `streak.gold` · `streak.milestones` · `quests.page` · `week.page` · `trial.path`) hâlâ yerel oyun durumundan (`game.streak`, `questSnapshot(game)`) → ekran sunucu, ⓘ yerel: aynı rol iki sayaç.

## 2026-10-08 · `w-tr-ayna-2` ← `origin/w-tr-ayna` 4ad9dd9: ⓘ aynası Server `sk-tr-kusan-yaldiz` f3c94050 (= `sk-birlesim-5` 975a0351 + KARAR 59 b kuşan), worktree `CryptoHighwayApp-tr-ayna-2`, Vite 5205 (orkestra local_9c7e1221; Opus 5.5 · High) — main push YOK (Blok 58, Blok 11h'den sonra ff, taban `w-grafik-saat` c0403ed; önkoşul Server f3c94050 ⊂ origin/sk)

**(1) ✅ de206b9 nöbet:** `tests/w-tr-ayna-2.test.ts` aynalanmış TR ⓘ'yi rol ile okur: (a) battery "pil" 0 (KARAR 59 a) · (b) launch "torba / çıkış kuralları / token çıkar- / çıkardığı token / kimse çıkarma-" 0 (59 h) · (c) equip "tak- / takılı / taktığ- / giy- / giydiğ-" 0 (59 b; stuck "takıl-", "takma ad", "altını giymez", "taç giyer" eşleşmez) · (d) dört LFK sayfası (`lfa.page|drops|items|board`) EN+TR LFK, "Laser Focus Again"/"LFA" 0 (tek istisna adıyla: CH'yi ayrı oyun diye anan cümle, Server `lfk-ad` ISTISNA) · (e) çapa: Terminal ⓘ başlığı "Batarya · AI Token Credit", `overlay.achievement` "Kuşandığın doktrinin", "lansman çantası". TR metin `toLocaleLowerCase('tr')` ile küçültülür (JS `/i` I/ı katlamaz; "ÇIKAR"/"SERMAYE" emsali). Eski ayna (3609339f) üstünde 🔴 5/5.
**(2) ✅ 06c38d3 ayna:** `SK_SERVER_DIR=../Server-kusan-yaldiz SK_SERVER_REF=f3c94050 node scripts/info-tr-al.ts` → 267 sayfa · EN 1866 · TR 1866 · **pending 0** · 26 ⓘ sayfası değişti: terminal (battery · side · equip · close · liquidation) · craft (battery · fee · mode) · arena (page · duel · royale) · bar (gold · h2o) · lfa (page · drops · items · board · focus) · transparency (reserve · treasuries) · wallet.starter · launch.page · manip (page · copies) · overlay (tokendetail · achievement). EN değişen 11 satır = yalnız LFK sayfaları (Server LFK dilimi). SHA çivisi `canli-dil` + `web6-tr` f3c94050'ye.
**Web'in kendi TR katalogları (ⓘ hariç) aynı rol taraması:** equip zaten kuşan/KUŞANILI (34 satır), "tak-/giy-/pil" 0 → dokunulmadı.
**(3) mutasyon:** `karne/web/w-tr-ayna-2/mutasyon.py` M1–M10 (pil · büyük PİL'İ · ÇIKIŞ KURALLARI büyük harf · torba · token çıkardığı · Giydiğin · büyük TAKILI · TR LFA eşyaları · EN Laser Focus Again board · Pil başlığı) + K1–K3 (stuck takıldı · pilot · LFK dışı LFA) → **13/13 HELD**, karne `mutasyon-karnesi.txt`.
**Kanıt:** `tsc` 0 · `npm run build` ✓ crowd-guard 0 · `vitest run` **81 dosya · 774/774** · ad taraması 0.
**Yeniden taban (orkestra local_65c93b6f, web sırası 11g → 11h → 58):** `w-tr-ayna-2` `origin/w-grafik-saat` c0403ed (Blok 11h, ⊃ 4ad9dd9) üstüne rebase; çakışma yalnız `DURUM.md` başı (iki bölüm de kaldı). Kanıt yeniden: `tsc` 0 · `vitest run` **82 dosya · 780/780** · `w-tr-ayna-2` + `w-grafik-saat` nöbetleri 12/12 · build ✓ crowd-guard 0 · mutasyon 13/13 · ad 0.
**Kareler `karne/web/w-tr-ayna-2/`** (başsız Chrome CDP kendi PID'iyle, 393, EN+TR, konsol hatası 0): `terminal.battery` · `craft.battery` (yerel Passkey cüzdanı bağlanınca sipariş panelinin batarya satırı çizilir; `terminal.json`) · `arena.page` · `lfa.page` · `lfa.items` · `lfa.board` · `launch.page` · `manip.page` · `transparency.reserve` (`kare.json`; ilk koşuda `terminal.*` cüzdansız açılmadı, kareleri `terminal.mjs` yeniden yazdı) · M0 aynı ekran `m0-terminal-fun|m0-terminal-ranked|m0-arena-duel|m0-transparency|m0-manipulation-393.png` (LFK + Launch M0 kareleri `karne/web/w-tr-ayna/`).
**Deneyim kabulü:** (1) animasyon/efekt: ⓘ sayfası Radix Dialog, geçiş animasyonu yok (bugünkü hâli, dokunulmadı); hitch ölçülemedi (perf izi alınmadı) · (2) ses/haptik: ses yok; haptik yalnız dokunmatikte 450 ms basılı tutunca `navigator.vibrate(12)` — masaüstü başsız Chrome'da ölçülemedi · (3) anatomi: M0 Terminal'de aynı satır "batteries 0 Fun · 0 Ranked · Battery", web TR "batarya 0 Fun · 0 Ranked · Batarya" ve ⓘ başlığı "Batarya · AI Token Credit" → etiket ile ⓘ artık aynı söz (önce "Batarya" ↔ "Pil"); TR ⓘ'ler 393'te yatay taşma 0 (sayfa 0, sayfa içi 0); bölüm etiketleri TR büyük harfle doğru ("NEDİR", "NASIL ÇALIŞIR", "BU OYUNDA") · (4) akış: TR/EN ⓘ dokunuşu sayfayı açar → metin okunur → TAMAM/DONE kapatır (dialog kalmadı), Fun ve Ranked terminalde; `overlay.achievement` web'de çizilmiyor (iOS overlay'i) → ekranda ölçülemedi, metni nöbet (e) sabitler.

## 2026-10-08 · `w-grafik-saat` ← 4ad9dd9 (`w-tr-ayna`): grafik zaman ekseni oyuncunun yerel saatinde, tek biçimleyici, worktree `CryptoHighwayApp-w-grafik-saat`, Vite 5206 (orkestra local_65c93b6f; Opus 5.5 · High) — main push YOK

**Bulgu (ölçüldü):** web grafiklerinin zaman ekseni UTC'ydi — Mac 13:2x (+03) iken Terminal son etiketi `10:15` (`karne/web/grafik-saat/once-utc-terminal-en.png`). `createChart`ta `timeFormatter`/`tickMarkFormatter` yoktu; lightweight-charts varsayılanı UTC. iOS ve RN (`toLocaleTimeString`, 24 sa, HH:mm) yerel saat gösterir → aynı rol üç istemcide farklıydı.
**Düzeltme ✅ 5d9e463:** `src/components/charts/axis.ts` zaman eksenini de sahiplenir — `applyTimeAxis(chart, lang)`: artı imleci etiketi (`localization.timeFormatter`) + tik etiketleri (`timeScale.tickMarkFormatter`) yerel HH:mm, gün/ay/yıl sınırında yerel tarih (EN `Oct 9` · TR `9 Eki`), dil uygulamanın. İki `createChart` yeri (`PriceChart` · `CandleChart`) kurulumda alır; `applyAxis` dil değişince yeniden kurar. Kullanan ekranlar tek kaynaktan: Terminal · ArenaDuel · ArenaRoyale · ServerArena (2) · ServerLfk · FocusSession (PriceChart) · Launch · Manipulation (CandleChart). Aynı rolde ikinci biçimleyici yok (nöbetle).
**Nöbet `tests/w-grafik-saat.test.ts`** (TZ Europe/Istanbul, UTC+3): yerel 13:15 (EN+TR) · imleç + tik + gün sınırı · dil değişiminde yenilenir, yalnız hane değişiminde değil · her `createChart` → `applyTimeAxis` · `axis.ts` dışında zaman biçimleyici 0. **Mutasyon 8/8 kırmızı** (saat UTC · PriceChart çağrısı yok · CandleChart çağrısı yok · dil değişiminde yenilenmez · tik kütüphaneye kalır · imleç UTC · gün sınırı UTC · ikinci biçimleyici).
**Kanıt:** `vitest run` **81 dosya · 774/774** · `build` ✓ (tsc dahil) crowd-guard 0 · eslint 0 hata · ad taraması 0.
**Kareler `karne/web/grafik-saat/`** (başsız Chrome, 1280×800, canlı veri): `saat-terminal-en.png` Mac 13:26 → eksen `12:00 … 13:15` · `saat-terminal-tr.png` Mac 13:28 → `12:00 … 13:15`, TR ayraç `82.801,99`. Launch/Manipulation (CandleChart) karesi **ölçülemedi**: grafik ancak cüzdanla açılan lansmanda çizilir; aynı `applyTimeAxis` nöbetle bağlı.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı (yalnız etiket metni); hitch ölçülemedi (perf izi alınmadı) · (2) ses/haptik: yok, dokunulmadı · (3) anatomi: M0 taslağında grafik zaman ekseni tanımı yok (`ch-sk-m0.html`de LWC yok) → rol kaynağı iOS/RN: HH:mm 24 sa yerel, web artık aynı; yerleşim değişmedi · (4) akış: Terminal EN/TR açıldı, mumlar canlı çiziliyor, eksen Mac saatiyle aynı; artı imleci etiketi başsız kipte üzerine gelinemediği için karede **ölçülemedi** (nöbet 13:15 döndürüyor).

## 2026-10-08 · `w-tr-ayna` ← `origin/w-tr-ek` f9a0322: ⓘ aynası Server `sk-birlesim-4` 3609339f + LFK ad dilimi + KARAR 57/59 web TR + VESTED guard ölçümü, worktree `CryptoHighwayApp-w-tr-ayna` (orkestra local_0c1ead9f, Blok 52; Opus 5.5 · High) — main push YOK

**Taban ölçümü:** `web-birlesim` e32e5b8 · `w-info-x` 965db26 · `w-info-tr` 6dbedf7 · `w-lang` 789c13c · `web-dev-dugme` · `web-feragat` · `canli-dil` · `main` e0d1d66 hepsi `w-tr-ek` f9a0322'nin atası (önde 0) → taban f9a0322.
**(1) ✅ 292687b ⓘ aynası:** `info-tr-al` Server 3609339f'den (4df185b9 · 1ea52a96 · 53d59e06 ⊂): TR ⓘ 57 satır değişti — şerit → kulvar (KARAR 57 a), bahis/stake → yatırılan (57 e), kurucu → yaratıcı (57 b), TAKE PROFIT/STOP LOSS → KÂR AL/ZARAR DURDUR (58 c), VIRTUAL $ → sanal $ / SANAL $; EN değişmedi, pending 0. SHA sabitleyen `canli-dil` + `web6-tr` 3609339f'ye.
**(1b)+(2)+(3) ✅ (bu commit):** Web'in KENDİ TR kataloglarında aynı rol taraması (ⓘ hariç, o Server'ın): KARAR 59 k "sermaye" 5 satır (`m4` NO_FUNDS · focus.serverNote · focus.resultVoid · duel.server.void · royale.server.cancelled) → yatırılan tutar · KARAR 57 e Arcade "miktar" 2 satır (`strike` arcade.entry/refund) → yatırılan / yatırdığın tutar · KARAR 57 c `liveGrowth` launch.vested "Vesting'li" → Vested. **LFK adı (2):** veri ölçüldü — `lane.lfa` kulvarı Server `lfkBoard` (LASER + LSA koşuları), iOS "TODAY'S LFK BOARD", M0 LANES "LFK" ve `'lfk': 'SK LFA, ad LFK (KARAR)'` → web `lane.lfa` "LFK" + `fx` "Fun · LFK" ZATEN DOĞRU, dokunulmadı. Yanlış olan, /lfk sayfasını CH oyununun adıyla ("Laser Focus Again") anan web metinleri: `agent` route.lfk + glossary.lfa, `lfk` page.title + page.kicker, `appbar` guide.step.lfa.title (EN+TR), sk-core `trial` adım başlığı + yerel oylama seçeneği, sunucu paneli 2 satır → LFK. **VESTED guard (3):** web'de TR = EN'i kırmızı yakan nöbet YOK (`i18n-parite` "bilerek aynı" sayar, yeşil); iOS istisnasının web eşi gerekmez. Nöbet `tests/w-tr-ayna.test.ts` (rol ile okur: EN stake/bankroll ⇒ TR miktar/sermaye/bankrol/bahis 0 · EN vested ⇒ TR VESTED/Vested, ek yok · web metninde "Laser Focus Again" 0 + 6 anahtar LFK): mutasyon 7/7 kırmızı (sermaye · miktar ×2 · Vesting'li · route.lfk · page.title).
**Kanıt:** `tsc` 0 (uygulama + sk-core) · eslint 0 hata / 255 uyarı · `build` ✓ crowd-guard 0 · `vitest run` **80 dosya · 766/766** · ad taraması 0.
**Kareler `karne/web/w-tr-ayna/`** (başsız Chrome CDP, 393 EN+TR, konsol hatası 0): `lfk` (başlık LFK, kicker "LFK · FUN") · `lfa.page` ⓘ · `leaderboards` (kulvar LFK) · `boards.periods` ⓘ (TR "kulvar") · `arcade.pool` ⓘ (TR "yatırılan") · `hall.page` ⓘ · M0 aynı ekran `m0-lfk-393.png` ("LFK · FUN" / "LFK" / "TODAY'S LFK BOARD"; ekran listesinde "SK › LFK" ≠ "CH › Laser Focus Again · Play") · oyun `lfk-oyun-tr-1280.png` + `oyna.json`.
**Deneyim kabulü:** (1) animasyon: dokunulmadı (yalnız söz); hitch ölçülemedi (perf izi alınmadı) · (2) ses/haptik: dokunulmadı, ölçülmedi · (3) anatomi: web /lfk başlığı M0 ile birebir (kicker LFK · FUN, başlık LFK, LFK tablosu kartı); yerleşim değişmedi · (4) akış: TR LFK refleks koşusu Boşluk ile başladı, 8 sn aktı ("0 isabet · 4 ıska": hedefler yanıp söndü), hata 0; yanan tuşu betik bulamadı → isabetli oyun ölçülemedi. Aynı sayfada ⓘ başlığı (Server) hâlâ "Laser Focus Again" / "LFA eşyaları" — sayfanın kendi satırları ("LFK EŞYALARIN", "GÜÇLER YALNIZ LFK'DA") zaten LFK idi, çelişki yalnız Server ⓘ'de kaldı.
**(4) ✅ (bu commit, orkestra 2. iş):** TR Launch `feed.by` + `detail.by` → "yaratıcı {{creator}} · {{ago}} önce" (KARAR 57 b; taslağın "çıkaran"ı yaratıcı oldu, `DENETIM-KURUCU-UCRETI` W2/W3) · `feed.vested` "VESTED %{{pct}}" · `detail.vested` "%{{pct}} vested" (KARAR 57 c sözcük EN; yüzde işareti önde, dalın kalıbı `own.vesting`/`bag.sell`; vestPct tam sayı 0/10/20/50/80). `launch` pending 4 → 0. Denetimin "pending kapısı görmüyor" ölçümü eski tabanındı: bu dalda dört anahtar pending'deydi ve `i18n-parite` "TR + pending = EN" kapıyı zaten tutuyor (mutasyon: TR `feed.by` pending'e eklenmeden silinince 2 kırmızı). Nöbet (d): EN "by {{creator}}" ⇒ TR "yaratıcı {{creator}}" · web TR'de `{{x}}%` 0 · dört anahtar pending'de değil. Mutasyon 4/4 kırmızı (silme · çıkaran · `{{pct}}%` · vested'li). **Kanıt:** tsc 0 · `vitest run` **80 dosya · 767/767** · build ✓ crowd-guard 0.
**(5) ✅ (bu commit):** TR Launch akışında aynı rol taraması KARAR 59 h ihlali buldu: launch fiili "çıkar/çıkış" 8 satır → lansman / piyasaya sür- (`launch` page.title "Bir token piyasaya sür" · form.launch "${{ticker}} piyasaya sür" · page.intro "Bağlanma eğrisiyle lansman kuralları" · `brands` bondingLaunch · `manipulation` page.intro · page.launchLink · market.emptyBody · market.launch "BİR TOKEN PİYASAYA SÜR"). Nöbet (e) rol ile okur (EN launch ⇒ TR çıkar/çıkış/torba 0); JS `/i` Türkçe I/ı'yı katlamadığı için ("ÇIKAR" kaçıyordu) (a) ve (e) TR küçük harfe çevirip okur. Mutasyon 3/3 kırmızı (çıkar · çıkış · ÇIKAR) + SERMAYE büyük harf kırmızı. **Kanıt:** tsc 0 · eslint 0 hata / 255 · build ✓ crowd-guard 0 · `vitest run` **80 dosya · 768/768** · ad taraması 0.
**Kareler (2. iş):** `launch-akis|launch-detay-{tr,en}-393.png` + `lansman.json` (Passkey yerel cüzdan → %20 vesting → lansman: TR "VESTED %20", "%20 vested", "senden · 3 sn önce"; EN "VESTED 20%", "20% vested" değişmedi; hata 0) · `launch|manipulation-{tr,en}-{393,1280}.png` + `tasma.json` (3 genişlik × EN/TR: yatay taşma 0; TR başlık 393'te 2 satır, kesik yok; "Bir token piyasaya sür →" nesir içi bağlantı 768/1280'de 2 satır — EN eşi 393'te zaten 2 satır; düğmeler tek satır) · M0 `m0-launch-393.png` (aynı yapı: kicker · VIRTUAL TOKENS · başlık · giriş · form).
**Deneyim kabulü (TR Launch):** (1) animasyon: dokunulmadı (yalnız söz); hitch ölçülemedi · (2) ses/haptik: dokunulmadı, ölçülmedi · (3) anatomi: M0 ile aynı yapı; daha uzun TR sözler yatay taşma 0 · (4) akış: TR'de Bağla → Passkey → onay → %20 → "$AMOWL piyasaya sür" → akış kartı + detay VESTED %20, hata 0. Başkasının lansmanı yalnız oyun sunucusundan gelir (bu ortamda 0) → "yaratıcı {{creator}}" satırı ekranda **ölçülemedi** (dosya + nöbet ile sabit).
**Server'a kalan (bu dal dokunmaz):** ⓘ `lfa.page.title` "Laser Focus Again" · `lfa.items.title` "LFA items" · `lfa.board.title` "LFA board" (TR "LFA eşyaları/tablosu") · `kesim.rules.ts:164,248` "Play · LFA" · ajan `rota.lfa`/`sozluk.lfa` · `trial.rules.ts:89` başlık → hepsi aynı LFK sayfasını anıyor; Server dilimi düzeltince web `npm run info:al`. iOS TR `lsa.board.title` "BUGÜNÜN LFK KURULU" → KARAR 59 n "TABLOSU".

## 2026-10-08 · `w-tr-ek` ← `origin/w-info-x` 965db26: ⓘ aynası Server `sk-tr-info-rol` 53d59e06 + Arcade geri sayımı TR + durum sözü katalogdan + web override TR'leri, worktree `CryptoHighwayApp-w-tr-ek`, Vite 5209 (orkestra local_518f9c8c → b4153ff6; Opus 5.5 · High) — main push YOK

**(2) ✅ 5480bc1:** `arcade:desk.nextLocksIn` TR "sonraki tur kilitlenir " (iOS `sk.arcade.kilitSonraki` / Server `arcade.kilitSonraki` sözü), pending'den çıktı. Aynı rol (KARAR 58 b): kodda sabit LIVE/OFFLINE yazan 3 yer (Arcade havuz kartı, Arcade masa kaynak satırı ` · live`, ajan gerçek işlem fiyat satırı ×4) → `terminal:feed.live/offline`. EN'de masa satırı " · live" → " · LIVE" (rozet sözü). Nöbet `tests/w-tr-ek.test.ts`: önce 2 kırmızı (3 yer) → 3/3.
**(1)+(3) ✅ e7b98d7:** ayna `info-tr-al.ts` Server 53d59e06'dan (TR ⓘ etiketi TR ekran sözüyle: YUKARI 3x, REHBER, EVET/HAYIR, ÇEVRİMDIŞI/CANLI, kâr al · zarar durdur · izleyen stop, iOS tören satırları, VESTED); SHA sabitleyen `canli-dil` + `web6-tr` 53d59e06'ya. Web override 51 sayfa / 56 alan ("BU OYUNDA" gövdeleri + 4 fiyat yolu satırı) TR: bir ajan yazdı, ayrı bir ajan alan alan EN + Server TR + web TR etiketleriyle denetledi (KARAR 23: yazan onaylamaz) → 46 aynen, 10 düzeltildi, `durum: onayli`. **info pending 64 → 0.** `info.test` override TR'sinin yalnız onaylıyken sayıldığını sınar; boş `pendingByReason` tipi açık yazıldı.
**Kanıt:** `tsc` 0 · `vitest run` **79 dosya · 763/763** · kareler `karne/web/w-tr-ek/` (393, EN+TR: `arcade`, `arcade-masa`, `arcade.streak`, `arcade.page`, `terminal.feed`, `events.page` + `kare.json`, `masa.json`; başsız Chrome CDP, konsol hatası 0; TR "sonraki tur kilitlenir 0:16", "Binance · CANLI", "“YUKARI 3x”", BU OYUNDA TR) · ad taraması 0.
**Deneyim kabulü:** (1) animasyon: dokunulmadı; hitch ölçülemedi (perf izi alınmadı) · (2) ses/haptik: dokunulmadı, ölçülmedi · (3) anatomi: yerleşim değişmedi (yalnız söz); M0 yan yana kare alınmadı → ölçülemedi · (4) akış: Arcade TR açıldı, geri sayım akıyor, ⓘ'ler açılıyor; tur girişi cüzdan ister → oynanmadı (ölçülemedi).
**Açık:** main ← `w-tr-ek` ff Reader'da (`BIRLESIM-BETIGI-2.md` Blok 11f, 11e'den sonra) · Server 53d59e06 aynı sabah Blok 13 sonrası birleşmeli (ayna o commit'ten).

## 2026-10-08 · `w-info-x` ← `origin/w-info-tr` 6dbedf7: KARAR 62 çarpan glifi + TR "ne zaman önce" + ÇEVRİMDIŞI rolü, worktree `CryptoHighwayApp-w-info-x`, Vite 5208 (orkestra local_518f9c8c; Opus 5.5 · High) — main push YOK

**(1) ✅ 35a101a:** ⓘ aynası (`info-tr-al.ts`) Server `sk-k6-ek` 35b1ec0f'tan yeniden üretildi (70f0a1b0'ın torunu, ⓘ'de 40 dosya): "UP x3" → "UP 3x", "×3'ten" → "3x'ten", TR "1.0x" → "1,0x". Aynanın Server commit'ini sabitleyen iki test (`canli-dil`, `web6-tr`) 35b1ec0f'a çekildi. Yeni nöbet `tests/carpan-glifi.test.ts`: bütün web katalogları EN+TR, Server desenleri (yapışık ×, önde x, glif adı, TR noktalı / EN virgüllü çarpan) + öz-sınav + açık istisna listesi (boş). Kırmızı 30 satır → yeşil.
**(2)+(3) ✅ aad9903:** `fmtAgoT` (`src/i18n/ago.ts`, `common:ago.*`): EN `42s · 7m · 3h 05m` aynı, TR `42 sn · 7 dk · 3 sa 05 dk`; 26 ekran çağrısı geçti, İngilizce `fmtAgo` ekranda 0 (nöbet). `terminal:feed.offline` TR zaten "ÇEVRİMDIŞI" (pending değil); W-info-tr'nin 4 canlı satırı TR'de "OFFLINE" kalmıştı → ÇEVRİMDIŞI (nöbet: EN'i OFFLINE olan her TR satırı ÇEVRİMDIŞI; web/iOS/Server ⓘ ile aynı söz).
**Kanıt:** `tsc` 0 · eslint 0 hata / 257 uyarı · `vitest run` **78 dosya · 760/760** · kareler `karne/web/w-info-x/` (arcade.streak, streak.page ⓘ EN+TR 393; TR "UP 3x", "▲ 0,00x"; konsol hatası 0) · ad taraması 0.
**Deneyim kabulü:** (1) animasyon dokunulmadı, hitch ölçülemedi · (2) ses/haptik dokunulmadı · (3) anatomi değişmedi; M0 yan yana ölçülemedi · (4) akış: ⓘ açılıyor; terminal.side/leverage ⓘ'leri 393 genişlikte sayfada bulunamadı → ölçülemedi.
**Bulgular (dokunulmadı):** ⓘ TR "UP 3x" ↔ düğme "YUKARI" (Server TR metni, rol) · Arcade "next round locks in" TR'de İngilizce (pending `arcade:desk.nextLocksIn`) · ⓘ "BU OYUNDA" gövdesi bazı sayfalarda İngilizce (web override pending).

## 2026-10-08 · `w-info-tr` ← `origin/w-lang` 789c13c: ⓘ canlı satırları TR + RC2 web (KARAR 59 kombo), worktree `CryptoHighwayApp-w-info-tr`, Vite 5207 (orkestra local_518f9c8c; Opus 5.5 · High) — main push YOK

**W-info-tr ✅ a097073 + b207144:** `src/content/info/live/*` (6 dosya, ~430 satır) baştan sona İngilizceydi (etiket + `'en'` sayı). Satırlar istemcinin kendi sabitleri (Server metni değil) → altı namespace `liveAgent…liveTerminal` (559 anahtar, EN metni birebir aynı; 5 dosya paralel ajanla, sözlük web TR kataloglarından), sayılar `lang()` (TR `%0,0`, `1,70 sn`), sıra `ordinal()` (TR `7. gün`). `common:days` TR'si eklendi ("{{n}} gün", pending'den çıktı) → bütün gün sayıları TR. Kanıt: `tests/w-info-tr.test.ts` önce 3 kırmızı (444 yer · 318 satır · 16 yüzde) → 3/3 · KARAR 59/60/52 yasak sözcük taraması 0.
**RC2 web ✅ 47068a1:** TR kataloglarında mekanik "combo" zaten 0 (tek geçiş merdiven adları, `info:overlay.tier.how.0`, KARAR 59 d′ adıyla istisna). Refleks/Odak afişleri koddaydı İngilizce ("COMBO BROKEN", "TIME IS UP" … 7 afiş) → `lfk` kataloğu, TR "KOMBO KIRILDI", "SÜRE DOLDU". Kanıt: `tests/rc2-kombo.test.ts` önce 1 kırmızı (4 yer) → 3/3 (istisna silinirse kırmızı).
**Kanıt (dilim):** `tsc` 0 · eslint 0 hata / 257 uyarı · `vitest run` **76 dosya · 753/753** · kareler `karne/web/w-info-tr/` (`mf.speed|lfa.combo|streak.page-{en,tr}-393.png` + `kare.json`; başsız Chrome CDP, ⓘ açılıp CANLI DEĞERLER okundu, konsol hatası 0) · ad taraması 0.
**Deneyim kabulü:** (1) animasyon: dokunulmadı, hitch ölçülemedi · (2) ses/haptik: dokunulmadı, ölçülmedi · (3) anatomi: ⓘ sayfası yerleşimi değişmedi (etiket sol, değer sağ); M0 yan yana kare alınmadı → ölçülemedi · (4) akış: ⓘ dokunuşu sayfayı açıyor, canlı satırlar 250 ms'de TR yenileniyor; terminal/forge ⓘ'leri pozisyon/eşya olmadan canlı satır göstermiyor → o sayfalar ölçülemedi.
**Açık:** `fmtAgo` birimleri (`4m`, `3h`) TR'de İngilizce kısaltma → kuyruktaki "TR Sefer 4h→sa" dilimi · TR `terminal:feed.offline` satırı yok (pending), canlı satırlar OFFLINE yazar.

## 2026-10-08 · `w-lang` ← `origin/web-dev-dugme` 31779fb (= `web-birlesim` e32e5b8 + W-dev-dugme): W-lang + W-tr-yuzde + TR büyük İ, worktree `CryptoHighwayApp-w-lang`, Vite 5206 (orkestra local_c0a2c8fd; Opus 5.5 · High) — main push YOK

**(a) W-lang ✅ 8ef45bb:** geliştirme/önizleme sunucusunun `/` → `/fun` sıçraması sorguyu düşürüyordu; artık `/?lang=tr` → `/fun?lang=tr` (`scripts/mode-addresses.ts`, `vite.config.ts`ten ayrıldı). Üretimde Server `sk-web` `/` yönlendirmesi yapmıyor (yalnız `/fun*`, `/ranked*`, `/game/*`), eşi yok. Sıra değişmedi: `?lang=` > kalıcı tercih > tarayıcı dili (`src/i18n/lang.ts`). Kanıt: `tests/w-lang.test.ts` önce 2 kırmızı → 3/3 · tarayıcı 5206 `/?lang=tr` → `html lang=tr`, "CANLI VERİ · SANAL $".
**(c) TR büyük İ ✅ c90c7f6:** kök: `html lang=tr` iken CSS `uppercase` ve `toLocaleUpperCase('tr')` her i'yi İ yapıyor; İngilizce metin "WAKE İT", klavye tuşu "SHİFT". Ters yönü de vardı: `toUpperCase()` TR metinde İ'yi düşürüyordu (Events "OYUN IÇI"). `src/i18n/caps.ts` (`textLang`/`upper`/`capsLang`): katalog metni TR girdisi EN ile aynıysa (bekleyen ya da bilerek İngilizce) İngilizcedir. 18 CSS büyük-harf yeri `lang=` taşıyor; klavye SVG `lang="en"`; feragat düğmesi sunucunun `locale`ı; tier adı `lang="en"`; Events + Council `upper()`. Kanıt: `tests/tr-buyuk-harf.test.ts` önce 4 kırmızı (18 yer listesi) → 5/5 · tarama 25 ekran TR (giriş yok): önce 4 ekranda "SHİFT", sonra "SHIFT" (svg `lang=en`).
**(b) W-tr-yuzde ✅ 02f5900 + 1ce734f:** `fmtPercent` (sk-core `format.ts`, işaretsiz yüzde: EN `45%` · TR `%45`, dilin ondalık işareti). Kodda sayıya yapışık `%` 19 yer (Profil/Panolar kazanma oranı, Paketler/Örs/Recipe şans, Oylama, Lansman ücret+vesting, TokenCard, emir yüzdesi, LFA eşya, RealTx etkisi, Şeffaflık, MergeFall) + `toFixed`/`en-US` yazan 20 sayı yeri (seri no ×5, şans, pay, ms, makas, sayaç, çarpan, kademe sayısı) dil biçimine geçti. MergeFall: "BTC 1 dk aralığı %0,023", "her 0,62 sn'de bir sıra" (flex aralığı TR ekini ayırıyordu, düzeldi), düşüş şansı `%2…%60`, LIVE/OFFLINE katalogdan. Yerel düello tostu çevrildi (4 satır EN+TR). Kanıt: `tests/w-tr-yuzde.test.ts` önce 2 kırmızı (19 yer) + 20 yer kırmızı → 4/4.
**Kanıt (dilim):** `tsc` 0 · eslint 0 hata / 257 uyarı (taban 258) · `build` ✓ crowd-guard 0 · `vitest run` **74 dosya · 747/747** (rebase sonrası) · kareler `karne/web/w-lang/` (`landing|merge-fall|packs|launch-{en,tr}.png`, `merge-fall-tr-oyun.png`, `kare.json`, `oyna-mf.json`; başsız Chrome CDP 1280, TR `/?lang=tr` ile açıldı, konsol hatası 0) · ad taraması 0.
**Deneyim kabulü:** (1) animasyon/efekt: dokunulmadı; hitch ölçülemedi (perf izi alınmadı) · (2) ses/haptik: dokunulmadı, ölçülmedi · (3) anatomi: yerleşim değişmedi (yalnız sayı yazımı + `lang`); M0 yan yana kare alınmadı → ölçülemedi · (4) oynanış: TR MergeFall 9 sn oynandı (Boşluk, oklar), hız/aralık satırı canlı TR biçimde akıyor, hata 0; `/?lang=tr` açılışı TR.
**Dokunulmayan (rapor):** `src/content/info/live/*` canlı satırlar baştan sona İngilizce (etiket + `'en'` sayı) → ayrı TR dilimi · `info:overlay.crate.how.2` "SELL BACK 85%" Server info aynası → Server TR satırı · `agent:help.orders` "trail 1%" yazılan komut · sunucu verisi metinleri (eşya/piyasa adı) CSS büyük harfte değil (JS `toUpperCase`, doğru) · MergeFall "No game account on this page yet" TR'de İngilizce (bekleyen anahtar) · "SPIKE" rozeti sabit İngilizce.
**iOS/RN ölçümü (yazılmadı):** iOS origin/sk 59799879: `\(x)%` yapışık yüzde 67 satır (SK: `SKLaunchFormu` vesting, `SKLaunchDetayi`, `SKTokenLaunchEkrani`, `SKOrsTarif` şans, `SKUyanisStrikeSahnesi` yüzdelik; kalanı CH eski görünümler) · büyük harf: `BuyukHarf.swift` dil kipi var, `textCase(.uppercase)`/`.uppercased()` 21 yer ayrıca denetlenmeli. RN origin/sk e67cead: yapışık yüzde ~50 satır (çoğu CH PnL rozetleri) · `textTransform: 'uppercase'` 20 yer · `ilerleme/durum.ts:83` `t('daily.claim.title').toLocaleUpperCase('tr-TR')` (İngilizce kalan "Daily" satırında "DAİLY" adayı).

## 2026-10-08 · W-dev-dugme — Lansman "Dev alımı" düğmeleri tutarı kısaltmadan sığar, dal `web-dev-dugme` ← `web-birlesim` e32e5b8, worktree `CryptoHighwayApp-web-dev-dugme` (orkestra local_640730ca; Opus 5.5 · High)

**Ne yapıldı:** `$1,000.00`/`$5,000.00` (TR `$1.000,00`/`$5.000,00`) 1024/1280'de dar form sütununda düğmeden taşıyordu (EN+TR). Orkestra kararı: tutar kısaltılmaz (KARAR 52 kesin değer) → yerleşim sığdırır. `Launch.tsx` dev alımı satırı container query: sütun 20rem altındaysa 2×2, üstündeyse 1×4; düğme içi `whitespace-nowrap`; yazı rolü ve boyutu aynı. Aynı roldeki öteki tutar düğmeleri tarandı: Arcade/ilk adım stake satırı otomatik genişlikli flex (taşmıyor), Lansman detay alım satırı `fmtUsdShort` (kısa biçim) — taramada 0.
**Kanıt:** `tsc` 0 · eslint `Launch.tsx` 0 hata (1 uyarı satır 565, önceden var) · `vitest run` **71 · 735/735** · 22 ekran × 4 genişlik × EN/TR tarama (feragat kabul edilmiş, `tarama-sonra.jsonl`): self-overflow **0**; kalanlar orkestranın "kalır" dediği gruplar · kareler `karne/web/web-dev-dugme/launch-{en,tr}-{1280,1024,768,390}.png` (1280/1024: 2×2, 768/390: 1×4).
**Ölçülemedi:** Lansman detay alım satırı ve sahip paneli karesi (oyun içi token gerekir, giriş yok).

## 2026-10-08 · `web-birlesim` ← `origin/w-tr2` 2fe8cf0 + `origin/web-feragat` b9b7982 (feragat + Şartlar/Gizlilik + KARAR 62 W10), worktree `CryptoHighwayApp-web-birlesim` (orkestra local_640730ca; Opus 5.5 · High) — main push YOK

**Ne yapıldı:** `git merge origin/web-feragat`; 3 çakışma (DURUM, `tr-pending.json`, TR `account.json`), iki taraf korunarak çözüldü (TR çeviri w-tr2'den, yasal etiketler web-feragat'tan, pending üç yönlü küme). Üretilen dosyalar elle seçilmedi: `yasal-ayna --check` Server 2676bc5e ile eşit · `info-tr-al --check` (70f0a1b0) 0 stale. W10 EN çarpanları `Nx` yaptı → w-tr2'nin eski EN'e göre yazılmış **22 TR satırı** KARAR 62'ye çekildi (Nx, kaldıraçta ondalık virgül; EN'de kalkan `dock.server.defaultLeverage` TR'den de kalktı); `karar62-statik` iki satırı ("0.1x", "250.0x") yakaladı, düzeltildi. TR-ONAY'a "Ek 2": feragat/gizlilik TR metinleri (⚖ sunucu metni, dokunulmadı, Reader) + 22 KARAR 62 satırı.
**Kanıt:** `tsc` 0 · `eslint` 0 hata / 258 uyarı (w-tr2 ile aynı) · `build` ✓ (crowd-guard 0) · `vitest run` **71 dosya · 735/735** (ilk tam koşu 734/735: `karar62-statik` gerçek bulgu, düzeltmeden sonra ikinci koşu; zaman aşımı yok) · canlı dil nöbeti yeşil · ad taraması (`git diff origin/main...HEAD` + satırlar) 0. Kareler `karne/web/web-birlesim/` 12: feragat → Anladım → Profil GİZLİLİK VE POLİTİKALAR, EN+TR × 1280+390 (taze profil, giriş yok; feragat yerel oyun sunucusundan canlı, kabulden sonra yeniden açılmıyor).
**Açık:** main ← `web-birlesim` ff Reader'da (`BIRLESIM-BETIGI-2.md` Blok 11) · W-dev-dugme dilimi bu dalın üstünde.

## 2026-10-08 · `w-tr2` TR menü/düğme taşma turu (orkestra local_640730ca; Opus 5.5 · High), aynı worktree — yalnız TR katalog satırı, ürün kodu yok

**Ne yapıldı:** 22 ekran × 1280/1024/768/390 × EN/TR = 176 DOM ölçümü (etiket iki satır mı, ata ya da kendi kutusu kesiyor mu). TR'ye özgü 3 bulgu düzeltildi: `appbar:nav.more` "DAHA FAZLA ▾" → **"DİĞER ▾"** (1280'de 22 ekranda iki satır + sağ ⓘ kesik; orkestra kararı) · `launch:form.connect` + `error.noWallet` "Lansman için cüzdan bağla" (1024/1280 iki satır) · aynı turda bulunan **fazladan $** (`${{cap}}`/`${{value}}`, biçimleyici zaten $ koyuyor → "$$26,6 B") 6 satırda kalktı (rol kuralı: hepsi tarandı). Tarama sonrası TR'ye özgü kırılma **0**.
**Dokunulmayan (liste `TR-ONAY-2026-10-08.md` › Ek):** Dev alımı `$1.000,00`/`$5.000,00` kutudan taşıyor — **EN'de de** (`$1,000.00`), sayı biçimi/yerleşim kodu → kod dilimi (KARAR 52/62) · satır içi nesir bağlantıları · iki dilde ortak bildirim satırı · 390'da marka sekmeleri.
**Kanıt:** `tsc` 0 · `vitest run` **69 dosya · 714/714** (tek koşu, yeniden koşu yok) · kareler `karne/web/w-tr2/menu-tasma/` (öncesi 4 + sonrası 24) · ham ölçüm `tarama-once.jsonl` / `tarama-sonra.jsonl` + `tara.mjs` · ad taraması 0.
**Açık:** (1) Dev alımı düğme taşması (EN+TR) → kod dilimi. (2) `w-tr2` → `main` ff Reader'da.

## 2026-10-08 · `w-tr2` ← `origin/main` e0d1d66 (canlı dil + W-K6) birleşimi + TR onay tablosu, worktree `CryptoHighwayApp-tr2` (Opus 5.5 · High; orkestra işi, main push YOK)

**Ne yapıldı:** `git merge origin/main` (w-tr2 84 önde, main 21 önde). 4 çakışma iki taraf korunarak: TR `appbar`/`landing` main'in canlı dil satırları (`badge.virtual`, şerit "Canlı veri · Sanal $") + w-tr2 çevirileri; `tr-pending.json` üç yönlü küme birleşimi (her namespace'te pending = EN − TR, 26/26 tutarlı; toplam **218**); DURUM iki tarafın bölümleri. main'in canlı dil nöbeti w-tr2'nin 16 onaylı TR satırında "Günlük Seri / seri" yakaladı → **KARAR 60 (b)** uygulandı (Daily Streak / DAILY STREAK / "Streak ve görevler"; eski hâller tabloda). TR onay tablosu: `TR-ONAY-2026-10-08.md` — main'e göre eklenen **2020** TR satırı (anahtar · EN · TR · ekran · not), değişen 0, hukuki (Şartlar/Gizlilik/feragat) **0**, feragat benzeri oyun içi 4, sığma bulgusu 1.
**Kanıt:** `tsc` 0 · `vitest run` **69 dosya · 714/714** · `info-tr-al --check` (70f0a1b0) 0 stale · ad taraması 0. İlk tam koşuda `btcfall/server-parity` 5 sn zaman aşımı (makine yükü), ikinci tam koşuda yeşil. Kareler `karne/web/w-tr2/` (başsız Chrome CDP, `?lang=tr`, giriş yok): 8 ekran × EN/TR 1280 + 3 × EN/TR 393 + `yanyana-{terminal,leaderboards,manipulation}-393.png` (M0 | EN | TR).
**Bulgu:** TR 1280'de üst nav "DAHA FAZLA ▾" iki satıra kırılıyor, sağdaki ⓘ kesiliyor (EN tek satır) → öneri `appbar:nav.more` "DİĞER ▾" (orkestra onayı; bu oturum yazmadı).
**Ölçülemedi:** giriş gerektiren yüzeylerin TR karesi (hesap yok, bilerek) · Safari/Firefox.
**Açık:** (1) `w-tr2` → `main` **ff** (main w-tr2'nin atası) — orkestra/Reader. (2) TR onayı (tablo) orkestra; nav.more kararı. (3) Önceki açıklar (B 83 + C 7 denetçi, TR kapısı kapalı) sürüyor.

## 2026-10-08 · Web ilk açılış feragati + Şartlar/Gizlilik (eksiltme açığı kapandı), dal `web-feragat` ← `main` e0d1d66, worktree `CryptoHighwayApp-web-feragat`, Vite 5203 (Opus 5.5 · High; orkestra dilimi, Reader 10-08 "durma artık ilerle") · **`main`e birleşmedi**

**Ölçülen (yazmadan önce):** web'de feragat yalnız ⓘ kaydıydı (`overlay.disclaimer` "Cihazda her şeyden önce oynar · profilinden yeniden açabilirsin") — bileşen, rota, `/app-disclaimer` çağrısı, Şartlar/Gizlilik bağlantısı **0**. iOS (sk 59799879) `DisclaimerModal` (Eşik, kök, uyanış, ana sekme) + `DisclaimerViewModel` politika sürümü + Start/Purchase/Ayarlar Terms·Privacy; RN (sk e67cead) `uyanis/yasal` (sunucu metni + bayt eşit yedek + `policy.seenVersion`) + Ayarlar "Privacy and Policies". Server (2676bc5e): `GET /app-disclaimer` (EN/TR, `locale` + `policyVersion` 6), `GET /terms`, `/privacy` (`?lang=tr`, HTML). → CH/SK'de var, web'de yok = **eksiltme açığı**.
**Kurulan (hukuki metne dokunulmadı; metin sunucunun):** `src/api/legal.ts` (ayrıştırıcı + `legalPageUrl`) · `src/store/legal.ts` (RN/iOS kuralı birebir: TR oyuncuya sunucu cevabı yalnız `locale:'tr'` ise; ilk açılış `hasSeenFirstLaunchDisclaimer` depodan eşzamanlı; damga yoksa sessiz benimse, büyürse yeniden göster; açıkken metin takas edilmez) · `src/content/legal/disclaimer.mirror.json` = Server `disclaimer.config.ts` derlenip değerlendirilerek (`scripts/yasal-ayna.mjs`, `--check`), RN aynasıyla bayt eşit · `components/legal/DisclaimerOverlay.tsx` (kökte, her şeyin üstünde; Escape/dış tık/sekme kaçışı yok, tek çıkış kabul; iOS ölçüleri) · `Landing` uyanış saati kabul edilene dek başlamaz · Profil "PRIVACY AND POLICIES / GİZLİLİK VE POLİTİKALAR": feragati yeniden aç + sunucunun `/terms`, `/privacy` sayfaları (dilde). TR etiketler iOS `Localizable.strings` ile aynı (Kullanım Koşulları · Gizlilik Politikası).
**Kanıt:** `tsc` 0 (uygulama + sk-core) · lint **0 hata · 258** (taban) · `vite build` OK + crowd-guard 0 · `vitest` **70 süit · 733/733** (taban 714; yeni `tests/legal.test.ts` 19; `theme-lint` bilinen sızıntının satır no'su 235→237) · canlı kayıt `tests/fixtures/sk-api/app-disclaimer-{en,tr}.json` (yerel API 2676bc5e) · kareler `karne/web/web-feragat/` (başsız Chrome, `kare-feragat.mjs` + `kare-feragat.json`): `feragat-{en,tr}-{desktop,393}` · `kabul-sonra-*` (uyanış kabulden sonra başlıyor) · `profil-yasal-*` · M0 aynı ekran `m0-feragat.png`. Dört görünümde: başlık dilde, 15 paragraf, OFFLINE cümlesi var, odak kabulde, taşma yok, katman altındaki tuş uyanışı başlatmıyor, `/terms`·`/privacy` 200 HTML (TR başlık "Kullanım Şartları — CryptoHighway"), profilden yeniden açılıyor, `policy.seenVersion` 5 → açılıyor → kabul → 6, konsol hatası 0.
**Deneyim kabulü:** animasyon — kart 0,96 → 1 yay (iOS spring 0,55) · ses — kabulde `chime` (iOS `.success`; web'de haptik yok), çıkış **ölçülemedi** · anatomi — M0'da kısa kart (3 paragraf, "Fake money", düz yeşil düğme); web iOS/RN gibi sunucunun TAM metnini kaydırılabilir gösterir ("Virtual money", Reader 09-25 metni), düğme iOS gradyanı · oynanış — uyanış kabul edilmeden başlamıyor.
**(B) W10 · KARAR 62 statik metin (web'in kendi metinleri):** ölçüm: `×` 100 isabet → sınıflandı. **Düzeltilen 22 yer:** `strike` `live.combo` EN/TR (`KOMBO {{n}}x`) + `arcade.ifWins` EN/TR · `arcade` `desk.ifWins` + `strip.streak` (`{{side}} x{{n}}` → `{{side}} {{n}}x`, "UP 3x") · `mergeFall` zincir 2 · `lfk` odak kombo 3 (`from 2x`) · `forge` Copy/Boost Scroll + `anvil.hot` · `growth` hediye adedi 2 (`{{qty}}x {{item}}`) · `account` cüzdan adet 6 (`{{n}}x Copy Scroll`) · `terminal` `dock.server.defaultSlot` `1.0x`; `dock.server.defaultLeverage` statik `1.0×` silindi → `fmtLeverage(leverageOf(standard, 0), dil)` (TR `1,0x`; TR katalogda o anahtar onay bekliyordu, EN'e düşüp `1.0x` gösterecekti) · ⓘ canlı satırlar `×${…}` 3 → `fmtMultiplier(…, 'en')` · Arcade "kazanırsa" sayısı `toFixed(2)` (TR'de `1.85`) → `fmtMultiplier(dil, 2 hane)` (TR `1,00x`) · sunucu paneli hız `{s}x` · sk-core sohbet örneği `combo 17x`. **Değişmeyen (KARAR 62 b):** aritmetik `a × b` (pil "leverage × 1 gold", "3 Ranked lanes × 625 KEYS", formüller). **Web'in değil:** `i18n/{en,tr}/info.json` ve `iz.json` Server kataloğundan üretiliyor (`scripts/info-tr-al.ts`) → `0.5× ile 1.5×`, `2.5× ATR`, `from ×3`, `the × multiplier` vb. Server RC2-S27/S29 ile gelir, sonra `npm run info:al`. EN `fx.json` `21,000,000 key` KARAR 62 değil (KARAR 52 sayı; TR onay hattı). **Nöbet:** `tests/karar62-statik.test.ts` (web'e ait her katalog/ekran: `×` sayı/yer tutucu bitişiği, önde `x`, `}} × ` adet, TR `1.0x`; Server'ın dosyaları hariç) — kendi kendini sınar (eski 8 biçim kırmızı, aritmetik yeşil) · mutasyon: TR `KOMBO ×{{n}}` ve EN `1.0×.` geri konunca kırmızı, geri alınca yeşil. **Kanıt:** `tsc` 0 · lint 0 hata · 258 · build OK + crowd-guard 0 · `vitest` **71 süit · 735/735** · kareler `w10-arcade-{en,tr}-393.png` + `kare-w10.json` (EN `1.00x if it wins` · `DOWN 4x` · `▲ 0.00x`; TR `1,00x` · `▲ 0,00x`; hata 0). **Ölçülemedi:** terminal dock varsayılan kaldıraç karesi — sunucu terminali (`VITE_SK_TERMINAL=server`) + oturum ister (web Firebase config Reader'da); yol tsc + `fmtLeverage` testleriyle sabit.
**Önceden var, bu dilim değiştirmedi:** (1) geliştirme sunucusu `/` → `/fun` yönlendirmesi `?lang=` sorgusunu düşürüyor (`vite.config.ts modeAddresses`; üretimdeki eşi Server `sk-web`) → `/?lang=tr` İngilizce açılır · (2) TR'de `landing:intro.prompt` bekleyen anahtar İngilizce + TR büyük harf → "PRESS ANY KEY TO WAKE İT" (TR onay hattı) · (3) Profil kazanma oranı `toFixed(0)}%` (TR `%45` olmalı; KARAR 52 i, ayrı dilim).

## 2026-10-07 · W-K6 kalanı — web'in çizdiği her sayı uygulama dilinde (KARAR 52 i, 62 · K6 notu §2.3 + §3.2), aynı dal `w-k6-girdi` (Opus 5.5 · High; orkestra dilimi) · Server S-K6 `sk-k6-sayi` c676f8ea · **`main`e birleşmedi**

**Biçimleyiciler (`@ch/sk-core/core/format.ts`):** `fmtNum · fmtInt · fmtPct · fmtPrice · fmtKeys · fmtAmount · fmtCompact` ve `rules/keyboard.ts fmtLeverage` dili **zorunlu**
alır (varsayılan yok). Kurallar Server `sayi.rules.ts`in birebir aynası: `fmtNumber` = sayiMetni · `fmtPct` = yuzdeMetni (TR `+%9,38`) · `fmtPrice` = fiyatSayisi ·
`fmtAxis`/`axisPriceFormatter` = eksenSayisi · `fmtLeverageText` = kaldiracMetni (`1,0x`) · `fmtMultiplier` = carpanMetni · `fmtDecimalString` = sayiDizesiMetni. U+2212 kalktı
(ASCII `-`); `toLocaleString` kalktı; `fmtCompact` TR'de sanal $ kısa birimleri (`12,3 B · 4,56 Mn · 1,2 Mr`, KARAR 52 emsali). `fmtDays`/`fmtOrdinal` İngilizce kurucu
olarak `'en'` (ekran `fmtDaysT` artık seçili dil).
**Çağrılar (~700, AST kod dönüştürücü):** dosyanın KARAR 52 diliminde `fmtUsd`'ye verdiği dil aynen (ⓘ canlı satırlar · yerel motor toast'ları `'en'`, ekranlar
`currentLang()`, ajan `ctx.lang`); bağlamsız ajan satırları (okuma, kendiliğinden söz, işlem tanımı) kurulduğu anın arayüz dilini okur (`i18next.language`); ajan koşul
toast'ları ve `fmtDaysT` seçili dil.
**Grafik ekseni (§3.2):** `src/components/charts/axis.ts applyAxis` — grafik başına tek biçimleyici, hane son kapanıştan sabit (K6-b), `$` yok (K6-a), `minMove = 10^-hane`,
zaman ekseni uygulama dilinin yerel ayarı; eksen + son değer + artı imleci + TP/SL/giriş/likidasyon çizgi etiketleri. `CandleChart` (manip · launch) ve terminal
`PriceChart` (daha önce hiç `priceFormat` yoktu) kullanır; dil değişince eksen yeniden çizilmeden biçimlenir.
**Nöbetin bulduğu, düzeltilen:** el yazısı çarpan 5 yerde → `fmtMultiplier`/`fmtLeverageText` (KARAR 62 b, c): Arcade ödeme katı `▲ ×1.85` → `▲ 1.85x` · onboarding Arcade ·
LFA refleks kombo `×5 · 1.5x` → `5x · 1.5x` · odak kombo · iki ⓘ canlı satır. U+2212: `Wallet.tsx` işareti + EN `fx.json` 3 satır. Kare bulgusu: açık pozisyonun TP/SL
alanları TR'de `83747.7` (noktalı) doluyordu → `toInputText` (dilin ondalığı, gruplamasız, ayrıştırıcıyla gidip gelir); teminat yüzde tuşları ve oy kilidi tuşu da.
**Ayna:** `tests/fixtures/sayi-vektorleri.json` = Server c676f8ea dosyası bayt bayt (v2: sayı 10 · fiyat 5 · yüzde 5 · dize 5 · kaldıraç 6 · çarpan 4 · eksen 5).
**10-07 ek:** ayna Server `sk-k6-sayi` **564b6a50 (v3)** bayt eşit: +`1.005 → 1.00` (sayı) · +`0.000012345 → 0.00001234` (fiyat) — rakam kesin ikili değerden (`toFixed`), Intl yalnız ayraç; web biçimleyicisi zaten öyle (değişiklik yok). Mutasyon +N16 "Intl gibi yuvarlama" kırmızı → sayı **16/16** · vitest 69 süit · 714/714.
**Kanıt (HEAD bu satır):** `tsc` 0 (uygulama + sk-core) · lint **0 hata · 258** (taban 259; bir uyarı azaldı) · `vite build` OK + crowd-guard **0** · `vitest` **68 süit · 698/698**
(taban 683; yeni `tests/w-k6-sayi.test.ts` 14 + `w-k6-girdi` +1; güncellenen sabitler: sk-core `core.test` en-US → dilli, `price-feed`/`web5-sunucu` kaynak deseni, `theme-lint`
iki bilinen sızıntının satır no'su — import satırı kaydırdı) · **mutasyon** sayı **15/15** + girdi **11/11** kırmızı, kontroller yeşil (`karne/web/w-k6-girdi/mutasyon{-sayi,}.py`) ·
kareler `karne/web/w-k6-girdi/terminal-{en,tr}-{desktop,393}.png` + `kare-sayi.json` (başsız Chrome; sunucu paneli sahnesi + TP/SL dilde YAZILARAK): TR kotasyon `$83.422,57` ·
eksen `83.600,00` · SL çizgi etiketi `83.080,40` · pozisyon `-$1,63 · -%0,65` · klavye `5,0x` · bilet `5,0x` · TP/SL alanı `83747,7`; EN `83,600.00` · `-0.65%` · `5.0x`;
konsol hatası 0 · taşma 0 · M0 aynı ekran `m0-terminal.png` · ad taraması 0.
**Deneyim kabulü:** animasyon/efekt — değişmedi (yalnız metin biçimi; grafik yeniden çizilmeden biçimlenir) · ses/haptik — kod yolu değişmedi, çıkış **ölçülemedi** · anatomi —
M0 ile aynı yerleşim (piyasalar · kotasyon kartı · sağ eksen); **fark (önceden var):** M0 üst çubuğunda bakiye (`$10,038 · gold · H2O`) var, web üst çubuğunda bu durumda
bakiye yok → "üst çubuk bakiyesi" karesi web'de çekilemedi · oynanış — girdi ve gösterim aynı dilde, TR'de yazılan TP/SL doğru fiyata konuyor.
**Ölçülemedi:** oturumlu sunucu bileti/pozisyonu (W3 yok) · 1440 TR üst çubukta MORE iki satıra kırılıyor (deneme klavyesi + gün + kulpla; taban da aynı, bu dilim değiştirmedi;
`canli-dil` dalında dolgu düzeltmesi var).
**Açık (orkestraya):** KARAR 62 statik metinleri (W10: katalogda `3 × Copy Scroll`, `×` glifleri, EN `fx.json` `21,000,000 key`) ayrı dilim · ⓘ aynasındaki U+2212 (6) Server'ın ·
TR i18n'de eksik etiketler (`costs paid`, `borrow so far`, `mark`, `Update orders`) TR onay hattının.

## 2026-10-07 · W-K6 ilk commit — web emir girdisinde TR virgül hatası (tutar 100×), dal `w-k6-girdi` ← `main` 1d340c0, worktree `CryptoHighwayApp-w-k6-girdi`, Vite 5202 (Opus 5.5 · High; orkestra dilimi) · **`main`e birleşmedi** · plan `K6-TR-BICIM-MIMARI-NOTU-2026-10-07.md` §4.1 W-K6 (yalnız "girdi virgül hatası"; W-K6'nın kalanı S-K6'yı bekler)

**Dayanak:** Reader 10-07 "ilerle bütün bekleyen çipleri paralel çakışmadan işlendir".
**Ölçülen (düzeltmeden önce, tarayıcı, `karne/web/w-k6-girdi/girdi-once.json`):** terminal TEMİNAT alanı `/[^0-9.]/` ile virgülü siliyordu. 5,0x deneme
klavyesinde: TR `2,99` → alan `299` → büyüklük **$1.495,00** (doğrusu $14,95, 100×) · TR `1.234,5` → `1.2345` → $6,17 (1000× küçük) · EN `2,99` → 299. Aynı
filtre: `PositionPanel.tsx:132,314` (açık pozisyonun TP/SL/izleyen stop alanları) ve **`Vote.tsx:233`** (KEYS kilit miktarı, orkestranın listesinde yoktu; aynı
tür, düzeltildi). `Coins.tsx` virgülü zaten tutuyor ve belirsiz girdide tutar uydurmuyor (`coinToE8` → malformed); dokunulmadı.
**Düzeltme:** `@ch/sk-core/core/format.ts` `parseDecimalInput(text, lang)` (tek ayrıştırıcı) + `decimalInputChars` (alan rakam ve iki ayracı tutar). Kural
(testte vektörle yazılı): iki ayraç birlikteyse **sonuncu ondalık**, öteki binlik · tek ayraç birden çoksa yalnız binlik, gruplar 3 hane (değilse null) · tek
ayraç bir kez: dilin kendi ondalığı ondalık; öteki dilin ayracı da ondalık (`2.99` TR = 2,99), **yalnız** sıfır olmayan 1–3 hane + tam 3 hane ise o dilin binliği
(`1.234` TR = 1234 · `1,234` EN = 1234; `0.234` her dilde 0,234) · boşluk/NBSP yok sayılır, sondaki tek ayraç yazılmakta olan sayı (`2,` = 2), işaret/harf/çift
ayraç → null (bilet kapalı kalır, tutar tahmin edilmez). Çağrı yerleri: OrderPanel teminat (yerel + sunucu bileti) ve `optionalNumber` (TP · SL · izleyen stop;
PositionPanel de onu kullanır), PositionPanel iki alan, Vote kilit. Dil = uygulamanın seçili dili (`currentLang()`, KARAR 52 b).
**Kanıt (HEAD bu satır):** `tsc` 0 (uygulama + sk-core) · lint **0 hata · 259** (= taban) · `vite build` OK + crowd-guard **0** · `vitest` **67 süit · 683/683**
(taban 650; +33 `tests/w-k6-girdi.test.ts`: 29 vektör × EN/TR, alan filtresi, rapor vakası, `optionalNumber` TR/EN, kaynak bekçisi: `[^0-9.]/g` 0 ve dört yer
ayrıştırıcıdan okur) · **mutasyon 11/11 kırmızı + kontrol yeşil** (`karne/web/w-k6-girdi/mutasyon.py`) · tarayıcı (başsız Chrome CDP, sunucu paneli "Trading
floor" sahnesiyle tarayıcı içi cüzdan + deneme klavyesi; `girdi.json`): EN `2.99`/`2,99` → $14.95 · EN `1,234.5` → $6,172.50 · TR `2,99`/`2.99` → **$14,95** ·
TR `1.234,5` → **$6.172,50**; kareler `margin-*.png` (düzeltme sonrası) · ad taraması 0.
**Deneyim kabulü:** animasyon/efekt — değişmedi (yalnız `onChange` okuma mantığı) · ses/haptik — kod yolu değişmedi, çıkış **ölçülemedi** (başsız) · anatomi — alan
M0 ile aynı yapı (`M0/m0/sk.js` MARGIN · `inputmode=decimal` · 250 · USD; işaretleme karşılaştırması), **yan yana kare çekilmedi** (kota) · oynanış — girdi akışı:
virgül artık alanda kalır ve bilet doğru büyüklüğü gösterir; okunamayan girdi bileti kapalı tutar (eski davranış: yanlış tutarla açık).
**Ölçülemedi:** ağ isteğindeki tutar — oturumsuz web'de pozisyon tarayıcının kendi motorunda açılır, sunucu emri oturum ister (W3 yok); ölçülen tutar biletin
büyüklük satırı (pozisyonun açılacağı sayı). Pozisyon açma tuşu başsız koşuda tetiklenmedi.
**Ortam notu:** `CryptoHighwayApp-web7` worktree'si (ve `node_modules`'ü) bu dilim sırasında başka bir yerden kaldırıldı; `node_modules` bağı `CryptoHighwayApp-tr2`'ye
(aynı kilit dosyası) çevrildi. `CryptoHighwayApp-canli-dil`'in bağı da web7'yi gösteriyordu (o dal bitmişti).
**Açık:** W-K6'nın kalanı (§2.3 + §3.2 biçimleyiciler) S-K6'yı bekler · `main`e birleşme Reader/orkestra.
## 2026-10-07 · WEB CANLI DİL SÜPÜRMESİ — web'in çizebildiği her metinde simulated/simülasyon/simüle/demo/sim/stale/bayat 0, istisnasız · yeni nöbet `tests/canli-dil.test.ts`, dal `canli-dil` ← `origin/main` 1d340c0, worktree `CryptoHighwayApp-canli-dil`, Vite 5205 (Opus 5.5 · High; orkestra dilimi) · **`main`e birleşmedi** · Server ikizi `sk-canli-dil` fd29bfd7 (`sk`de değil)

**10-07 ek 2 (orkestra, tur 7) — ayna Server `sk-canli-dil` 70f0a1b0:** yalnız ⓘ `ch.item.price.how.2` EN+TR değişti ("old price, marked as old" / "eski fiyat"
→ **LAST TRADE / SON İŞLEM** işareti; yukarıdaki "Açık (3)" kapandı). Sabitler 70f0a1b0'a (`canli-dil` SERVER_SHA, `web6-tr` SHA, mutasyon C15); ayna `--check` temiz.

**10-07 ek (orkestra, son tur) — ayna Server `sk-canli-dil` 661cc221 (fd29bfd7 + KARAR 64/65; `KARAR-NOTU-ROL-3-2026-10-07.md` §5, DERSLER 64–65):** ayna yalnız
6 TR ⓘ satırı değiştirdi (`ch.activity.dailyop` başlık "Günlük Görev" → **Günlük Operasyon**, gövde görev → operasyon; `ch.activity.streak.how.0/2` "Günlük Görev ödülü"
→ Günlük Operasyon). Web'in kendi metninde (katalog EN+TR + kaynak dizeleri) KARAR 64/65 ihlali **0** (ölçüldü: Daily Challenge · Daily Ops · Günlük Görev · Günlük
Meydan · Streak rolünde "seri" yok; "başarı serisi" = forge "run of successes", ayrı rol, kalır) → kod değişmedi. Nöbete iki madde: **KARAR 64** (TR seri kesesi/
kalkanı/tahtası/tablosu, en uzun seri, serin birden… 0; EN streak purse/shield/board/longest → TR Streak) · **KARAR 65** (EN Daily Challenge / Daily Ops 0; TR
Günlük Görev tekil ve Günlük Meydan 0, GÜNLÜK GÖREVLER kalır; EN Daily Op(eration) → TR Günlük Op(erasyon); ⓘ başlığı Günlük Operasyon). Sabitler 661cc221'e
(`canli-dil` SERVER_SHA, `web6-tr` SHA, mutasyon C15). **Kanıt:** tsc 0 · lint 0 hata · 259 · vitest **67 süit · 666/666** · nöbet 16/16 · **mutasyon 20/20 kırmızı
+ kontrol yeşil** (+C17 TR Günlük Görev · C18 EN Daily Challenge · C19 TR seri kesesi · C20 TR en uzun seri) · ayna `--check` temiz · ad taraması 0. Kare çekilmedi:
değişen yalnız TR ⓘ metni, düzen değişmedi. **Bağımlılık aynı:** `main`e Server `sk-canli-dil` `sk`ye girdikten sonra.

**Dayanak:** Reader 2026-10-06 aynen: "bu konuyu konuşmuştuk Live Data - Virtual $ yazacaktı, bayat fiyat ne dostum simülasyondan daha iğrenç bir kelime · canlı ve
gerçek dünyada olduklarını hissetmeleri gerekiyor · zaten gerçekte de bayat değiliz ki canlı ve virtual'ız." · Reader 10-07 "ilerle … paralel çakışmadan" · plan §0.3 "Canlı dil".

**(1) ⓘ aynası Server fd29bfd7'ye taşındı** (`SK_SERVER_REF=fd29bfd7 node scripts/info-tr-al.ts`; = `sk` 935f55a2 + `sk-canli-dil`). Ⓘ metni web'de elle
düzeltilmez, Server'dan gelir; canlı dil orada yapılmıştı. Sonuç: "Live Data · Virtual $" / "Canlı veri · Sanal $", TR Daily Streak (KARAR 60), 252 → 267 sayfa
(15 el yazısı Train ⓘ), +233 onaylı TR satır, BTC Fall TR geldi, KARAR 52'nin 4 en-US TR satırı kapandı (`SERVER_OWNED_TR` boş). Test sabitleri aynayı izledi
(sayfa sayısı, el yazısı gruplar, SHA, BTC Fall TR, landing başlığı; "Breakout: real or fake?" K6'da `term` = piyasa terimi). **Bağımlılık:** bu dal `main`e,
Server `sk-canli-dil` `sk`ye girdikten sonra (ya da birlikte) gider; o gün ayna `origin/sk`den yeniden koşulur, çıktı aynı olmalı.

**(2) Web'in kendi metni (yalnız söz; davranış, öğe, akış aynı):**

| Yer | Eski → Yeni |
|---|---|
| üst çubuk çipi `appbar:badge.virtual` (yanında LIVE rozeti yok) | VIRTUAL $ → **● LIVE DATA · VIRTUAL $** · TR VIRTUAL $ → **● CANLI VERİ · SANAL $** (TR = iOS `pro.sim.watermark`, onaylı kaynak; nokta çizilen şekil, metin değil) |
| landing şeridi | ● Live prices · Virtual $ · … → **● Live Data · Virtual $** · … · TR ● Canlı fiyat · VIRTUAL $ · … → **● Canlı veri · Sanal $** · … (Server `info-tr/landing.icerik.tr.json:7`); "no real money · no blockchain" kalır |
| `index.html` meta | "… Prototype, no real money." (KARAR 24 ihlali) → "… Live Data · Virtual $ — no real money." |
| Manipülasyon | rozet SIM → **IN-GAME** · toast "simulated book / market" → "in-game book / market" · altı kopya "Sim KEYS…" → "In-game KEYS…" (ticker sKEYS kalır) · ⓘ canlı satır "Sim price" → "In-game price" · kalabalık sohbeti "sim market" → "in-game market" |
| üretilmiş event'ler (SIM_CROWD arkasında) | "Demo … / with a simulated result" → "Generated … ; the game draws its result" |
| Şeffaflık (SIM_CROWD arkasında) | DEMO DATA / demo accounts → **GENERATED DATA** / generated accounts (dürüst etiket kalır, kelime değişir) |
| sunucu paneli | "Reset demo" → "Reset session" · "sim worker" → "engine worker" · sahne notu "the demo wallet" → "the in-game wallet" |
| TR `strike:arcade.streakStarted` | "Günlük Seri başladı" → **"Daily Streak başladı"** (KARAR 60; nöbet ilk koşuda buldu) |
| üst çubuk menüsü (görsel) | çip ~90 px uzadı, 1280'de MORE iki satıra kırıldı (EN+TR, ölçüldü; taban kırılmıyordu) → menü tuşları 2xl altında 6 px dolgu, 2xl'de 8 px: tek satır |

K6 (`tests/urun-yuzeyi.test.ts`) istisna listeleri daraldı: `generated`/`simOnly` girdilerinin hepsi gitti (`LIVE_SOURCE_KEEP` boş); kalanlar yalnız
threat ("fake accounts"), negation ("no fake discounts"), term ("real or fake?").

**(3) Yeni nöbet `tests/canli-dil.test.ts` (14), istisna listesi YOK:** katalog EN+TR (ayna dahil, tablo uygulanmış) · ⓘ çizildiği gibi · `src` + `@ch/sk-core`
her dize TypeScript AST ile (sunucu paneli ve SIM_CROWD arkası dahil; grep değil — `chat.ts` regex'teki kontrol karakteri yüzünden grep'e ikili görünüyor ve "sim
market"i saklıyordu) · sayfa başı (title, meta). Desen Server'ınkine `sim`/`SIM` ve harf sınırı eklenmiş hâli (TR "İsim" ≠ sim; JS /i "İ"yi katlamaz → SİMÜLE
ayrıca). "never a … price / asla …" inkâr cümlesi 0. Rol kuralı: çip tek biçim (4 izinli yazım), slogan parçası geçen dize kanonik sloganı taşır, EN IN-GAME →
TR OYUN İÇİ, KARAR 60 Daily Streak, KARAR 49 DERSLER/PATİKALAR; Server fd29bfd7 feragat başlığı + priceTag web şeridinin çipiyle aynı, ayna o commit.
**Bilerek kalan (bu kelimeler değil):** "replayed from your inputs / replays every merge" = sunucu doğrulaması (Server de bıraktı) · "Breakout: real or fake?" ·
ⓘ `ch.item.price.how.2` "old price, marked as old" / TR "eski fiyat" = eşya pazarının son işlem fiyatı (canlı fiyat akışı değil), Server metni — Server'a not.
**Web'de feragat/hukuki metin yok** (ölçüldü: `/app-disclaimer` okuyan kod 0, Terms/Privacy ekranı 0) → Server c0b28586/fd29bfd7 ile birebirlik uygulanacak yer yok;
iOS'taki ilk açılış feragatinin web'de olmaması eksiltme açığı olabilir → orkestraya.

**Karar (KARAR 16 — Strategic Marketing; Reader'a sorulmadı):** kök SM = `(Masters kökü) strategic-marketing/Live-Captions&Screens/Strategic Marketing/`
1. `SM/Live Call Recordings /Student Q&A/COPY DOMINATION CALLS/Replay COPY DOMINATION CALL # 11 - Home Page Design/02-ALTYAZI.md` [2850–2880 sn] — ne olduğunu
   söylemeyen ad okuru şaşırtır → çip ne olduğunu söyler: LIVE DATA · VIRTUAL $; SIM_CROWD'ın ürettiği içerik "generated" der (dürüst ad), "demo" demez.
2. `SM/5 - Advanced Persuasion/Writing for Influence/Create "Effects" In the Mind Of Your Reader/LIVE BEGINNER CALLS #7 - HOW THEY THINK ABOUT THEIR PROBLEMS/02-ALTYAZI-ASR-SES.vtt`
   [00:44:09–00:44:20] — okurun dili → oyuncunun her yerde gördüğü söz tek: "Live Data · Virtual $" / "Canlı veri · Sanal $", in-game / OYUN İÇİ.
3. `SM/5 - Advanced Persuasion/Writing for Influence/The Winner's Writing Process/Get clarity FIRST/02-ALTYAZI.md` satır 14–16 — net değilse sonuç vermez → inkâr
   cümlesi yok, "simulated" yerine ne olduğu (in-game) yazılır.
Derslerin sessiz kaldığı yer: "engine worker" ve "Reset session" araç sözü (oyuncuya gitmez); seçim kod adına (`src/sim` işçisi) değil işine dayanıyor.

**Kanıt (HEAD bu satır):** `tsc` 0 (uygulama + sk-core) · lint **0 hata · 259** (= taban; çipin noktası literal değil şekil, ilk hâli +1 uyarıydı) · `vite build` OK +
crowd-guard **0** (38 JS) · `vitest` **67 süit · 664/664** (taban 66 · 650; +14 `tests/canli-dil.test.ts`; silinen test 0) · **mutasyon 16/16 kırmızı + kontrol yeşil**
(`karne/web/canli-dil/mutasyon.py`: toast, SIM rozeti, SIM_CROWD arkası, sunucu paneli, TR bayat, TR SİMÜLE, EN STALE, inkâr cümlesi, meta prototype, çip karışık
yazım ×2, çip VIRTUAL $'a dönüş, Günlük Seri, slogan parçası, ayna SHA'sı, noktanın metin olması) · kareler `karne/web/canli-dil/` **32** (landing · terminal ·
manipulation · events × EN/TR × 393/768/1280/1440, başsız Chrome CDP): konsol 0 · taşma 0 · başlık kesilmesi 0 · menü kırılması 0 · oturumsuz oyuncu isteği 0 ·
çizilen sayfa metninde yasak kelime 0 · TR büyük harf "CANLI VERİ · SANAL $ · GERÇEK PARA YOK · ZİNCİR YOK" (İ doğru, `html lang=tr`) · ad taraması 0.
**Deneyim kabulü:** animasyon/efekt — değişmedi (landing vuruşları, kod dokunulmadı; kare 7. sn'de yazı tamam) · ses — kod yolu değişmedi (toast `play()` aynı),
çıkış **ölçülemedi** (başsız tarayıcı) · anatomi + M0 — çip M0'ın "LIVE DATA · VIRTUAL $"ı ile aynı söz, yer aynı; 1280 menü kırılması bulundu ve düzeltildi ·
oynanış — kural/akış değişmedi; manipülasyon piyasası üründe boş durumda (araçlar SIM_CROWD arkasında), yeni sözler yalnız orada çizilir.
**Ölçülemedi:** oturumlu üst çubuk (gold/H2O/streak istatistikleriyle 1280 sağ taraf; taban da `overflow-x-auto` ile kayıyordu) · SIM_CROWD açıkken manipülasyon
ve Şeffaflık kareleri · yerleşik tarayıcı paneli gizliydi → kareler başsız Chrome'dan.
**Açık:** (1) `main`e ff orkestranın — Server `sk-canli-dil` → `sk` sonrası (yukarıda). (2) Web'de feragat/Terms/Privacy yüzeyi yok (eksiltme sorusu). (3) Server
ⓘ `ch.item.price.how.2` "old price" sözü (Server dilimi). (4) TR şerit + çip TR'si iOS onaylı kaynağa dayanıyor; şeridin geri kalanı main'deki TR'dir (`tr-onay`
şerit için "no approved source" diyor — web TR onay hattının işi).

## 2026-10-03 · Web-7 — KARAR 52 sanal $ biçimi (web W1) + CH pazar yeri eksiltme ölçümü, dal `w-web7` ← `origin/w-web6` 4e21ffb, worktree `CryptoHighwayApp-web7` (Opus 5.5 · High; orkestra dilimi) · kural `SANAL-DOLAR-ISTEMCI-KURALI.md` · vektörler Server `sk-sanal-dolar` 07a913da (`sk`de değil)

**(1)** override TR + `fmtDays` TR işleri `w-web6` 4e21ffb'de yapılmıştı (mesajlar çapraz geçti); bu dal onu içerir.
**(2) KARAR 52.** `@ch/sk-core` `fmtUsd(usd, lang)` · `fmtSignedUsd(usd, lang)` · YENİ `fmtUsdShort(usd, lang)` — `lang` zorunlu, varsayılan yok; `$` önde, 2 hane, ASCII `-`
(paradan U+2212 kalktı), -0 → `$0.00`, sonlu değil → `—`; kısa biçim −∞'a aşağı (negatif kademe atlar, 999.9'a kırpılmaz), TR `B Mn Mr Tn` U+00A0 ile. Ölçü sunucunun
kullandığı `Intl` — **19 vektör × 2 dil birebir** (kopya `tests/fixtures/sanal-dolar-vektorleri.json`, Server 07a913da dosyasıyla bayt bayt karşılaştırılır).
Çağrı yerleri (≈230): ekranlar seçili dil (`currentLang()`), yalnız İngilizce kurucular (ⓘ canlı satırlar · yerel motor toast'ları · üretilmiş kalabalık sohbeti) `'en'`,
ajan bağlamı `lang` taşır. Elle "$" + kısa/tam sayı yazan yerler biçimleyiciye geçti: perps akışı, launch piyasa değeri + toast, tasfiye satırları, Kasa tutarları
(`p1xToUsd(p1x, lang)`), Arcade/ArcadeStage bahis tuşları, Launch alım tuşları, Manipulation teminat/defter/şerit boyutları; katalogda "${{…}}" taşıyan 6 sanal $
anahtarı `$`sız (hepsi TR-pending). Piyasa fiyatı, gold, KEYS, adet ve U+2212 kullanan `fmtNum/fmtInt/fmtPct` bu dilimde DEĞİL (KARAR 52 (i)).
**Katalog bekçisi** (Server `tr-para-bicimi` desenleri aynen): TR'de en-US biçim yok, EN'de TR biçim yok. **4 TR ⓘ satırı** (`arcade.round.how.3` · `terminal.costs.how.1` ·
`wallet.connect.connects.here` · `wallet.starter.connects.here`) Server aynasından en-US biçim taşıyor — Server 07a913da'da zaten düzelmiş (test ölçer); ayna o commit'i
geçince kapanır, liste yalnız daralır.
**(3) Eksiltme ölçümü — CH pazar yeri (kod yok):**

| Yüzey | Sunucu ucu | iOS (`origin/sk` 8b18c89e) | RN (`origin/sk` 92082f3) | Web |
|---|---|---|---|---|
| Coin/eşya LIMIT + MARKET emri, emirlerim, işlemlerim | `/marketplace/deployments` · `/market/quote|buy|sell` · `/trades/me` · `/pairs` · `/snapshot` | `MarketPlaceService` + `MarketPlaceViewModel`/`MyOrdersViewModel`/`TradeViewModel` → Terminal (`TerminalActionPanel`, `SelectPairSheet`, `TerminalCashCard`), `CryptoHighwayHome` | `marketplace.service` → `LimitOrderScreen`, `TerminalProScreen` (+`TradePairDetailScreen`), `LastTransactionScreen` | **YOK** (yalnız `/pairs` + `/snapshot` okuması, Web-6 COINS) |
| Kasa (canlı fiyat masası) | `/marketplace/coins/vault/*` | `SK/Coin/*` | **YOK** (yalnız sözleşme listesinde) | VAR (Web-6) |
| Oyuncu ilanları (liste · satın al · teklif · market-buy) | `/store/items…` | `StoreItemsService` + `StoreItemsViewModel` (Silkroad `MerchantItems`, `ProfileItem`) | `storeItem.service` → Terminal › Merchant içeriği, profil | **YOK** |
| Resmi raf (Caravan) + mağaza teklifleri | `/caravan/official/purchase` · `/caravan/items/current` · `/store-offers/*` | `SKCaravanOfficial`, `CaravanSection` | `CaravanContent`, `PaketRafi` | **YOK** |
| Takas (v3 exchange) | `/v3/exchange/list|buy` | `ExchangeService` tanımlı, **hiçbir ekrandan çağrılmıyor** | yok | YOK |

Sonuç: web'de CH pazar yerinin dört yüzeyi (emir, ilan, resmi raf, emirlerim/işlemlerim) yok → eksiltme açığı; takas iOS'ta da ölü kod.

**Kanıt (HEAD bu satır):** `tsc` 0 (uygulama + sk-core) · lint **0 hata · 259** (= taban) · `vite build` OK + crowd-guard **0** · `vitest` **66 süit · 650/650** (taban 4e21ffb 65 · 638;
+12 `tests/web7-sanal-dolar.test.ts`; güncellenen: sk-core `core.test` U+2212 → ASCII, `web3-sunucu3` kaynak deseni, `web6-sunucu` p1xToUsd dilli, `theme-lint` iki bilinen
sızıntının satır no'su (import satırı kaydırdı, sızıntı aynı); silinen test 0) · **mutasyon 10/10 kırmızı + kontrol yeşil** (`karne/web/web7/mutasyon.py`; S4 "küçük tutar
yuvarlanır" ve S8 "JSX elle $" ilk turda yeşildi → bekçi sıkılaştı; S8'in genişlemesi 6 gerçek elle-$ yeri daha buldu, düzeltildi) · ad taraması 0.
**Ölçülemedi:** TR seçiliyken ekran karesi (TR listelenmiyor, `?lang=tr` ile açılabilir; bu dilimde kare çekilmedi) · Safari/Firefox `roundingMode: 'floor'` desteği (Chrome
ve Node 24 ölçüldü).
**Açık:** (1) CH pazar yeri web'de (tablo) — eksiltme dilimi. (2) RN'de Kasa yok. (3) ⓘ aynası 07a913da'yı geçince 4 TR satırı kapanır. (4) KARAR 52 (i): fiyat/gold/KEYS/adet
ikinci dilim. (5) `main`e ff orkestranın.

## 2026-10-02 · Web-6 — COINS + CANLI FİYAT MASASI web'de (eksiltme açığı kapandı) · Arena/MF kurul kademesi · royale koltuk klavyesi, dal `w-web6` ← `origin/w-web5` 3cb0bcb, worktree `CryptoHighwayApp-web6`, Vite 5202 (Opus 5.5 · High; orkestra dilimi) · sözleşme Server `sk` f7b4404f + `sk-coin` 59612be0 + `sk-lfk-uclar` a035e22f (son ikisi opsiyonel)

**(2) Eksiltme: COINS / Kasa.** iOS Item Terminal › COINS (`IOS/CryptoHighway/SK/Coin/*`, salt okundu) web'de yoktu. Yeni `/coins` (MORE › COINS):
`src/api/coins.ts` (`/marketplace/pairs` coin ağları sunucu sırasıyla · `/snapshot/:id` defter · `/coins/vault/trade` · `/history` · eldeki adet
`/users/:uid/items?query=item.coinSymbol!=null` → `quantityE8`/`availableQuantityE8`), `src/store/sunucu/coins.ts` (oturumsuz istek yok · 404 → "masa kapalı"
· cevap yok OFFLINE · takas tek istek, cevap kaybolursa **aynı clientKey** ile bir kez daha), `src/screens/Coins.tsx`: coin kartı (canlı fiyat + akışın
kendi OFFLINE'ı, coin başına eşik · defter: en iyi alış/satış + açık emir sayısı ya da "No offers yet" · eldeki adet yalnız sunucu sayıyorsa) · MASA:
BUY/SELL · adet (adım + tam kat + $5 asgari) · canlı fiyat · DEĞER / ÜCRET %0,1 / ÖDERSİN-ALIRSIN · REVIEW → ONAY → tek POST → makbuz + defter. Tahmin
sunucunun `kasaTutari`sının **tam sayı (BigInt) ikizi**; sunucunun kendi vektörüyle birebir (0,5 SOL @ $119,63 → BUY 5982/5988/6 · SELL 5981/5975/6).
Canlı fiyat yoksa tahmin ve tuş yok (yedek fiyat yok). clientKey adet/yön değişince yenilenir (aynı anahtar başka sayılarla 409 CLIENT_KEY_REUSED).
`quantityE8` sk-coin `sk`de olmadığı için 3000'de coin satırı gelmez → adet **çizilmez** (sıfır yazılmaz). Coin adları terminalin `@ch/sk-core` markets
tablosundan (KARAR 22 marka bekçisi kendi listemi yakaladı → tek kaynağa döndü; PAXG adsız, sembolle). EN metinler iOS `SKCoin.strings` EN'iyle aynı
anlam; `coins` namespace TR yok → 56 anahtar pending.
**(1)** `M4BoardRow.tier/plus` Arena ve Merge Fall kurul kartlarında (sen + MF lideri); royale `seats[].keyboard` / `you.keyboard` (`{tier|null, plus|null,
leverage, batteryGold}`, yarım çift malformed, alan yoksa null) koltuk listesinde "· Paragon +3 · 2.3×" / "· default slot · 1.0×".
**(3) Server iş satırı (kod yazılmadı):** `GET /market/prices` (`market.service.ts getPrices`) yalnız `SYMBOL_TO_COINGECKO` = BTC/ETH/SOL/PAXG okur →
**JUP hiç taşınmaz**; oturumsuz web'de (poll yolu) JUP kalıcı OFFLINE, Kasa'da JUP tahmini ve tuşu açılmaz. Öneri: `getPrices` Binance `proxy:price:*`
anahtarından (JUP dahil, `binance.service` zaten yazıyor) okusun ya da JUP eşlemesi eklensin.

**10-03 ek (orkestra, web TR diliminin iki kod engeli — `CryptoHighwayApp-tr/DURUM.md` "Açık" 2–3):**
(a) `scripts/info-tr-al.ts`: `web-overrides.json` sayfasına `tr` alanı (`durum: "onayli" | "taslak"` + alanlar). **Yalnız `onayli`** TR `tr/info.json`a yazılır ve
pending'den düşer (KARAR 23: yazan onaylamaz); `taslak` pending kalır, kendi sebebiyle ("web override TR draft (awaiting review)"); İngilizce override'ı olmayan alan,
satır sayısı farkı ya da bilinmeyen durum → betik hiçbir şey yazmaz (çıkış 1). Override TR'si yokken çıktı bayt bayt aynı (`--check` temiz).
(b) Ekrandaki gün sayısı: `@ch/sk-core` `fmtDays` İngilizce kalır (dilsiz kurucular); ekranlar (Council · Legend · Streak) `src/i18n/days.ts` `fmtDaysT` →
`common:days_one/_other` ("{{n}} day(s)"). TR değeri kodda YOK — onay hattından gelir (`common` +2 pending; taslak "{{n}} gün" TR diliminin işi).
Kanıt: yeni `tests/web6-tr.test.ts` **7/7** (betik geçici kökte gerçekten koşturulur: onaylı → TR yazılır, taslak → pending + sebep, uyumsuz → çıkış 1,
repo `--check` temiz; EN "1 day / 5 days / 1,234 days", TR onaylıysa katalogdan, değilse EN'e düşer) · mutasyon `karne/web/web6/mutasyon-tr.py` **6/6 kırmızı +
kontrol yeşil** · `tests/theme-lint.test.ts` bilinen sızıntı satırı 120 → 121 (Legend'e bir import satırı; aynı sızıntı) · tam süit **65 süit · 638/638** ·
`tr-pending.json` betiğin kendi sırasına normalize edildi (içerik aynı) · `tr-pending` 2469 → 2471.

**Kanıt (HEAD bu satır):** `tsc` 0 · lint **0 hata · 259** (= taban) · `vite build` OK + crowd-guard **0** (37 JS) · `vitest` **64 süit · 631/631**
(taban 3cb0bcb: 63 · 616; +15 yeni `tests/web6-sunucu.test.ts`; silinen test 0) · **mutasyon 12/12 kırmızı + kontrol yeşil** (`karne/web/web6/mutasyon.py`;
H1 "alansız coin satırı sıfır okunur" ve B1 "MF kademe çizilmez" ilk turda yeşildi → bekçi sıkılaştı → kırmızı) · kareler `karne/web/web6/` 16 (coins ·
arena · merge-fall · lfk × EN/TR × 393/masaüstü): konsol 0 · taşma 0 · **oturumsuz oyuncu isteği 0** (`/marketplace` dahil) · ad taraması 0 · `tr-pending`
2410 → 2469 (+56 coins, +1 appbar, +2 m4).

**Ölçülemedi:** oturumlu her şey (W3 yok): dolu COINS listesi, defter, masa takası + makbuz, Kasa defteri, eldeki adet, dolu kurul kademesi, koltuk
klavyesi; `SK_COIN_KASA_ENABLED` 3000'de ölçülmedi.

**Açık:** (1) JUP fiyatı Server'da (yukarıda). (2) Coin LIMIT emri (pazar defterine emir, bant 400 COIN_PRICE_OUT_OF_BAND) web'de yok — iOS COINS'te de
yalnız Kasa var; CH pazar yeri ekranı web'de ayrı iş. (3) `offlineCoins` (`/pnl/stats`) web'de okunmuyor (web'de PnL/net değer ekranı yok). (4) `main`e
ff orkestranın.

## 2026-10-02 · Web-5 — odak pozisyonu sunucudan · LSA başlatma klavyesi · LFK kurul kademesi · coin başına OFFLINE, dal `w-web5` ← `origin/w-web4` 7a68743, worktree `CryptoHighwayApp-web5`, Vite 5202 (Opus 5.5 · High; orkestra dilimi) · sözleşme Server `sk` f7b4404f + `sk-lfk-uclar` a035e22f + `sk-coin` 59612be0 (ikisi `sk`de değil → opsiyonel okunur)

**(3) W8 kapanışı — odak pozisyonu.** `parseFocusSession` `position` okur (terminal PositionDTO; `parseMatchPosition`): alan yok (eski sunucu) →
`undefined`, ekran kendi açtığı pozisyonla eskisi gibi; `null` → açık yok; bozuk → malformed. `leverage` + `keyboardId` (S5-a′) da okunur (yoksa null).
`ServerFocusSession` her 2 sn okumada ve `/me.openFocus`ta sunucunun pozisyonunu alır → **sayfa yenilenince açık pozisyon geri gelir**, kapatma mevcut
`POST /sk/terminal/positions/:id/close` (`postMatchClose`) ile; W8'in `POSITION_OPEN` sorunu sunucu dalı inince kapanır.
**(1) LSA başlatma kartı:** `/me.focusKeyboard` (klavye adı · kaldıraç · batarya gold) → "Keyboard: <ad> · 2.3×" ve batarya satırı artık sunucunun sayısı
("taken at the start" yalnız sunucu söylemezse). **(2) Kurul:** `M4BoardRow` + `tier/plus` (çift halinde; kademe TIERS'ten; yarım çift malformed); LFK
kurul kartında sen ve lider için "· Paragon +3" (null → çizilmez). Arena/MF kurulları aynı ayrıştırıcıdan geçer (ekranları bu dilimde değişmedi).
**(4) Coin OFFLINE:** `sim/prices.ts` `COIN_STALE_MS` BTC/ETH/SOL 5 sn · JUP 39 sn · PAXG 33 sn (sunucunun ölçtüğü `COIN_TAZE_MS`, test sk-coin
kaynağıyla karşılaştırır). **Bulgu + onarım:** sunucunun WS `market:price_update` çerçevesi yalnız son flush'ta işlem gören coinleri taşır
(`binance.service` 500 ms, "yeni trade geldiyse"); web "çerçevede yoksa kaynak yok" deyip coini **anında** OFFLINE yapıyordu (oturumlu her sessiz
PAXG/JUP saniyesi). Çerçeve artık `partial`: eksik coin sessizdir, coin eşiği karar verir; tam anlık görüntüde (poll) eksik coin yine anında OFFLINE.
Not: `/market/prices` JUP taşımıyor (yalnız BTC/ETH/SOL/PAXG, CoinGecko eşlemesi) → JUP'un oturumsuz OFFLINE'ı eşik değil kaynak yokluğu.
**`quantityE8`:** web'de coin elde tutma okuyan ekran YOK (ölçüldü: `/users/:id/items` yalnız kozmetik rafı için, SK_COSMETIC süzgeciyle) → okunacak
yer yok, kod yazılmadı; GOLD çipi `/sk/wallet`ten.

**Kanıt (HEAD bu satır):** `tsc` 0 · lint **0 hata · 259** (= taban) · `vite build` OK + crowd-guard **0** · `vitest` **63 süit · 616/616** (taban 7a68743:
62 · 604; +12 yeni `tests/web5-sunucu.test.ts`; silinen test 0) · **mutasyon 12/12 kırmızı + kontrol yeşil** (`karne/web/web5/mutasyon.py`; P3 ilk turda
yeşildi → "çerçeve kısmi işaretli" bekçisi eklendi → kırmızı) · kareler `karne/web/web5/` 8 (terminal + LFK × EN/TR × 393/masaüstü): konsol 0 · taşma 0 ·
oturumsuz oyuncu isteği 0 · ad taraması 0 · `tr-pending` 2407 → 2410 (+3 m4).

**Ölçülemedi:** oturumlu akışlar (W3 yok): yenileme sonrası odak pozisyonu, başlatma kartı dolu, kurul kademesi dolu, WS yolunda sessiz coin; `sk-lfk-uclar`
ve `sk-coin` `sk`ye inmediği için 3000'de bu alanlar yok.

**Açık:** (1) Arena/MF kurul ekranlarında kademe çizimi (ayrıştırıcı hazır). (2) Royale `seats[].keyboard` / `you.keyboard` (sk-lfk-uclar) web'de okunmuyor.
(3) Coin elde tutma ekranı web'de yok (Kasa/coin envanteri) — eksiltme denetimine. (4) `main`e ff orkestranın.

## 2026-10-03 · WEB TR bağımsız denetimi (KARAR 23; taslakları yazan onaylamaz — bu oturum hiçbirini yazmadı), dal `w-tr2` ← `origin/w-tr` ad808be, worktree `CryptoHighwayApp-tr2` (Fable 5.1 · High; orkestra dilimi) — yalnız TR dosyaları + tr-pending + taslak klasörü + 1 test fikstürü, ürün kodu yok

**Ne yapıldı:** 26 web namespace'inin 1717 taslak satırı tek tek EN ile okundu (anlam · sayı/birim · yer tutucu/tag · rol kelimesi Server `sk` f7b4404f + iOS `sk` 8b18c89e + web onaylı TR'de grep · marka 0 · simulated/demo 0 · KARAR 52 biçim · sığma = karakter bütçesi). Sınıflar: **A** onaylı →
`src/i18n/tr/<ns>.json`, pending'den düştü · **B** düzelttiğim → taslakta kaldı, **pending** (yazan onaylamaz) · **C** emin değilim → pending + gerekçe · **D** README'nin 13 rol çatışması → dokunulmadı, pending; anahtarlar listelendi.
Defter, gerekçeler ve bulgular: `karne/web/tr-taslak/DENETIM-2026-10-02.md`. Namespace başına commit (28 commit, 57e8af0…355559e).

| | taslak | A onaylı | B düzeltildi | C emin değil | D çatışma | pending kalan |
|---|---|---|---|---|---|---|
| web 26 ns | 1717 | **1578** | 33 | 6 | 100 | **139** |
| ⓘ info | 64 override | 0 (dokunulmadı) | — | — | — | 297 (233 sunucu + 64 override; kod Web-6) |
| **toplam pending** | | | | | | **2014 → 436** |

**Kanıt:** `tsc` 0 · `vitest run` **62 süit · 604/604** (parite + dil kapısı + D1 + ürün yüzeyi/KARAR 22 + btcfall i18n dahil; silinen test 0) · her commit öncesi i18n süitleri (12 dosya · 97) + `ad-tarama` 0 isabet ·
`info-tr-al --check` (SK_SERVER_REF=f7b4404f) temiz: 252 sayfa · EN 1716 · TR 1419 · pending 297 · stale 0. Test fikstürü: `tests/i18n-d1.test.ts` sabit `landing:prompt.press` yerine pending listesinden ilk anahtarı okur (btcfall fikstürüyle aynı yol).
İki kapı testi satır düzeltti: `tests/btcfall/i18n.test.ts` `tr-denetim` "negation added" (`-medir` eki, yanlış alarm) → `server.preview` yeniden yazıldı (B); `tests/urun-yuzeyi.test.ts` KARAR 22 izin listesi yalnız "Jupiter verified" → `terminal:token.verified` TR "Jupiter verified" (B).

**Ölçülemedi:** taslakların ekranda sığması (taslak ekrana çıkmıyor; karakter bütçesi uygulandı, riskli 4 etiket DENETIM F'de) · `agent` komut örnekleri ("on Jupiter" → "on-chain") ayrıştırıcıda doğrulanamadı → C.

**Ek (2026-10-03, 8ce03d7) · D kararı uygulandı:** KARAR 57 + 58 + karar notu §0/§4 ile 100 bekletilen satır işlendi: karara uyan **51 → A**, uymayan **48 → B** (denetçi yazdı, pending), 1 → C (`chart.simBadge`, K6 TR izni yok); onaylı 2 launch satırı ("çıkaran") "yaratıcı"ya çekildi (B). Sonuç: web **A 1627 · B 83 · C 7 · D 0 · pending 90**; toplam pending **387**. Kanıt: `tsc` 0 · `vitest run` 62 süit · 604/604 · ad-tarama 0 · K6 TR tablosuna 1 ayna satır (`terminal:intro.trial.body`). Ayrıntı `DENETIM-2026-10-02.md` › "D kararı sonrası".

**Açık:** (1) ~~D 100 satır~~ kapandı. (2) **B 83 + C 7** → sonraki bağımsız denetçi (tek oturum). (2b) KARAR 57 (e) onaylı strike `arcade.entry`/`arcade.refund` "miktar" → "yatırılan" ve KARAR 57 (f) EN `nav.forge` / "Metaplex" EN düşüşü / W2 "TOKEN REPORT" EN — AD dilimi (bu oturum onaylı/EN satıra dokunmadı). (3) ⓘ 64 override → `web-overrides.json` `tr` + betik (Web-6 kod). (4) KARAR 22 **EN tarafı**: 7 namespace'in EN kataloğunda marka adı duruyor (DENETIM F listesi) — kod/içerik dilimi. (5) EN "DEMO DATA"/"SIM"/"Play battery" + U+2212 — EN düzeltmeleri (F). (6) `fmtDays` TR'de İngilizce (önceki dilimden). (7) TR kapısı kapalı kalır (436 > 0). (8) `w-tr2` → `main` ff orkestranın.

## 2026-10-02 · WEB TR denetimi + çeviri (KARAR 23; yazan onaylamaz), dal `w-tr` ← `origin/w-web4` 7a68743, worktree `CryptoHighwayApp-tr` (Opus 5.5 · Medium; orkestra dilimi) — yalnız TR dosyaları + tr-pending, kod yok

**(1) Onay (393):** `tr-onay.ts` mantığı, Server `origin/sk` f7b4404f + iOS `origin/sk` 8b18c89e + web onaylı namespace'ler; aynı EN metnin onaylı TR'si,
tek aday, `tr-denetim` geçti, rol/bağlam elle denetlendi → `src/i18n/tr/<ns>.json`, pending'den düştü. 5 aday reddedildi (gerekçe
`karne/web/tr-taslak/README.md`). **(2) Taslak (1781):** kalan bütün web dizeleri + ⓘ 64 override cümlesi Türkçeye yazıldı →
`karne/web/tr-taslak/<ns>.json` (`{en,tr}`); **onaylı değil, pending kalır** (parite testi pending anahtarın TR dosyasında durmasını
yasaklar; taslak bundle dışında). Sözlük `karne/web/tr-taslak/SOZLUK.md`; denetçinin kapatacağı 13 rol çatışması README'de.
**(3) Test fikstürü:** `tests/btcfall/i18n.test.ts` sabit `over.title` yerine pending listesini okur (over.title iOS onaylısıyla onaylandı).

| ns | önce | onaylanan | sonra | taslak |
|---|---|---|---|---|
| account | 146 | 11 | 135 | 135 |
| agent | 176 | 58 | 118 | 118 |
| appbar | 61 | 11 | 50 | 50 |
| arcade | 54 | 19 | 35 | 35 |
| arena | 127 | 40 | 87 | 87 |
| boards | 54 | 7 | 47 | 47 |
| btcfall | 39 | 4 | 35 | 35 |
| community | 116 | 4 | 112 | 112 |
| events | 27 | 5 | 22 | 22 |
| forge | 106 | 23 | 83 | 83 |
| fx | 82 | 8 | 74 | 74 |
| growth | 115 | 5 | 110 | 110 |
| info | 297 | 0 | 297 | 64 |
| inventory | 65 | 14 | 51 | 51 |
| landing | 1 | 0 | 1 | 1 |
| launch | 102 | 23 | 79 | 79 |
| legend | 64 | 6 | 58 | 58 |
| lfk | 119 | 42 | 77 | 77 |
| m4 | 106 | 2 | 104 | 104 |
| manipulation | 92 | 16 | 76 | 76 |
| mergeFall | 31 | 10 | 21 | 21 |
| packs | 39 | 7 | 32 | 32 |
| social | 12 | 2 | 10 | 10 |
| strike | 10 | 0 | 10 | 10 |
| terminal | 261 | 67 | 194 | 194 |
| transparency | 77 | 9 | 68 | 68 |
| wallet | 28 | 0 | 28 | 28 |
| **TOPLAM** | **2407** | **393** | **2014** | **1781** |

Web'in kendi 26 namespace'i: 2110 → **1717** pending (1717 taslak). ⓘ: 297 (233 sunucu onayı bekliyor — `sk-tr-onay2` 2be02db3 birleşince 64'e iner; 64 override taslağı yazıldı ama
`info-tr-al.ts` override alanına TR yazmıyor → kod dilimi). TR kapısı kapalı kalır (toplam 2014 > 0).

**Kanıt:** `tsc` 0 · `vitest` **62 süit · 604/604** (parite + dil kapısı + ürün yüzeyi + btcfall i18n dahil; silinen test 0) · taslaklarda yer tutucu
uyuşmazlığı **0**, boş 0, anahtar kümesi = pending listesi · `tr-denetim` bayrakları taslak başına commit mesajında (çoğu yanlış alarm: "No." numarası, "-mez" eki) ·
TR taslakta marka adı 0 · `info-tr-al --check` (SK_SERVER_REF=f7b4404f) temiz · ad taraması 0. Her namespace ayrı commit (onay 23 + taslak 27).

**Ölçülemedi:** taslakların ekranda sığması (kare alınmadı — taslak ekrana çıkmıyor); bağımsız TR denetimi (bu dilimin yazarı onaylayamaz).

**Açık:** (1) Bağımsız TR denetimi → taslakları onaylı dosyaya taşır (README yolu). (2) ⓘ override TR için `web-overrides.json` `tr` + betik (kod). (3) `fmtDays` TR'de İngilizce.
(4) 13 rol çatışması (README tablosu) — dersle karar (KARAR 16). (5) `main`e ff orkestranın.

## 2026-10-02 · Web-4 — kuşanma sunucudan + LFA `+`/reforge sunucunun zarıyla + KEYS'li paket ölçümü, dal `w-web4` ← `origin/w-web3` 117635d, worktree `CryptoHighwayApp-web4`, Vite 5202 (Opus 5.5 · High; orkestra dilimi) · sözleşme Server `sk` **f7b4404f**

**(1) Kuşanma (S2-b′ `/sk/keyboard/*`).** `api/terminal.ts` `fetchKeyboardSlots` / `postEquip` (gövde `{ equipped, keyboards[+openPositionId], openPositionId }`,
SkKeyboardDTO `api/ekonomi` ayrıştırıcısıyla; Master listede olursa, kuşanılı liste dışında kalırsa → malformed). `store/sunucu/terminal.ts` `slots` +
`holdKeyboardSlots` (30 s + `positionsDirty`) + `equipKeyboard` (ekran yalnız sunucu cevabını gösterir; TRIAL_ENDED/LEGEND_LOST/KEYBOARD_NOT_FOUND → yeniden
okur). `KeyboardDock` sunucu yolunda (`TERMINAL_SOURCE=server`) **yerel durumu okumaz**: kuşanılı klavyenin adı/kaldıracı (sunucunun), deneme sayacı, "open
position on this keyboard", klavye düğmeleri (açık pozisyonlu olan " · open"); bayrak kapalı (404) → "the terminal opens on the default slot, Standard +0 ·
1.0×"; yerel yol aynen. Ret: MASTER_NOT_EQUIPPABLE · KEYBOARD_NOT_FOUND (404'ü kodla okur) · TRIAL_ENDED · LEGEND_LOST · EQUIP_BUSY (EN; TR pending).
**(2) LFA `+` / reforge (S5-a′).** `api/m4.ts`: `postLfkForge(itemId, action, attemptId)` → DemirciSonucu (`+` tek atış + eşik · reforge iki atış eşiksiz, aksi
malformed), `fetchLfkForgeLog`; LfkEsya + `serial/season/reforges` (eski sunucu: null); `/me.forge` → `forgeOpen` + `forgeSeed` (açık ama tohumsuz = malformed).
`store/sunucu/m4.ts` `forgeLfk`: **bir basış = bir attemptId**, cevap gelmezse aynı kimlikle bir kez daha; başarıda `/sk/lfk/me` + `/sk/wallet` yeniden okunur
(gold sunucuda harcandı); ret `details` korunur (NO_GOLD `costGold`). `ServerLfaItems`: forge açıkken `+N · gold · %` ve "Reforge · gold" tuşları
(`detail.plus`/`detail.reforge` prototip anahtarları), sonuç toast'ları sunucunun atışıyla (roll/eşik), eşya satırı "Rare · Season 1 · No. 1004";
**ForgeRecord**: eşyanın son 5 `+`/reforge kaydı + tohumu açılmış atışlar tarayıcıda `verifyRoll` ile yeniden hesap ("x/y valid"). Forge kapalı sunucu →
eski kilitli satır aynen. Tuştaki bedel/şans `@ch/sk-core` lfa'dan; **sunucunun `lfa.rules` fonksiyonlarıyla karakter karakter aynı** (test).
**(3) KEYS'le paket açma — ÖLÇÜM, kod yok.** Sunucu f7b4404f **izin veriyor**: `PAKET_PARALARI = ['gold','h2o','keys']`, ek bayrak yok (yalnız
`SK_PACKS_ENABLED` + Apple/Google bağlı); ücret geçitte `deltaKeyUnits` ile düşer, yetmezse 409 INSUFFICIENT_KEYS; geri alım %85 KEYS (GAMEPLAY,
`KEYS_FORBIDDEN_SOURCES` invaryantı yerinde). `paket.rules.ts` başlığı: "M2'de çizilmiyordu (h.42: KEYS basımı M3; §9 D8). **M3 S3-A KEYS defterini kurdu → prototipin
üçüncü sütunu AYNEN döner**". **D8'in dayanağı** (`M2-MIMARI-NOTU.md:21`): "h.42 KARAR: KEYS basımı yalnız sıralamadan (M3) … KEYS bakiyesi/fiyat satırları ve
KEYS'li forge adımları **M2'de** çizilmez" — koşul (M3 KEYS defteri) sunucuda gerçekleşmiş. Web bugün: forge'da KEYS bedeli/bakiyesi **çiziliyor** (Recipe),
pakette KEYS sütunu **çizilmiyor** (`demo-zincir` bekçisi). iOS da 2 sütun (`SKPaketKarti.swift:7` "KEYS yok, §9 D8"). **Karar gerek: EVET** — D8'in
gerekçesi kalktı ve aynı rol (KEYS harcama) iki ekranda farklı davranıyor; açılırsa web + iOS birlikte (bekçi + ⓘ `packs.currency`). Karar dersten (KARAR 16).

**(4) ⓘ TR f7b4404f'den** (`SK_SERVER_REF=f7b4404f node scripts/info-tr-al.ts`; `--check` sonra temiz, ikinci koşu değişiklik yok). Sunucu katalogu 203 → **252
sayfa** (Server-3: +36 `overlay`, +12 `ch` ekran sayfası, ikisi el yazısı) · EN 1431 → 1716 (+285: overlay 198 · ch 83 · packs 4) · **TR 1332 → 1419** · 108 EN
metni değişti ve TR'si onaylı geldi (arena 21 · lfa 17 · forge 12 · bar 12 · mf 10 · packs 9 · wallet 8 · craft 5 · arcade 4 · invite 3 · boards 2 · inventory 2).
`tests/info.test.ts` sabit sayfa sayısı 203 → 252 + el yazısı grup `['ch','overlay']` + overlay 36 (sayılar sunucunun). **Bekleyen TR (KARAR 23(a) kapısı):**

| namespace | önce (117635d) | f7b4404f (bu dal) | 2be02db3 (`sk-tr-onay2`, birleşmedi — ölçüm, yazılmadı) |
|---|---|---|---|
| info | 99 | **297** (+198 overlay yeni sayfa, TR'si f7b4404f'de onaysız) | 64 (yalnız web override) |
| öteki 26 web namespace (terminal 261 · agent 176 · account 146 · arena 127 · lfk 119 · community 116 · growth 115 · m4 106 · forge 106 · launch 102 · manipulation 92 · fx 82 · transparency 77 · inventory 65 · legend 64 · appbar 61 · arcade 54 · boards 54 · packs 39 · btcfall 39 · mergeFall 31 · wallet 28 · events 27 · social 12 · strike 10 · landing 1) | 2110 | 2110 | 2110 |
| **TOPLAM** | **2209** | **2407** | **2174** |

Kapı (`src/i18n/index.ts` `listedLangs`): TR **yalnız toplam bekleyen 0 iken** listelenir — eşik tek ve sıfır; bugün 2407 (2be02db3 birleşince ⓘ tarafı 64'e
iner, 64'ü web'in kendi override cümleleri: fiyat yolu · K9 kalabalık · BTC Fall OFFLINE). Kalan 2110 web'in kendi arayüz dizeleri: sunucu onayı bunlara
dokunmaz, web TR denetimi ister. Ölçüm 2be02db3 için geçici yazıldı, f7b4404f'ye geri dönüldü (`tr-pending.json` bayt bayt aynı).

**Kanıt (HEAD bu satır):** `tsc` 0 · lint **0 hata · 259 uyarı** (= taban) · `vite build` OK + crowd-guard **0** · `vitest` **62 süit · 604/604** (taban
117635d: 61 · 591; +13 yeni `tests/web4-sunucu.test.ts`; silinen test 0; yük 243) · **mutasyon 12/12 kırmızı + kontrol yeşil** (`karne/web/web4/mutasyon.py`:
ret yuvayı ezer · biten deneme yeniden okunmaz · Master listede · kuşanılı listede değil · dock yerel store'u okur · yeniden gönderimde yeni attemptId ·
gold harcandıktan sonra cüzdan okunmaz · reforge eşikli okunur · açık forge tohumsuz · forge kapalıyken `+` çizilir · bedel tablosu sunucudan kayar · bozuk seri
okunur) · ad taraması 0. **Kareler `karne/web/web4/` 8** (terminal + LFK × EN/TR × 393/masaüstü; Vite 5202 sunucu yolları açık, headless Chrome 153 CDP):
konsol hatası 0 · taşma 0 · **oturumsuz oyuncu isteği 0** (`/sk/keyboard`, `/sk/lfk/me|items` dahil); dock "Not asked: there is no signed-in account."
`tr-pending` 2192 → 2209.

**Ölçülemedi:** oturumlu akışların hepsi (W3 yok): kuşanma, dolu dock, `+`/reforge vuruşu, kayıt + Recompute, bayrak açık davranışı; 3000'in commit'i ve
`SK_TERMINAL_KLAVYE_ENABLED`/`SK_LFK_*` bayrak değerleri ölçülmedi (istek atılmadı).

**Açık:** (1) KEYS'le paket — karar (yukarıda). (2) LSA başlatma kartı `/me.focusKeyboard` (sıradaki seansın klavyesi/kaldıracı/bataryası) web'de çizilmiyor →
küçük M4 dilimi. (3) Kurul satırı `tier/plus` (S5-a′ `/me.board`) web LFK tahtasında çizilmiyor. (4) `main`e ff orkestranın.

## 2026-10-02 · Web-3 — web Server-3'e uydu (Server `sk` **3eab805d**: S2-b' terminal↔klavye · S2-k forge/paket/envanter · KARAR 36), dal `w-web3` ← `origin/main` 2c67782, worktree `CryptoHighwayApp-web3`, Vite 5202 (Opus 5.5 · High; orkestra dilimi)

**(1) S2-b' takibi — sözleşme 3eab805d.** `tests/terminal-sunucu.test.ts` `CONTRACT_SHA` 24b2d3c7 → **3eab805d**; DTO kabuğu sunucunun yeni satırlarını da
kaldırır (`satirKlavyesi`/`terminalKlavyesi`/`kusanilmisGorunum`/`ENUM_TIER` saf satırlar, kendi dosyalarından). `api/terminal.ts`: kotasyon + pozisyon
**`keyboard` (KlavyeOzeti)** (yoksa null — eski sunucu; bozuksa malformed; kademe `@ch/sk-core` TIERS'ten), işlem **`source` (terminal|first-strike) +
`costsGifted`**, kopya `POST /board/:userId/copy`, gizlilik `GET/PUT /privacy` (`api/client.ts` +`apiPut`). **First Strike** satırı sunucunun kendi
`strikeKapanisDto`+`strikeKaydiSatirdan`ıyla kurulup Node Ed25519 ile imzalanır → tarayıcı WebCrypto **valid**; tabloda "FIRST STRIKE" etiketi,
maliyet sayısı **her zaman** görünür, yanında "paid by the gift" (ücret affı yok, KARAR 3+10). **Fun tahtası (`api/sk.ts`):** satır `state live·flat·hidden`
+ `position` + `copyable` + `keyboard`; **bugünkü ayrıştırıcı flat oyuncuda (`marketId: null`) bütün tahtayı malformed yapıyordu → düzeldi**; hidden
satır canlı hiçbir şey taşımaz (taşırsa malformed), eski sunucu satırı canlı iddia taşımaz. `BoardPanel`: sunucu satırı ↑/↓ piyasa · flat · hidden,
açılınca giriş/kaldıraç/klavye/yaş/PnL (fiyat yoksa "no live price"), COPY sunucudan (form doldurur, açmaz). `CraftPanel`: gizlilik kutuları sunucu
yolunda sunucunun hâli (yazıldıktan sonra değişir). `PositionPanel`: "opened on <klavye>".
**(4) Marjin %10/25/50/MAX** sunucu yolunda `/sk/wallet` `usdCents`'ten (cent'e taban); bakiye yoksa tuş yok; altında "Balance on the game server".
**(2) KARAR 36:** ödeme kapılarının `ACCOUNT_REQUIRED` cümlesi sunucunun tek cümlesi **"Connect your account with Apple or Google first."** —
`account:server.accountRequired` · `appbar:guide.replay.code` · `growth:claim.code` · `legend:claim.block.WALLET_REQUIRED` (rol kuralı: hepsi);
`growth:invite.linkRequired` "guest or e-mail account has none". Cüzdan sheet'inin 409'u **başka anlam** (oyun hesabı yok) → `ServerLine accountMissing`
"Create your game account first.". Topluluk/M4/terminal "Create your game account first" satırları sunucuda da kullanıcı-yok anlamında → dokunulmadı.
`postWalletLink(APPLE|GOOGLE, birthDate?)` + `linkWallet` + **`accountLinked()`**: bağlamadan sonra **`GET /sk/wallet` yeniden okunur** (+items, packs);
link cevabıyla yamanmaz. WS `starterPack` dürtüsü items + packs'i de okur. E-posta ile bağlama yolu yok (test: hiçbir cümle önermez).
**(3) S2-k:** Recipe malzeme seçimi — Copy Scroll **ya da** sunucunun `copies` listesinden özdeş klavye (kuşanılı / açık pozisyonlu notu); önizleme
`copy=0&material=…`, vuruş `copy:false + materialId` (yeniden gönderimde aynı id + aynı malzeme); seçilen kopya listeden düşünce Copy Scroll'a döner;
`failNote` sunucunun. **Hediye paketi:** Cosmetic kartında sunucu `gift.available` derken "OPEN GIFT PACK" (`{packId:'cosmetic', gift:true}`, para yok),
değer/geri alım satırı; `GIFT_PACK_USED` → katalog yeniden. KEYS ile açılmış (başka cihaz) açılış artık okunur; web KEYS'le **açtırmaz** (M2 D8 bekçisi
yerinde). **Kozmetik rafı:** Inventory › Cosmetics = oyuncunun CH envanteri (`/users/:uid/items?query=item.itemCode==SK_COSMETIC`, S2-k `sk`
görünümü: ad · nadirlik · tür · seri); katalogda olmayan varyant yalnız adıyla.
**(5) Yeni kodlar + EN cümle:** terminal TRIAL_IN_RANKED (bloklar) · KEYBOARD_CHANGED · COPY_BLOCKED · NOTHING_TO_COPY · PLAYER_NOT_FOUND (404'ü
"terminal kapalı" değil kodla okur) · MATCH_MARKET; forge NO_KEYS · MATERIAL_REQUIRED · MATERIAL_NOT_IDENTICAL · MATERIAL_IN_USE · STRIKE_ID_REUSED;
paket GIFT_PACK_USED · GIFT_PACK_COSMETIC_ONLY · INSUFFICIENT_KEYS; M4 DUEL_LIVE · MARKET_INVALID · MAX_PLUS · ATTEMPT_ID_REUSED · INVALID_ATTEMPT_ID ·
NO_GOLD. Anlamlar `../Server` 3eab805d kaynağından. TR onaylı metin yok → **`tr-pending` 2154 → 2192** (yazan onaylamaz, KARAR 23).

**Kanıt (HEAD bu satır):** `tsc` 0 · lint **0 hata · 259 uyarı** (taban 261) · `vite build` OK + crowd-guard **0** · `vitest` **61 süit · 590/591**
(taban 2c67782: 60 süit · 567; silinen test 0; +24: terminal-sunucu 29→32, api-contract +2 [`FUN_BOARD_SHA` 3eab805d], ekonomi-contract 13→15
[`ECONOMY_SHA` 24b2d3c7 → 3eab805d], yeni `tests/web3-sunucu3.test.ts` **17** — sunucunun saf paket kuralı 3eab805d'den koşulur). **Tek kırmızı
`btcfall/server-parity` "without powers" = 5 sn zaman aşımı, yük 92–114** (dosya bu dalda dokunulmadı: `git diff 2c67782 -- src/games tests/btcfall
packages` boş; tek başına **7/7**) — ORTAM. **Mutasyon 12/12 kırmızı + kontrol yeşil** (`karne/web/web3/mutasyon.py`): link cevabı yamanır · malzeme
düşer · tahta pazar ister · hidden pazar taşır · source okunmaz · hediye para yollar · marjin yerel bakiyeden · KARAR 36 cümlesi eski · önizleme malzemesiz
· raf süzgeçsiz · First Strike maliyeti gizlenir (bekçi sonradan eklendi) · kotasyon klavyesi düşer. Ad taraması 0.
**Kareler `karne/web/web3/` 24** (`kare.mjs`: headless Chrome 153 CDP, Vite 5202 `VITE_SK_TERMINAL=server VITE_SK_CROWD=server`, 3000 açık): terminal
Fun/Ranked · forge · packs · inventory · wallet × EN/TR × 393/masaüstü — konsol hatası 0, taşma 0, **oturumsuz oyuncu isteği 0**; hâl `signed-out`;
marjin tuşu / hediye düğmesi / gizlilik kutusu / malzeme düğmesi **0** (oturum yok → çizilmez, doğru). Ölçüm `olcum.json`.

**Ölçülemedi (yazılı):** oturumlu akışların hepsi — web'de giriş yok (W3, Firebase web config Reader'da): dolu tahta + COPY, gizlilik yazımı, marjin
tuşları dolu, First Strike satırı ekranda, özdeş-eşya vuruşu, hediye paketi açılışı, kozmetik rafı dolu, bağlama + cüzdanın yeniden okunması **ölçülemedi**;
yerine sunucunun kendi kodu/kaynağı + store testleri. 3000'in hangi commit'te olduğu ve `SK_TERMINAL_KLAVYE_ENABLED` ölçülmedi (istek atılmadı).

**10-02 ek (orkestra bilgisi):** Server `sk` 3eab805d → **f7b4404f** (yalnız TR içerik onayı: 12 dosya `content/`, kod farkı yok). Sözleşme SHA'ları f7b4404f'ye ilerledi (`terminal-sunucu` CONTRACT_SHA · `api-contract` FUN_BOARD_SHA · `ekonomi-contract` ECONOMY_SHA · `web3-sunucu3`) → 4 süit **98/98**. ⓘ TR'nin f7b4404f'den alınması (`scripts/info-tr-al.ts`, 9 grup onaylı) bu dalda yapılmadı — W-izi/ⓘ aynası işi.

**Açık / başka dilimlere:** (1) **Kuşanma ucu** (`GET /sk/keyboard/equipped`, `POST /equip`, S2-b') web'de yok; `KeyboardDock` yerel — bayrak kapalı,
sıradaki terminal dilimi. (2) **LFA + / reforge** 3eab805d'de gerçek (gold → zar); web M4 (`api/m4.ts:350`, `ServerLfk`) hâlâ "FORGE_NOT_OPEN" der → M4
web dilimi. (3) KEYS'le paket açma sunucuda var, web'de çizilmez (M2 D8) — açılacaksa karar dersten (KARAR 16). (4) Apple/Google bağlama düğmesi W3'le
(`linkWallet`/`accountLinked` hazır). (5) ⓘ aynası d0a4f1dc'de; 3eab805d'nin ⓘ değişiklikleri (`packs.gift`, `packs.openings`, `invite.page`, `bar.*`,
`wallet.keys`) W-izi'nin. (6) Sunucu satırlarında "FOLLOW" yok (takip yerel üreteç oyuncuları içindi; sunucu takip ucu yok). (7) `main`e ff orkestranın.

## 2026-10-02 · W4-yazma — web terminali sunucuda (aç/kapat/TP/SL/trailing) + Ed25519 doğrulama, dal `sk-w6-terminal` ← `origin/main` e1fee16, worktree `CryptoHighwayApp-w6-terminal`, Vite 5196 (Opus 5.5 · High; eksiltme denetimi #36, H açığı 8)

**Sunucu yolu bayrakla kapalı doğar (H'nin `VITE_SK_CROWD` kalıbı).** `store/sunucu/terminal.ts` `TERMINAL_SOURCE` = `VITE_SK_TERMINAL=server`
(vite.config'te yok → build ve dev'de `'local'`). Açıkken ekranlar yalnız buradan okur; **oturum yoksa istek çıkmaz** (sunucu yalnız 401
verirdi). Gerekçe: web'de giriş (G/W3) yok; bayrak varsayılan açık doğsaydı üretimdeki web terminali oynanamaz olurdu (eksiltme). Sözleşme
tabanı Server `origin/sk` **24b2d3c7** (`src/features/sk-terminal/`).
- `src/api/terminal.ts`: kotasyon (`POST /quote`) · aç (`POST /positions`, `clientKey`) · açık liste (`GET /positions`, SK_1 + CH_13 tek liste) ·
  tetik (`PATCH /positions/:id/triggers`, değişmeyen alan gönderilmez, boşaltılan `null`) · kapat (`POST …/close`) · işlemler (`GET /trades`) ·
  imza anahtarı (`GET /signing-key`) · WS `positionClosedDetail` kartı. Ayrıştırıcılar sunucunun dönüş satırlarından; yarım imza (K4 dışı) = malformed.
- `src/core/imza.ts`: kapanış kartından kanon V2 (`trade-log` canonicalTrade **aynı kaynak**; mod sözcüğü sunucu kuralının `play/craft`,
  `waived=false`) → **WebCrypto Ed25519** (`importKey raw` + `verify`), keyId = sha256(ham anahtar)[0:16] ayrıca denetlenir. Sonuç beş:
  `valid · invalid · unsigned (K4) · unknown-key · unsupported` — yalnız sunucunun imzası "valid" olabilir.
- `store/sunucu/terminal.ts`: `holdPoll` (pozisyon 5 s, kayıt 30 s) + WS `positionsDirty`/`positionClosedDetail` (bu ekranın kapattığı ikinci kez
  duyurulmaz); **bir kapanış niyeti = bir anahtar** (ağ kopunca aynı anahtarla tekrar → sunucu bir kez kapatır); oturum değişince her şey sıfır;
  `useServerQuote` (400 ms debounce, 5 s'de bir); `positionFromServer` (kart yalnız görüntü için işaretler, §4.6 — sunucunun donmuş ücret anlığıyla).
- `api/client.ts` (H'nin dosyası, dar ve ekleme): `PATCH` + reddin `details`i (TRIGGER_INVALID `{field}`) korunur.
- Ekranlar: `OrderPanel`/`PositionPanel`/`TradeHistory` `TERMINAL_SOURCE`'a göre `Server*`/`Local*` seçer; yerel yol **aynen** (yalnız imza dili).
  Sunucu yolu: her ret tek dürüst satır (PRICE_OFFLINE kapanışta "pozisyon açık kalır" · RANKED_NOT_OPEN/ACCOUNT_REQUIRED'da tuş **çizilmez** ·
  OFFLINE'da tuş sönük ama basılır §4.5 · TRIGGER_INVALID alanını söyler); 1.3 satırı (CH_13) aynı listede, kapat/tetik yok ("1.3 kurallarıyla kapanır").
  Oturumsuz: panel bunu söyler, hiçbir şey sorulmaz, düğme yok (D3). Marjin %10/25/50/MAX tuşları sunucu yolunda **çizilmedi**: sunucu bakiyesini
  bu dilim okumuyor (yerel bakiyeyle doldurmak uydurma olurdu) → W5-ekonomi `store/sunucu/ekonomi.ts` gelince bağlanır.
- **Yerel HMAC "imzalı" gösterilmez:** yerel kayıt başlığı `TRADE RECORD · THIS BROWSER`, sütun `RECORD`, hücre "this browser · not signed",
  Verify yok (tarayıcının kendi türettiği sırla HMAC kimseye bir şey kanıtlamaz). ⓘ `terminal.history` canlı satırları: "Signed records"/"Session
  key" → "Records in this browser"/"Server signature: none" (sunucu yolunda sunucu kaydı + imza anahtarı). Server ⓘ metni (Ed25519) dokunulmadı.
- **Ranked kulvarları `/sk/boards`tan** (`tradeAvg · account · team`, H'nin `useServerLaneBoard`'u): `callSim('craftBoards')` kalktı; sıra + skor
  `me`'den, "önündeki" = gerçek bir üst sıra satırı; ödül satırı sunucu vermediği için çizilmez; takım adı/üye/pay sunucuda yok (H açığı 7) →
  "your team" + `me` skoru. Kesim saati sunucunun `cutoffAt`'i (yoksa kuralın UTC saati). Gizlilik kutuları ve sıralama bağı aynen (yerel ayar).
- i18n: `terminal` +31 EN anahtar; TR onaylı metin yok → `tr-pending.json` (TR zaten listelenmiyor, 1958 → 1989 pending).

**Kanıt:** `tests/terminal-sunucu.test.ts` **29** (yeni): (1) sunucunun saf terminal kodu 24b2d3c7'den git'ten alınıp **olduğu gibi koşulur**
(adapter, rules, perps, trade-log; DTO kurucuları `pozisyonDto`/`ch13Dto`/`kapanisDto` kendi kaynak metniyle) → sunucu gibi imzalanır (Node
`crypto.sign(null, …)`) → tarayıcı yolu WebCrypto ile **valid**; kanon metin sunucununkiyle bayt bayt aynı; 16 imzalı alanın her biri
değişince **invalid**; başka anahtar/kimliği tutmayan anahtar `unknown-key`; K4 `unsigned`; Ranked likidasyon (craft) valid; kart işareti sunucunun
`markPosition`ıyla sent farkı içinde. (2) Kaynak sözleşmesi alan alan: 7 rota + `/sk` → `/terminal` bağı, istek şemaları, dönüş satırları,
kanon eşlemesi (`modAdi`, `skdenMod`, `waived: false`, imza çağrısı), 12 ret kodu + `ACIK_AYRINTILI`, WS kartı. (3) Oturumsuz: 0 istek, 0 soket;
oturumlu: aç/tetik/kapat sonucu yalnız sunucu cevabı, kopan kapanış aynı anahtarla. (4) Ürün yüzeyi nöbeti. (5) **api-contract kaydı (yalnız GET)**:
`scripts/sk-api-kaydet.mjs` +4 uç (`SK_API_ONLY` ile yalnız onlar; H'nin kayıtları yerinde) — yerel 3000 (checkout 24b2d3c7) tokensız
`markets · signing-key · positions · trades` **401 INVALID_CREDENTIAL** → istemcide `signed-out`.
**Mutasyon 12/12 kırmızı** (`node scripts/terminal-mutasyon.mjs`, her biri geri alınır): M1 **imza denetimi atlandı** · M2 mod sözcüğü fun/ranked ·
M3 keyId denetimi yok · M4 waived · M5/M6 oturum kapısı (liste, açılış) · M7 yarım imza · M8 tekrar kapanışa yeni anahtar · M9 bayrak açık doğar ·
M10 soket kapanışı iki kez · M11 yerel kayıt "SIGNED" başlıklı · M12 Ranked kulvarı sunucudan okunmuyor. İlk koşuda M10 yeşil kaldı → test eklendi → kırmızı.
**Kareler `karne/web/w6-terminal/`** (Vite 5196, `VITE_SK_TERMINAL=server VITE_SK_CROWD=server`, oturum yok; yerel 3000 açık → fiyat LIVE):
Fun + Ranked terminal × EN/TR × 393/masaüstü = 8; taşma 0, konsol hatası 0, `/sk/terminal|/sk/boards` isteği **0**. TR'de yeni satırlar EN (pending).
Varsayılan build (yerel motor) Fun × EN/TR × 393/masaüstü = 4 (`TRADE RECORD · THIS BROWSER`). M0 yan yana 2 (`yanyana-terminal-393` sunucu yolu,
`yanyana-terminal-local-393`; M0 tarafı `karne/web/k9/m0-terminal-393.png`). Ham ölçüm `rapor-server.json`, `rapor-local.json`.
**Kapılar (HEAD bu satır, yük 150–460):** `tsc` 0 · `vitest` **48 süit · 405/405** (taban e1fee16: 47 süit · 371 + 5 atlanan; atlananlar `api-live`,
3000 kapalıydı — bu koşuda 3000 açık, beşi de koştu; +29 yeni; **silinen test 0**) · `vite build` OK + crowd-guard **0 isabet** · lint **0 hata ·
255 uyarı** = taban e1fee16 (değişen her dosyada uyarı sayısı tabanla aynı) · ad taraması 0.

**Ölçülemedi (yazılı):** (1) **oturumlu canlı akış** — web'de giriş yok (G/W3, Reader'ın Firebase web config'i): gerçek hesapla aç → tetik → kapat →
imzalı kayıt → Verify ✓ ve "web'de açılan işlem iOS SK-m1c'de görünür" bugün **ölçülemedi**; yerine sunucunun kendi kodu + gerçek Ed25519 + kayıtlı
401'ler. (2) Yerel 3000'in imza anahtarı var mı (`SIGNING_KEY_MISSING`) — uç 401 verdi, **ölçülemedi**. (3) Tarayıcı Ed25519: HeadlessChrome 153
WebCrypto `importKey('raw')` + `verify` Node'un imzasında **true**, metne bir karakter eklenince **false** (ölçüldü); Safari/Firefox ölçülmedi — desteklemeyen
tarayıcı `unsupported` der (sahte ✓ yok). (4) ack p95 / girdi→kare p95 (WEB-MIMARI §7) —
oturum yok, **ölçülemedi**.

**Açık / başka dilimlere:** (1) **Aynı türden "yerel HMAC = imzalı" iki yer daha, sahibi uçuşta:** `screens/Profile.tsx:91-99, :257` (imzalı kart,
Verify + kurcalama gösterisi `sessionSecret`/`verifyTrade` ile) → W5-ilerleme (#38) · `content/info/live/account.ts:122-123, :299` ("Signed trades",
"Session key") → aynı dilim. Dokunulmadı. (2) S2-b' (`sk-terminal-klavye` 9d65cc71, birleşmedi) eklemeleri: kotasyon/pozisyon `keyboard` özeti,
`trial-ended`/`strike-timer` (ayrıştırıcı ikisini zaten kabul ediyor), First Strike `source`/`costsGifted` ("gifted" etiketi), `/privacy` (gizlilik
kutuları bugün yerel ayar), `/board` canlı pozisyon → S2-b' `sk`ye inince sözleşme testi `CONTRACT_SHA` ilerletilir, kart alanları eklenir.
(3) Marjin payı tuşları + bakiye → W5-ekonomi. (4) `KeyboardDock` (yerel klavye/batarya) sunucu yolunda yerel kalır; kuşanma ucu (S2-b') gelince
bağlanır. (5) Yerel motor sunucu yolunda seriyi (`markStreak`) işaretlemez; sunucu S2-b' ile `recordActivity` yazar. (6) Takım kulvarı adı/üye/pay
sunucu kaynağı yok (H açığı 7). (7) `main`e ff orkestranın; bayrağın (`VITE_SK_TERMINAL=server`) açılışı W3 girişiyle birlikte.

## 2026-10-02 · W5-ekonomi — cüzdan / paket / Quantum Reforge / envanter + üst çubuk bakiyeleri sunucudan, BTC Fall menü satırı · dal `sk-w6-ekonomi` ← `origin/main` e1fee16, worktree `CryptoHighwayApp-w6-ekonomi`, Vite 5197 (Opus 5.5 · High)

**Kaynak tek: oyun sunucusu.** `src/api/ekonomi.ts` — `/sk/wallet` · `/sk/forge/{items,preview/:id,strike,log,seeds,client-seed}` ·
`/sk/packs{,/open,/openings,/:id/sell-back}` ayrıştırıcıları sunucunun kendi DTO'larından (Server `origin/sk` **24b2d3c7**: `cuzdan.service`
CuzdanGovdesi · `klavye.service` SkKeyboardDTO · `forge.service` ForgeItems/Onizleme/Defter/Vurus · `zar.service` atisDTO/AcilmisTohum ·
`paket.rules`/`paket.service`). Birimler sunucunun: $ **cent**, H2O **centi**, KEYS **keyUnits** (1e8). `keyUnits` S2-e' (`sk-cuzdan-paket`
ff264cff, add-only) ile gelir → alan yoksa `null` ve KEYS satırı **çizilmez**; asla `0` yazılmaz.
`src/store/sunucu/ekonomi.ts` — dört ekran + AppBar'ın tek kaynağı (`store/store.ts`'e dokunulmadı, okunmaz): dürüst hâller `signed-out ·
closed (404/bayrak) · offline · malformed · refused(+kod)`; `holdPoll` (oturum yoksa istek yok); WS `sk:wallet` dürtüsü (bakiye taşımaz) →
REST yeniden okunur; oturum değişince her şey unutulur. Vuruş ve paket açılışı istemci kimliğiyle (`crypto.randomUUID`, sunucu deseni
`[A-Za-z0-9_-]{8,64}`): cevap gelmezse **aynı kimlikle bir kez** yeniden gider → tek vuruş, tek ücret; 4xx yeniden gönderilmez.
`src/screens/forge/ServerLine.tsx` — veri yokken tek dürüst satır (düğme yok, D3).

**Ekranlar.** Wallet: oyun bakiyeleri ($, gold), H2O (2 hane), KEYS (yalnız `keyUnits` gelince), hesap durumu (Apple/Google bağlı · misafir),
**etkinlik = sunucunun son 30 `SK_*` kaydı** (36 tür adlı, bilinmeyen "Game activity"). Packs: katalog/oranlar/fiyat **gold | H2O**, açılış
sunucu cevabından sonra (sandık animasyonu aynen), geri satış **sunucu saatine göre** (`buybackUntil`, son açılış, 60 sn sayacı), açılış defteri
(roll · nonce). Forge: eşya listesi, önizleme (bedel, şans, **sunucunun engel satırı EN/TR**), vuruş (çekiç 720 ms sunucu cevabını bekler),
kayıt, Fairness (taahhüt hash'i, oyuncu tohumu **8–64 hex** → `POST client-seed`, açılan tohumlar; **Recompute istemcide `verifyRoll`**, sunucunun
"doğru"suna güvenilmez — M2 D5), sıcak örs = kayıttaki ardışık başarılar. Inventory: klavye/Master/scroll sunucudan, seri kartı, kademe/kaldıraç
sunucunun `leverage`ı. AppBar: $/gold/H2O **sunucudan**; oturum yok/kapalı → hiç çizilmez; cevap yok → `BALANCES OFFLINE`; MORE'a **BTC FALL**
(`/btcfall`).
**Çizilmeyen (M2 D8 / D3):** demo adres, uydurma imza, "confirmed in X s", NFT listesi, Core NFT basımı/dönüşümü (scroll ve kozmetik), mint
satırı, SOL satırı, rent bölümü, "IN PHANTOM", sabit fiyatlı $ değer satırı, oturum anahtarı saati, KEYS fiyatlı paket, hediye paketi (sunucuda
yok), aynı-eşya malzemesi (M2 sözleşmesinde yok → yalnız Copy Scroll), Equip düğmesi (uç yok), klavye geçmişi/en iyi sıra/oy ağırlığı (DTO'da
yok), kozmetik rafı (web'in okuduğu sunucu listesi yok → dürüst satır + Packs bağlantısı). Eski anahtarlar katalogda **duruyor** (silinmedi).

**Nöbetler (yeni 3 dosya, 34 test):** `tests/ekonomi-contract.test.ts` (6 kayıtlı gerçek 401 · oturumsuz 11 çağrı → 0 istek · oturumla 401 →
signed-out · sunucu kaynağı 24b2d3c7'de 11 rota + her DTO alanı + istek doğrulayıcıları (`STRIKE_ID`, `ISTEMCI_TOHUMU` hex, `paketAcSchema`,
`{opening, balances}`) + **sunucunun `rollBps`/`verifyRoll` gövdesi web'inkiyle birebir** + S2-e' ff264cff'te `keyUnits`) ·
`tests/ekonomi-sunucu.test.ts` (oturumsuz istek 0 · 401/404/ağ yok → doğru hâl · tek yeniden gönderim aynı kimlik · oturum değişimi temizler ·
tohum kuralı · sıcak örs · geri satış penceresi · gerçek HMAC ile Recompute, 1 bps ve yanlış tohum → geçersiz) ·
**`tests/demo-zincir.test.ts` "demo zincir kanıtı 0"** (TypeScript AST, 13 dosya, 150+ gösterilen metin: zincir kanıtı üreten modül
ithali 0 · gösterilen EN metinde mint/NFT/confirmed in/token account/SOL/rent/Phantom/explorer/signature 0 · NFT/SOL/rent ⓘ'leri 0 ·
`.address/.mint/.nft/.signature/.confirmMs` 0 · `useGame` ekonomi okuması 0, `getState()` 0 (AppBar yalnız wallet sheet adı, trial saati,
seri, kesim saati, terminal modu) · ekranlar `store/sunucu/ekonomi`den okur · paket KEYS'siz).
**Mutasyon 14/14 kırmızı + kontrol yeşil** (yedekle-boz-koş-geri yükle, `karne/web/w6-ekonomi/mutasyon.py`): M1 AppBar uydurma adres · M2 "confirmed in"
· M3 AppBar bakiyesi yerel store'dan · M4 KEYS fiyatlı paket · M5 CORE NFT rozeti · M6 `forge.nft` ⓘ · M7 yerel sıcak örs · M8 eksik keyUnits
→ 0 · M9 yeniden gönderimde yeni strikeId (çift ücret) · M10 cüzdan oturumsuz sorulur · M11 `h2o` ≠ `h2oCenti` · M12 Recompute sunucuya güvenir ·
M13 eski açılışa geri satış · M14 yeni oturum eski cüzdanı görür · K0 yalnız yorum → yeşil.

**Kanıt (HEAD):** `vitest` **50 süit · 410/410** (taban 376 + 34; silinen test 0; ilk tam koşuda yük 695'te `crowd-source` "behind the gate"
5 sn zaman aşımı — süre 60 sn'ye açılınca 4/4 yeşil, yük 211'de tam koşu yeşil: yük kaynaklı, W-A1 kaydıyla aynı) · `tsc` 0 · `vite build` OK +
crowd-guard **0** · lint **249 uyarı, 0 hata** (taban 254) · ad taraması 0. **api-contract kaydı** `scripts/sk-api-kaydet.mjs` (yalnız GET; yeni
`[name …]` süzgeci yalnız istenen kayıtları yazar, öteki 14 fikstüre dokunulmadı): 3000 = `Server/` 24b2d3c7, 6 ekonomi ucu **401 INVALID_CREDENTIAL**.
3000 bayrakları: `SK_WALLET/FORGE/PACKS_ENABLED=false` → oturum gelse de bugün `closed`.
**Kareler `karne/web/w6-ekonomi/` 20 + `olcum.json`:** wallet · packs · forge · inventory × EN/TR × 393 (DPR 2, dokunmatik)/masaüstü (16) +
M0 yan yana 393 (4: M0 `m0/sk/shots/*` ↔ EN 393). Headless Chrome, Vite 5197 → 3000. Her karede: konsol hatası 0, yatay taşma 0, zincir sözcüğü 0,
hâl `signed-out`, bakiye çizilmedi, ekonomi isteği **0** (yalnız açık `/sk/time`, `/sk/bootstrap`, `/sk/kaynak-izi`). TR karelerde yeni anahtarlar
EN'e düşer (pending, sayılır). Yan yana: M0'daki adres/SOL/KEYS $ değeri/rent/Phantom/NFT bizde yok.

**Ölçülemedi:** oturumlu (200) gövdeler ve dolu ekranlar — web'de oturum yok (G: Firebase web config, Reader) ve 3000'de üç bayrak kapalı;
vuruş/açılış/geri satış canlı akışı, `sk:wallet` dürtüsü, gerçek Recompute (gerçek açılmış tohum) bugün **ölçülemedi**.

**Açık / orkestraya ve Server'a:** (1) **S2-k** (`sk-forge-keys`, henüz commit'siz) gelince: aynı-eşya malzemesi (`copy:false`), KEYS bedeli,
hediye paketi, CH envanter DTO'sunda SK_* kademe/seri/kozmetik adı → web'in kozmetik rafı ve malzeme seçimi o zaman bağlanır (yalnız `api/ekonomi.ts`
+ ekran satırı). (2) **S2-e'** birleşince `keyUnits` kendiliğinden görünür (kod hazır, test S2-e' commit'ini okuyor). (3) AppBar **trial çipi**
hâlâ yerel `keyboards`tan (trial yerel uyanışla başlıyor); sunucu trial'ı (`wallet.equipped.trialEndsAt`) W5-ilerleme `/sk/trial` bağlayınca
tek satır. (4) AppBar cüzdan çipi G'nin yerel WalletSheet adını gösterir (uydurma adres kaldırıldı); oturumda `session.handle` G'nin işi.
(5) Server ⓘ: `bar.h2o` "Design, not in the game yet… the chip shows a dash" artık yanlış (çip sunucu H2O'sunu gösteriyor) · `packs.buyback.how.0`
"Only at the moment of opening" ↔ sunucu 60 sn · `wallet.keys` sayfası H2O'yu anlatıyor (id/başlık uyuşmuyor; Wallet H2O satırı bu yüzden
`wallet.keys`, KEYS satırı `craft.lanes` açar). (6) Kullanılmayan eski anahtarlar (account `phantom.* nfts.* rent.* token.solNote …`, inventory
`nft.core badge.coreNft scroll.convert …`, packs `currency.keys card.openGift crate.forced`, forge `recipe.mint picker.badge.nft …`) bilerek
silinmedi. (7) **Birleşim:** paylaşılan dosyalar `scripts/sk-api-kaydet.mjs` (RECORDS sonuna 6 satır + `ONLY` süzgeci), `src/i18n/tr-pending.json`
ve `en/{account,packs,forge,inventory,appbar}.json` (anahtarlar ilgili çapanın yanına eklendi, satır silme yok) — öteki W6 dilimleriyle
"iki taraf da kalır". (8) `main`e ff orkestranın.

## 2026-10-02 · W5-ilerleme — seri/görev/rehber/profil/kesim/sıralama sunucudan (denetim #38), dal `sk-w6-ilerleme` ← `origin/main` e1fee16, worktree `CryptoHighwayApp-w6-ilerleme`, Vite 5198 (Opus 5.5 · High)

**Ne değişti.** `src/api/ilerleme.ts` (Server `origin/sk` **24b2d3c7**'ye göre tip + ayrıştırıcı; hepsi oturum ister, oturumsuz istek çıkmaz):
`GET /sk/streak` · `POST /sk/streak/claim {claimDay}` · `GET /sk/path` · `POST /sk/trial/replay {tier}` · `GET /sk/cutoff/next|history|:windowStart` ·
`GET /sk/boards/me` · `GET /quests/home` + `POST /quests/claim {code}` (SK satırları `sk.` öneki). `src/store/sunucu/ilerleme.ts`: poll'lar
(`holdPoll`, oturum değişince sıfır), yazmalar yalnız sunucu yanıtıyla, **kesim töreni bekçisi** (WS `sk` konusu `sk:update/tur:sk:cutoff` +
dakikada bir `/sk/cutoff/next` → `lastCutoffAt` yeniyse `/sk/cutoff/:windowStart` okunur; 24 saatten eski kayıt tören değil; görülen pencere
`localStorage ch:sk:ui:cutoff-seen:v1`). Ekranlar: **Streak** (seri, gün gold'u CLAIM düğmesiyle, 28 gün, taşlar `reachedAt`, görevler sunucu
başlık/ilerleme/gold, ilk hafta sunucu sayaçlarından — sayacı olmayan "not counted on the game server yet", bildirim anahtarı **dürüst kapalı**
"Off · the web can't send notifications yet") · **Profile** (seri günü + kesim ödülleri `/sk/cutoff/history`'den) · **Leaderboards** (yerel
`callSim` board'ları kalktı; satırlar KARAR 21 kalabalık kaynağı, **kendi satırın `/sk/boards/me`'den** önizleme ödülüyle; geri sayım sunucu
`nextCutoffAt`, yoksa oyun saatinde 00:00 UTC kuralı) · **FirstSteps** (`/sk/path`: en çok 3 açık adım + GUIDE n/N + sunucu saatinde trial;
TRY 5 MIN = `POST /sk/trial/replay`; adım metni web kataloğunda o dilde varsa o, yoksa sunucunun dilindeki) · **StreakToaster** (yalnız sunucu
CLAIM'i; günlük işaret sessiz, D3) · **CutoffCinematic** (yalnız sunucu kaydı, kendi satırlarıyla; metin: "the game server froze today's boards" /
"signed your record · key …" ya da "not signed: no signing key" / "credited to your game account" ya da "nothing to credit"; eski "treasury
program sends the transfers", "tx …", "records are now open" çizilmez). `store/engine.ts`: **yerel `runCutoff` çağrısı kalktı** →
`rollLocalWindow` 00:00'da yalnız yerel pencereyi taşır (kayıt yok, ödeme yok, tören yok). `AppBar.tsx` tek satır: rehber çipi `guide.chip`
(oturumsuz "✓" yalanı yerine boş). Katalog EN +49 anahtar (growth 23 · appbar 8 · fx 20 · boards 1; hepsi `tr-pending`), `store.ts` ve
`store/cutoff.ts`'e **dokunulmadı**.

**Kanıt (HEAD bu satır):** `tsc` 0 · `vitest` **48 süit · 399/399** (taban 376 + 23 yeni; silinen test 0: `git diff origin/main -- tests` =
1 yeni dosya + `theme-lint` bilinen sızıntının satır no'su 229→234) · `vite build` OK + **crowd-guard 0** · lint **0 hata, 255 uyarı = taban**
(origin/main e1fee16'da ölçüldü: 255; DURUM'daki 254 eskiydi) · ad taraması 0. **Nöbet** `tests/ilerleme-sunucu.test.ts` 23: oturumsuz 10 uç
istek atmaz · **"yerel kesim töreni çizilmez"** (src'de `runCutoff(` yalnız presenter + tanımı; tören bileşeni `useGame`/`cutoffShow` okumaz;
00:00 penceresi kayıt/ödeme/tören üretmez; presenter'ın yerel kesimi `cutoffShow` doldursa da tören boş; sunucu kaydı gelince **kendi
satırlarıyla** çizilir ve görüldü sayılır; imzasız/ödemesiz kayıt öyle söylenir; eski kayıt ve 404 tören değil) · gold yalnız sunucu ödeyince
(görev/seri CLAIM'i yerel bakiyeye dokunmaz, ret kutlanmaz, `claimDay` sunucunun günü) · ilk hafta bilinmeyen sayaç · ayrıştırıcı sözleşmesi ·
**kayıtlı gerçek yanıtlar** (7 yeni fixture, 3000 = Server 24b2d3c7, hepsi 401 `INVALID_CREDENTIAL`; `scripts/sk-api-kaydet.mjs`'e
`SK_API_ONLY` süzgeci) · sunucu kaynağı 24b2d3c7 alan alan (rotalar + mount'lar + 13 kulvarın katalog satırı). **Mutasyon 10/10 kırmızı +
kontrol yeşil:** M1 engine yerel kesimi geri çağırır · M2 tören `cutoffShow` okur · M3 eski kayıt çizilir · M4 görev CLAIM'i yerel gold ekler ·
M5 ayrıştırıcı eksik `signatureKeyId`'yi kabul eder · M6 pencere kayması `cutoffShow` yazar · M7 reddedilen CLAIM kutlanır · M8 toaster yerel
`streakPing` dinler · M9 kapatılan tören hatırlanmaz · M10 rehber yerel `replayTrial`'a düşer · K yalnız yorum → yeşil. Hepsi geri alındı.
**Kareler** `karne/web/w6-ilerleme/` 16 + `rapor.json`: streak · profile · leaderboards × EN/TR × 393 (DPR 2, dokunmatik)/masaüstü (12) + rehber
açılır penceresi 393 + M0 yan yana 3. Headless Chrome; **oturum yok** → her kart tek dürüst satır ("The game server keeps this for a signed-in
player. Nothing is counted in this browser."), sayı yok; konsol hatası 0, yatay taşma 0, ilerleme ucuna istek 0. TR kareler EN düşer (49 anahtar
pending, KARAR 23). M0 notu: M0 taslağı prototipin yerel dünyasını gösteriyor (Day 1, 15/15 adım, yerel gold) — iskelet aynı, fark verinin kaynağı.

**Ölçülemedi:** oturumlu (200) gövdeler ve dolu ekranlar — web'de giriş yok (W3); tören, CLAIM ve TRY 5 MIN canlı denenemedi. 3000 oturumun ilk
yarısında kapalıydı (M5 göçü), sonra açıldı: 7 uç canlı 401 verdi (kayıtlı).
**Açık / orkestraya:** (1) **PnL kartı:** `core/imza.ts` (W4-yazma, `sk-w6-terminal`) henüz yok → kart hâlâ yerel sırla imzalı ve "Nobody can
alter this card" diyor; aynı imza bu dilimde yazılmadı (talimat). W4-yazma inince kart sunucu Ed25519 kayıtlarına bağlanır. (2) **`store.ts`
`markStreak`** ilk pozisyonda hâlâ **yerel seri gold'u + taş kozmetiği** ekliyor (store.ts'e dokunma yasağı) → ekranda görünmüyor ama yerel
bakiyeye giriyor; store sahibi kaldırmalı. (3) Yerel kesimi yalnız presenter düğmesi çağırıyor (DEV aracı; çizilmiyor) — W-A1b `store/cutoff.ts`'i
pakete taşırken presenter düğmesi de kalkmalı ya da sunucu `/sk/sunum`'a bağlanmalı. (4) `content/info/live/growth.ts` (W-izi), `agentRuntime.ts`
görev özeti ve `TrialEndCinematic` bildirim/görev okuması hâlâ yerel store'dan. (5) Sunucu `kesimDto` keeper'ın **savunmasız** hâlini taşımıyor →
tören "No Ranked reward: no shield" satırını çizemiyor (kalkan kesintisi `shieldKeyUnits` ile çiziliyor). (6) Ceremony "records open" yerine
"aren't open to browse yet" (Server ⓘ: tasarım, oyunda değil); Leaderboards'daki `recordsOpen` etiketi ⓘ ile kaldı. (7) **Birleşim:**
`AppBar.tsx` tek satır (W5-ekonomi'nin dosyası) · `sk-api-kaydet.mjs` RECORDS sonu · katalog JSON'ları komşu anahtarların yanına eklendi ·
`theme-lint` Profile satırı. (8) `main`e ff orkestranın.

## 2026-10-02 · W6-topluluk — topluluk ekranları sunucudan, dal `sk-w6-topluluk` ← `origin/main` e1fee16, worktree `CryptoHighwayApp-w6-topluluk`, Vite 5199 (Opus 5.5 · High)

**Ne bağlandı.** `src/api/topluluk.ts` (Server `origin/sk` **24b2d3c7** dönüş tiplerinden, dosya/fonksiyon atfıyla): `/sk/legend`
(+`claim`, `shield`) · `/sk/council` (+`me`) · `/sk/vote` (+`POST`, `results`) · `/sk/hall` · `/sk/invite` (+`accept`) · `/sk/gift`
(+`claim`) · `/sk/gifts` · `/sk/transparency` (+`day/:day`). Hepsi oyuncu ister: oturum yoksa **istek çıkmaz**. `src/store/sunucu/topluluk.ts`:
yüzey başına tek yoklama (`holdPoll`), H'nin kalabalık anahtarının (`VITE_SK_CROWD=server`, kapalı doğar) arkasında; yazma sonrası ilgili
yüzey yeniden sorulur; oturum değişince her satır silinir. `store/store.ts`'e dokunulmadı. Ortak dürüst satır `components/community/ServerLine.tsx`
(bekleniyor · giriş gerekli · sunucuda kapalı · OFFLINE · reddetti + kod · okunamadı).
- **Legend:** bekçi/kayıt/kalkan/sonraki kesim sunucudan; koşul listesi `claim.requirements`; KEYS ya da klavye oyunda yoksa düğme **çizilmez**
  (D3), yalnız neden. `worldKeepers`/`contenders` (izleyenler satırı) kalktı. **Council:** 21 koltuk sunucudan (boş koltuk kesik çizgi), koltuğum
  `/council/me`, son 7 gün devir, sıra. **Vote:** öneriler yalnız sunucudan (D8, Reader'ın listesi); `proposals(seed)`/`pastResults` kalktı;
  ağırlık `myWeight.forgeKeyUnits` + kilit; KEYS oyunda değilse kilit alanı yok; sonuçlar gerçek ağırlık + **tavsiye** dili; eyebrow "ADVISORY".
  **Hall:** canlı sezon + kapanmış sezonların şampiyonları; şampiyonsuz kapanışın nedeni. DQ/itiraz/tasarım kartı sunucuda yok → çizilmez.
  **Invite:** kod ve bağlantı sunucunun (`cryptohighway://invite/<kod>`), misafire kod yok; davet kabulü; aşamalar. **Hediye:** alınan/gönderilen
  listesi, kodla alma, kurallar sunucudan; H2O hediyesi sunucuda kapalı → kapalı satır (çekmecede). Eski yerel `ch1.online/i/…` bağlantısı ve
  `giftCode(seed)` H2O kodu kalktı. **Şeffaflık:** ürün yolu oyunun kendi defteri (bugün canlı + 30 kapanmış gün, gün izi `/day/:day`, imza
  durumu "web doğrulamıyor" diye yazılı); geri alım rakamları Faz 3 → adı var, sayı yok; SIM_CROWD arkasındaki üretilmiş defter dokunulmadı.
- Sunucu cümleleri (koltuk nedeni, şampiyonsuz sezon, bekçi "how") ekranın kendi anahtarına eşlenir; eşleme sözleşme testinde.
- i18n: **+129 yeni EN anahtar, hepsi TR pending** (EN'e düşer, sayılır); −2 demo anahtarı (aşağıda). K6 nöbetindeki 2 `simOnly` satırı (`invite.tryDemo`, `gift.friendClaims`)
  çizim yerleriyle birlikte kalktı (anahtarlar da). `theme-lint` bilinen sızıntısı Legend 102 → 120 (aynı rgba, satır kaydı).
  `crowd-source` AST yürüyüşü yükte 5 s'yi aştı (tek başına ~2 s, tabanda da ~2 s; tam koşuda 7,3/10,7 s) → süre 60 s.

**Kanıt (HEAD):** `vitest` **49 süit · 427/427** (taban e1fee16: 376, sunucu yolu yokken 26 atlanan; liste karşılaştırması: silinen test **0**,
+51 yeni) · `tsc` 0 · `vite build` + crowd-guard **40 işaret · 0 isabet** (yeni: `:votes:` tohum önerisi, `ch1.online/i/` yerel bağlantı) ·
lint **250 uyarı, 0 hata** (taban 255) · ad taraması 0. **api-contract kaydı:** `scripts/sk-api-kaydet.mjs` ad süzgeci aldı; 10 GET kaydı
`tests/fixtures/sk-api/sk-{legend,council,council-me,vote,vote-results,hall,invite,gifts,transparency,transparency-day}.json` — 3000
(Server checkout 24b2d3c7) jetonsuz **401 INVALID_CREDENTIAL**; dört bayrak 3000'de kapalı (`SK_LEGEND/INVITES/GIFTS/TRANSPARENCY_ENABLED=false`).
`tests/api-contract-topluluk.test.ts` 40: kayıtlar → `signed-out`; oturumsuz 16 çağrı → 0 istek; 31 ayrıştırıcının okuduğu her alan
24b2d3c7 kaynağında + "her ayrıştırıcı denetlendi"; yollar/yöntemler/şemalar/ret kodları; eşlenen sunucu cümleleri. `tests/crowd-topluluk.test.ts`
(product) 11: anahtar açık + oturum yok → 9 yüzey + 6 yazma 0 istek; anahtar kapalı → hiçbir şey; oturum değişimi satır bırakmaz;
**tohum önerisi / DEMO kodu çizilmez** (ekranlar üreticiyi import etmez, yerel store'dan topluluk satırı okumaz, `ch1.online`/`GIFT H2O · IN-GAME`
yok, Şeffaflık ürün yolunda üretici yok, guard işaretleri). **Mutasyon 10/10 kırmızı + kontrol yeşil:** M1 Vote `proposals(seed)` · M2 auth'suz
legend okuma · M3 sunucuda olmayan alan · M4 yerel bağlantı · M5 ürün yolunda demo adres · M6 eşlenen cümle kaydı · M7 anahtar yok sayıldı ·
M8 Legend yerel store · M9 oturum değişince satır kalır · M10 sözleşmesiz ayrıştırıcı; **build mutasyonu 2/2** (`:votes:`, `ch1.online/i/`
dist'te → crowd-guard exit 1). Hepsi geri alındı.
**Kareler** `karne/web/w6-topluluk/` **30**: legend · council · vote · hall · invite · transparency × EN/TR × 393 (DPR 2, dokunmatik)/masaüstü
1280 (24) + M0 yan yana 6 (`yanyana-*-393.png`, M0 `m0/sk/shots/*.png` ↔ web 393). Headless Chrome CDP, Vite 5199 varsayılan env (anahtar
kapalı = bugün oyuncunun gördüğü): her ekran dürüst "giriş gerekli" satırı; konsol hatası 0, yatay taşma 0, yasak sözcük 0. Yan yana Vote:
M0'da tohumdan öneri + ağırlık ("Genesis Winter 37.8%"), web'de yok.

**Açık:** (1) **200 gövdeleri ölçülemedi**: oturum (W3/G) yok; ayrıştırıcılar yalnız sunucu kaynağına karşı doğrulandı. (2) **Hediye gönderimi**
api + store'da (`sendGiftOnServer`), ekranda düğme yok: eşya envanterde seçilir (W5-ekonomi) ve arkadaş listesi (`/friends`) bağlanmadı → D3
gereği çalışmayan düğme çizilmedi. (3) TR: 129 yeni anahtar pending (KARAR 23 kapısı). (4) Kalkan (`/legend/shield`) yalnız api'de: sunucu her
zaman 409 `SHIELD_FROM_CRAFT_ONLY` (kural ucu), ekran kuralı metinle gösterir. (5) Gün imzası (Ed25519) web'de doğrulanmıyor: DTO dolar
taşıyor, imzalanan kanon mikro-P1X → istemci kanonu kuramaz; ekran bunu yazar. (6) Hall puan birimi sunucuda tanımsız (kulvar kaynağı
kurulu değil) → "score N". (7) Kullanılmayan katalog anahtarları silinmedi (hall DQ/tasarım, vote eski metinler, legend `watching`). (8) `main`e ff
orkestranın.

## 2026-10-02 · W8 — M4 oyunları sunucuya (LFK · LSA · Merge Fall · Arena · BTC Fall v2), dal `sk-w6-m4` ← `origin/main` e1fee16, worktree `CryptoHighwayApp-w6-m4`, Vite 5200 (Opus 5.5 · High)

**Sözleşme = Server `origin/sk` 24b2d3c7** (yerel 3000 aynı checkout). Sahte gövde yok (D3): yanıt yoksa `null`, satır uydurulmaz.
- `src/api/m4.ts`: `/sk/lfk/*` (`{data}`) · `/sk/merge-fall/*` · `/sk/arena/*` · maç pozisyonu = terminalin kendi uçları + `matchId`
  (çıplak) · `/photon/mergefall/v2/*` (`{data}`). Ayrıştırıcılar sunucunun dönüş satırlarından, dosya/fonksiyon atfıyla.
  `client.ts`'e tek sözcük: `method` + `PATCH | DELETE` (kuyruktan çıkış `DELETE /sk/arena/queue`).
- `src/store/sunucu/m4.ts`: yoklamalar (`holdPoll`), `sk` konusu + `sk:match:<id>` odaları **H'nin tek oyun soketinde**
  (`subscribe {topics:['sk'], skRooms}`; soket yeniden kabul edilince odalar yeniden yollanır), eylemler, `whyKey` (red → dürüst
  satır). **Kapılar:** kendi koşun/skorun = oturum; başka oyuncu (kurul, rakip, koltuk) = oturum **ve** `CROWD_SOURCE='server'`
  (KARAR 21). Oturum yokken hiçbir M4 isteği/soketi çıkmaz. `store/store.ts`'e dokunulmadı.
- **LASER** `screens/lfa/laserRun.ts`: sunucunun `replayLaser` adımları **sürekli zamanda** (hedef tam çizelge anında doğar, tam
  `bornAt+life`'ta söner, combo tam `windowEnd`'de kırılır; basış kendi anında, o ana kadarki iç olaylardan sonra). Eski kare-zamanlı
  doğum her hedefte birkaç ms kayıp `LASER_REPLAY_MISMATCH`e giderdi. `ReflexGame` yerel ve sunucu koşusunu **aynı motorla** oynar;
  oturumla geri sayım sırasında `POST /laser/start` (sunucu tohumu, `targetSeed`, hesabın donanımı), bitişte defter → sunucu sonucu
  (not/puan/gold/drop sunucunun; 422 = VOID satırı; ağ hatası = "tekrar gönder"). 393'te başlangıç/sonuç kartı klavyeden
  taşıyordu (prototipten beri) → kart açıkken kutu `min-h-[360px]` (yalnız telefon).
- **LFK sayfası** (`screens/lfa/ServerLfk.tsx`, oturum + `/sk/lfk/me` varken): kurul, son koşular (VOID dahil), eşyalar (tak/çıkar;
  `+`/reforge kapalı, `FORGE_NOT_OPEN` + sunucunun `requires` metni yazılı), **LSA odak seansı** (1.000 $ bankrol + batarya sunucudan,
  işlemler terminal uçlarından seans `matchId`'siyle, güçler, erken bitiş, 2 s'de bir seans okuması — vade gelince sunucu bitirir).
- **Merge Fall**: oturumla sunucu tohumu + sunucunun oyun öncesi 60 s BTC örnekleri hızı ısıtır; hamle defteri `{i, col}` (taşan
  kapak dahil); bitişte sunucunun yeniden kurduğu skor/gold/VOID nedeni/`PENDING_M2` drop'lar. Sunucu oyununda sunucu sunumcu PAL
  zorlaması ve yerel kozmetik bahşişi yok. Kurul + oyun listesi sunucudan.
- **Arena** (`screens/arena/ServerArena.tsx`; `ArenaDuel`/`ArenaRoyale` sarmalayıcı, yerel kod aynen): **dürüst kuyruk** — gerçek
  bekleme, gerçek ELO penceresi, aynı süreyi bekleyen gerçek sayı; tek başınaysan "bot yok, gerçek oyuncu gelince başlar". Canlı
  düello/royale sunucudan (fiyat yoksa equity/PnL `null` → "…", sıfır yazılmaz), işlem terminal uçları + `matchId` (tüm maç nakdi
  teminat, `mode: fun`, iOS `ac()` ile aynı), pes et (iki basış), koltuk al/bırak, geçmiş, kurul, ELO/lig başlıkta. Biten maç son
  görünümüyle durur (saniyede bir sorulmaz).
- **BTC Fall v2** `games/btcfall/gonderim.ts` (oyun döngüsüne dokunulmadı): oturumla `v2/start` (tohum + güç stoğu) → bitişte defter
  sunucu biçiminde (`['d',i,tier,x0…1,t]` · `['m',tier−1,t]` · `['p',…]`, zaman taban ms) → sunucunun skoru/VOID nedeni.
  **Bulunan kırık:** web tohum ekleri `:drop`/`:dump`, sunucu `:btc-fall:drop`/`:btc-fall:opening` → **her web defteri `SPAWN#0`
  VOID olurdu**. `rules.ts` sunucuya hizalandı (dar, gerekçeli; `files_owned` dışı tek kural dosyası); `vektorler.json` yeni eklerle,
  açılış testi birleşmesiz tohuma (`engine-1-14`) alındı; BTC Fall metinleri nöbet gereği `btcfall` kataloğunda.

**Kanıt (HEAD):** `vitest` **52 dosya · 415/415** (sk-core **18 dosya · 152/152** vektör dahil) · silinen test **0** (+35 `it`) · `tsc` 0 ·
lint **0 hata** (271 uyarı; yeni 17 = sınıf adı/i18n anahtarı kalıbı yanlış-pozitifi) · `vite build` OK + **crowd-guard 0** · ad 0.
- **Sunucuyla birebir (sunucunun kendi dosyaları, `tests/fixtures/server/`, import satırı dışında harfi harfine — testle sınanır):**
  LASER 4 oyuncu tipi × 25 = **100 koşu** `replayLaser`'da puan/vuruş/sönme/yanlış/combo/not/gold/drop **aynı** · Merge Fall **40 oyun**
  `mfReplay`'de skor/kademe/PAL/tahta aynı · BTC Fall motorla oynanmış **24 koşu** (12 güçlü) `btcFallDenetle`'de geçerli, skor aynı;
  sunucunun `btcfall-vektor-01` vektörü web'de aynı.
- **Kayıt** `tests/fixtures/sk-api/m4-*.json` 7 GET (`SK_API_ONLY=m4-`; token yok → hepsi gerçek **401 INVALID_CREDENTIAL**) +
  `tests/api-contract-m4.test.ts`: sunucu kaynağında alan alan (LFK, Merge Fall, kurul, arena, terminal maç pozisyonu, BTC Fall v2,
  WS `sk:update`/`sk:match:` deseni), zarf denetimi, ayrıştırıcılar · `tests/crowd-m4.test.ts` (product): oturumsuz 14 eylem + maç
  işlemi → `signed-out`, **0 istek, 0 soket**; kalabalık kapalıyken oturum kendi oyununu oynar ama başka oyuncu görmez.
- **Mutasyon 10/10 kırmızı:** LASER kare-zamanlı doğum · basışta iç olay işlenmedi · basış anı kıskaçsız · BTC Fall birleşme kademesi
  doğanla · ham x · eski açılış eki · boş süpürme hep çıplak · kalabalık kapısı düştü · oturumsuz "kendi oyunu" · build'de kalabalık
  açık → crowd-guard 37 işaret · (ilk koşuda boş süpürme mutasyonu **yeşil kaldı** → test eklendi, sonra kırmızı). Hepsi geri alındı.
- **Kareler** `karne/web/w6-m4/` **28**: lfk · merge-fall · arena-duel · arena-royale · btcfall × EN/TR × 393(DPR 2, dokunmatik)/masaüstü
  (20) + LASER sonucu (EN masaüstü, TR 393) + Merge Fall sonucu (EN masaüstü) + M0 yan yana 4 (lfa, merge-fall, arena-duel,
  arena-royale; BTC Fall M0'da yok). Her karede konsol hatası 0, yatay taşma 0, yasak sözcük 0; oturumsuz sonuç satırı "this run
  counts in this browser only" görünür. Gerçek tarayıcı ağ kaydı: beş ekranda (oyun başlatılınca da) **M4 isteği 0**, yalnız açık uçlar.
- `olcum.json` aynı klasörde.

**Ölçülemedi:** (1) **iki hesapla canlı düello/royale, oturumlu LASER/LSA/Merge Fall/BTC Fall gönderimi** — web'de oturum yok
(G'ye bağlı); ayrıca yerel 3000'de `SK_LFK/MERGE_FALL/ARENA/BTC_FALL_ENABLED=false` (oturum gelse bugün `closed` → yerel oyun +
"bu oyun sunucuda henüz açık değil" satırı). Sunucu ekranlarının karesi bu yüzden yok. (2) 200 gövdeleri canlı görülmedi; ayrıştırıcılar
sunucu kaynağıyla sınandı. (3) TR: yeni 93 `m4` + 6 `btcfall` anahtarı `pending` (EN'e düşer; KARAR 23 kapısı zaten kapalı).

**Açık:** (1) Odak seansı sayfa yenilenirse açık pozisyonun kimliği istemcide yok (terminal listesi maç pozisyonlarını göstermez);
yeni işlem `POSITION_OPEN` der, seans sonunda sunucu kapatır — `GET /sk/lfk/focus/:id` pozisyonu dönerse (Server) çözülür.
(2) LASER 422'nin `details.reason`ı (DEAD_TARGET…) `client.ts` gövdesinden okunmuyor → ekranda kod yazılı, neden değil.
(3) `client.ts` `method` satırı W4-yazma (terminal) dilimiyle aynı satır olabilir: birleşimde aynı değer. (4) `scripts/sk-api-kaydet.mjs`
`RECORDS` sonuna 7 satır + `SK_API_ONLY` filtresi. (5) BTC Fall yerel koşu listesi hâlâ cihazda (`storage.ts`); sunucu koşuları için
liste ucu yok. (6) `main`e ff orkestranın.

## 2026-10-02 · W-izi — KAYNAK İZİ + ⓘ temizliği + BTC Fall ⓘ (denetim #41) — dal `sk-w6-iz` ← `origin/main` e1fee16, worktree `CryptoHighwayApp-w6-iz`, Vite 5201 (Opus 5.5 · Medium)

**(1) ⓘ temizliği (iOS `SKBilgiSayfasi`/`SKBilgiKatalog` ile aynı).** Sheet artık iOS bölümlerini iOS sırasıyla çizer: WHAT IT IS ·
HOW IT WORKS · IN THIS GAME · TRADE-OFFS · LIVE VALUES · SOURCE TRACE · DONE. **Karar satırı ("Decision ref"), ürün satırı (Pro world /
`urun`, `urunKarari`) ve zincir rozeti (ON-CHAIN · SOLANA) çizilmez — ve aynalanmaz da:** `info-tr-al.ts` üç inşaatçı notunu
(`urun`, `kararRef`, `zincir`) okumaz; `structure.json` = `{ group }`, `InfoEntry` = `{ title, what, how, inGame, tradeoffs? }`
("okunmayan alan ekrana düşemez", iOS kuralı). Yan etki: hiç çizilmeyen **197 ürün satırı TR pending'den çıktı** (info pending
296 → **99** = 35 `btcfall` TR bekliyor + 64 web override). Bölüm etiketleri Server `bilgi:*`'dan TR'li (NEDİR · BU OYUNDA · TAMAM);
bayat 7 etiket (connects/product/here/decision/chain.*) silindi. İşsiz kalan web tablosu da gitti (K6 emsali "işsiz kural silinir"):
`surfaceDecision` + `decisionRules`, K6'nın iki ürün-satırı kuralı ("simulated order book", "simulated with virtual dollars"),
13 ürün satırı KARAR 22 istisnası (`keep` …`.connects.product`). Bu, DURUM K6 açık (3)'ün `strike.result.kararRef` "demo player field"
maddesini de kapatır (karar satırı artık hiç yok).

**(2) KAYNAK İZİ (DERSLER KARAR 13) — `src/components/kaynak-izi/`.** `TraceCode` (değer rozeti: 8 karakter, etiket rolü, 44 px dokunma),
iki kademeli balon (`TraceLayer`, iOS `SKIzBalonu` durum makinesi: 1 → kısa cümle + "TAP AGAIN: SOURCE TRACE" · 2 → DURUM rozeti,
UYUŞMUYOR'da iki sayı, KAYNAK, BELGE (yalnız https, yeni sekme), ERİŞİM, ÖLÇÜLDÜ, CANLI (`/sk/kaynak-izi/:kod/canli` o an), GERÇEKTE,
HOW IT WORKS sayfa bağları, İZ KODU · 3. dokunuş/dışarı kapatır; tek balon), ⓘ **SOURCE TRACE** bölümü. Kayıt H'nin `sync.ts`'inin
doldurduğu `useServer.trail`'dan; yoksa dokunuş bir kez daha ister, olmazsa **OFFLINE · SOURCE TRACE WHEN CONNECTED** (söz yalnız
tutulabilirken). Sayfa → kod tablosu `src/content/info/trace.json`, **Server kaydından üretilir** (`info-tr-al.ts`, iOS
`izler.py` ile aynı kural): **73 sayfa / 124 bağ = iOS `SKKaynakIziSayfalari` birebir** (Server 24b2d3c7'de iki yoldan ölçüldü) +
kaydın 158 kodu. Etiketler Server `iz` grubunun **birebir kopyası** (`src/i18n/{en,tr}/iz.json`, parite testi korur; TR hazır).
Parser Server'ın tam oyuncu kaydını okur (`gercek_karsilik`, null tarihler; eskisi tarihsiz belgeyi düşürüyordu). Ekranda değer
rozeti: landing BTC fiyatı yanında `FKEZ4MKK` (iOS'un Pro fiyat kartındaki aynı kod). Balon sahnesi: sayfa = `root`, ⓘ sheet
kendi `info` sahnesi (sheet kapanmaz, Escape önce balonu kapatır, masaüstünde balon sheet sınırında kalır).
⚠ **Karede yakalanan kusur:** SOURCE TRACE akışında ikinci satır kodunun dokunma alanı birinci satırın üstüne biniyordu (FKEZ4MKK'ya
dokunuş FK7FSBQG'yi açtı). Düzeltme: akışta her kod kendi 44 px satırı (`inFlow`), balon görünen yazıyı gösterir, isabet düğmenin
kendi kutusuyla. Nöbette (M7).

**(3) BTC Fall ⓘ.** Server evindeki 5 sayfa ekrandan açılır: başlık `btcfall.page` · SCORE `btcfall.score` · NEXT + THE LADDER
`btcfall.tiers` (iOS'la aynı yerler) · POWERS `btcfall.powers` · RUN OVER `btcfall.gameover`. TR `btcfall` Server'da bekliyor → EN'e
düşer, sayılır (35). **Web override (5 × `connects.here`):** web BTC Fall OFFLINE (koşu cihazda kalır, gönderilmez, ödeme yok) ama
Server metni "sunucu sayar/öder" diyordu; IN THIS GAME satırı web'in yaptığını söyler (K9/K9b emsali). Web sunucuya koşu
gönderdiği gün override'lar silinir.

**Nöbet** `tests/kaynak-izi.test.ts` **15**: çizilen sheet 203 sayfa × EN/TR — Server kataloğundaki 400 ürün/karar notundan hiçbiri,
"Decision ref/Design doc/ON-CHAIN · SOLANA/Pro world" yok (Server dosyalarından okunur; yoksa kırmızı = ölçülemedi) · katalogda not
anahtarı ve okuyan ürün kodu 0 · iOS bölüm sırası + TR etiketler · tablo = kayıt (sayı, sayfa, kod) · kodlu sayfa hepsini çizer,
kodsuz çizmez · ters bağlar · akış dokunma alanı · ekrandaki her kod kayıtta · balon 1→2→kapalı, canlı unutulur · 1. kademe sözü ·
2. kademe alanları + UYUŞMUYOR iki sayı · TR · CONNECTING/OFFLINE/KAYITTA YOK · tam kayıt parser'ı · BTC Fall 5 düğme.
`info.test.ts` + `urun-yuzeyi.test.ts`: `it` silinmedi; karar/ürün satırı denetleyen 6 iddia "çizilen alanlar"a ve "not yok"a
yöneltildi (konu kalktı), K6 kural sayısı iddiası `k6.en = []`.
**Mutasyon 12/12 kırmızı + kontrol yeşil** (`karne/web/w6-iz/mutasyon.txt`): M1 karar satırı çizildi · M2 betik zinciri yeniden
aynaladı · M3 betik ürün satırını aynaladı · M4 okuyucu ürün satırı okudu · M5 çizilen satır = Server notu · M6 SOURCE TRACE düştü ·
M7 akış dokunma alanı çakışması · M8 OFFLINE'da söz · M9 kayıtta olmayan ekran kodu · M10 BTC Fall düğmesi silindi · M11 tablo elle
düzenlendi (+ `info:check` exit 1) · M12 UYUŞMUYOR gerçek sayıyı sakladı · kontrol: yalnız yorum.

**Kanıt (HEAD):** `tsc` 0 · `vitest` **48 dosya · 391/391** (taban e1fee16 aynı ölçümle **376** → +15 yeni, silinen 0) · `vite build`
OK + crowd-guard 0 isabet · lint **0 hata**, 256 uyarı (taban 255; +1 `code="FKEZ4MKK"` literal'i, nesir değil) · `info:check` 0 bayat
(Server `origin/sk` **d0a4f1dc**; 24b2d3c7 → d0a4f1dc içerik farkı 0) · ad taraması 0. **Canlı karşılaştırma:** yerel 3000 açıktı →
`/sk/kaynak-izi` 158 kod = tablonun kaydı birebir, `/canli` (BA57ZPK3) 200. Kareler `karne/web/w6-iz/` **37**: ⓘ terminal.feed +
BTC Fall sayfası EN/TR × 393/masaüstü · sheet içi FKEZ4MKK 1./2. dokunuş EN/TR × 393/masaüstü · landing değer rozeti 1./2. (EN/TR 393 +
EN masaüstü) · UYUŞMUYOR UCFVRK48 · OFFLINE 1/2 (istek bilerek kesildi) · BTC Fall ekranı EN/TR × 393/masaüstü · **iOS yan yana 7**
(değer rozeti 1/2 EN, 2 TR, sheet içi 2, ⓘ terminal.feed, OFFLINE 2, BTC Fall ekranı). Her karede konsol hatası 0 (OFFLINE ikilisinde
yalnız kesilen istek), yatay taşma 0, inşaatçı notu 0, balon görünür alanda (`kareler.json`).

**Açık / orkestraya:** (1) `crowd-source` "behind the gate" testi yük > ~650'de 5 sn'yi aşıyor — **taban e1fee16 da aynı yükte 2/2
kırmızı** (yük kaynaklı, W-A1 notu); son tam koşu (yük 257) yeşil. (2) **iOS BTC Fall ⓘ sheet karesi yok → ölçülemedi**; yan yana yalnız
BTC Fall ekranı (`IOS-btcfall/karne/m4`). M0 yan yana alınmadı (M0 taslağı kararRef basıyordu; referans iOS). (3) Ekranda değer
rozeti yalnız landing fiyatı; öteki web değerleri (ücret, arcade havuzu…) kayıttaki değerle aynı olduğu ölçülmeden rozet almaz
(uydurma kaynak yok) — her biri ayrı dilim. (4) Server'a: `btcfall` hâlâ dizin dışı (`elYazisi`'nde değil) + TR bekliyor. (5)
**Birleşim:** paralel w6 dilimleri `info.json`/`tr-pending.json`/`surface-map.json`'a dokunursa çakışma = birleştiren `npm run info:al`
koşar (betik tek kaynak), sonra `info:check` 0. (6) `main`e ff orkestranın.

## 2026-10-01 · K6 + marka aynası (KARAR 22 · 24) — dal `sk-w5-k6` ← `origin/main` 344ec8a, worktree `CryptoHighwayApp-k6`, Vite 5193 (Opus 5.5 · Medium)

**(1) Marka aynası.** ⓘ `npm run info:al` Server `sk-marka` **86ee3f2b**'ye karşı (`SK_SERVER_DIR=../Server-marka SK_SERVER_REF=86ee3f2b…`;
Server'a yazılmadı). **203 sayfa** = 192 çıkarılan + 6 el yazısı `ch.*` (`index.elYazisi`) + 5 `btcfall` (Server dizini saymıyor:
`kaynak: "el"` işareti yok, yalnız `tr.bekleyen` adlıyor). Betik bu anlama uydu; `btcfall` `OUTSIDE_INDEX`te adlı, dar, **kendiliğinden
kapanan** istisna (Server `elYazisi`na alınca betik kırmızı → satır silinir). `source.json` `handWrittenGroups` + `outsideIndex` yazar.
Manifest artık var → sheet etiketlerinin TR'si Server'dan (pending 7 kaldı). El yazısı sayfada **ürün satırı yok** (Server kuralı) →
`connects.product` isteğe bağlı, sayfa satırı gizler (eskisi anahtarın kendisini basardı). Tablo (`surface-map.json`): kurallar = Server
sözlüğü **sırasıyla** (EN 41 · TR 24; +5: EN "in Phantom too" · TR `Jupiter'daki` · `Phantom'da da` · `Jupiter Send` · `Jupiter Perps'in`)
+ web'in 2 K6 kuralı sonda. **Büyük/küçük harf duyarlı** (`gu`): TR `trial.*` "kora döner" artık bozulmuyor; büyük harfli etiket
("IN PHANTOM", "JUPITER PERPS · FLOW", "GIFT H2O · JUPITER SEND") ayrı geçişte yalnız eşleşme tamamen büyük harfse yakalanır; nöbet büyük
harfli adı da arar. `keep` Server `koru` ile eşit (TR +2: `Jupiter fiyatları`, `Jupiter Perps'in tavanı`; bayat `events.page.how.2` −1).
`keep.decisionRef` (8 bayat başlık) **kalktı**; karar satırı artık istisnasız. Prototip kuralları (5 EN + 3 TR) işsiz kaldı → silindi
(agent.json'daki iki "this prototype" doğrudan düzeltildi).

**(2) K6 · canlı dil.** demo/simulated/fake/mock/prototype (+ "sim", TR demo/simül/sahte/prototip), oyuncunun okuduğu her yerde.
KARAR 24 diliyle yeniden yazılan (EN; TR anahtarları pending, EN'e düşer): cüzdan `WALLET · VIRTUAL $` · "at fixed in-game prices" ·
"This wallet exists only in this browser" · kart "Nobody can alter this card" · ajan "> not sent to Solana: the web game has no chain" ·
konsey `ON THE TABLE · EXAMPLES` · kilit notu "(On the web, nothing is on chain.)" · davet `YOUR LINK · NOT LIVE YET`, `INVITE CODE · IN-GAME`,
"(a web-only rule for now)" · QR yükleri `GIFT H2O · IN-GAME · <kod>`, `satoshis-keyboard-in-game:` · ⓘ override'ları: landing "Your
balances are virtual $. Where a mode still draws its own prices or results in the web build, its screen says so." (eski "realistic demo
data" K9'dan sonra yanlıştı), "no price is made up", "in-game signature" · canlı değer satırları (`live/account.ts`) · oy pazarı
ayrıntısındaki **uydurma organic score sayıları** → "Bar: … The web does not read these yet." · Server ürün satırları tabloyla "the
in-game order book", "run with virtual dollars" · karar satırı `decisionRules` "demo player field" → "player field".
**Bilerek kalan (nöbette TAM ifade + neden, kaybolursa kırmızı):** `threat` "fake accounts"/"sahte hesap" ×5 · `negation` "no fake
discounts"/"sahte indirim" · `generated` — web'in hâlâ ürettiği içeriğin dürüst etiketi; kelimeyi silmek üretildiğini saklardı (KARAR 24 b):
Manipülasyon motoru (`SIM` rozeti, `sim/manip-market.ts` 12 ad/birim, `live/growth.ts` "Sim price", `store/engine.ts` 2 tost — H'nin
dosyası, dokunulmadı) · üretilmiş maç/makro olayları (`sim/events.ts` 5 dize, K4) · `simOnly` — yalnız SIM_CROWD arkasında çizilen 4 katalog
anahtarı (şeffaflık DEMO DATA/demo accounts, davet demo friend/claims; kapı regex'le ve "tek çizim" ile denetlenir) + `sim/chat.ts` 1 satır.

**Nöbet** `tests/urun-yuzeyi.test.ts` 11 → **18**: KARAR 22 (büyük harfli ad dahil) · kora/case · Server kural aynası (sayı + sıra + 5 kural) ·
KARAR 24 karar satırı istisnasız · K6 katalog / ⓘ (karar satırı dahil) / kaynak dizeleri (TypeScript AST: literal, şablon, JSX metni;
tek parça tanımlayıcı atlanır) / bayat istisna + SIM_CROWD kapısı / KARAR 24 dili. `tests/info.test.ts` 203 sayfa + el yazısı kuralı.
**Mutasyon 14/14 kırmızı + 1 kontrol yeşil:** M1 kurallar `giu` · M2 büyük harf geçişi yok · M3 `WALLET · DEMO` · M4 "realistic demo data" ·
M5 kaynakta 'demo wallet' · M6 karar kuralı silindi · M7 TR veri kaynağı istisnası silindi · M8 K6 ürün satırı kuralı silindi · M9 olay
metni değişti, istisna kapanmadı (bayat) · M10 + M14 simOnly anahtar kapı dışında (M14 önce **yeşil kaldı** → "tek çizim" kuralı eklendi,
sonra kırmızı) · M11 uydurma skor geri · M12 el yazısı sayfaya ürün satırı zorunlu · M13 betikte `btcfall` istisnası silindi (exit 1) ·
kontrol: yalnız yorum değişikliği yeşil. Hepsi geri alındı.

**Kanıt (HEAD):** `vitest` **38 süit · 319/319** (taban 312) · `tsc` 0 · `vite build` OK + crowd-guard 0 · lint **254 uyarı, 0 hata**
(taban aynı) · `info:check` (aynı env) 0 bayat · deploy self-test 14/14 · ad taraması 0. Kareler `karne/web/k6/` **24**: landing · ⓘ
landing · cüzdan · ⓘ cüzdan — EN/TR × 393/masaüstü (16) + ⓘ TR "kora döner" 393/masaüstü + davet EN 393/masaüstü + konsey, oy (masaüstü
EN) + M0 yan yana 2 (cüzdan, davet). Headless Chrome CDP, 393 DPR 2 dokunmatik; yerel 3000 açık → fiyat LIVE. Her karede konsol hatası 0,
yatay taşma 0, yasak sözcük 0 (oy'daki 6 "Jupiter verified" KARAR 22 c). M0 notu: M0'da SK cüzdan/davet yalnız **stilsiz parça**
(`m0/sk/*.html`, prototip DOM'u) — yan yana kare metin kanıtıdır ("WALLET · DEMO", "IN PHANTOM", "Kora pays…"), görsel eş değil.

**Açık / Server'a ve orkestraya:** (1) **Manipülasyon ekranı kendi ⓘ'siyle çelişiyor:** Server ⓘ (M3) "sKEYS… not in the game · real
players only · no house market maker" diyor; web ekranı hâlâ `sim/manip-market.ts` sentetik motorunu (çapa + bot) çiziyor. `SIM` etiketi
tek dürüst işaret; kapanışı KARAR 21 yolu (sunucu piyasası ya da boş hâl) — DURUM K9 açık (1). (2) `sim/events.ts` üretilmiş olaylar (K4).
(3) Server'a: `btcfall` ⓘ grubu dizinde sayılmıyor (`kaynak: "el"` yok) · `strike.result.kararRef` "demo player field" + `launch.graduation`/
`manip.page` `urun` "simulated" → Server sözlüğüne alınırsa web'in 3 kuralı işsiz kalır. (4) TR sheet etiketlerinden 7'si pending; EN etiket
TR büyük harfle "WHERE İT CONNECTS" çiziliyor (KARAR 23 kapısı kapalı, TR listelenmiyor). (5) **Birleşim:** paralel K9b manip/launch/events
etiketlerini değiştiriyorsa bu dalın `generated` istisnaları bayatlar → nöbet kırmızı verir (tasarım gereği); birleştiren o satırları siler.
(6) `main`e ff orkestranın.

## 2026-10-01 · W-A1 — `@ch/sk-core` doğdu (`packages/sk-core`), dal `sk-w5-core` ← `origin/main` 344ec8a, worktree `CryptoHighwayApp-core`, Vite 5194 (koşulmadı: arayüz değişmedi)

**Ne taşındı (kopya yok, `git mv`):** `src/sim` 37 saf modül → `rules/` (**45 dosya %100 aynı içerik**; istisna `agent.ts` %99:
`t` artık paylaşılan `i18next` örneğinden, peer `^25.4.2`) · `rules/candles.ts` = `Candle` + `applyTick` (web `sim/candles.ts`
akış kısmını tutar) · `src/core/{rng,sha256,format}` → `core/` · `src/config/*` 7 → `config/` (+ `embed.ts`: RN kabuğunun UA ve
köprü adı; web `core/embed.ts` onu okur) · `content/msg.ts` (Msg) · `theme/{palette,tiers}.ts` (iki temanın ham renkleri, diff 0;
web "hangi tema" seçimini tutar ve yeniden ihraç eder) · `ports/` (Storage·Clock·Audio·Haptics·Toast·Scheduler·Analytics, her
şekil bugünkü koddan; Haptics iOS SK'nın 5 stilinden) · `src/platform.d.ts` (paketin istediği tek iki global).
**Web paketi kaynaktan okur:** `tsconfig` `paths` + Vite/Vitest alias (`scripts/sk-core-alias.ts`); npm workspaces; kök
`vitest` projelerine `packages/sk-core` eklendi → `npm test`/CI 180 vektörün hepsini koşmaya devam eder.
**Web `src`’de değişen 94 dosyanın 89’u yalnız import satırı** (denetlendi: import dışı satır 0); bilinçli düzenlenen 5: `sim/candles.ts`,
`core/embed.ts`, `theme/{theme,palette,tiers}.ts`; ayrıca beş kaynak nöbetinin tarama kökü (aşağıda) ve kurulum dosyaları.

**Kanıt (2026-10-01, load avg 300–550):** paket **152/152** (18 dosya) · web + paket **312/312** (taban 312; 43 dosya) ·
`tsc` web 0 · paket `tsc` **5.8.3** 0 · `core:build` tsup ESM+CJS + tsc 5.8 `.d.ts` 0 · web `build` 0 + crowd-guard 0 isabet ·
lint **254 = taban 254** (paket 0) · ad taraması 0 · web dist JS 1.940.013 → 1.940.229 bayt (+216) · yalc ile kazıma tüketicide
CJS+ESM çalışır, `sha256("abc")` doğru, TS 5.8.3 + `@react-native/typescript-config@0.81.0` birebir ayarlarıyla tip denetimi 0.

⚠ **180'in 28'i web'de kaldı (gerekçe: paralel dilimlerin dosyası):** `cutoff` 9 + `m6`–`m9` birer (4) `store/cutoff.ts`
`buildCutoffRecord`'a bağlı (H'nin dosyası; gövde taşımak import dışı değişiklik olurdu) · `m9-store` 5 + `trial` 4 zustand
store · `info` 5 ⓘ içeriği (K6 değiştiriyor) · `core` 1 saat (H `core/clock.ts`'e sunucu ofseti ekliyor → saat web'de kaldı,
pakette `ClockPort`). m6–m9 dosya ikiye bölündü: kural vektörleri pakette, tek kesim vektörü web'de (metin bayt-bayt aynı).
⚠ **Nöbet kapsamı korundu:** `crowd-source` (KARAR 21), `urun-yuzeyi` (KARAR 22), `theme-lint`, `info` (TR karakter),
`price-feed` (borsa adresi) artık `packages/sk-core/src`'yi de okur; anahtarlar yeni yollara (`@ch/sk-core/rules/…`,
`packages/sk-core/src/…`) taşındı. `crowd-source` "behind the gate" testi ağır yükte 5 sn sınırını bir kez aştı; aynı yükte
taban kopyası 3,1 sn, dal 1,4 sn → yük kaynaklı, iki tam koşu yeşil.
⚠ **Paket dist'inde KARAR 21:** kütüphane dışa açık üreteçleri taşır → `crowd-guard dist` 25 iz (çalışmada kapalı, boş döner).
Web bundle'ı tree-shaking ile düşürür (0). Metro tree-shaking yapmaz → RN bundle'ında ölü kod olarak kalır: **A-6 ölçer ve karar verir.**
🔀 **Birleşim tarifi (orkestra; `git merge-tree` ile ölçüldü):** `sk-w5-k6` @ 40887fd → tek çakışma `tests/urun-yuzeyi.test.ts` (2 parça) +
yol güncellemesi: K6’nın import satırı + `parseCommand` `@ch/sk-core/rules/agent`’ten · `SOURCES` = `['src', 'packages/sk-core/src'].flatMap(sourceFiles)` K6’nın
`raw` alanıyla · anahtarlar `src/sim/X.ts` → `packages/sk-core/src/rules/X.ts` (manip-market, events, chat) · `PRESENTER` içinde
`^src\/config\/scenes` → `^packages\/sk-core\/src\/config\/scenes` · `config/scenes` import deseni `@ch/sk-core/` önekini de kabul eder.
Bu çözümle birleşik ağaç (kazıma kopya) **318/319**, tek kırmızı `version.test` (kopyada `.git` yok; tabanda da aynı). K6’nın
`src/sim/community.ts` değişikliği pakete kendiliğinden aktı. `sk-w5-h` / `sk-w5-k9b` henüz commit’siz: H’nin yeni
`src/api/{sync,telemetry}.ts` `../core/clock` okur (saat web’de kaldı → sorun yok); H/K9b `src/sim/<kural>.ts` düzenlerse git yeniden
adlandırmayı izler (dosyalar %100 aynı), **yeni** `../sim/<kural>` importları ve nöbet anahtarları `@ch/sk-core/rules/…`a çevrilir.
⏸ **Açık (sırası):** `rules/cutoff` taşıması (H birleşince; +13 vektör → 165) · `api/` (H'nin Zod tipleri birleşince) · ⓘ ve
UI katalogları (K6 + Server evi §3.2) · web `src/i18n/msg.ts` → paketten yeniden ihraç (1 satır, i18n sahibi; bugün iki eş tanım) ·
`zustand` peer'i store taşınınca.

## 2026-10-01 · H — web çekirdek (W4 + W5 board/bildirim okuma + W6 sohbet/akış + W8 telemetri), dal `sk-w5-h` ← `origin/main` 344ec8a, worktree `CryptoHighwayApp-h`, Vite 5191

**K9'un `'server'` kaynağı bağlandı, bayrakla kapalı doğar.** `store/crowd.ts` `CROWD_SOURCE` = `VITE_SK_CROWD=server`
(`api/config.ts`; vite.config'te yok → build ve dev'de `'none'`). Açıkken bile oturum yoksa **istek çıkmaz**: sunucu yalnız
401 verirdi, satır ancak uydurulabilirdi. Sahte gövde yok (D3).
- `src/api/`: `client.ts` (dürüst durumlar `signed-out · closed(404) · refused(4xx+kod) · offline(5xx/ağ) · malformed`;
  `Accept-Language`; Bearer + 401'de bir kez taze token) · `session.ts` (G'nin takacağı tek giriş: `setSession({uid, handle?, token})`)
  · `ws.ts` (**tek oyun soketi**: sunucu hesap başına tek soket tutuyor, ikincisi `sessionReplaced` alır → fiyat, presence, sohbet
  aynı sokette; sunucunun ilk karesi gelmeden "kabul" sayılmaz, 1008 iki kez → `signed-out`, döngü yok) · `sk.ts` (tipler ve
  ayrıştırıcılar sunucunun dönüş satırlarından, dosya/fonksiyon atfıyla) · `poll.ts` · `sync.ts` (açılışta `/sk/time` saat ofseti
  → `core/clock.ts`, `/sk/bootstrap` bayrakları, `/sk/kaynak-izi`; oturumla presence + bildirim okuma) · `telemetry.ts` (W8:
  ziyaret başına bir `POST /logs/error` `sk-perf`, `VITE_SK_TELEMETRY=on` ile açılır, kapalı doğar). `priceFeed.ts` kendi soketini bıraktı.
- `store/`: `crowd.ts` (çevrimiçi sayı = WS `onlineCount`; Fun board `/sk/terminal/board`; kulvar board'ları `/sk/boards`) ·
  `chatRuntime.ts` (sunucu odası: `/chat/history` + `chat:message` + `chat:send`, onay `chat:sendResult`) · `events.ts`
  (**parimutuel**, DERSLER Karar (e) `DERSLER.md:157`: `/sk/events*`, oran + gerçek havuz, `POST …/position`) · `server.ts`.
- Ekranlar yalnız veri satırı, metin değişmedi: `BoardPanel` · `Leaderboards` · `ChatPanel`. Sunucu satırı klavye taşımaz →
  ikon çizilmez; sunucu mesajında tepki düğmesi çizilmez (S6 yok); sunucu satırında "flat" iddiası yok, satır açılmaz (takip/kopya
  sunucuda yok). Kline: `sim/candles.ts` geçmişi önce `/market/klines` (gerçek OHLC), yoksa eski `/market/chart`.

**Ölçülen (3000 = `Server/` checkout 07838f36; sürecin kendi commit'i dışarıdan ölçülemedi):** herkese açık 200 → `/sk/time`,
`/sk/bootstrap`, `/sk/kaynak-izi`, `/market/{prices,chart,klines}`; 401 → `/sk/terminal/board`, `/sk/boards`, `/sk/flow`,
`/sk/events`, `/chat/history`, `/users/:id/notifications`, **`/sk/cutoff/next` (sezon/kesim bilgisi de 401 → G'ye kaldı)**.
`/stats/user-count` açık ama toplam kayıt sayısı, çevrimiçi değil → kullanılmadı. Notun riski kapandı: `market:price_update`
konu istemeden her açık sokete gidiyor. Bayraklar 3000'de `SK_TERMINAL/CUTOFF/FLOW/EVENTS_ENABLED=false` → giriş gelse de bu
yüzeyler bugün `closed` (dakikada bir yeniden sorulur).

**Kanıt (HEAD bu satır):** `vitest` **41 süit · 355/355** (yeni: `api-contract` 32 = 14 gerçek kayıt `tests/fixtures/sk-api/`
[`scripts/sk-api-kaydet.mjs`, yalnız GET] + sunucu kaynağı 07838f36 alan alan + her ayrıştırıcının okuduğu alan sunucuda;
`api-live` 6 = canlı 3000: saat ofseti < 2 s, bayrak, 158 kaynak izi, 30 gerçek kline, reddedilen token → 401 → signed-out,
reddedilen soket 1008×2 → signed-out, telemetri kaydı **sunucunun kendi Zod şemasından** geçer; `crowd-server` 5 = product
projesi, bayrak açık + oturum yok → 0 istek, 0 soket, 0 satır) · `tsc` 0 · `vite build` + crowd-guard **0** (bayrak açık
build'de de 0) · lint 254 uyarı 0 hata (taban) · ad 0. **Mutasyon 6/6 kırmızı:** ayrıştırıcı yanlış alan · iki oturum kapısı
silindi · soket açılışta kabul · kaynak varsayılan açık · telemetriye fazla anahtar · oturumsuz sohbet gönderimi.
**Canlı test bir hata buldu:** ilk `ws.ts` soketi açılışta "live" sayıyordu; sunucu token'ı açılıştan sonra reddettiği için
10 ms'lik yeniden bağlanma döngüsü → düzeltildi (yukarıdaki kabul kuralı). Kareler `karne/web/h/` 10: terminal · sıralama ×
EN/TR × 393/masaüstü + M0 yan yana 2; Vite 5191 `VITE_SK_CROWD=server`, oturum yok → board/sohbet/sıralama dürüst boş, sayı yok,
sohbet girişi kapalı; ağ: yalnız açık uçlar (401 isteği 0); konsol hatası 0; taşma 0; grafik gerçek kline.

**Açık:** (1) G: oturum takılınca dolu (200) gövdeler ilk kez görülecek — bugün **ölçülemedi**. (2) Events ekran bağı K9b'nin
dosyalarıyla (metin + `sim/events.ts`); veri `store/events.ts`'te hazır. (3) `board.empty`/`boards.empty` "this web build doesn't
read yet" diyor → bayrak açılınca metin dilimi değiştirir. (4) Sunucu sohbet reddi (filtre/susturma) için metin anahtarı yok →
mesaj ekrandan çıkar; yalnız hız sınırı toast'u var. (5) `NoticeBell` sunucu bildirimlerini çizmiyor (tür eşlemesi kararı);
veri `store/server.ts`'te. (6) `PerpsFlowPanel` "Jupiter Perps" diyor, `/sk/flow` oyunun kendi büyük pozisyonları → anlam farkı,
karar KARAR 16 yolu; veri `api/sk.ts`'te. (7) Team kulvarı sunucuda kişi satırı → web takım görünümü sunucu kaynağında boş.
(8) Terminal yazma uçları (aç/kapat/TP/SL, `command.ts`, imza doğrulama) bu dilimde yok. (9) Worktree başında paylaşılan
`.git/config`'e `user.name/email` aynı değerle (`sk-proto`) yeniden yazıldı. (10) `main`e ff orkestranın.

## 2026-10-01 · K9b — üretilmiş piyasa, launch kalabalığı ve uydurma event kapısı (KARAR 29 W1–W5), dal `sk-w5-k9b` ← `origin/main` 344ec8a, worktree `CryptoHighwayApp-k9b`, Vite 5195

**K9 kalıbı, KARAR 29'un saydığı üç üreticiye:** `__SK_SIM_CROWD__` false iken her biri boş biçimini döner; silme yok,
kural testleri "rules" projesinde yaşıyor (293 yeşil).
- **W1 manip** (`sim/manip-market.ts`): `MANIP_INSTRUMENTS` boş (sKEYS… kopyaları listelenmez, etiket tablosu
  `MANIP_BY_ID` eski kayıtlar için kalır) · `basePrice` NaN (fiyat yok) · `botImpacts` [] · `crowdReaction` null ·
  `bookAt` boş · `walkBook` gerçek defteri yürür, ötesinde derinlik uydurmaz (karşı taraf yoksa dolum 0 → `too-big`) ·
  `tapeAt` yalnız oyuncunun `you`/`liquidation` satırları · `recentAlarms` [].
- **W2 launch** (`sim/launchpad.ts`): `flowsAt` yalnız sunucu (presenter) itmelerini döner — sniper/kalabalık/balina/
  zamanlı rug yok · panik satışı `panicSale` kapı arkasında · `playerLaunch` kader/hype zarı yok · holders = gerçek
  hesap (kendi lansmanında en çok sen; `youTokens` alanı). Eğri, ücret, `RUG_DROP`, RUG etiketi aynen.
- **W3 events** (`sim/events.ts`): `demoMarkets` []; kripto satırları kalır. Parimutuel → H (aşağıda sözleşme).
- **Ekran (dar istisna, K9 Legend emsali — enstrüman yokken çizilecek fiyat/defter/şerit yok):** `Manipulation.tsx`
  boşken iOS'un `.bos` hâli: "EMPTY · NO TOKEN ON THE MARKET YET" + "LAUNCH A TOKEN" + oyuncunun kendi pozisyon/kayıt
  kartları. Kopyada kalmış eski pozisyon NaN yerine **tam iade** (teminat + gold, `no-market`, board'a sayılmaz;
  store `closeManip` + engine tik). `growth.ts` ⓘ canlı satırları: "No token on the market yet".
- **W4 metin:** EN `tape.title` TAPE · `list.title` INSTRUMENTS · `trades.title` TRADES · NO NAMES (üçü iOS 2.0 satırı,
  TR onaylı kaynaktan) · manip `page.intro` balinasız · launch toast'ları sniper'sız · events intro yalnız kripto ·
  `list.loading` "No line open…" (OFFLINE'da sonsuz "Listing…" yerine) · yeni `market.empty/emptyBody/launch`.
  TR: yalnız benim anahtarlarım onaylı iOS satırıyla (5); kalanlar pending (uydurma yok). ⓘ: 9 `connects.here`
  override (manip.page/copies/market/book/position/whale, launch.status/sniper, events.page) + launch.page güncel;
  `info.json` aynı Server ref 13a91769 ile yeniden üretildi → yalnız o anahtarlar değişti (`--check` 0 stale).
  **Server'dan gelen ⓘ (what/how) dokunulmadı:** düzeltilmiş hâli Server 86ee3f2b+'da, K6 aynalaması taşıyor.

**Nöbet:** `scripts/crowd-guard.mjs` +10 işaret (`:manip:`, `manip-events`, `:reaction:`, `:book:`, `:tape:`, `:flow:`,
`:holders:`, `crowd-panic`, `Harbor City FC`, demo sonuç cümlesi). Zorla açık build: 10'u da düşer (38 işaretin 34'ü);
gerçek build **0**. `tests/crowd-market.test.ts` (product): 14 test.
**Mutasyon (16 + 1):** M1 botImpacts · M2 crowdReaction · M3 bookAt · M5 tape · M9 basePrice · M10 flowsAt · M11 holders
zarı · M12 panik · M15 demoMarkets → test **kırmızı + build guard FAIL**; M4 walkBook derinliği · M6 tape süzgeci · M8
enstrüman listesi · M13 kader zarı · M14 gerçek holders · M16 store iadesi → test **kırmızı**. M7 (recentAlarms kapısı)
tek başına **yeşil kaldı**: liste boşken süzecek şey yok (eşdeğer mutant); M7+M8 birlikte → kırmızı. Hepsi geri alındı.

**Kanıt (HEAD bu satır):** `vitest` 38 süit · 326/326 (rules 293 + product 33) · `tsc` 0 · `vite build` OK + crowd-guard
0 (38 işaret) · lint 255 uyarı, 0 hata (taban 254; +1 = yeni `to="/launch"` rota literali, aynı sınıf) · ad taraması 0.
⚠ Kararsız test (benim değil): K9'un `crowd-source` AST testi yük altında 5 sn sınırını aştı (5,69 sn; 4 koşuda 1);
K6 dalında süre artırılmış, birleşince kapanır.
Kareler `karne/web/k9b/` 21: manipulation · events · launch × EN/TR × 393/masaüstü (12) + launch-trades × 4 (20 sn sonra
işlem listesinde yalnız kendi DEV alımı, HOLDERS 1) + launch boş, events OFFLINE, eski pozisyon iadesi (toast + CLOSED
$0.00; bakiye 10.000 $/300 gold → aynı) + M0 manip + `yanyana-manipulation-393`. Yerel 3000 açıktı → fiyatlar LIVE.
Her karede tek `@` ad oyuncunun kendisi; taşma 0; konsol hatası 0. M0 taslağı prototip yakalaması (VIRTUAL COPIES,
"of 1,100"); iskelet aynı, fark yalnız KARAR 29'un kaldırdığı kart.

**H için sözleşme (W3 parimutuel + manip, KARAR 29 d):**
1. Events: web `useYesCents` (`Events.tsx:27-38`, `lineYesCents` normCdf) → Server `/sk/events*` **oranı** (fiyat değil);
   kural `sk-etkinlik/etkinlik.rules.ts` (arcade `settle()`; kazanan tarafta stake yoksa/fiyat tam çizgide → iade, D1).
   Pencere de Server'ınki: 00:00 UTC listele · 12:00 kilit · ertesi 00:00 çöz (web bugün "bir sonraki saatin ertesi").
   Geçişte yerelde kalmış çözülmemiş demo event'ler (`simulatedYes`, eski kayıt) iade ile kapatılmalı (`engine.ts:239-242`
   bugün onları tohum sonucuyla çözüyor). K9b'nin `events.page.connects.here` override'ı o gün kalkar.
   ⚠ Birleştirme sırası: K6'nın aynaladığı Server `events.page.how.1` "There is no price… one pool" der; web ekranı H'ye
   dek fiyat gösterir → H events, K6'yla birlikte ya da önce; değilse geçici override.
2. Manip: enstrüman = `GET /sk/manip/instruments` (gerçek lansmanlar); pozisyon eğriden alımla açılır, yalnız long
   (`manip.service.ts:468` `egriIslemi`, `SHORT_NOT_AVAILABLE`); defter/şerit/balina = gerçek. Web `MANIP_INSTRUMENTS`
   (kopyalar) boş kalır; ekran sunucu görünümünü iOS `SKManipulationEkrani` gibi okur. Yerelde bu kuralın ikinci bir
   kopyasını yazmadım (KARAR 29 d "iki tarafta farklı şema kırılır") — "enstrüman = kendi lansmanların" bu yüzden
   H'yle gelir; ara hâl dürüst boş.
3. Launch: `holders` sunucunun gerçek sayısı; `TokenState.youTokens` yalnız yerel ara hâl.

**Birleştirme notları:** W-A1 `src/sim/*` → `packages/sk-core/src/rules/*` taşıyor (%100 ad değişikliği): gövde
değişikliklerim yeniden adlandırmayla taşınır; yeni `tests/crowd-market.test.ts` `../src/sim/…` yollarını `@ch/sk-core`'a
çevirmeli. K6 `info.json`'ı Server 86ee3f2b'den aynaladı: çakışmada `node scripts/info-tr-al.ts` yeniden koşulur
(override'lar `web-overrides.json`'da, belirleyici). Server'a ve ana klasöre yazılmadı.

**Açık:** (1) Eski kayıtlarda çözülmemiş demo event'ler (yukarıda H 1). (2) `positions.empty` "A market order from the
ticket…" boş görünümde bilet yokken de görünüyor (kural cümlesi, kalabalık değil). (3) `chart.simBadge` "SIM" ve engine
toast'larındaki "simulated" KARAR 24 dili → K6 süpürmesi. (4) W6 (`WEB-MIMARI-NOTU.md:100`) bu dilimin dışında, kök klasörde.
(5) `main`e ff orkestranın.

## 2026-09-30 · K9 — sahte kalabalık kapısı (KARAR 21), dal `sk-w4-k9` ← `origin/main` 88ce4fe, worktree `CryptoHighwayApp-k9`, Vite 5193

**KARAR 21'in hükmü uygulandı: silme yok, kaynak tarafında bayrak.** `store/crowd.ts` tek kalabalık kaynağı
(`'server' | 'none'`, varsayılan `'none'`): oyuncu sayısı yalnız sunucudan, yoksa sayı yok. `sim/crowd.ts`
`SIM_CROWD` = derleme sabiti `__SK_SIM_CROWD__`: build ve dev sunucusunda `false` (vite.config), yalnız vitest
"rules" projesinde `true` → üreticiler silinmedi, kural olarak testte yaşıyor; üründe erişilemez.
**Kapanan üreticiler (çıkış satırında `if (!SIM_CROWD) return <boş>`):** field (strikeField, playBoard) · craft-field
(craftBoards, periodBoard) · arcade/arena/manip/lfa/merge-fall board'ları · arcade `crowdPools` · arena duelOpponent,
royaleBots, leagueLadder · chat slotMessage/reactTo/crowdReact + `CHAT_AFTER_*` · legend worldKeepers/contenders/
rivalHandle · community palOwners/hallOfChampions/pastResults + oy ağırlıkları (botKey 0) + şampiyon tasarım seçenekleri
· social botPosition · launchpad recentLaunches + `findTokenDef` bot kimliği · manip pushesBetween/pushHandle ·
perps-flow seedBook/slotOpen/whaleLiquidation · ekran-içi: Arcade canlı giriş akışı, Invite demo arkadaş, Transparency defter modeli.
**Ekran (dar istisna, gerekçe: KARAR 21 (b)/(e) sayı satırı görünmez — ekran doğrudan `DEMO.field.playersLive` okuyordu):**
sohbet/terminal board/First Strike slaydındaki "3,000" `useCrowdCount()` oldu (null → satır yok); boş listede tek dürüst
satır (EN yeni 22 anahtar, TR pending — `strike` hariç, KARAR 23 yarım çeviri uyarısı); Legend `keepers[0]!` çökmesi →
"No keeper yet" + ilk sahiplenme "kimseden" (store `claimThrone` fromNo 0); CraftPanel kendi değerini `own` ile gösterir
(KARAR 21 (d)); düello/royale gold alınmadan `no-opponent` / `no-players` (Server sk-arena queue.ts "BOT YOK" emsali);
Arcade uzlaşması sunucunun D1'i (`settleRound`: kazanan tarafta kimse yoksa stake iade). ⓘ: kalabalığı anlatan 23
`connects.here` satırı `web-overrides.json` + aynı Server SHA 13a91769 ile yeniden üretildi (`--check` 0).

**Nöbet (3 katman) ve mutasyon kanıtı:**
- `tests/crowd-gate.test.ts` (vitest "product" projesi, build ile aynı define): her üretici boş, `crowdCount()` null
  (sayı yazılsa bile), store düello/royale başlatmaz ve gold değişmez, 4 tohum × 5 gün üretici süpürmesinde `@ad_ad` 0.
- `tests/crowd-source.test.ts` (TypeScript AST): her `makeHandle`/`demoAddress` çağrısı kapı arkasında (özel yardımcıda
  bütün çağıranları üzerinden); izinli 2: oyuncunun kendi adı/adresi · launchpad token akışı (ekranda "anon").
  `DEMO.field.playersLive` ekran/bileşende yalnız üretici girdisi. Nöbet kendiliğinden LeaderboardSlide kalabalık sesini buldu → kapandı.
- `scripts/crowd-guard.mjs` (`npm run build` sonunda, CI de koşar): dist'te 28 üretici işareti → **0**.
- Mutasyon: M1 chat kapısı silindi → product 4 kırmızı + build guard FAIL ("who else is long", AppBar chunk) ·
  M2 define `'true'` → build guard 27 isabet + kaynak testi kırmızı · M3 sohbete `DEMO.field.playersLive` geri → kırmızı ·
  M4 store `no-opponent` kontrolü silindi → kırmızı. Hepsi geri alındı, yeşil.

**Kanıt (HEAD bu satır):** `vitest` **35 süit · 285/285** (rules 266 + product 19) · `tsc` 0 · `vite build` OK +
crowd-guard 0 · lint **254 uyarı, 0 hata** (taban aynı) · deploy self-test 14/14 · ad taraması 0.
Kareler `karne/web/k9/` 29: terminal · sohbet · sıralama × EN/TR × 393/masaüstü (12) + arcade, legend, council, hall,
vote, transparency, arena düello/royale (+ tık: "No opponent yet… No gold was taken."), launch, manipulation, invite
(masaüstü EN) + M0 yan yana 2 (`yanyana-*`). Yerel 3000 açıktı → fiyatlar LIVE. Her karede görünen tek `@` ad
oyuncunun kendi adı; oyuncu-sayısı ifadesi 0 ("20 PLAYERS" royale biçimi, "3 Ranked lanes" kural); konsol hatası 0; taşma 0.
M0 notu: M0 taslağı prototip DOM'undan yakalandığı için kendisi sahte kalabalık taşıyor ("3,001 players", `@frosty_shrimp`);
iskelet aynı, fark yalnız KARAR 21'in kaldırdığı satırlar.

**Açık:** (1) Manipülasyon piyasa motoru (botImpacts/tape/book/whale alarmları, `crowdReaction`) ve oyuncunun kendi
token'ındaki kalabalık alım/holder sayısı — WEB-MIMARI-NOTU §2.2 bunları "kalır (kural)" sayıyor; sunucu M3/M4 piyasası
gelince karar gerekir (KARAR 16 yolu). (2) `sim/events.ts` demoMarkets K4'ün (KARAR 21 metni). (3) Eski localStorage'da
kalmış bot adları (takip listesi, düello geçmişi) silinmedi (eksiltme), yeni oyuncuda yok. (4) `'server'` modu H ile
dolacak: `onlineCount` WS, `/leaderboards`, `/chat`, `/sk/terminal/board` (bugün 401, web'de oturum yok). (5) Hall sezon
takvimi oyuncunun geliş gününe bağlı (kalabalık değil, sunucu takvimi gelince). (6) `main`e ff orkestranın.

## 2026-09-30 · K5 + K11 (KARAR 22 · 23 · 24) — dal `sk-w4-k5k11` ← `origin/main` 88ce4fe, worktree `CryptoHighwayApp-k5k11`, Vite 5195

**K11 · marka adları (KARAR 22) — tek tablo.** `src/i18n/surface-map.json` (marka → rol kuralları, EN + TR, sıralı) +
`src/i18n/{en,tr}/brands.json` (rol adları: tarayıcı eklentisi cüzdanı · mobil cüzdan · cüzdan bağlantısı · ağ ücreti
ödeyicisi · token kilidi · bağlanma eğrisiyle çıkış · kaldıraçlı akış · hediye gönderimi …). `src/i18n/surface.ts` tabloyu
**yüklemede bir kez** bütün kataloglara uygular (i18next başlamadan; kopya üstünde) → diskteki JSON'lar aynen kalır,
`info.json` Server aynası olarak bozulmaz (`info:check` 0). Değişen: EN **85**, TR **26** dize. Cümle başı büyük harf, büyük
harfli eşleşme büyük harfli rol adı (ör. `JUPITER PERPS · FLOW` → `LEVERAGED FLOW`). Kodda: `WalletSheet` sağlayıcı listesi
ve ⓘ canlı satırları rol adıyla (`src/i18n/brands.ts` `WALLET_ROLE`); üç eklenti türü aynı adı taşıdığı için listede **tek
düğme** (tür kimlikleri kayıtlı oyunlar için aynı kaldı) · `Invite` QR yükü `GIFT H2O DEMO`.
**KARAR 22 (c) hariç listesi** (tabloda, gerekçeli, tam ifade; kural dokunamaz, ifade kaybolursa test kırmızı): EN 28 · TR 11
anahtar — veri kaynağı (Jupiter fiyatı/Predict/Tokens API/"Jupiter verified"), gerçek dünya sayısının kaynağı (Perps
tavanı 250x, %1, %20, oy olayı, JUP stake), **lisans cümleleri** (`arcade.page.tradeoffs.2`, `launch.page.tradeoffs.1` —
hukuki, dokunulmadı). Web'de ayrı bir "yasal feragat" metni **yok** (grep: disclaimer/affiliat/trademark 0) → dokunulacak
feragat bulunmadı. Binance/Pyth/TradingView/Google·X·Apple desende değil (KARAR 22 c + §0.3).
**Server bulgusu (dokunulmadı):** markaların çoğu Server ⓘ kaynağından geliyor — `origin/sk @ 13a91769`
`info/*.icerik.json` + `info-tr` (EN 60+ · TR 30+ geçiş; web tablo ile ekranda kapatıyor). Ayrıca ⓘ alt satırı **kararRef**
tasarım belgesi başlıklarını gösteriyor: "Presentation prototype", "real Jupiter Perps flow", "Jupiter in the game",
"official Jupiter tools", "Jupiter license" … (8 ifade, `keep.decisionRef`, kaynak atfı sayıldı). Kalıcı çözüm Server'da:
metinde rol adı + kararRef başlıkları; o gün web tablosunun satırları kendiliğinden işsiz kalır (nöbet bayat ifadeyi yakalar).

**K5 · TR kapısı (KARAR 23).** Kapı tek yerde: `src/i18n/index.ts` `pendingCount` / `listedLangs` / `LISTED_LANGS`, sayım
**parite testiyle aynı liste** (`PENDING` = `tr-pending.json`; parite testi artık buradan okur). Pending > 0 → TR listelenmez;
ara eşik yok. `lang.ts` `detectLang(listed)`: listelenmemiş dil yalnız `?lang=` ile açılır, saklı seçim ya da tarayıcı dili
açamaz (EN'e düşer). Seçici: `components/layout/LanguageItems.tsx` (More menüsü; tek dil listeliyken **hiçbir şey çizmez** —
bugün böyle). `<html lang>` canlı dili izler (X6; TR büyük harf İ kareyle doğrulandı). Parite satırı:
`28 ns, 3353 EN, 1979 TR pending, 44 TR bilerek aynı` (KARAR 23 b sayımı yeni).
**K5 · PROTOTYPE (KARAR 24).** Şerit **"● Live prices · Virtual $ · no real money · no blockchain"** / TR "● Canlı fiyat ·
VIRTUAL $ · gerçek para yok · zincir yok" (ifade içi bölünmez boşluk; 393'te ifade ortadan kırılmıyor). "LIVE DATA" değil
"Live prices": K9 bitene dek kalabalık üretilmiş, (b) "o build'de doğruysa" → yalnız fiyat canlı. Rozet `appbar:badge.virtual`
= **VIRTUAL $** (TR bilerek aynı). ⓘ override iki cümlesi ("this prototype" → "the web game" / "On the web"), `info:al`
aynı Server SHA ile yeniden koşuldu (yalnız o 2 satır). Server kaynaklı 4 "prototype" satırı tabloyla ("in-game assumption",
"the game cuts off", "don't open on the web yet"; TR karşılıkları).

**Nöbet:** `tests/urun-yuzeyi.test.ts` (11: katalog EN+TR, ⓘ çizilmiş hâli + karar satırı, kaynak koddaki dizeler, bayat
istisna, rol sözlüğü bütünlüğü, oyuncuya söylenen "on-chain" swap örnekleri gerçekten `realtx` yoluna düşüyor; PROTOTYPE:
katalog, ⓘ, kaynak kod — presenter hariç, şerit/rozet) · `tests/dil-kapisi.test.ts` (5). **Mutasyon 8/8 kırmızı**
(tablo satırı sil · hariç ifadeyi bayatlat · WalletSheet'e "Jupiter Mobile" · rozet PROTOTYPE · TR kuralı geri · kapı eşiği ·
saklı dil kapıyı aşar · html lang), hepsi geri alındı.
**Kanıt (HEAD):** `vitest` **35 süit · 282/282** · `tsc` 0 · `vite build` OK · lint **254 uyarı, 0 hata** (taban aynı) ·
`info:check` 0 · ad taraması 0. Kareler `karne/web/k5k11/` 22: landing · ⓘ şerit · üst çubuk · ⓘ rozet (masaüstü) · cüzdan
sheet · QR — EN/TR × 393/masaüstü (headless Chrome CDP, 393 DPR 2 dokunmatik; yerel 3000 açık → fiyat LIVE). Yatay taşma 0.
Rozet 393'te çizilmiyor (`sm:flex`, eskisi de öyleydi).
**Ölçülmedi / kapsam dışı bırakıldı:** X4 canlı dil düzenli ifadesi (demo|simulated|SIM|Craft — K6 süpürmesi; bu dilimde nöbet
yok) · X11 `fmtDays` → i18n (`core/format` sim ve worker'a giriyor; i18n'i oraya sokmak ayrı karar). ⓘ'de "realistic demo data"
cümlesi K6'nın.
**Çakışma:** K9 çalışma ağacı `screens/Invite.tsx`'e dokunuyor (15/65/103–114/211–220); bu dal yalnız satır 185 → 3 yollu
birleşme temiz beklenir. AppBar'da iki satır (rozet anahtarı + `<LanguageItems />`).

## 2026-09-30 · BTC Fall i18next + TR onayı + canvas renkleri — dal `sk-w4-btcfall` ← `origin/main` @ 88ce4fe, worktree `CryptoHighwayApp-btcfall2`

Birleşim açığının iki btcfall maddesi kapandı. Oyun kuralı ve fizik değişmedi (`rules.ts`ten yalnız renk alanı taşındı).
- **i18next:** `BtcFall.tsx` `useTranslation('btcfall')` (`src/i18n` hub'ı); ekranın kendi `t()`'si (`games/btcfall/i18n.ts`) silindi.
  EN tek kaynak `src/i18n/en/btcfall.json` (39 anahtar, metin değişmedi).
- **TR onayı — araç `scripts/tr-onay.ts <ns> [--write|--check]`** (salt okur, `git show`): aday yalnız onaylı kaynaktan —
  web'in onaylı `tr/*.json`u (pending hariç) · iOS 2.0 `IOS` `origin/sk` `*.strings` · iOS 1.3 `ch-repos/CryptoHighwayIOS` ·
  Server `origin/sk-i18n` SK kataloğu; birebir EN (ya da onaylı satırın büyük harfi → TR büyük harf), **tek aday**, sonra
  `scripts/lib/tr-denetim.ts` **sayı · yapı (yer tutucu, cümle, bitiş işareti, harf rolü) · olumsuzluk** denetimi; bağlam reddi
  araçta gerekçesiyle listelenir. Kaynak okunamazsa exit 2 (ölçülemedi). Sonuç **6 onay · 33 pending**:
  BTC FALL (çip/çekmece adı) · SIRADAKİ · MERDİVEN · BAŞLA · YENİDEN OYNA (iOS `SKMergeFall` aynı rol) · ÇEVRİMDIŞI (rozet).
  Pending: SCORE (PUAN | SKOR, 2 aday) · DROPS (3 aday) · kalan 31'in onaylı kaynağı yok (iOS `SKBtcFall.strings` yalnız
  güç adlarını büyük harfle taşıyor, web cümlesi farklı). Rapor `karne/web/btcfall2/tr-onay.txt`.
- **Renkler:** `src/theme/btcfall.ts` — tahta = `palette.ink` (tema), ışık/seçim halkası/tehlike kırmızısı/9 kademe malzemesi
  Unity değerleri (iki temada aynı, kimlik). `render.ts` yalnız oradan boyar; çıktı dizeleri öncekiyle aynı değer.
  `theme-lint` KNOWN_LEAKS'ten iki btcfall satırı düştü (5 satır kaldı, hepsi A'nın) + iki temada btcfall rengi testi.
- **Nöbet `tests/btcfall/nobet.test.ts`** (TypeScript AST): btcfall'da JSX metni, metin niteliği (alt/title/aria-label),
  JSX içi dize, özel katalog içe aktarımı, sabit canvas metni → kırmızı; hex / rgb()/hsl() / adlı renk / `--color-` okuma /
  renk tablosu → kırmızı. `tests/btcfall/i18n.test.ts` i18next üstünden + her TR satırı denetimden geçer.
  **Mutasyon 7/7 kırmızı** (halka rgba · `'white'` · JSX "START" · `alt="coin"` · `en/btcfall.json` içe aktarımı ·
  TR "BAĞLI DEĞİL" (olumsuzluk eklendi) · `fillText('SCORE')`), hepsi geri alındı.

**Kanıt (HEAD 0ea2b61):** `vitest` **34 süit · 277/277** (266 + 11) · `tsc` 0 · `vite build` OK · lint 254 uyarı · 0 hata (değişmedi) ·
parite `27 ns, 3330 EN, 1975 TR pending (%59,3)` (1981 → 1975) · `tr-onay --check` taze · ad taraması 0.
Kareler `karne/web/btcfall2/` **16** = CH + amber × EN + TR × 393 + masaüstü × boşta + oyun içi (Vite 5193, başsız Chrome CDP,
gerçek fare girdisiyle 10 düşüş); konsol hatası 0, yatay taşma 0. **Deneme birleşimi** (`merge-tree` + geçici worktree):
`sk-w4-k9` temiz, 36 süit 296/296 · `sk-w4-k5k11` temiz, 36 süit 293/293; `src/i18n` ortak dosyalarında çakışma yok.

**Açık:** 33 pending TR → onaylı kaynak doğunca `node scripts/tr-onay.ts btcfall --write` (iOS BTC Fall ekran dilimleri I5-a…e
metni ekleyince) · SCORE/DROPS çok adaylı (PUAN/SKOR) → TR sözlük kararı · `over.ledgerBad` `{{reason}}` defter kodu
(`drop-gap` gibi, kimlik) ve `core/format` `fmtAgo`/`fmtDuration` birimleri (s/m/h) İngilizce — ortak dosya, sahibi yok ·
`<html lang>` K5'in (`sk-w4-k5k11`) · `main`e ff orkestranın.

## 2026-09-29 · Web birleşimi — dal `sk-web-birlesim` ← `origin/main`, worktree `CryptoHighwayApp-birlesim`

Sıra (her biri `--no-ff`): C `sk-w2-i18n` + D1 `sk-w2-ns1` (ff, 19d69f2) → D2 `sk-w2-ns2` 4cffc83 → D3 `sk-w2-ns3` 79edfb4
→ D4 `sk-w2-ns4` bb10ac4 → E `sk-w2-info` 974bc71 → A `sk-w1-tema` 8684b39 → B `sk-w1-adres` 8ed1535
→ F `sk-w3-fiyat` 0867654 (K10b dahil) → I `sk-w9-btcfall` bef6a05 → J `sk-deploy` a66d610.

**Çakışma kararları (eksiltme yok; iki tarafın satırı kaldı):**
- `DURUM.md` her adımda iki bölüm yan yana · `tr-pending.json` 3 yollu birleşim (ns başına küme; bir tarafın çevirip
  çıkardığı anahtar geri gelmez).
- **F ↔ D2/D1:** F'nin davranışı kazandı (ortak `StatusBadge`, üretilmiş Perps defteri başlamaz, uydurma token kartı yok,
  grafik OFFLINE satırı), metinler D2 anahtarlarıyla: `StatusBadge` + `MarketList` → `terminal:feed.*`; F anahtar tablosu
  uygulandı (`chart.offline.lastPrice/noPrice`, `flow.offline`, `token.offline` eklendi, TR pending; `flow.title` LIVE'sız;
  `flow.badge`, `flow.waiting`, `token.badge`, `landing:status.inGame` etiketledikleri IN-GAME rozetiyle birlikte kalktı).
- **F ↔ E:** `content/info/*.ts` silme kazandı (E metni kataloğa taşıdı); F'nin K10 iki cümlesi (`token.card`,
  `perps.flow` connects.here) `web-overrides.json`a eklendi, katalog **aynı Server SHA 13a91769** ile yeniden üretildi
  (yalnız o iki alan değişti; pending listesi betiğin alfabetik sırasında).
- **B ↔ F:** `vercel.json` silinmiş kalır (B: başlık + CSP Server S-web'in); F'nin `connect-src api.cryptohighway.app`
  satırı artık Server S-web'e aittir → açık. `vite.config.ts` B'nin `/game/` tabanı + F'nin `/sk-api` proxy'si birlikte.
- **A:** `theme-lint` KNOWN_LEAKS satır numaraları i18n içe aktarmalarıyla kaydı (+2..+4), değerler aynı.
- **I:** C'den önce doğdu; EN kataloğu glob'a girdi → `tr/btcfall.json` boş, 39 anahtar pending (TR uydurulmadı);
  `render.ts` iki canvas rengi bilinen sızıntı listesinde. Ekran hâlâ kendi küçük `t()`'sini okuyor (EN) → açık.

**Kanıt (HEAD cb27690 + bu satır):** `vitest` **33 süit · 266/266** · `tsc` 0 · `vite build` OK · deploy self-test 14/14 ·
`dist/version.json` = HEAD SHA · lint **1242 → 254 uyarı, 0 hata** (J'nin `NewVersionToast` +5) · yinelenen anahtar 0 ·
EN/TR ns paritesi ✓ · parite `27 ns, 3330 EN, 1981 TR pending (%59,5)` · ad taraması (origin/main..HEAD eklenen satırlar) 0.
Kareler `karne/web/birlesim/` 40 = 10 ekran × EN/TR × 393/masaüstü (Vite 5190, kendi portu). **Yerel 3000 kapalıydı** →
bütün fiyat kareleri OFFLINE (502 proxy); 502 dışı konsol hatası 0; yatay taşma 0.

**KARAR 21–24 ölçümü (birleşik ağaç; birleşim yeni ihlal eklemedi, hepsi `origin/main`den/D dallarından geliyor):**
- 21 sahte kalabalık: `store` bayrağı yok (K9 dilimi açılmadı) → terminal "3,000 players", sıralama ve sohbet hâlâ üretilmiş.
  F'nin kısmı (Perps defteri, SIM fiyat, token kartı) kapandı.
- 22 marka adları: katalogda Phantom/MetaMask/Jupiter…/Kora **~170 geçiş** (en çok `info` 95+37, `account` 14) → K11.
- 23 TR kapısı: dil seçici UI yok → TR listelenmiyor, yalnız `?lang=tr` (karar (c) ile uyumlu); kapı kodu K5'te.
- 24 PROTOTYPE: landing şeridi + üst çubuk rozeti + ⓘ'de duruyor (25 geçiş) → D1/K5.

**Açık:** K5 · K9 · K11 dilimleri · btcfall i18next'e + TR · btcfall canvas renkleri → `src/theme` · CSP satırı → Server
S-web · `landing:status.live` artık kullanılmıyor (TR'si var, bırakıldı) · `main`e ff orkestranın.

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

## 2026-09-28 · W2-ns4 (dilim D4) — dal `sk-w2-ns4` ← `sk-w2-i18n` @ c3a2b39, worktree `CryptoHighwayApp-ns4`, Vite 5187

Kaynak: `WEB-MIMARI-NOTU.md` §8 satır D4 + §5. Commit'ler: `42be0c7` Msg altyapısı · `ae7ef4a` süpürme · `1303d1b` Fun/Ranked.

**Ne yapıldı.** 10 namespace, **806 EN anahtar**: arcade 52 · events 27 · manipulation 93 · launch 104 · lfk 122 ·
mergeFall 33 · arena 125 · agent 177 · social 11 · **fx 62** (yeni ad: `components/fx` sinematikleri için §5.1'de ev yoktu;
yeni dosya, kimseyle çakışmaz). `errors` açılmadı: D4 dosyalarında genel hata metni yok (boş katalog açılmaz).
- `src/i18n/msg.ts` (yeni): `Msg = string | {key, params}`, `msg()`, `renderMsg(t, m)`, `Trans` yeniden dışa. Toast `title/body` Msg;
  `Toasts.tsx` render'da çevirir (eski string çağrıları aynen çalışır).
- Ajan: `sim/agent.ts` tüm satırları `AgentText` (iç içe Msg) üretir; `parseCommand().reply` ve `readingText()` string kalır
  (testler), yanlarında `text`/`readingMsg`. `agentRuntime` `AgentMessage.msg` + `agentMessageText(t,m)` · `agentSuggestLabel`.
- **TR:** yalnız iOS 1.3 `Localizable.strings`te birebir EN ikizi olan **10** anahtar; **796 pending** (`tr-pending.json`, EN'e düşer, sayılır).
- **Canlı dil süpürmesi (EN):** SIMULATED MARKET → IN-GAME MARKET · ORDER BOOK · IN-GAME · DEMO EVENTS → IN-GAME EVENTS ·
  "demo event, simulated result" → "in-game event, in-game result" · "(demo)" → "(in-game)" · demo wallet → in-game wallet ·
  Play/Craft → **Fun/Ranked** 19 değer (W0 kodda yapmış, düzyazı kalmıştı; ajan sözlüğü `ranked`/`fun` sözcüğünü de tanır).

**Kanıt:** `tsc` temiz · **23 süit 190/190** (agent 3 + m10 19 aynen) · `vite build` OK · ad taraması 0 ·
lint `no-literal-string` **1.350 → 895** (D4 dosyaları ≈555 → ≈100; kalanlar rol/motion/rota/sembol/ticker + aşağıdaki el-değmez satırlar) ·
EN metin eşitliği: 8 ekranın `innerText`i taban (c3a2b39, 5199) ↔ D4 (5187) karşılaştırıldı → fark yalnız rastgele tohum/fiyat + süpürme ·
kareler `karne/web/ns4/<ekran>-{en,tr}.png` (393×852, 16 kare; TR = EN'e düşüş, pending).

**El değmez bırakılanlar (birleşme temiz kalsın):** F (`sk-w3-fiyat`) satırları ±1: Arcade LIVE/SIM rozeti + " · simulated",
MergeFall LIVE/SIM + "BTC 1-min range", RealTxSheet SOL/JUP/H2O/KEYS satırı, agentRuntime `candlesFor`/`analyze` bloğu
(Binance/SIM notu). B (`sk-w1-adres`) satırları: agentRuntime 30 · 209 (demoWatchAlert toast), TrialEnd 48.
A (`sk-w1-tema`) hex satırlarındaki metinler: FocusSession/ReflexGame `say` pankartları, Manipulation grafik çizgi adları (ENTRY/LIQ).
→ F/B/A birleşince küçük bir süpürme (≈15 satır) gerekir.

**Başka dilimlere düşen (sahiplik dışı):** `screens/terminal/AiPanel.tsx:135` `{m.text}` → `agentMessageText(t, m)`,
`:140` → `agentSuggestLabel(t, suggest)`, `:23` greeting (D2) · `BoardPanel.tsx:95` agentSay şablonu (D2) ·
`sim/events.ts` "A demo match with a simulated result" / "Demo inflation print" (sahipsiz sim metni) · `sim/chat.ts` gövdeleri ·
`tests/m10` "Play batteries" bekliyor → `agent:count.playBattery*` "Play" kaldı (test değişmez).
⚠ `tr-pending.json` D1–D4'ün ortak dosyası: birleşmede JSON birleşimi (mekanik).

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

## 2026-09-28 · W2-ns terminal/forge/packs/inventory (dilim D2) — dal `sk-w2-ns2` ← `sk-w2-i18n` @ c3a2b39, worktree `CryptoHighwayApp-ns2`, Vite 5185

Kaynak: `WEB-MIMARI-NOTU.md` §8 satır D2 + §5. Model Opus 5.5; forge/packs/inventory üç alt ajana (ayrık dosya), terminal bu oturum.

**1 · Kataloglar.** 4 namespace, **386 anahtar**: `terminal` 212 · `forge` 89 · `packs` 29 · `inventory` 56.
Düz anahtar (`keySeparator:false`), `ns:key`, adlı yer tutucu (`{{n}}`, `count` kullanılmadı → i18next çoğul
eki devreye girmez; tekil/çoğul iki anahtar). Server'ın 12 grup adı kullanılmadı.
Bileşenler `useTranslation('<ns>')` (dil değişince yeniden çizilir); modül düzeyi (`triggerProblem`, AI selamı,
`priceText`) `t('<ns>:key')`. Grafik çizgi etiketleri (`ENTRY/LIQ/TP/SL/TRAIL`) kimlik kalır, etiket `add` içinde
`terminal:chart.line.<id>`; `lineKey` dili de taşır. AI çip **komutları** İngilizce kalır (ayrıştırıcı EN), yalnız etiket anahtar.

**2 · Canlı dil süpürmesi (EN kataloğu bu dille doğdu).** Play→Fun **6** · Craft→Ranked **10** (+ `mode ?? 'play'` rozet
düşüşü → `fun`, 2 yer) · demo→in-game **5** (`DEMO DATA` rozetleri → `IN-GAME`, "Demo parameters", "(demo)") ·
Forge→**Quantum Reforge 14** (forge 8, inventory 5, terminal 1; M2 D1 / T18). Fiil: iOS'taki gibi "Reforge"
(`Reforge it`, `reforged`, "Pick an item to reforge").

**3 · TR.** Yalnız onaylı metin: iOS 1.3 `*.strings` + Server `sk-i18n` kataloğu ile **birebir EN eşleşmesi**
(ya da onaylı cümlenin büyük harfi → `tr` yerel büyük harf), tek aday şartı. **17 anahtar** TR (ör. AÇIK POZİSYONLAR,
KAPAT, PAKETLER, ENVANTER, SONUÇ, Sanal $). Bağlamı tutmayan 2 eşleşme reddedildi → pending: `TRADE`→"TAKAS"
(takas ekranının metni), akıştaki `OPEN`→"AÇIK" (durum, olay değil). Kalan **369** `tr-pending.json`'da, EN'e düşer ve sayılır.

**4 · F satırları korundu.** `Terminal.tsx` ChartHeader LIVE/SIM rozeti, `MarketList.tsx` SIM/LIVE/CONNECTING satırları,
`PriceChart.tsx` mum satırları **dokunulmadı**; anahtarları hazır: `terminal:feed.{live,offline,offlineCount,connecting}`
(F birleşince 3 satırlık bağlama). Deneme birleştirmesi (`git merge-tree`): **A `sk-w1-tema` · F `sk-w3-fiyat` ·
B `sk-w1-adres` → çakışma 0** (ilk denemede PriceChart/MarketList bitişik satırdan çakışıyordu; metin düzenlemesi
bir satır uzağa alındı). **D1 `sk-w2-ns1` → `src/i18n/tr-pending.json` çakışır** (her D dilimi aynı `{}` dosyasına yazar;
çözüm = iki nesnenin birleşimi, namespace'ler ayrık). D4 `sk-w2-ns4` de yalnız bu dosyada çakışır; D3/E henüz commit'siz.

**Kanıt:** `tsc --noEmit` temiz · vitest **23 süit · 190/190** · parite satırı
`5 namespaces, 401 EN keys, 369 TR pending` · `vite build` ✓ · lint `no-literal-string` repo **1.350 → 1.092**;
D2 dosyaları **297 → 39** (kalan 39: kimlik/glyph — `'spring'`, `mode="fun"`, `['long','short']`, `✕ ★ →`, `{n}x`, sınıf adları;
eslint kuralı büyük harfli metni saymıyor → ayrıca grep: D2'de kalan büyük harf metin yalnız F'nin satırları) ·
ad taraması 0 · tarayıcı 5185: 4 ekran × EN/TR, konsol hatası 0; `?lang=tr` → "AÇIK POZİSYONLAR", "PAKETLER", "ENVANTER".
Kareler `karne/web/ns2/{terminal,forge,packs,inventory}-{en,tr}.png` (393×852 @2x, başsız Chrome).

**Açık (D2 dışı, sahibine):** oyuncu hâlâ "Forge" okuyor: `AppBar` sekmesi `FORGE` (D1 `appbar.json` `nav.forge`) ·
`sim/packs.ts` Scroll Pack blurb'ü "Forge materials…" (§8'de `sim/packs` metninin sahibi yok) · D2 ekranlarında
başka modülden gelen metin: `sim/keyboard` (`tierName`, `displayName`, `keyboardName`), `sim/cosmetics`
(`RARITY_LABEL`, `KIND_LABEL`, ad/blurb), `sim/packs` (ad, blurb, oran satırı), `components/keyboard/tierPalette`
(`describe`), `store/forgeRules` + store (`problem`, `reason`), `sim/agent` (`suggest.label`, D4) · seri no ve
TokenCard sayıları `toLocaleString('en-US')` (not §5.1: sayılar iki dilde en-US — bilerek).

## 2026-09-28 · W2-ns D1 (landing/strike/wallet/appbar) — dal `sk-w2-ns1` ← `sk-w2-i18n` @ c3a2b39, worktree `CryptoHighwayApp-ns1`, Vite 5184

Kaynak: `WEB-MIMARI-NOTU.md` §8 satır D1 + §5. Bağlayıcı: düz anahtar `ns:key`, `keySeparator:false`;
`bar` Server'ın ayrılmış grubu → web üst çubuğu **`appbar`**; onaysız TR → `tr-pending.json`.

**1 · Kataloglar (4 namespace, 182 EN anahtar).** `landing` 8 · `strike` 64 (ilk strike + tablo + ilk Arcade turu)
· `wallet` 34 (bağlan teklifi, kimlik, cüzdan sayfası) · `appbar` 76 (nav 20, çip/sayaçlar, rehber + 15 adımın başlık/gövdesi).
**TR 89 onaylı · 93 pending** (landing 5/3 · strike 54/10 · wallet 6/28 · appbar 24/52). TR yalnız onaylı kaynaktan,
birebir: iOS `SKUyanis.strings` (uyanış akışının iOS'taki aynısı), iOS `Localizable.strings` `sk.cip/cekmece/bar.*`
(Server tohumunun kaynağı), Server SK `bar`/`birim`. Büyük harf gösterimde TR yerel büyütme (Dönüşüyor → DÖNÜŞÜYOR).
iOS metni web cümlesinden farklıysa (ör. "last N h" ↔ "this minute") **pending**, uydurma TR yok.
- **Canlı dil (plan §0.3) EN doğarken:** "demo data" → "in-game data", SIM rozeti → IN-GAME, "Demo wallet/code" → "In-game …",
  "Taste Craft" → "Taste Ranked", "Play chat/modules" → "Fun …". Kod adları ve `satoshis-keyboard-demo:` QR kimliği dokunulmadı.
- `Trans` (react-i18next) üç satırda (`<b>` vurgusu TR'de sözcük sırası değişiyor). `count` yer tutucusu kullanılmadı
  (i18next çoğul kuralı devreye girmesin): `{{players}}`, `{{n}}`.
- Rehber adımlarının metni `sim/trial.ts`te (D1'in değil) → katalog anahtarı `guide.step.<id>.*`, `defaultValue` sim metni.

**2 · Bağlama.** `Landing` · `onboarding/{StrikeStage,ArcadeStage,ConnectStage,LeaderboardSlide}` · `wallet/WalletSheet`
· `layout/AppBar` · `guide/FirstSteps` yalnız metin satırları. **Renk satırlarına dokunulmadı:** `git merge-tree` HEAD ↔
`origin/sk-w1-tema` **temiz**. `config/onboarding-beats.ts` değişmedi: etiketleri yalnız sunucu paneli okur (presenter yalnız EN, §5.1).
`jump.ts`te metin yok.

**Kanıt:** `tsc` temiz · **24 süit · 194/194** (190 + yeni `tests/i18n-d1.test.ts` 4: rehber adımı ↔ katalog, TR `<b>` etiketleri,
EN'de simulated/demo/Play/Craft yok, onaylı TR yerine geçer / pending EN'e düşer; **mutasyon 2/2 kırmızı**, geri alındı) ·
parite `5 namespaces, 197 EN keys, 93 TR pending` · `vite build` OK · lint `no-literal-string` D1 dosyalarında **160 → 52**
(kalanlar marka/ticker/sembol/prop kimliği: Passkey dışı cüzdan adları, `BTC / USDT`, `SK·AI`, `✓`, `side="up"` …),
repo 1.350 → 1.242 · ad taraması 0 · kareler `karne/web/ns1/` 14 × (5173 | EN | TR).

**Açık (bu dilimin dışı):** TR sığma — Arcade çağrısında 4 öğe kırılıyor (OKU.md; hüküm 39, yerleşim) ·
`DEMO.field.playersLive` ve sim kalabalığı/sohbet satırları (`sim/handles` CHAT_AFTER_*) sahte veri → H (server) ·
93 pending TR → onay dilimi.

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
