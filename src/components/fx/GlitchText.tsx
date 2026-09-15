import { useEffect, useRef } from 'react'

const GLYPHS = '!<>-_/[]{}=+*^?#$01'

// Scrambles into the final text, one character at a time.
export function GlitchText({ text, durationMs = 700, className = '' }: { text: string; durationMs?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const reveal = Math.floor(t * text.length)
      let out = text.slice(0, reveal)
      for (let i = reveal; i < text.length; i++) out += text[i] === ' ' ? ' ' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
      el.textContent = out
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [text, durationMs])

  return <span ref={ref} aria-label={text} className={className} />
}
