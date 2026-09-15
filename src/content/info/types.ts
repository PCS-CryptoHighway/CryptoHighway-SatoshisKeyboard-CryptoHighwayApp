// Every info sheet: what it is, how it works, where it connects, its trade-offs and the decision behind it.

export type InfoEntry = {
  title: string
  what: string
  how: string[]
  connects: { product: string; prototype: string }
  tradeoffs?: string[]
  decisionRef: string
}
