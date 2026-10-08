// TR SAYI EKİ — the suffix after a number follows how the number is READ (web Blok 112; iOS
// `CryptoHighway/Utils/TurkceSayiEki.swift` a97b2142 / Blok 106 (1c68141c / Blok 117: decimals, -ki) and RN `src/sk/sayi/turkceSayiEki.ts` Blok 109, line for
// line: same families, same reading, same claim table — tests/w-sayi-eki.test.ts E1 runs the iOS probe itself).
//
// A TR line that wrote the suffix fixed printed "GÜN 3'İ AL" for 3 (right: "3'Ü"), "2'İ" for 2 (right: "2'Yİ"). In
// Turkish the suffix agrees with the LAST WORD of the number as spoken: 3 → "üç" → 3'ü · 3'e · 3'te · 3'ten
// 6 → "altı" → 6'yı · 6'ya · 6'da · 6'dan; 40 → "kırk" → 40'ı · 40'ta.
//
// THE TEMPLATE NEVER CHANGES: the written suffix only names its family; the form is rebuilt from the argument.
// Families: accusative (y)I · possessive (s)I · dative (y)A · locative DA · ablative DAn · genitive (n)In; a suffix
// after it (DA+sIn, (s)I+nA) is rewritten with vowel harmony and hardening. A bare "i/ı/u/ü" is possessive in the
// "M X'in N'i" fraction ("5 parçanın 2'si"), accusative otherwise ("GÜN 2'Yİ AL"). An unknown suffix is left alone.
//
// TEXT ARGUMENT: "21:00" reads the hour (yirmi bir → 'de), "22:30" the minutes (otuz → 'da); "Mayıs 2026" the year
// (altı → 'dan); "1.000" the dot is the thousands separator (bin); after a decimal comma the digits are their own number
// ("1,00" → sıfır → 'dan, "2,50" → elli; iOS Blok 117); a text ending in a letter follows its own last vowel.
// -ki stays out of vowel harmony ("6'daki", "2'ninki", "3'ünki"); a suffix after it follows its i ("6'dakiler").
//
// The web's catalogs are i18next (`{{name}}` placeholders): `sayiEkiPostProcessor` fixes the TRANSLATED TEXT after
// interpolation (the iOS plural path, `ciktiyiDuzelt`), reading the raw TR line from i18next; the printf form
// (`sayiEkiBicimle`) is kept so the iOS claim table runs unchanged.

export type SayiEkiArg = string | number

const turkce = (dil: string): boolean => dil.toLowerCase().startsWith('tr')

const HARF = 'A-Za-zÇĞİÖŞÜçğıöşü'
const BELIRTEC = new RegExp(
  `%%|%(?:(\\d+)\\$)?[-+ 0#']*\\d*(?:\\.\\d+)?(?:hh|h|ll|l|q|z|t|j)?[@dDiuUxXoOfFeEgGcCsSpaA](?:(['’])([${HARF}]+))?`,
  'g',
)
/** "M X'in N'i": ekin hemen önünde sayı belirteci + boşluk + ilgi ekli sözcük + boşluk. */
const KESIR_ONU = new RegExp(`%(?:\\d+\\$)?[-+ 0#']*\\d*(?:hh|h|ll|l|q|z|t|j)?[dDiuU@]\\s+([${HARF}]+)\\s+$`)

const UNLULER = new Set(['a', 'e', 'ı', 'i', 'o', 'ö', 'u', 'ü'])
const SERTLER = new Set(['ç', 'f', 'h', 'k', 'p', 's', 'ş', 't'])
const YUKSEK = new Set(['ı', 'i', 'u', 'ü'])
const DUSUK = new Set(['a', 'e'])
const BIRLER = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz']
const ONLAR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan']
const BUYUKLER = ['bin', 'milyon', 'milyar', 'trilyon', 'katrilyon', 'kentilyon']

const kucuk = (s: string): string => s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase()

// ── Şablon ──────────────────────────────────────────────────────────────

interface EkliBelirtec {
  arguman: number
  kesme: string
  ek: string
  /** Ekin şablondaki [başlangıç, bitiş) aralığı. */
  bas: number
  son: number
  kesir: boolean
}

const ekliBelirtecler = (sablon: string): EkliBelirtec[] => {
  let sira = 0
  const sonuc: EkliBelirtec[] = []
  for (const m of sablon.matchAll(BELIRTEC)) {
    if (m[0] === '%%') continue
    const konum = m[1] ? Number(m[1]) || 0 : 0
    let arguman: number
    if (konum > 0) arguman = konum - 1
    else arguman = sira++
    if (m[3] === undefined) continue
    const bas = (m.index ?? 0) + m[0].length - m[3].length
    const once = sablon.slice(0, m.index ?? 0)
    let kesir = false
    const k = KESIR_ONU.exec(once)
    if (k) {
      const h = Array.from(kucuk(k[1]))
      kesir = h.length >= 2 && h[h.length - 1] === 'n' && UNLULER.has(h[h.length - 2])
    }
    sonuc.push({ arguman, kesme: m[2], ek: m[3], bas, son: bas + m[3].length, kesir })
  }
  return sonuc
}

// ── Okunuş ──────────────────────────────────────────────────────────────

export interface Okunus {
  sonUnlu: string
  unluyleBiter: boolean
  sonHarf: string
}

/** Sayının okunuşundaki SON sözcük (eki o belirler). */
export const sonSozcuk = (n: bigint): string => {
  if (n === 0n) return 'sıfır'
  if (n % 10n !== 0n) return BIRLER[Number(n % 10n)]
  if (n % 100n !== 0n) return ONLAR[Number((n % 100n) / 10n)]
  if (n % 1000n !== 0n) return 'yüz'
  let k = n / 1000n
  for (const ad of BUYUKLER) {
    if (k % 1000n !== 0n) return ad
    k /= 1000n
  }
  return BUYUKLER[BUYUKLER.length - 1]
}

const sozcukOkunusu = (sozcuk: string): Okunus | undefined => {
  const h = Array.from(kucuk(sozcuk))
  const son = h[h.length - 1]
  const unlu = [...h].reverse().find(c => UNLULER.has(c))
  if (son === undefined || unlu === undefined) return undefined
  return { sonUnlu: unlu, unluyleBiter: UNLULER.has(son), sonHarf: son }
}

const harfMi = (c: string): boolean => /\p{L}/u.test(c)
const rakamMi = (c: string): boolean => c >= '0' && c <= '9'
const sondanAl = (h: string[], kosul: (c: string) => boolean): string[] => {
  let i = h.length
  while (i > 0 && kosul(h[i - 1])) i--
  return h.slice(i)
}

/** Metin argümanı: sondaki sayı (saat · ayırıcılı · ondalık) ya da sözcük. */
export const metinOkunusu = (metin: string): Okunus | undefined => {
  const h = Array.from(metin.trim())
  const son = h[h.length - 1]
  if (son === undefined) return undefined
  if (harfMi(son)) return sozcukOkunusu(sondanAl(h, harfMi).join(''))
  if (!rakamMi(son)) return undefined
  let basamak = sondanAl(h, rakamMi)
  const bas = h.length - basamak.length
  if (bas > 0 && h[bas - 1] === ':') {
    // Saat: "21:00" saat okunur, "22:30" dakika.
    if (basamak.every(c => c === '0')) basamak = sondanAl(h.slice(0, bas - 1), rakamMi)
  } else {
    // Ayırıcılı / ondalık: nokta binlik ("1.000" → bin); virgülden sonrası kendi sayısı ("1,00" → sıfır · "2,50" →
    // elli · "1.000,40" → kırk). iOS Blok 117; eskiden virgül atılıp "1,00" yüz okunuyordu.
    const govde = sondanAl(h, c => rakamMi(c) || c === '.' || c === ',')
    const v = govde.lastIndexOf(',')
    basamak = v >= 0 && v + 1 < govde.length ? govde.slice(v + 1).filter(c => c !== '.') : govde.filter(c => c !== '.' && c !== ',')
  }
  if (basamak.length === 0) return undefined
  const n = BigInt(basamak.slice(-18).join(''))
  if (n === 0n && basamak.some(c => c !== '0')) return sozcukOkunusu(BUYUKLER[BUYUKLER.length - 1])
  return sozcukOkunusu(sonSozcuk(n))
}

export const okunus = (a: SayiEkiArg): Okunus | undefined => {
  if (typeof a === 'number') {
    if (!Number.isFinite(a)) return undefined
    if (Number.isInteger(a)) return sozcukOkunusu(sonSozcuk(BigInt(Math.abs(a))))
    return metinOkunusu(String(a))
  }
  return metinOkunusu(a)
}

// ── Ek ──────────────────────────────────────────────────────────────────

type Tur = 'belirtme' | 'iyelik' | 'ilgi' | 'yonelme' | 'bulunma' | 'ayrilma'

/** Yazılı eki türüne ayırır: [tür, arkasındaki ek]. Tanınmayan → undefined. */
const coz = (e: string[], kesir: boolean): [Tur, string[]] | undefined => {
  const ilk = e[0]
  if (ilk === undefined) return undefined
  const ikinci = e[1]
  const ikinciYuksek = ikinci !== undefined && YUKSEK.has(ikinci)
  const ikinciDusuk = ikinci !== undefined && DUSUK.has(ikinci)
  if (ilk === 'y' && ikinciYuksek) return ['belirtme', e.slice(2)]
  if (ilk === 's' && ikinciYuksek) return ['iyelik', e.slice(2)]
  if (ilk === 'n' && ikinciYuksek) return ['ilgi', e.slice(2)]
  if (ilk === 'y' && ikinciDusuk) return ['yonelme', e.slice(2)]
  if ((ilk === 'd' || ilk === 't') && ikinciDusuk) {
    if (e.length === 3 && e[2] === 'n') return ['ayrilma', []]
    return ['bulunma', e.slice(2)]
  }
  if (DUSUK.has(ilk)) return ['yonelme', e.slice(1)]
  if (YUKSEK.has(ilk)) {
    const kalan = e.slice(1)
    if ((kalan.length === 1 && kalan[0] === 'n') || (kalan[0] === 'n' && kalan[1] === 'k')) return ['ilgi', kalan]
    if (kalan[0] === 'n') return ['iyelik', kalan]
    return [kesir ? 'iyelik' : 'belirtme', kalan]
  }
  return undefined
}

const dar = (v: string): string => {
  switch (v) {
    case 'a':
    case 'ı':
      return 'ı'
    case 'e':
    case 'i':
      return 'i'
    case 'o':
    case 'u':
      return 'u'
    default:
      return 'ü'
  }
}

const genis = (v: string): string => (['a', 'ı', 'o', 'u'].includes(v) ? 'a' : 'e')

/** TR büyütme harf tablosu (yerelsiz `toUpperCase` i → I yapar). */
const BUYUK_HARF: Record<string, string> = {
  a: 'A', e: 'E', ı: 'I', i: 'İ', o: 'O', ö: 'Ö', u: 'U', ü: 'Ü', ç: 'Ç', ğ: 'Ğ', ş: 'Ş',
}
const buyuk = (s: string): string =>
  Array.from(s)
    .map(c => BUYUK_HARF[c] ?? (c >= 'a' && c <= 'z' ? String.fromCharCode(c.charCodeAt(0) - 32) : c))
    .join('')
const buyukHarfli = (s: string): boolean => /\p{L}/u.test(s) && !/\p{Ll}/u.test(s)

/** Yazılı eki (`İ`, `ye`, `DE`, `desin`, `ine`…) okunuşa göre yeniden kurar. */
export const ekYaz = (yazili: string, o: Okunus | undefined, kesir: boolean): string | undefined => {
  if (!o) return undefined
  const c = coz(Array.from(kucuk(yazili)), kesir)
  if (!c) return undefined
  const [tur, kalan] = c
  const v = o.sonUnlu
  const d = SERTLER.has(o.sonHarf) ? 't' : 'd'
  let cikti: string[]
  switch (tur) {
    case 'belirtme':
      cikti = [...(o.unluyleBiter ? ['y'] : []), dar(v)]
      break
    case 'iyelik':
      cikti = [...(o.unluyleBiter ? ['s'] : []), dar(v)]
      break
    case 'ilgi':
      cikti = [...(o.unluyleBiter ? ['n'] : []), dar(v)]
      break
    case 'yonelme':
      cikti = [...(o.unluyleBiter ? ['y'] : []), genis(v)]
      break
    case 'bulunma':
      cikti = [d, genis(v)]
      break
    case 'ayrilma':
      cikti = [d, genis(v), 'n']
      break
  }
  let kiYeri = false
  for (const h of kalan) {
    const onceki = [...cikti].reverse().find(x => UNLULER.has(x)) ?? v
    // -ki uyuma girmez: "k"dan sonraki dar ünlü hep "i".
    if (kiYeri && (h === 'i' || h === 'ı')) {
      cikti.push('i')
      kiYeri = false
      continue
    }
    kiYeri = h === 'k'
    if (YUKSEK.has(h)) cikti.push(dar(onceki))
    else if (DUSUK.has(h)) cikti.push(genis(onceki))
    else if (h === 'd' || h === 't') cikti.push(SERTLER.has(cikti[cikti.length - 1] ?? o.sonHarf) ? 't' : 'd')
    else cikti.push(h)
  }
  const sonuc = cikti.join('')
  return buyukHarfli(yazili) ? buyuk(sonuc) : sonuc
}

// ── Kapılar ─────────────────────────────────────────────────────────────

/**
 * Şablondaki `%d'ek` / `%n$@'ek` eklerini argümanın okunuşuna göre yeniden yazar
 * (iOS `TurkceSayiEki.duzelt`). TR dışı dilde ya da kesmesiz şablonda aynen döner.
 * Her biçim kapısı (`.replace(/%…/…)`) şablonu önce buradan geçirir — nöbet S2.
 */
export const sayiEkiDuzelt = (sablon: string, args: ReadonlyArray<SayiEkiArg>, dil: string): string => {
  if (!turkce(dil) || !(sablon.includes("'") || sablon.includes('’'))) return sablon
  let sonuc = ''
  let imlec = 0
  for (const e of ekliBelirtecler(sablon)) {
    if (e.arguman >= args.length) continue
    const yeni = ekYaz(e.ek, okunus(args[e.arguman]), e.kesir)
    if (yeni === undefined) continue
    sonuc += sablon.slice(imlec, e.bas) + yeni
    imlec = e.son
  }
  return sonuc + sablon.slice(imlec)
}

/** iOS `String(format:)` karşılığı (`%d` · `%@` · `%n$d` · `%%`); TR'de sayı+ek önce argümana göre düzeltilir. */
export const sayiEkiBicimle = (sablon: string, args: ReadonlyArray<SayiEkiArg>, dil: string): string => {
  let sira = 0
  return sayiEkiDuzelt(sablon, args, dil).replace(/%(?:(\d+)\$)?(l{0,2}d|@|%)/g, (_, konum: string | undefined, tur: string) => {
    if (tur === '%') return '%'
    const v = args[konum ? Number(konum) - 1 : sira++]
    if (v === undefined) return ''
    return tur === '@' ? String(v) : String(Math.trunc(Number(v)))
  })
}

/**
 * Çoğul yolu (iOS `ciktiyiDuzelt`): biçim nesnesi bozulmasın diye şablon değil
 * biçimlenmiş METİN düzeltilir — `<argüman><kesme><eski ek>` ilk geçişi.
 */
export const ciktiyiDuzelt = (metin: string, sablon: string, args: ReadonlyArray<SayiEkiArg>, dil: string): string => {
  if (!turkce(dil)) return metin
  let sonuc = metin
  for (const e of ekliBelirtecler(sablon)) {
    if (e.arguman >= args.length) continue
    const yazi = String(args[e.arguman])
    const yeni = ekYaz(e.ek, okunus(args[e.arguman]), e.kesir)
    if (yeni === undefined || yeni === e.ek) continue
    const eski = yazi + e.kesme + e.ek
    const i = sonuc.indexOf(eski)
    if (i >= 0) sonuc = sonuc.slice(0, i) + yazi + e.kesme + yeni + sonuc.slice(i + eski.length)
  }
  return sonuc
}

// ── i18next ─────────────────────────────────────────────────────────────

// `{{name}}'ek` / `{{name, format}}’ek` in a catalog line (the placeholder's name, the apostrophe, the written suffix).
const YER_TUTUCU = new RegExp(`\\{\\{\\s*([^},\\s]+)[^}]*\\}\\}(['’])([${HARF}]+)`, 'g')
// "{{total}} parçanın {{part}}'i": a placeholder, a word in the genitive, then this placeholder → possessive.
const KESIR_ONU_I18N = new RegExp(`\\{\\{[^}]+\\}\\}\\s+([${HARF}]+)\\s+$`)

const kesirMi = (once: string): boolean => {
  const k = KESIR_ONU_I18N.exec(once)
  if (!k) return false
  const h = Array.from(kucuk(k[1]))
  return h.length >= 2 && h[h.length - 1] === 'n' && UNLULER.has(h[h.length - 2])
}

/**
 * The translated line, its suffixes rebuilt (TR only): for each `{{name}}'ek` of the raw line, the first
 * `<value><apostrophe><written suffix>` after the previous one in the text takes the suffix the value is read with.
 * A value that is not a number or text, or a suffix the helper does not know, is left as written.
 */
export const i18nEkDuzelt = (metin: string, sablon: string, degerler: Readonly<Record<string, unknown>>, dil: string): string => {
  if (!turkce(dil) || !(sablon.includes("'") || sablon.includes('’'))) return metin
  let sonuc = metin
  let imlec = 0
  for (const m of sablon.matchAll(YER_TUTUCU)) {
    const deger = degerler[m[1]]
    if (typeof deger !== 'number' && typeof deger !== 'string') continue
    const yazi = String(deger)
    const eski = yazi + m[2] + m[3]
    const i = sonuc.indexOf(eski, imlec)
    if (i < 0) continue
    const yeni = ekYaz(m[3], okunus(deger), kesirMi(sablon.slice(0, m.index ?? 0)))
    imlec = i + eski.length
    if (yeni === undefined || yeni === m[3]) continue
    sonuc = sonuc.slice(0, i) + yazi + m[2] + yeni + sonuc.slice(imlec)
    imlec += yeni.length - m[3].length
  }
  return sonuc
}

export const SAYI_EKI = 'trSayiEki'

type Resolved = { i18nResolved?: { res?: unknown; usedLng?: string } }

/** i18next post-processor: needs `postProcessPassResolved` (the raw line and the language it was found in). */
export const sayiEkiPostProcessor = {
  type: 'postProcessor' as const,
  name: SAYI_EKI,
  process(value: string, _key: string | string[], options: Record<string, unknown> & Resolved): string {
    const raw = options.i18nResolved?.res
    const lng = options.i18nResolved?.usedLng
    if (typeof raw !== 'string' || typeof lng !== 'string') return value
    return i18nEkDuzelt(value, raw, options, lng)
  },
}
