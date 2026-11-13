# W-6 · trainScreen `p07.tahminGir_one/_other` — iOS onaylı baytın aynası (yeni Onay yok)

- Orkestra ba8dd763 (11-13): «yaz, yeni Onay gerekmez: iOS'ta onaylı baytın birebir aynası» (emsal Blok 580 `rateLimited`).
- Kaynak: iOS `CryptoHighway/Localization/{en,tr}.lproj/Localizable.stringsdict` › `sk.train.p07.tahminGir` (iOS sk d3294306;
  test `SK_IOS_P07_REF` varsayılan `origin/sk` ile okur). EN tekil bayt **Onay 199** (orkestra 938ef051, E8 triyajı); TR one = other.
- Dönüşüm yalnız yer tutucuda: `%1$@` → `{{count}}`.
  - EN one `SET %1$@ GUESS` → `SET {{count}} GUESS` · other `SET %1$@ GUESSES` → `SET {{count}} GUESSES`
  - TR one/other `%1$@ TAHMİN GİR` → `{{count}} TAHMİN GİR`
- `node scripts/tr-onay.ts trainScreen` kuru raporu (`tr-onay-trainScreen.txt`): iki satır «OK … from ios2 Localizable.stringsdict»,
  add 0 · remove 0 · change 0 · pending 0. Araç bu iş için `*.stringsdict` çoğul biçimlerini `ios2` kaynağına ekledi.
- Çivi: `tests/w-train-p07.test.ts` L3b (iOS stringsdict `git show` → web JSON bayt bayt; çizilen düğme EN+TR).
