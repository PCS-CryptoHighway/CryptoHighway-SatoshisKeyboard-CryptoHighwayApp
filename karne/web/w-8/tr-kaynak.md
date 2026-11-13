# W-8 · trainScreen `requestRefused` · `serverError` — iOS baytının aynası (yeni Onay yok)

- Kural (orkestra ba8dd763 W-8 brifi): web'de olmayan iOS sözü ayna olarak kopyalanır; emsal Blok 580 `rateLimited`, W-6 `p07.tahminGir`.
- Yer: P09 önizlemesine sunucu cevap verdi ama okunamadı (iOS `SKP09Saf.SunucuHatasi`, d1 Z3 · P10 KUYRUK K8): 4xx ve 5xx satırı.
- Kaynak: iOS `CryptoHighway/Localization/{en,tr}.lproj/Localizable.strings` (sk 8c359da5; test `SK_IOS_P09_REF` varsayılan `origin/sk`):
  - `errors.http.badRequest` EN «Invalid request» · TR «Geçersiz istek» → `trainScreen:requestRefused` (iOS `SKIstekReddiSatiri.metin`)
  - `errors.backend.internal` EN «An internal server error occurred» · TR «Sunucu hatası oluştu» → `trainScreen:serverError`
  - 429 satırı zaten var: `trainScreen:rateLimited` = `errors.backend.rateLimited` (Blok 580).
- Dönüşüm yok (yer tutucu yok). İki satır 1.3'ün kendi kataloğunda da aynı (`ios13:errors.*`).
- `node scripts/tr-onay.ts trainScreen` kuru raporu (`tr-onay-trainScreen.txt`): `serverError` «OK from ios2 · ios13»; `requestRefused`
  KEEP («audit: negation added in TR» — «Geçersiz» olumsuzluk ekini aracın sezgisi işaretliyor; bayt iOS'un kendisi) · add 0 · remove 0 · change 0 · pending 0.
- Çivi: `tests/w-train-p09.test.ts` T3 (iOS `.strings` `git show` → web JSON bayt bayt, EN+TR) · `w-train-518` T5 iki iOS-yalnız satırı adlandırır.
