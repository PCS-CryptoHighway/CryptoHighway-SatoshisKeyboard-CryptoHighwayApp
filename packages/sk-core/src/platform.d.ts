// Everything the package asks of the platform it runs on: no DOM, no Node. Browsers have both. React Native's Hermes
// has TextEncoder; crypto.getRandomValues comes from `react-native-get-random-values` (README › React Native).
// The declarations build (tsconfig.build.json) compiles src against this file alone, so any other global fails it.
declare class TextEncoder {
  encode(input?: string): Uint8Array
}
declare const crypto: { getRandomValues<T extends ArrayBufferView | null>(array: T): T }
