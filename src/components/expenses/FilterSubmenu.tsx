import * as MenuPrimitive from '@radix-ui/react-dropdown-menu'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { DropdownMenuCheckboxItem } from '@/components/ui/dropdown-menu'
import { useMediaQuery } from '@/hooks/useMediaQuery'

export interface FilterOption {
  value: string
  label: string
}

export interface FilterSubmenuProps {
  label: string
  /** Shown on the right of the row: the chosen option, or "Any". */
  current?: string
  options: FilterOption[]
  value: string | null
  /** Called with null when the chosen option is clicked again. */
  onChange: (value: string | null) => void
  /** Extra rows under the options, e.g. "Custom range…". */
  footer?: ReactNode
}

/** One row of a Filters menu that opens a side list of choices. Used by Expenses and the Activity Log. */
export function FilterSubmenu({ label, current, options, value, onChange, footer }: FilterSubmenuProps) {
  // On a phone there is no room beside the menu, so the list opens over it instead.
  const roomy = useMediaQuery('(min-width: 640px)')
  return (
    <MenuPrimitive.Sub>
      <MenuPrimitive.SubTrigger className="flex cursor-default select-none items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted data-[state=open]:bg-muted">
        <span className="font-medium">{label}</span>
        <span className="ml-auto max-w-[120px] truncate text-[13px] text-muted-foreground">{current ?? 'Any'}</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </MenuPrimitive.SubTrigger>
      <MenuPrimitive.Portal>
        <MenuPrimitive.SubContent
          sideOffset={roomy ? 6 : -200}
          collisionPadding={8}
          className="menu-pop scrollbar-thin z-[70] max-h-72 min-w-[12rem] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-card-border bg-popover p-1 text-foreground shadow-lg"
        >
          {options.map((option) => (
            <DropdownMenuCheckboxItem key={option.value} checked={option.value === value} onCheckedChange={() => onChange(option.value === value ? null : option.value)}>
              {option.label}
            </DropdownMenuCheckboxItem>
          ))}
          {footer}
        </MenuPrimitive.SubContent>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Sub>
  )
}
