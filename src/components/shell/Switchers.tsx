import { Building2, Check, ChevronsUpDown, Plus, Store as StoreIcon, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAuth, useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { cn } from '@/utils/cn'
import { errorMessage, notify } from '@/utils/toast'

function SwitcherButton({ icon: Icon, name, label, className }: { icon: LucideIcon; name: string; label: string; className?: string }) {
  return (
    <DropdownMenuTrigger asChild>
      <button
        type="button"
        aria-label={`${label}: ${name}`}
        className={cn('flex h-10 min-w-0 items-center gap-2 rounded-lg border border-card-border bg-background px-3 text-[15px] font-semibold transition-colors hover:bg-muted/60', className)}
      >
        <Icon className="size-[18px] shrink-0 text-primary" />
        <span className="max-w-[9rem] truncate">{name}</span>
        <ChevronsUpDown className="ml-1 size-4 shrink-0 text-muted-foreground" />
      </button>
    </DropdownMenuTrigger>
  )
}

function Row({ active, children, onSelect }: { active: boolean; children: ReactNode; onSelect: () => void }) {
  return (
    <DropdownMenuItem onSelect={onSelect} className="justify-between">
      <span className="truncate">{children}</span>
      {active && <Check className="text-primary" />}
    </DropdownMenuItem>
  )
}

/** The business and store dropdowns in the top bar. */
export function Switchers() {
  const { business, businesses, store, stores } = useSession()
  const { switchBusiness, switchStore } = useAuth()
  const navigate = useNavigate()

  const change = async (run: () => Promise<void>, title: string, detail: string) => {
    try {
      await run()
      notify.success(title, detail)
    } catch (error) {
      notify.error('Could not switch', errorMessage(error))
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <DropdownMenu>
        <SwitcherButton icon={Building2} name={business.name} label="Business" className="hidden md:flex" />
        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuLabel>Businesses</DropdownMenuLabel>
          {businesses.map((b) => (
            <Row key={b.id} active={b.id === business.id} onSelect={() => b.id !== business.id && void change(() => switchBusiness(b.id), 'Business switched', `You are now in ${b.name}.`)}>
              {b.name}
            </Row>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate(paths.settingsPage.businessProfile)}>Business profile</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <span aria-hidden className="hidden h-6 w-px bg-border md:block" />
      <DropdownMenu>
        <SwitcherButton icon={StoreIcon} name={store.name} label="Store" />
        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuLabel>Stores</DropdownMenuLabel>
          {stores.map((s) => (
            <Row key={s.id} active={s.id === store.id} onSelect={() => s.id !== store.id && void change(() => switchStore(s.id), 'Store switched', `Now showing ${s.name}.`)}>
              {s.name}
            </Row>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate(paths.settingsPage.stores)}><Plus /> Add a store</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
