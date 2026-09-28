# W1-tema kareleri (2026-09-28)

Her kare üç sütun, 393×852, aynı rota: **5173 prototip** (`~/Desktop/sk-prototype`, salt okur)
| **5181 amber** (`localStorage sk:theme=amber`) | **5181 CH** (varsayılan). 23 rota: `/` ve
router'daki 22 ekran (`/lfa` ↔ `/lfk`). Canlı fiyat, saat ve sim oyuncuları iki sunucuda
bağımsız aktığı için sayılar ve grafikler farklıdır; karşılaştırılan şey renk ve geometri.

**Amber ↔ 5173 renk eşliği** (başsız Chrome, her öğenin hesaplanmış `color`, `background-color`,
kenarlık, `fill`, `stroke`, gölgeler, `background-image`, `font-family`, `stop-color`,
`outline-color`, `accent-color`; 23 rotanın birleşik kümesi):

| | değer |
|---|---|
| 5173 | 175 |
| 5181 amber | 174 |
| yalnız 5173 | `textShadow rgba(255,176,0,.45)` (aynı renk, eski yazım) · `border oklab(… /0.7)` (`border-ember/70`, piyasa durumuna bağlı; önceki koşuda ters taraftaydı) |
| yalnız amber | `textShadow color(srgb 1 0.690196 0 / 0.45)` (aynı renk, `color-mix` yazımı) |
