# X174-web · ölçüm (taban web origin/main c4a7545 · iOS origin/sk 1731cd52)

Soru: X173'te (RN) bulunan iki rol ihlali web Train'de de var mı?
1. Para yönü: iOS `skParaYonRengi` → artı veri · eksi zarar · sente sıfır soluk.
2. P02 önizlemesinin SL/TP satırı: iOS seviye rolü (`SKTrainRolSunum.seviyeRolu`) → SL zarar · TP amber.

Tarama: `git grep` ile `src/screens/train` altında işarete göre renk seçen her ifade incelendi (`> 0 / < 0 … text-* / rol`).

## Bulunan ve onarılan

| Yüzey | Önce | iOS | Onarım |
|---|---|---|---|
| Ortak kapı `parts.tsx pnlClass` (sıfır) | `text-amber` = kazanç rengi | soluk | sıfır (2 hanede `0.00` basan) → `text-amber-dim` |
| ↳ karne tur sonucu brüt · funding · net, sefer bakiyesi (`scorecard/Scorecard.tsx`) | sıfır kazanç rengi | soluk | kapıdan |
| ↳ P03 karşı-olgu, tablo NET, GROSS → NET (`Breakout*.tsx`) | sıfır kazanç rengi | soluk | kapıdan |
| ↳ P08 canlı PnL, sıradaki funding (`Liquidation.tsx`) | sıfır kazanç rengi | soluk | kapıdan |
| ↳ P01 açık tur brüt · net · R, P01/P05 karne ortalaması (`tp-sl-tur/`) | sıfır kazanç rengi | soluk | kapıdan (dosyaya dokunulmadı) |
| P02 önizleme SL/TP satırı (`SignalCampaign.tsx`) | para yönü (`pnlClass(net)`) | seviye rolü | `LEVEL_CLASS.sl/tp` |
| P02 açık işlem SL/TP satırı | `text-ember` / `text-gold` literal (doğru) | seviye rolü | aynı rol, tek kaynak `LEVEL_CLASS` |

## Doğru bulunan (dokunulmadı)

- Defter (`ledger/sunum.ts`): `roundedSignRole` sente yuvarlanmış yön, `levelRole` TP amber / SL zarar.
- P06 (`zamana-yayma/sunum.ts dirRole`): `direction()` sente yuvarlanmış.
- P07 karne GROSS → NET: iOS de sabit `.veri` (yön değil, `SKP07Karnesi.swift:146`).
- P09 / P10 «doğru» rozetleri `kazanc`: para değil, doğru/yanlış hükmü.
- P02 sinyal şeridi `SignalParts dirClass`: fiyat değişimi (para değil), sıfır zaten soluk.

## Ölçüldü, dokunulmadı: W-12 dosya sınırı (`patterns/tp-sl-tur/`)

Orkestranın sınırı: W-12 aynı anda `tp-sl-tur/` içinde çalışıyor. Aşağıdaki üç yer aynı rolün ihlalidir. W-12 inince ayrı bir madde olarak açılmalı:
1. `tp-sl-tur/shared.tsx:119`: P05 «AFTER YOU LET GO» ATR. Sıfır `text-amber` (kazanç); ham işaret.
2. `tp-sl-tur/P11Parts.tsx:46,81`: P11 hücreleri. Ham işaret (`> 0`); sente yuvarlanmıyor. Kesirli bir değer «$0.00» basıp renkli kalabilir.
3. `tp-sl-tur/P01Parts.tsx:304` ve `P05Parts.tsx:471,473`: karne ortalaması. Kesirli P1X kapıdan geçiyor. Kapı, değerin kendi hanesinde sıfır olup olmadığına bakıyor; dolar hanesine bakmıyor. Sebep: aynı kapı P01'in R katını da boyuyor (`P01Parts.tsx:262`), ve R'yi dolar kuralıyla boyamak +0.30R'yi soluk yapardı. iOS'un çözümü iki kapıdır (P1X için `SKKarne.renk`, R için `yonRolu`). Bu ayrım R çağrısının `tp-sl-tur/`'da değişmesini ister.
