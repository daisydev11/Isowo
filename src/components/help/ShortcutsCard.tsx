import { Keyboard } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Kbd } from '@/components/ui/kbd'
import { ALL_NAV_ITEMS } from '@/navigation/nav'

const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent)

/** Keyboard shortcuts, read from the same list the app shell registers. */
export function ShortcutsCard() {
  const rows = [
    { label: 'Search and jump anywhere', keys: isMac ? ['⌘', 'K'] : ['Ctrl', 'K'] },
    ...ALL_NAV_ITEMS.filter((item) => item.shortcut).map((item) => ({ label: `Open ${item.label}`, keys: [isMac ? '⌥' : 'Alt', item.shortcut?.hint.replace('⌥', '') ?? ''] })),
    { label: 'Close a panel, menu or dialog', keys: ['Esc'] },
  ]
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold"><Keyboard className="size-5" /> Keyboard shortcuts</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Move around without reaching for the mouse.</p>
      <ul className="mt-3 divide-y divide-border">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <span>{row.label}</span>
            <span className="flex shrink-0 items-center gap-1">
              {row.keys.map((key) => <Kbd key={key} className="h-6 min-w-6 text-xs">{key}</Kbd>)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
