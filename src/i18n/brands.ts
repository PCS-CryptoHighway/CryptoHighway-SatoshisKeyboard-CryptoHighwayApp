// Role names for third-party products (KARAR 22): the words live in `i18n/{en,tr}/brands.json`,
// the brand-to-role table in `surface-map.json`. Code that names a wallet app asks here.

import type { WalletKind } from '../store/store'
import { currentLang, t } from '.'

// Wallet apps the player can pick, by role. The kinds keep their old ids (saved games carry them).
export const WALLET_ROLE: Partial<Record<WalletKind, 'browserWallet' | 'mobileWallet'>> = {
  phantom: 'browserWallet',
  jupiter: 'browserWallet',
  metamask: 'browserWallet',
  'jupiter-mobile': 'mobileWallet',
}

export function brand(role: string, title = false): string {
  const word = t(`brands:${role}`)
  return title ? word.charAt(0).toLocaleUpperCase(currentLang()) + word.slice(1) : word
}
