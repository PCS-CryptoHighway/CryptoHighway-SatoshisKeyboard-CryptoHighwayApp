#!/usr/bin/env node
/**
 * Açık kaynak lisansları üreteci (X151-web) — web oyununun tarayıcıya DAĞITTIĞI üçüncü taraf yazılım.
 *
 *   node tools/lisans/uret.mjs                  üret: src/content/lisanslar/lisanslar.json + tools/lisans/kayit.json
 *   node tools/lisans/uret.mjs --dogrula        nöbet: liste bayat mı (yazmaz; 0 🟢 · 1 🔴 · 2 ⚪)
 *   node tools/lisans/uret.mjs --dogrula --tam  nöbet + taze `vite build` ile dağıtılan paket kümesini kayıtla karşılaştırır
 *
 * Kaynaklar (elle liste YOK; RN emsali sk-x151-lisans 2f85d50f):
 *   1. JS: `vite build --sourcemap` çıktısındaki her kaynak haritasının `sources` alanında node_modules paketleri.
 *   2. Varlık: aynı derlemenin `--manifest`inde node_modules'tan gelen dosyalar (fontların woff/woff2'leri).
 *   3. CSS: src'nin içe aldığı `.css` paketleri (`import '@fontsource/…/400.css'`, `@import "tailwindcss"`) — çıktı
 *      CSS'ine giren Tailwind ve font yüzleri.
 *   4. `sabit/sabit.json`: paketinde metni gelmeyenlerin upstream metni (sürüm etiketinden bayt bayt) ve eksik NOTICE.
 * Nöbet (`--dogrula`) derleme koşmaz: girdilerin izini (package-lock'un üretim kapanışı, package.json'lar, Vite
 * yapılandırması, src'nin içe aldığı paket adları, sabit metinler, bu betik) kayıtla karşılaştırır; çıktı JSON'unun
 * baytını ve kurulu paketlerin sürüm + lisans dosyasını denetler. Yeni bağımlılık → iz değişir → 🔴 «üreteci koş».
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BURASI = path.dirname(fileURLToPath(import.meta.url))
export const KOK = path.resolve(BURASI, '../..')
export const CIKTI_YOLU = 'src/content/lisanslar/lisanslar.json'
export const KAYIT_YOLU = 'tools/lisans/kayit.json'
const SABIT = 'tools/lisans/sabit'
// Paket kapanışını ve derlemeyi değiştiren yapılandırma dosyaları.
const YAPI_DOSYALARI = ['package.json', 'packages/sk-core/package.json', 'vite.config.ts', 'scripts/sk-core-alias.ts']
// src'nin (ve tarayıcı paketine kaynağından giren sk-core'un) içe aldığı paket adları bu köklerden taranır.
const ICE_AKTARIM_KOKLERI = ['src', 'packages/sk-core/src']

const sha = (b) => createHash('sha256').update(b).digest('hex')
const bosluksuz = (t) => t.replace(/\s+/g, ' ').trim()

// ─── Girdi izi ──────────────────────────────────────────────────────────────

/**
 * package-lock (v2/v3) içinden kök paketin üretim kapanışı: dependencies + optionalDependencies + zorunlu
 * peerDependencies, npm'in çözüm sırasıyla (iç içe node_modules önce, sonra üst dizinler). Çalışma alanı bağı
 * (`link: true`) kendi paket girdisine izlenir. Döner: sıralı «konum@sürüm» (bulunamayan «ad (kilitte yok)»).
 */
export function kilitKapanisi(kilit) {
  const P = kilit.packages || {}
  const cikti = new Set()
  const gorulen = new Set()
  const coz = (konum, ad) => {
    let k = konum
    for (;;) {
      const aday = `${k ? `${k}/` : ''}node_modules/${ad}`
      if (P[aday]) return aday
      if (!k) return null
      const i = k.lastIndexOf('/node_modules/')
      k = i >= 0 ? k.slice(0, i) : ''
    }
  }
  const gez = (konum) => {
    if (gorulen.has(konum)) return
    gorulen.add(konum)
    let g = P[konum]
    if (!g) return
    if (g.link) {
      cikti.add(`${konum} -> ${g.resolved}`)
      gez(g.resolved)
      return
    }
    if (konum) cikti.add(`${konum}@${g.version}`)
    const istege = new Set([
      ...Object.keys(g.optionalDependencies || {}),
      ...Object.entries(g.peerDependenciesMeta || {}).filter(([, m]) => m && m.optional).map(([a]) => a),
    ])
    const adlar = new Set([...Object.keys(g.dependencies || {}), ...Object.keys(g.optionalDependencies || {}), ...Object.keys(g.peerDependencies || {})])
    for (const ad of [...adlar].sort()) {
      const yer = coz(konum, ad)
      if (yer) gez(yer)
      else if (!istege.has(ad)) cikti.add(`${ad} (kilitte yok)`)
    }
  }
  gez('')
  return [...cikti].sort()
}

/** Bir kaynak dosyasındaki çıplak paket belirteçleri (`react`, `@a/b/c.css` → `@a/b`); göreli ve `node:` hariç. */
export function paketBelirtecleri(metin) {
  const desen = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|@import\s+(?:url\()?\s*)['"]([^'"\s]+)['"]/g
  const cikti = []
  for (const m of metin.matchAll(desen)) {
    const b = m[1]
    if (/^(\.|\/|node:|https?:|data:|virtual:|~)/.test(b)) continue
    const p = b.split('/')
    if (b.startsWith('@') && p.length < 2) continue
    cikti.push({ ad: b.startsWith('@') ? `${p[0]}/${p[1]}` : p[0], css: /\.css$/.test(b) || /^\s*@import/.test(m[0]) })
  }
  return cikti
}

function dosyalar(kok, suz) {
  const cikti = []
  if (!fs.existsSync(kok)) return cikti
  const yuru = (d) => {
    for (const ad of fs.readdirSync(d).sort()) {
      const p = path.join(d, ad)
      if (fs.statSync(p).isDirectory()) yuru(p)
      else if (suz(p)) cikti.push(p)
    }
  }
  yuru(kok)
  return cikti
}

/** src + sk-core'un içe aldığı paket adları: { hepsi: sıralı adlar, css: CSS olarak içe alınanlar }. */
export function iceAktarimlar(kok = KOK) {
  const hepsi = new Set()
  const css = new Set()
  for (const k of ICE_AKTARIM_KOKLERI) {
    for (const f of dosyalar(path.join(kok, k), (p) => /\.(tsx?|jsx?|mjs|css)$/.test(p) && !/\.d\.ts$/.test(p))) {
      for (const b of paketBelirtecleri(fs.readFileSync(f, 'utf8'))) {
        if (b.ad === '@ch/sk-core') continue
        hepsi.add(b.ad)
        if (b.css) css.add(b.ad)
      }
    }
  }
  return { hepsi: [...hepsi].sort(), css: [...css].sort() }
}

function dizinIzi(kok, dizin) {
  return sha(dosyalar(path.join(kok, dizin), () => true).map((p) => `${path.relative(kok, p)}\0${sha(fs.readFileSync(p))}`).join('\n'))
}

export function girdiIzi(kok = KOK) {
  const kapanis = kilitKapanisi(JSON.parse(fs.readFileSync(path.join(kok, 'package-lock.json'), 'utf8')))
  const ice = iceAktarimlar(kok)
  return {
    kilit: sha(kapanis.join('\n')),
    kilitPaketSayisi: kapanis.length,
    yapi: sha(YAPI_DOSYALARI.map((p) => `${p}\0${fs.existsSync(path.join(kok, p)) ? sha(fs.readFileSync(path.join(kok, p))) : '-'}`).join('\n')),
    iceAktarim: sha(`${ice.hepsi.join('\n')}\n--css--\n${ice.css.join('\n')}`),
    sabit: dizinIzi(kok, SABIT),
    uretec: sha(fs.readFileSync(path.join(kok, 'tools/lisans/uret.mjs'))),
  }
}

// ─── Bileşen toplama ────────────────────────────────────────────────────────

const LISANS_DOSYASI = /^(licen[cs]e|copying)([.\-_].*)?$/i
const BILDIRIM_DOSYASI = /^notice([.\-_].*)?$/i

/** Bir npm paket dizininin lisans dosyaları, sonra NOTICE dosyaları (adla sıralı) — yoksa boş. */
export function paketMetinleri(dizin) {
  const adlar = fs.readdirSync(dizin).sort()
  const al = (re) => adlar.filter((a) => re.test(a) && fs.statSync(path.join(dizin, a)).isFile()).map((a) => fs.readFileSync(path.join(dizin, a), 'utf8'))
  return [...al(LISANS_DOSYASI), ...al(BILDIRIM_DOSYASI)]
}

/** Kaynak yolundan paket dizini: son `node_modules/` sonrası tek ya da kapsamlı ad. */
function paketDizini(mutlak) {
  const i = mutlak.lastIndexOf(`${path.sep}node_modules${path.sep}`)
  if (i < 0) return null
  const geri = mutlak.slice(i + 14).split(path.sep)
  return mutlak.slice(0, i + 14) + (geri[0].startsWith('@') ? `${geri[0]}${path.sep}${geri[1]}` : geri[0])
}

/**
 * Bir derleme çıktısından dağıtılan paket dizinleri: Map<dizin, Set<'js'|'varlik'>>. Kaynak haritası yolları harita
 * dosyasına göre çözülür; worker haritaları köke göreli yazdığından çözülen yol yoksa köke göre denenir. İkisi de
 * yoksa ya da kök dışına düşerse hata (sessiz kaçak yok).
 */
export function dagitilanlar(cikis, kok = KOK) {
  const harita = new Map()
  const ekle = (d, kanal) => {
    if (!harita.has(d)) harita.set(d, new Set())
    harita.get(d).add(kanal)
  }
  const hatalar = []
  for (const f of dosyalar(cikis, (p) => p.endsWith('.map'))) {
    for (const s of JSON.parse(fs.readFileSync(f, 'utf8')).sources) {
      if (!s.includes('node_modules/')) continue
      let p = path.resolve(path.dirname(f), s)
      if (!fs.existsSync(p)) p = path.resolve(kok, s.replace(/^(\.\.\/)+/, ''))
      const d = paketDizini(p)
      if (!fs.existsSync(p) || !d || !d.startsWith(kok + path.sep)) {
        hatalar.push(`${path.basename(f)}: kaynak çözülemedi (${s})`)
        continue
      }
      ekle(d, 'js')
    }
  }
  const manifest = path.join(cikis, '.vite/manifest.json')
  if (!fs.existsSync(manifest)) hatalar.push('derleme manifest yazmadı (.vite/manifest.json)')
  else {
    for (const anahtar of Object.keys(JSON.parse(fs.readFileSync(manifest, 'utf8')))) {
      if (!anahtar.includes('node_modules/')) continue
      ekle(paketDizini(path.resolve(kok, anahtar)), 'varlik')
    }
  }
  return { harita, hatalar }
}

function derle(kok) {
  const cikis = fs.mkdtempSync(path.join(os.tmpdir(), 'sk-lisans-'))
  execFileSync('npx', ['vite', 'build', '--sourcemap', '--manifest', '--outDir', cikis, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: kok,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, SK_BUILD_SHA: 'lisans' },
  })
  return cikis
}

/** Derleme + CSS içe aktarımları → Map<dizin, Set<kanal>>. */
function toplananlar(kok, cikis) {
  const { harita, hatalar } = dagitilanlar(cikis, kok)
  for (const ad of iceAktarimlar(kok).css) {
    const d = path.join(kok, 'node_modules', ad)
    if (!fs.existsSync(path.join(d, 'package.json'))) {
      hatalar.push(`${ad}: CSS olarak içe alınıyor ama kurulu değil`)
      continue
    }
    if (!harita.has(d)) harita.set(d, new Set())
    harita.get(d).add('css')
  }
  return { harita, hatalar }
}

function lisansAdi(pj) {
  let l = pj.license ?? (Array.isArray(pj.licenses) ? pj.licenses.map((x) => x.type || x).join(' OR ') : null)
  if (l && typeof l === 'object') l = l.type
  return l || null
}

function sabitOku(kok) {
  return JSON.parse(fs.readFileSync(path.join(kok, SABIT, 'sabit.json'), 'utf8'))
}
const sabitMetin = (kok, ref) => fs.readFileSync(path.join(kok, SABIT, ref), 'utf8')

export function bilesenler(harita, s, kok = KOK) {
  const cikti = []
  const hatalar = []
  const gorulenAd = new Set()
  for (const dizin of [...harita.keys()].sort()) {
    const kanal = harita.get(dizin)
    const pj = JSON.parse(fs.readFileSync(path.join(dizin, 'package.json'), 'utf8'))
    gorulenAd.add(pj.name)
    const ek = s.npm[pj.name] || {}
    const kendi = paketMetinleri(dizin)
    let metinler = kendi
    let kaynak = 'paket'
    if (ek.surum && ek.surum !== pj.version) hatalar.push(`${pj.name}: kurulu ${pj.version}, sabit metin ${ek.surum} etiketinden — upstream metni yeni etiketten yenile (sabit.json › npm)`)
    if (!metinler.length && ek.metin) {
      metinler = [sabitMetin(kok, ek.metin)]
      kaynak = ek.kaynak
    }
    if (ek.ek) metinler = [...metinler, ...ek.ek.map((r) => sabitMetin(kok, r))]
    const lisans = lisansAdi(pj)
    if (!lisans) hatalar.push(`${pj.name}@${pj.version}: lisans adı yok`)
    if (!metinler.length) hatalar.push(`${pj.name}@${pj.version}: lisans metni yok (sabit.json › npm)`)
    const tur = kanal.has('js') ? 'npm' : /^OFL/i.test(lisans || '') ? 'font' : 'css'
    cikti.push({ tur, ad: pj.name, surum: pj.version, lisans, metinler, kaynak, dizin: path.relative(kok, dizin), metinSha: sha(kendi.join('\0')) })
  }
  for (const ad of Object.keys(s.npm)) if (!gorulenAd.has(ad)) hatalar.push(`${ad}: sabit.json'da var ama artık dağıtılmıyor (sabit.json › npm)`)
  return { bilesenler: cikti, hatalar }
}

// ─── Çıktı ──────────────────────────────────────────────────────────────────

const APACHE_BAS = /^[^\S\n]*Apache License[^\S\n]*\n?\s*Version 2\.0, January 2004/gm
const APACHE_SON = 'END OF TERMS AND CONDITIONS'
const APACHE_EK = /^\s*APPENDIX: How to apply the Apache License to your work\.[\s\S]*?limitations under the License\.[^\S\n]*\n?/

/**
 * Bir lisans metnini parçalar (RN `parcala` ile aynı kural): Apache 2.0'ın standart gövdesi (başlıktan «END OF TERMS
 * AND CONDITIONS»a, ardından gelen standart APPENDIX şablonuyla) ortak metne bağlantı olur; gövde dışındaki her bayt
 * (NOTICE, telif, başka lisanslar) ve APPENDIX'te DOLDURULMUŞ telif satırı yerinde kalır.
 * Döner: [{ metin } | { ortak: 'Apache-2.0' }].
 */
export function parcala(t) {
  const cikti = []
  let i = 0
  APACHE_BAS.lastIndex = 0
  let m
  while ((m = APACHE_BAS.exec(t))) {
    const son = t.indexOf(APACHE_SON, m.index)
    if (son < 0) break
    let bitis = son + APACHE_SON.length
    const ek = t.slice(bitis).match(APACHE_EK)
    let dolu = []
    if (ek) {
      // Yalnız «Copyright …» ile BAŞLAYAN doldurulmuş satır; şablonun «…as the copyright notice…» cümlesi değil.
      dolu = ek[0].split('\n').filter((x) => /^\s*copyright\b/i.test(x) && !/[[{]yyyy[\]}]/i.test(x)).map((x) => x.trim())
      bitis += ek[0].length
    }
    if (m.index > i) cikti.push({ metin: t.slice(i, m.index) })
    cikti.push({ ortak: 'Apache-2.0' })
    if (dolu.length) cikti.push({ metin: `${dolu.join('\n')}\n` })
    i = bitis
    APACHE_BAS.lastIndex = bitis
  }
  if (i < t.length) cikti.push({ metin: t.slice(i) })
  return cikti.filter((p) => p.ortak || p.metin.trim())
}

/**
 * Okuma için paragraf akışı (X177; RN `bloklar` ile aynı kural): lisans metni blok dizisine döner; sözcük, noktalama
 * ve sıra aynen kalır — yalnız sabit satır sonları (72–80 sütun) gider, 375 px'te taraklı satır kalmaz.
 *   { t: 'p', g, i, x }  düz paragraf akar: g devam satırlarının girintisi, i ilk satırın ondan farkı (boşluk).
 *   { t: 'm', g, m, x }  madde (`2.` · `(a)` · `ii)` · `-` · `*`): işaret + gövde, gövde asılı girintiyle akar; iç
 *                        içe madde kendi girintisinde (g) ayrı blok.
 *   { t: 'v', x, c? }    aynen: tablo (iç sütun boşluğu), devamı karışık girintili ya da bütün satırları kısa (başlık,
 *                        adres) olan madde imsiz paragraf — satırları yeniden kırılmaz, gerekirse blok kendi içinde
 *                        yana kayar; ortak girintisi sökülür. `c` çizgi satırı (`-----`), taşanı kırpılır.
 * Girintiler metnin en sığ akan bloğuna göre görelidir. CRLF → LF; sekme 8 sütuna açılır.
 */
const MADDE = /^([-*•+]|\d+(?:\.\d+)*[.)]|\d+(?:\.\d+)+|\(\d+\)|\(?[a-z]{1,4}\)|[IVX]+\.)\s+(?=\S)/
const CUMLE_SONU = /[.:;!?"')\]]\s*$/
const CIZGI = /^\s*[-=_*~#]{3,}/
const BOSLUK = /\S( {3,}|\t+)(?=\S)/g
const BOLUM_SONU = /([.:;,!?)]|\b(?:and|or))\s*$/i
const KISA = 50
const sutun = (x) => {
  let o = ''
  for (const c of x) o += c === '\t' ? ' '.repeat(8 - (o.length % 8)) : c
  return o
}
const girintisi = (x) => sutun(x).match(/^ */)[0].length
/** Aynen blok: satırlar yeniden kırılmaz; ortak girinti sökülür (ortalanmış başlık telefona sığar), hizalar kalır. */
const aynen = (satirlar) => {
  const s = satirlar.map(sutun)
  const g = Math.min(...s.map((y) => y.match(/^ */)[0].length))
  return { t: 'v', x: s.map((y) => y.slice(g)).join('\n') }
}

/** Tablo: bir satırda iki sütun boşluğu ya da iki satırda aynı sütunda biten boşluk (madde işaretinden sonraki sekme sayılmaz). */
function tabloMu(s) {
  const bitisler = new Set()
  for (const y of s) {
    const m = y.trimStart().match(MADDE)
    const govde = sutun(y).slice(m ? girintisi(y) + m[0].length : 0)
    const kayma = sutun(y).length - govde.length
    const bosluklar = [...govde.matchAll(BOSLUK)]
    if (bosluklar.length >= 2) return true
    for (const b of bosluklar) {
      const sutunu = kayma + b.index + b[0].length
      if (bitisler.has(sutunu)) return true
      bitisler.add(sutunu)
    }
  }
  return false
}

function duzBlok(satirlar) {
  const g0 = girintisi(satirlar[0])
  const x = satirlar.map((y) => y.trim()).join(' ')
  if (satirlar.length === 1) return { t: 'p', g: g0, i: 0, x }
  const devam = new Set(satirlar.slice(1).map(girintisi))
  if (devam.size !== 1 || satirlar.every((y) => sutun(y).length <= KISA)) return aynen(satirlar)
  const [g] = [...devam]
  return { t: 'p', g, i: g0 - g, x }
}

function paragrafBloklari(s) {
  if (!s.length) return []
  if (tabloMu(s)) return [aynen(s)]
  const gruplar = []
  s.forEach((y, k) => {
    const m = y.trimStart().match(MADDE)
    const son = gruplar[gruplar.length - 1]
    if (m && (k === 0 || BOLUM_SONU.test(s[k - 1]) || (son && son.m && girintisi(y) <= son.g))) {
      gruplar.push({ g: girintisi(y), m: m[1], satirlar: [y.trimStart().slice(m[0].length)] })
    } else if (son && !son.m && girintisi(y) > girintisi(s[k - 1]) && CUMLE_SONU.test(s[k - 1]) && son.satirlar.length > 1) {
      // Boş satırsız paragraf dizisi (GPL kopyaları): cümle bitip ilk satır içeri girince yeni paragraf.
      gruplar.push({ satirlar: [y] })
    } else if (son) son.satirlar.push(y)
    else gruplar.push({ satirlar: [y] })
  })
  return gruplar.map((gr) => (gr.m ? { t: 'm', g: gr.g, m: gr.m, x: gr.satirlar.map((y) => y.trim()).join(' ') } : duzBlok(gr.satirlar)))
}

export function bloklar(t) {
  const cikti = []
  for (const p of t.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
    // Çizgi satırı (`-----`, `=====`) kendi bloğudur: paragrafın kalanını aynen tutmaz, kesip ayırır.
    const parcalar = [[]]
    for (const y of p.split('\n').filter((z) => z.trim()).map((z) => z.replace(/\s+$/, ''))) {
      if (CIZGI.test(y) && !y.trimStart().match(MADDE)) {
        cikti.push(...paragrafBloklari(parcalar.pop()), { t: 'v', c: true, x: y.trim() })
        parcalar.push([])
      } else parcalar[parcalar.length - 1].push(y)
    }
    cikti.push(...paragrafBloklari(parcalar.pop()))
  }
  const akan = cikti.filter((b) => b.t !== 'v')
  const taban = akan.length ? Math.min(...akan.map((b) => Math.min(b.g, b.g + (b.i || 0)))) : 0
  for (const b of akan) b.g -= taban
  return cikti
}

/** Sözcük kaybı sınavı: blokların sözcük dizisi kaynağınkiyle aynı değilse üretim durur. */
export const sozcukleri = (t) => t.split(/\s+/).filter(Boolean)
export const blokMetni = (bl) => bl.map((b) => (b.t === 'm' ? `${b.m} ${b.x}` : b.x)).join('\n\n')
export function sozcukDenetimi(kaynak, bl) {
  const a = sozcukleri(kaynak)
  const b = sozcukleri(blokMetni(bl))
  const k = a.findIndex((w, j) => w !== b[j])
  if (k >= 0 || a.length !== b.length) {
    const j = k >= 0 ? k : Math.min(a.length, b.length)
    throw new Error(`akış sözcük kaybetti (${a.length} → ${b.length}) ilk sapma #${j}: «${a.slice(j, j + 6).join(' ')}» ≠ «${b.slice(j, j + 6).join(' ')}»`)
  }
  return bl
}
const akit = (t) => sozcukDenetimi(t, bloklar(t))

/** Sayfanın verisi: bileşenler (adla sıralı) + kullanılan ortak metinler. Metinler İngilizce, çevrilmez. */
export function ciktiUret(liste, s, kok = KOK) {
  const standart = Object.fromEntries(Object.entries(s.standartMetin).map(([k, v]) => [k, sabitMetin(kok, v.metin)]))
  const standartSha = Object.fromEntries(Object.entries(standart).map(([k, v]) => [sha(bosluksuz(v)), k]))
  const kullanilan = new Set()
  const sirali = [...liste].sort((x, y) => x.ad.toLowerCase().localeCompare(y.ad.toLowerCase(), 'en') || x.surum.localeCompare(y.surum, 'en'))
  const satirlar = sirali.map((b) => {
    const parcalar = []
    for (const m of b.metinler) {
      const st = standartSha[sha(bosluksuz(m))]
      const p = st ? [{ ortak: st }] : parcala(m)
      for (const x of p) {
        if (x.ortak) {
          kullanilan.add(x.ortak)
          if (!parcalar.some((y) => y.ortak === x.ortak)) parcalar.push(x)
        } else parcalar.push({ bloklar: akit(x.metin) })
      }
    }
    return { ad: b.ad, surum: b.surum, lisans: b.lisans, tur: b.tur, parcalar }
  })
  const ortak = Object.fromEntries([...kullanilan].sort().map((k) => [k, akit(standart[k])]))
  return `${JSON.stringify({ _not: 'tools/lisans/uret.mjs üretir; elle düzenlenmez.', bilesenler: satirlar, ortak }, null, 1)}\n`
}

// ─── Üret / doğrula ─────────────────────────────────────────────────────────

export function uret(kok = KOK) {
  const s = sabitOku(kok)
  const cikis = derle(kok)
  try {
    const { harita, hatalar } = toplananlar(kok, cikis)
    const { bilesenler: liste, hatalar: h2 } = bilesenler(harita, s, kok)
    hatalar.push(...h2)
    if (hatalar.length) {
      for (const h of hatalar) console.error(`🔴 ${h}`)
      process.exit(1)
    }
    const json = ciktiUret(liste, s, kok)
    fs.mkdirSync(path.dirname(path.join(kok, CIKTI_YOLU)), { recursive: true })
    fs.writeFileSync(path.join(kok, CIKTI_YOLU), json)
    const sayLisans = {}
    for (const b of liste) sayLisans[b.lisans] = (sayLisans[b.lisans] || 0) + 1
    const kayit = {
      _not: 'tools/lisans/uret.mjs üretir; elle düzenlenmez. `--dogrula` nöbeti bununla karşılaştırır.',
      izi: girdiIzi(kok),
      cikti: { yol: CIKTI_YOLU, sha256: sha(json), bayt: Buffer.byteLength(json) },
      sayim: { bilesen: liste.length, tur: Object.fromEntries(['npm', 'font', 'css'].map((t) => [t, liste.filter((b) => b.tur === t).length])), lisans: sayLisans },
      bilesenler: liste.map((b) => ({ ad: b.ad, surum: b.surum, lisans: b.lisans, tur: b.tur, dizin: b.dizin, metinSha: b.metinSha })),
    }
    fs.writeFileSync(path.join(kok, KAYIT_YOLU), `${JSON.stringify(kayit, null, 2)}\n`)
    console.log(`🟢 ${CIKTI_YOLU} (${kayit.cikti.bayt} bayt) · ${liste.length} bileşen · ${JSON.stringify(kayit.sayim.tur)} · ${JSON.stringify(sayLisans)}`)
  } finally {
    fs.rmSync(cikis, { recursive: true, force: true })
  }
}

/** Nöbet: [kod, satırlar]. 0 yeşil · 1 kırmızı · 2 ölçülemedi. `tam`: taze derlemeyle dağıtılan küme de karşılaştırılır. */
export function dogrula({ kok = KOK, tam = false } = {}) {
  const satir = []
  let kirmizi = 0
  let olculemedi = 0
  if (!fs.existsSync(path.join(kok, KAYIT_YOLU)) || !fs.existsSync(path.join(kok, CIKTI_YOLU))) {
    return [1, [`kayıt ya da çıktı yok (${KAYIT_YOLU}, ${CIKTI_YOLU}) — node tools/lisans/uret.mjs`]]
  }
  const kayit = JSON.parse(fs.readFileSync(path.join(kok, KAYIT_YOLU), 'utf8'))
  const simdi = girdiIzi(kok)
  const degisen = Object.keys(simdi).filter((k) => simdi[k] !== kayit.izi[k])
  if (degisen.length) {
    kirmizi++
    satir.push(`bağımlılık girdisi değişti (${degisen.join(', ')}) — liste bayat: node tools/lisans/uret.mjs`)
  }
  const ham = fs.readFileSync(path.join(kok, CIKTI_YOLU))
  if (sha(ham) !== kayit.cikti.sha256) {
    kirmizi++
    satir.push(`${CIKTI_YOLU} kayıttaki bayt değil (elle düzenlendi ya da eksik üretildi)`)
  }
  let veri = { bilesenler: [] }
  try {
    veri = JSON.parse(ham.toString('utf8'))
  } catch {
    kirmizi++
    satir.push(`${CIKTI_YOLU} JSON değil`)
  }
  const sayfada = new Set(veri.bilesenler.map((b) => `${b.ad}@${b.surum}`))
  for (const b of kayit.bilesenler) {
    if (!sayfada.has(`${b.ad}@${b.surum}`)) {
      kirmizi++
      satir.push(`${b.ad}@${b.surum}: kayıtta var, sayfada yok`)
    }
  }
  if (!fs.existsSync(path.join(kok, 'node_modules'))) {
    olculemedi++
    satir.push('node_modules yok — kurulu paket sürümü/lisans dosyası ölçülemedi')
  } else {
    for (const b of kayit.bilesenler) {
      const pj = path.join(kok, b.dizin, 'package.json')
      if (!fs.existsSync(pj)) {
        kirmizi++
        satir.push(`${b.ad}: kurulu değil (${b.dizin})`)
        continue
      }
      const surum = JSON.parse(fs.readFileSync(pj, 'utf8')).version
      if (surum !== b.surum) {
        kirmizi++
        satir.push(`${b.ad}: kurulu ${surum}, listede ${b.surum}`)
        continue
      }
      if (sha(paketMetinleri(path.join(kok, b.dizin)).join('\0')) !== b.metinSha) {
        kirmizi++
        satir.push(`${b.ad}@${b.surum}: lisans dosyası değişti`)
      }
    }
  }
  if (tam) {
    let cikis = null
    try {
      cikis = derle(kok)
      const { harita, hatalar } = toplananlar(kok, cikis)
      for (const h of hatalar) {
        kirmizi++
        satir.push(h)
      }
      const taze = new Set([...harita.keys()].map((d) => path.relative(kok, d)))
      const kayitli = new Set(kayit.bilesenler.map((b) => b.dizin))
      for (const d of taze) if (!kayitli.has(d)) (kirmizi++, satir.push(`${d}: derleme dağıtıyor, listede yok`))
      for (const d of kayitli) if (!taze.has(d)) (kirmizi++, satir.push(`${d}: listede var, derleme artık dağıtmıyor`))
    } catch (e) {
      olculemedi++
      satir.push(`taze derleme koşmadı — dağıtılan küme ölçülemedi (${String(e.message || e).split('\n')[0]})`)
    } finally {
      if (cikis) fs.rmSync(cikis, { recursive: true, force: true })
    }
  }
  const t = kayit.sayim.tur
  const ozet = `${kayit.sayim.bilesen} bileşen · ${t.npm} npm · ${t.font} font · ${t.css} css${tam ? ' · taze derleme' : ''}`
  if (kirmizi) return [1, [...satir, ozet]]
  if (olculemedi) return [2, [...satir, ozet]]
  return [0, [ozet]]
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--dogrula')) {
    const [kod, satirlar] = dogrula({ tam: process.argv.includes('--tam') })
    console.log(`${['🟢', '🔴', '⚪'][kod]} acik_kaynak: ${satirlar[satirlar.length - 1]}`)
    for (const x of satirlar.slice(0, -1)) console.log(`   ${x}`)
    process.exit(kod)
  } else {
    uret()
  }
}
