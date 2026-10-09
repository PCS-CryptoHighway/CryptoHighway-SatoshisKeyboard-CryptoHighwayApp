import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '@fontsource/cinzel/700.css'
import './styles/app.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { modeFromPath } from './core/appPath'
import { followMode, router, watchModeAddress } from './router'
import { startInputLatencyObserver } from './core/input-latency'
import { startSimWorker } from './sim/bridge'
import { startAuth } from './api/auth'
import { startServerSync } from './api/sync'
import { startTelemetry } from './api/telemetry'
import { legal } from './store/legal'
import { useGame } from './store/store'

startInputLatencyObserver()
startSimWorker(useGame.getState().worldSeed)
// Who is signed in (W3): Firebase → session; without the build's Firebase values sign-in stays closed and says so.
startAuth()
// The server's clock, flags and source trail at once; the crowd and notifications once a player is signed in (H).
startServerSync()
startTelemetry()
// The first-launch notice: the server's text and policy version (it already opened from storage if never accepted).
legal.start()

// The address is the mode: /ranked opens Ranked even if the last visit ended in Fun, and the switch rewrites the address.
{
  const entry = modeFromPath(window.location.pathname)
  if (useGame.getState().terminalMode !== entry) useGame.getState().setTerminalMode(entry)
  watchModeAddress((mode) => useGame.getState().setTerminalMode(mode))
  useGame.subscribe((s, prev) => {
    if (s.terminalMode !== prev.terminalMode) followMode(s.terminalMode)
  })
}

const queryClient = new QueryClient()
const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('Root element missing')

createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
