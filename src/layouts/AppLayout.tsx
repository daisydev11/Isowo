import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { PageTransition } from '@/components/shared/PageTransition'
import { CommandPalette } from '@/components/shell/CommandPalette'
import { Sidebar } from '@/components/shell/Sidebar'
import { TopBar } from '@/components/shell/TopBar'
import { TrialPill } from '@/components/shell/TrialPill'
import { UnlockPanel } from '@/components/shell/UnlockPanel'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/useAuth'
import { useUnlockState } from '@/hooks/queries'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { MoneyMaskProvider } from '@/hooks/useMoneyMask'
import { useShortcuts } from '@/hooks/useShortcut'
import { useStoredState } from '@/hooks/useStoredState'
import { ALL_NAV_ITEMS, NAV_GROUPS, TOOL_ICONS, type NavGroup } from '@/navigation/nav'
import { paths } from '@/navigation/paths'
import { cn } from '@/utils/cn'
import { notify } from '@/utils/toast'

/** Route guard: sends signed-out visitors to the login page and remembers where they were going. */
export function RequireAuth() {
  const { session, isLoading } = useAuth()
  const location = useLocation()
  if (isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center" aria-busy>
        <Skeleton className="h-10 w-40" />
      </div>
    )
  }
  if (!session) return <Navigate to={paths.login} replace state={{ from: location.pathname }} />
  return <AppLayout />
}

function AppLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { logout } = useAuth()
  const isDesktop = useIsDesktop()
  const unlocks = useUnlockState()

  const [openGroups, setOpenGroups] = useStoredState<string[]>('isowo.nav.open', ['business'])
  const [visited, setVisited] = useStoredState<string[]>('isowo.nav.visited', [])
  const [collapsed, setCollapsed] = useStoredState<boolean>('isowo.nav.collapsed', false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [unlockOpen, setUnlockOpen] = useState(false)

  // Unlocked tools join the sidebar group they belong to.
  const groups = useMemo<NavGroup[]>(() => {
    const tools = unlocks.data?.unlockedTools ?? []
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: [
        ...group.items,
        ...tools
          .filter((tool) => tool.navGroup === group.id)
          .map((tool) => ({ id: `tool-${tool.id}`, label: tool.name, to: paths.tool(tool.id), icon: TOOL_ICONS[tool.id] ?? TOOL_ICONS.vendors, isNew: true })),
      ],
    }))
  }, [unlocks.data])

  // Remember which pages have been opened, to clear their "new" dots.
  useEffect(() => {
    const item = groups.flatMap((g) => g.items).find((i) => pathname === i.to || pathname.startsWith(`${i.to}/`))
    if (item && !visited.includes(item.id)) setVisited((list) => [...list, item.id])
  }, [groups, pathname, setVisited, visited])

  const toggleGroup = (id: string) => setOpenGroups((list) => (list.includes(id) ? list.filter((g) => g !== id) : [...list, id]))

  const goTo = (to: string, groupId?: string) => {
    if (groupId) setOpenGroups((list) => (list.includes(groupId) ? list : [...list, groupId]))
    navigate(to)
  }

  const handleLogout = async () => {
    await logout()
    navigate(paths.login, { replace: true })
    notify.success('Logged out', 'See you next time.')
  }

  useShortcuts([
    { code: 'KeyK', mod: true, handler: () => setPaletteOpen((open) => !open) },
    ...ALL_NAV_ITEMS.filter((item) => item.shortcut).map((item) => ({
      code: item.shortcut?.code ?? '',
      alt: true,
      handler: () => goTo(item.to, NAV_GROUPS.find((g) => g.items.includes(item))?.id),
    })),
  ])

  const sidebarProps = {
    groups,
    openGroups,
    onToggleGroup: toggleGroup,
    visited,
    lockedCount: unlocks.data?.lockedCount ?? 0,
    onOpenUnlock: () => {
      setDrawerOpen(false)
      setUnlockOpen(true)
    },
    onLogout: () => void handleLogout(),
  }

  return (
    <MoneyMaskProvider>
      <div className="flex h-dvh overflow-hidden bg-background">
        {isDesktop && (
          <aside className={cn('shrink-0 border-r border-sidebar-border transition-[width] duration-200', collapsed ? 'w-0 overflow-hidden border-r-0' : 'w-[248px]')}>
            <div className="h-full w-[248px]">
              <Sidebar {...sidebarProps} />
            </div>
          </aside>
        )}

        <Sheet open={drawerOpen && !isDesktop} onOpenChange={setDrawerOpen}>
          <SheetContent side="left" hideClose className="p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SheetDescription className="sr-only">Main navigation</SheetDescription>
            <Sidebar {...sidebarProps} onNavigate={() => setDrawerOpen(false)} />
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar onToggleSidebar={() => (isDesktop ? setCollapsed((c) => !c) : setDrawerOpen(true))} onOpenPalette={() => setPaletteOpen(true)} />
          <main id="app-main" className="scrollbar-thin flex-1 overflow-y-auto overflow-x-hidden">
            <div className="mx-auto w-full max-w-[1500px] px-4 pb-10 pt-2.5 sm:px-5">
              <div className="mb-4 pl-0 sm:pl-3">
                <TrialPill />
              </div>
              <PageTransition />
            </div>
          </main>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} groups={groups} onLogout={() => void handleLogout()} />
      <UnlockPanel open={unlockOpen} onOpenChange={setUnlockOpen} state={unlocks.data} />
    </MoneyMaskProvider>
  )
}
