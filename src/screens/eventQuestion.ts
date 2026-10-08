import { fmtPrice, type MoneyLang } from '@ch/sk-core/core/format'
import { CRYPTO_LINES, type EventMarket } from '@ch/sk-core/rules/events'
import { i18n } from '../i18n'

// A crypto event's question is the Server's sentence (`events:soru`, iOS SKEventKarti): the asset, the line as a price
// ("$" + the price digits, iOS SKSayi.fiyat, the web's price role: EN $81,750.00 · TR $81.750,00), the UTC hour it
// closes. TR reads the hour before the price (Server Blok 118, a527bcc7). A market without a line (a generated one)
// keeps its own title.
export function eventQuestion(m: EventMarket, lang: MoneyLang): string {
  const asset = m.line ? CRYPTO_LINES.find((c) => c.symbol === m.line?.symbol)?.name : undefined
  if (!m.line || !asset) return m.title
  const hour = new Date(m.closesAt).toISOString().slice(11, 16)
  return String(i18n.t('events:soru', { lng: lang, p1: asset, p2: `$${fmtPrice(m.line.price, lang)}`, p3: hour }))
}
