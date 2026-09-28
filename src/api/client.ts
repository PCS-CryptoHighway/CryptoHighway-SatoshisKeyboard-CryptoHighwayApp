// Server client. W2 (i18n) only fixes the language header here; the request layer
// itself arrives with W4. Every call sends the interface language the same way iOS
// does, so the server's `resolveLocale` picks the same catalog.
export { ACCEPT_LANGUAGE, acceptLanguageHeader } from '../i18n/lang'
