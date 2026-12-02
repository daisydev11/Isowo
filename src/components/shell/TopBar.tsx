import { Moon, PanelLeft, Search, Sun } from 'lucide-react'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip } from '@/components/ui/tooltip'
import { useTheme } from '@/hooks/useTheme'
import { NotificationsMenu } from './NotificationsMenu'
import { Switchers } from './Switchers'

export interface TopBarProps {
  onToggleSidebar: () => void
  onOpenPalette: () => void
}

/** 64px bar: collapse button, switchers, centred search (⌘K), bell, theme toggle. */
export function TopBar({ onToggleSidebar, onOpenPalette }: TopBarProps) {
  const { resolved, toggle } = useTheme()
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background px-3 sm:gap-3 sm:px-5">
      <Tooltip content="Toggle menu" side="bottom">
        <button type="button" onClick={onToggleSidebar} aria-label="Toggle menu" className="flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-muted">
          <PanelLeft className="size-[18px]" />
        </button>
      </Tooltip>
      <Switchers />
      <div className="flex min-w-0 flex-1 justify-end md:justify-center">
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Search (Command K)"
          className="flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-lg text-muted-foreground hover:bg-muted md:w-56 md:justify-start md:border md:border-input/70 md:bg-card md:px-3"
        >
          <Search className="size-[18px] md:size-4" />
          <span className="hidden text-sm md:inline">Search...</span>
          <Kbd className="ml-auto hidden md:inline-flex">⌘K</Kbd>
        </button>
      </div>
      <NotificationsMenu />
      <Tooltip content={resolved === 'dark' ? 'Switch to light' : 'Switch to dark'} side="bottom">
        <button type="button" onClick={toggle} aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} className="flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-muted">
          {resolved === 'dark' ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
        </button>
      </Tooltip>
    </header>
  )
}
