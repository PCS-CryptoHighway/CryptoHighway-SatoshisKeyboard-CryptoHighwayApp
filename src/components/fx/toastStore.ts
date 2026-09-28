import { create } from 'zustand'
import type { Msg } from '../../i18n/msg'

export type Toast = { id: number; tone: 'info' | 'good' | 'risk'; title: Msg; body?: Msg }

export const useToasts = create<{ toasts: Toast[] }>()(() => ({ toasts: [] }))

let seq = 0

export function pushToast(toast: Omit<Toast, 'id'>, ttlMs = 4_500) {
  const id = ++seq
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }))
  window.setTimeout(() => useToasts.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), ttlMs)
}
