# CryptoHighway - Satoshi's Keyboard · **CryptoHighwayApp** (web ikizi)

`~/Desktop/sk-prototype`in tam kopyası (geçmişiyle). Kaynak `eski` remote'unda
(yerel yol), push URL'si `no_push`; prototip klasörü **kilitli**, yazılmaz.

| | |
|---|---|
| Dal | `main` · tag `v1.0-prototype-frozen` → 079799a (dondurulmuş prototip) |
| Rol | **M6 web ikizi** (W0–W9). Oyunun tarayıcı hattı buradan büyür. |
| Durum | uyku — iOS hattı (M1–M5) önce gider |
| Kilit | `~/Desktop/frozen/sk-prototype-2026-09-20.zip` + `satoshis-keyboard-doc.html` |

Prototipin ölçüsü ve geometrisi **referanstır**: 23 ekran, 40 kural modülü,
180 test. SK ekranlarının Swift'e taşınmasında sayılar buradan okunur.
## Protokol — her oturum buradan başlar

1. **İlk iş:** bu dosyayı ve yanındaki `DURUM.md`yi oku. Ana koşu defteri
   `~/.claude/plans/humming-yawning-moon.md` §0'dadır (0.5 yürütme listesi,
   0.6 DURUM imleci); ilk `[ ]` madde alınır, öncesi yeniden yapılmaz.
2. **Arşiv bütünüyle açılmaz.** `humming-yawning-moon-arsiv.md` yalnız o
   maddenin gerektirdiği başlık kadar okunur (grep).
3. **Kesinti kuralı:** her alt adım commit + DURUM satırıyla kapanır. İmleç
   güncel değilse adım bitmiş sayılmaz. Yeni oturum `git status` + DURUM ile
   kaldığı yerden devam eder.
4. **(Reader) maddeleri** kullanıcınındır: iste, beklerken bağımsız maddeye geç.
5. **Kilitli klasörlere yazılmaz:** `~/Desktop/sk-prototype`, `~/Desktop/ch-repos/*`.
   Salt okunur referanstır.
6. **Kimlik girilmez.** PAT, şifre, anahtar değeri istenmez ve yazılmaz.
   Commit kimliği nötr: `sk-proto <sk-proto@users.noreply.github.com>`,
   mesajlar İngilizce, sonunda `Co-Authored-By: Claude …`. Commit öncesi
   **kişisel ad taraması** yapılır (kullanıcının ad ve soyad sözcükleri,
   büyük/küçük harf duyarsız); isabet varsa commit atılmaz. Adlar buraya
   yazılmaz — kuralın kendisi taramayı kırmızıya düşürmesin.
7. **Öneri ≠ KARAR.** Reader "ilerle" demeden o parçanın ürün kodu yazılmaz.

## Değişmez kurallar

- **Eksiltme yasak.** Resmi CH'de ve local SK'da olan her şey 2.0'da vardır;
  rayda olmayan çekmecededir. Hiçbir ekran, kart, tören silinmez.
- **Her şey gerçek.** Sahte oyuncu, uydurma sayı, kayıt oynatma yok. Fiyat
  yalnız canlı; bağlantı yoksa **OFFLINE** dürüstçe gösterilir.
- **Koruma kuralı.** App Store'daki 1.3'ün çıktığı **eski repolar ve üretim
  sunucusu/veritabanı inşaat boyunca yazılmaz.** Bu repo onların kopyasıdır;
  `eski` remote'unun push URL'si `no_push`tur ve öyle kalır. Telefonda test =
  TestFlight, aynı kanal, 2.0 treni, build numaraları **2001'den** başlar.
  Üretime yalnız M9'da, kapalı doğan `SK_*` bayraklarıyla.
- **Eski ajanın anatomi ve yerleşim belgeleri tasarım girdisi değildir.**
  2.0'ın anatomisinin tek kaynağı `~/.claude/plans/humming-yawning-moon.md`
  §0.3 ve M0 taslaklarıdır. 1.3'ün planlama belgeleri (`YERLESIM-TABLOSU.md`,
  `anatomi-tuvali/SPEC.md` gibi) aranmaz, kopyalanmaz, girdi sayılmaz; eski
  düzen yalnız **Classic kabuğunda, koddaki hâliyle** yaşar.
- **Ölçülemeyen şey "ölçülemedi" yazılır.** "İhlal yok" ile "bakamadım" aynı
  şekle sahip olamaz. Yeşil geçmeyen nöbet, veri eksikse de yeşil sayılmaz.
- **"Ucuz durmayacak."** 120 Hz kapısı (min fps ≥ 110, hitch ≤ 5 ms/s).

## Dil ve rapor

Türkçe, teknik terimler İngilizce. Rapor kısa: ne yapıldı, kanıt, sıradaki
madde. Geçiştirme yok.
