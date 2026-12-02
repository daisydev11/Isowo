import { LifeBuoy, Lock, LogOut } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { Avatar } from '@/components/shared/Avatar'
import { Logo } from '@/components/shared/Logo'
import { Tooltip } from '@/components/ui/tooltip'
import { useAuth } from '@/hooks/useAuth'
import type { NavGroup } from '@/navigation/nav'
import { paths } from '@/navigation/paths'
import { STAFF_ROLE_LABELS } from '@/types'
import { cn } from '@/utils/cn'
import { SidebarNav } from './SidebarNav'

export interface SidebarProps {
  groups: NavGroup[]
  openGroups: string[]
  onToggleGroup: (groupId: string) => void
  visited: string[]
  lockedCount: number
  onOpenUnlock: () => void
  onLogout: () => void
  /** Called after any link is followed, so the phone drawer can close. */
  onNavigate?: () => void
  className?: string
}

export function Sidebar({ groups, openGroups, onToggleGroup, visited, lockedCount, onOpenUnlock, onLogout, onNavigate, className }: SidebarProps) {
  const { session } = useAuth()
  const name = session?.user.fullName ?? ''
  const role = session?.staff ? STAFF_ROLE_LABELS[session.staff.role] : 'Member'
  return (
    <div className={cn('flex h-full w-full flex-col bg-sidebar text-foreground', className)}>
      <Link to={paths.dashboard} onClick={onNavigate} className="flex h-16 shrink-0 items-center border-b border-sidebar-border px-5">
        <Logo size="sm" caption="Business Manager" />
      </Link>
      <div className="scrollbar-thin flex-1 overflow-y-auto px-4 py-3">
        <SidebarNav groups={groups} openGroups={openGroups} onToggleGroup={onToggleGroup} visited={visited} onNavigate={onNavigate} />
        {lockedCount > 0 && (
          <button
            type="button"
            onClick={onOpenUnlock}
            className="mt-2 flex h-10 w-full items-center gap-3 rounded-lg px-2 text-[15px] text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
          >
            <Lock className="size-[18px]" />
            <span>Unlock more</span>
            <span className="tabular ml-auto rounded-full bg-sidebar-accent px-2 py-0.5 text-xs font-medium text-foreground">{lockedCount}</span>
          </button>
        )}
      </div>
      <div className="shrink-0 border-t border-sidebar-border px-4 pb-3 pt-2">
        <NavLink
          to={paths.help}
          onClick={onNavigate}
          className={({ isActive }) => cn('flex h-10 items-center gap-3 rounded-lg px-2 text-sm font-medium hover:bg-sidebar-accent/60', isActive && 'bg-sidebar-accent')}
        >
          <LifeBuoy className="size-[18px] text-primary" /> Help &amp; Support
        </NavLink>
        <div className="mt-2 flex items-center gap-3 px-1">
          <Avatar name={name.split(' ')[0] ?? name} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-5">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{role}</p>
          </div>
          <Tooltip content="Log out">
            <button type="button" onClick={onLogout} aria-label="Log out" className="flex size-9 shrink-0 items-center justify-center rounded-lg hover:bg-sidebar-accent/70">
              <LogOut className="size-[18px]" />
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}
