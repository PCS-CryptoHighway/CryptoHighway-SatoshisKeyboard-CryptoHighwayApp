import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '@fontsource/cinzel/700.css'
import './styles/app.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { router } from './router'
import { startInputLatencyObserver } from './core/input-latency'
import { startSimWorker } from './sim/bridge'
import { useGame } from './store/store'

startInputLatencyObserver()
startSimWorker(useGame.getState().worldSeed)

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
