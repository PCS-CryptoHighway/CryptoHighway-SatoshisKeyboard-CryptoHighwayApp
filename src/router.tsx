import { createRootRoute, createRoute, createRouter, lazyRouteComponent } from '@tanstack/react-router'
import { RootLayout } from './components/layout/RootLayout'
import { Landing } from './screens/Landing'

const rootRoute = createRootRoute({ component: RootLayout })

const landingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: Landing,
})

const terminalRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/terminal',
  // The terminal and its chart library load on demand, so the first screen paints sooner.
  component: lazyRouteComponent(() => import('./screens/Terminal'), 'Terminal'),
})

const routeTree = rootRoute.addChildren([landingRoute, terminalRoute])

export const router = createRouter({ routeTree, defaultPreload: 'intent' })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
