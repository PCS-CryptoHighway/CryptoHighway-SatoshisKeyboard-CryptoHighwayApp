declare module 'qrcode' {
  type QrOptions = {
    type?: 'svg' | 'utf8' | 'terminal'
    margin?: number
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H'
    color?: { dark?: string; light?: string }
  }
  export function toString(text: string, options?: QrOptions): Promise<string>
}
