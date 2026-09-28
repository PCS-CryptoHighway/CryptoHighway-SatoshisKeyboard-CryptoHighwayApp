# W2-D1 kareleri (2026-09-28)

Her kare üç sütun, 393×852 (DPR 2, dokunmatik öykünme), başsız Chrome + CDP:
**5173 prototip** (salt okur, Vite önbelleği oturum scratchpad'inde) | **5184 ns1 · EN** | **5184 ns1 · TR** (`?lang=tr`).
Her profil taze; vuruşlara sayfa içinden `import('/src/screens/onboarding/jump.ts').jumpToBeat(...)` ile gidildi
(sunucu panelinin yaptığı şey). Fiyat üç sütunda da canlı (`status: live`); sayılar, tutacaklar ve sim kalabalığı
bağımsız aktığı için farklıdır. Karşılaştırılan şey metin ve yerleşim.

| # | vuruş | not |
|---|---|---|
| 01 | prompt | TR "Klavyeye dokun" (iOS onaylı); şerit EN (pending) |
| 02 | awake | SK·AI satırı TR (iOS onaylı) |
| 03 | strike-offer | LONG/SHORT + alt yazılar + "Sanal para…" TR |
| 04 | strike-live | DENEME PARAGON · giriş · boyut · ŞİMDİ KAPAT TR; maliyet satırı EN (pending) |
| 05 | strike-result | İLK STRIKE başlığı TR; "You beat…" EN (pending: iOS metni "son N saat" diyor, web "bu dakika") |
| 06 | leaderboard | "N oyuncu çevrimiçi" · SEN TR |
| 07 | connect | başlık + alt satır TR; "Connect wallet" EN (pending) |
| 08–09 | cüzdan sayfası + onay | başlık + Geri TR; kalan 28 anahtar pending |
| 10 | identity | BAĞLI · "10 seviye + dönüşüm" TR |
| 11–13 | arcade çağrı / kilitli / sonuç | iOS SKUyanis metinleri TR; sonuç başlığı + "Pick a side…" EN (pending) |
| 14 | üst çubuk + rehber | nav TR (17/20) · GİT · "Taste Ranked" (canlı dil) |

**Canlı dil farkı (bilerek, plan §0.3):** şerit "demo data" → "in-game data", SIM rozeti → IN-GAME,
rehberde "Taste Craft" → "Taste Ranked", "Play chat/modules" → "Fun chat/modules". Prototip eskisini gösterir.

**TR sığma ölçümü (EN↔TR, her metin öğesinin satır sayısı, 14 kare):** fazladan kırılan **yalnız 11-arcade-call,
4 öğe**: havuz satırının üç parçası (YUKARI / havuz / AŞAĞI tutarları) ve "▲ YUKARI" yan tuşu (buton iki satır,
AŞAĞI tuşu tek satır → yükseklikler eşit değil). Taşma (overflow) 0. Yerleşim işi → hüküm 39, raporda öneri.
