import { createRootRoute, createRoute, createRouter, lazyRouteComponent } from '@tanstack/react-router'
import { RootLayout } from './components/layout/RootLayout'
import { baseFromPath, MODE_BASE, modeFromPath, withBase } from './core/appPath'
import { Landing } from './screens/Landing'
import { LessonList } from './screens/train/LessonList'
import { LessonPlayer } from './screens/train/LessonPlayer'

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

const leaderboardsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/leaderboards',
  component: lazyRouteComponent(() => import('./screens/Leaderboards'), 'Leaderboards'),
})

const walletRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/wallet',
  component: lazyRouteComponent(() => import('./screens/Wallet'), 'Wallet'),
})

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile',
  component: lazyRouteComponent(() => import('./screens/Profile'), 'Profile'),
})

const transparencyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/transparency',
  component: lazyRouteComponent(() => import('./screens/Transparency'), 'Transparency'),
})

// X151-web: the open-source licenses page (Profile › legal, next to Terms of Use and Privacy Policy).
const licensesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/licenses',
  component: lazyRouteComponent(() => import('./screens/Licenses'), 'Licenses'),
})

const legendRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/legend',
  component: lazyRouteComponent(() => import('./screens/Legend'), 'Legend'),
})

const councilRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/council',
  component: lazyRouteComponent(() => import('./screens/Council'), 'Council'),
})

const voteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/vote',
  component: lazyRouteComponent(() => import('./screens/Vote'), 'Vote'),
})

const hallRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/hall',
  component: lazyRouteComponent(() => import('./screens/Hall'), 'Hall'),
})

const streakRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/streak',
  component: lazyRouteComponent(() => import('./screens/Streak'), 'Streak'),
})

const inviteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/invite',
  component: lazyRouteComponent(() => import('./screens/Invite'), 'Invite'),
})

const arcadeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/arcade',
  component: lazyRouteComponent(() => import('./screens/Arcade'), 'Arcade'),
})

const eventsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/events',
  component: lazyRouteComponent(() => import('./screens/Events'), 'Events'),
})

const manipulationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manipulation',
  component: lazyRouteComponent(() => import('./screens/Manipulation'), 'Manipulation'),
})

const launchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/launch',
  component: lazyRouteComponent(() => import('./screens/Launch'), 'Launch'),
})

const lfaRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/lfk',
  component: lazyRouteComponent(() => import('./screens/Lfa'), 'Lfa'),
})

const mergeFallRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/merge-fall',
  component: lazyRouteComponent(() => import('./screens/MergeFall'), 'MergeFall'),
})

const arenaDuelRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/arena/duel',
  component: lazyRouteComponent(() => import('./screens/ArenaDuel'), 'ArenaDuel'),
})

const btcFallRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/btcfall',
  component: lazyRouteComponent(() => import('./games/btcfall/BtcFall'), 'BtcFall'),
})

// COINS · LIVE PRICE DESK (iOS Item Terminal › COINS).
const coinsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/coins',
  component: lazyRouteComponent(() => import('./screens/Coins'), 'Coins'),
})

const arenaRoyaleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/arena/royale',
  component: lazyRouteComponent(() => import('./screens/ArenaRoyale'), 'ArenaRoyale'),
})

// TRAIN (Blok 518): the Lessons root, the lesson list (`?yol=` the server's path filter) and the player.
const trainRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/train',
  component: lazyRouteComponent(() => import('./screens/Train'), 'Train'),
})

const trainLessonsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/train/lessons',
  validateSearch: (s: Record<string, unknown>): { yol?: string } => (typeof s.yol === 'string' && /^[a-z][a-z0-9-]{1,31}$/.test(s.yol) ? { yol: s.yol } : {}),
  component: function TrainLessons() {
    const { yol } = trainLessonsRoute.useSearch()
    return <LessonList path={yol ?? null} />
  },
})

const trainLessonRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/train/lessons/$id',
  component: function TrainLesson() {
    const { id } = trainLessonRoute.useParams()
    return <LessonPlayer id={id} />
  },
})

const routeTree = rootRoute.addChildren([
  landingRoute,
  terminalRoute,
  forgeRoute,
  packsRoute,
  inventoryRoute,
  leaderboardsRoute,
  walletRoute,
  profileRoute,
  transparencyRoute,
  licensesRoute,
  legendRoute,
  councilRoute,
  voteRoute,
  hallRoute,
  streakRoute,
  inviteRoute,
  arcadeRoute,
  eventsRoute,
  manipulationRoute,
  launchRoute,
  lfaRoute,
  mergeFallRoute,
  arenaDuelRoute,
  arenaRoyaleRoute,
  btcFallRoute,
  coinsRoute,
  trainRoute,
  trainLessonsRoute,
  trainLessonRoute,
])

// The address the player came in on picks the prefix: /ranked/… opens Ranked, everything else Fun.
export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  basepath: baseFromPath(typeof window === 'undefined' ? '/' : window.location.pathname),
})

// Fun ↔ Ranked swaps the prefix in place: same screen, same search, no new history entry.
export function followMode(mode: 'fun' | 'ranked') {
  const base = MODE_BASE[mode]
  if (router.basepath === base) return
  const { pathname, search, hash, state } = router.history.location
  router.update({ ...router.options, basepath: base })
  router.history.replace(`${withBase(pathname, base)}${search}${hash}`, state)
}

// Back and forward can land on the other prefix; the router takes it before it reads the path.
// Subscribed before the router mounts, so this runs ahead of the router's own load.
export function watchModeAddress(onMode: (mode: 'fun' | 'ranked') => void): () => void {
  return router.history.subscribe(() => {
    const mode = modeFromPath(router.history.location.pathname)
    if (router.basepath === MODE_BASE[mode]) return
    router.update({ ...router.options, basepath: MODE_BASE[mode] })
    onMode(mode)
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
