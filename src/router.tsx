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

const forgeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/forge',
  component: lazyRouteComponent(() => import('./screens/Forge'), 'Forge'),
})

const packsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/packs',
  component: lazyRouteComponent(() => import('./screens/Packs'), 'Packs'),
})

const inventoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/inventory',
  component: lazyRouteComponent(() => import('./screens/Inventory'), 'Inventory'),
})

const routeTree = rootRoute.addChildren([landingRoute, terminalRoute, forgeRoute, packsRoute, inventoryRoute])

export const router = createRouter({ routeTree, defaultPreload: 'intent' })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
