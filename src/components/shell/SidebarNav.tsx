import { ChevronDown, ChevronRight } from 'lucide-react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/accordion'
import { Kbd } from '@/components/ui/kbd'
import type { NavGroup, NavItem } from '@/navigation/nav'
import { cn } from '@/utils/cn'

export interface SidebarNavProps {
  groups: NavGroup[]
  openGroups: string[]
  onToggleGroup: (groupId: string) => void
  /** Ids of pages the user has already opened; "new" dots hide for these. */
  visited: string[]
  onNavigate?: () => void
}

function Item({ item, showDot, onNavigate }: { item: NavItem; showDot: boolean; onNavigate?: () => void }) {
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex h-9 items-center gap-3 rounded-lg px-2 text-[15px] text-foreground transition-colors duration-150 hover:bg-sidebar-accent/60',
          isActive && 'bg-sidebar-accent font-semibold hover:bg-sidebar-accent',
        )
      }
    >
      <item.icon className="size-[18px] shrink-0" />
      <span className="truncate">{item.label}</span>
      {showDot && <span aria-label="New" className="size-2 shrink-0 rounded-full bg-primary" />}
      {item.shortcut && <Kbd className="ml-auto bg-sidebar-accent/70">{item.shortcut.hint}</Kbd>}
    </NavLink>
  )
}

/** The collapsible groups. Several can be open at once; the parent remembers which. */
export function SidebarNav({ groups, openGroups, onToggleGroup, visited, onNavigate }: SidebarNavProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (
    <nav aria-label="Main" className="space-y-1">
      {groups.map((group) => {
        const open = openGroups.includes(group.id)
        return (
          <Collapsible
            key={group.id}
            open={open}
            onOpenChange={() => {
              onToggleGroup(group.id)
              if (!open && group.landing && !group.items.some((item) => pathname.startsWith(item.to))) navigate(group.landing)
            }}
          >
            <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-3.5 text-left text-[13px] font-medium uppercase leading-4 tracking-[0.8px] text-foreground hover:bg-sidebar-accent/40">
              <span>{group.label}</span>
              {open ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="space-y-0.5 pb-3">
                {group.items.map((item) => (
                  <Item key={item.id} item={item} showDot={Boolean(item.isNew) && !visited.includes(item.id)} onNavigate={onNavigate} />
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )
      })}
    </nav>
  )
}
