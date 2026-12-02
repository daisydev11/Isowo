import type { LucideIcon } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

export interface CountTab<T extends string> {
  value: T
  label: string
  /** Shown after the label: "Active 1". */
  count?: number
  icon?: LucideIcon
}

export interface CountTabsProps<T extends string> {
  tabs: CountTab<T>[]
  value: T
  onValueChange: (value: T) => void
  className?: string
}

/** The underlined tab row with counts used on every list page. Render the tab's content yourself. */
export function CountTabs<T extends string>({ tabs, value, onValueChange, className }: CountTabsProps<T>) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next as T)} className={className}>
      <TabsList>
        {tabs.map((tab) => (
          <TabsTrigger key={tab.value} value={tab.value}>
            {tab.icon && <tab.icon />}
            {tab.label}
            {tab.count !== undefined && <span className="tabular">{tab.count}</span>}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
