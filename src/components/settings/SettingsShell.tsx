import type { ReactNode } from 'react'
import { CardSkeleton, ErrorState, PageHeader } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { cn } from '@/utils/cn'

export interface SettingsShellProps {
  title: string
  subtitle: string
  help?: string
  /** Shows the amber "{store} only" pill: the page changes the selected store, not the whole business. */
  storeOnly?: boolean
  actions?: ReactNode
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  children: ReactNode
}

/** The frame every inner settings page shares: back link, title, one line, then cards. */
export function SettingsShell({ title, subtitle, help, storeOnly, actions, loading, error, onRetry, children }: SettingsShellProps) {
  const { store } = useSession()
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        subtitle={subtitle}
        help={help}
        badge={storeOnly ? <Badge variant="warning" shape="pill">{store.name} only</Badge> : undefined}
        actions={actions}
        back={{ label: 'Settings', to: paths.settings }}
      />
      {loading ? (
        <div className="space-y-4"><CardSkeleton lines={4} /><CardSkeleton lines={3} /></div>
      ) : error ? (
        <Card><ErrorState onRetry={onRetry} /></Card>
      ) : (
        children
      )}
    </div>
  )
}

export interface SettingsSectionProps {
  title: string
  description?: ReactNode
  /** Sits at the right of the heading, e.g. an Add button or a switch. */
  aside?: ReactNode
  footer?: ReactNode
  children?: ReactNode
  className?: string
  /** Drops the body padding, for tables and lists that run edge to edge. */
  flush?: boolean
}

/** One card on a settings page: heading, one line, the form, then its own Save row. */
export function SettingsSection({ title, description, aside, footer, children, className, flush }: SettingsSectionProps) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      <div className="flex flex-col gap-3 px-5 pt-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-6">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">{description}</p>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
      {children !== undefined && <div className={cn(flush ? 'pt-4' : 'space-y-5 p-5')}>{children}</div>}
      {footer && <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end">{footer}</div>}
    </Card>
  )
}

/**
 * Discard and Save, enabled only once something has changed. Pressing Save keeps focus in the field
 * being edited: a blur error appearing above the button would otherwise move it from under the pointer.
 */
export function SaveFooter({ dirty, saving, onSave, onReset, label = 'Save changes' }: { dirty: boolean; saving?: boolean; onSave: () => void; onReset?: () => void; label?: string }) {
  return (
    <>
      {onReset && dirty && <Button variant="outline" onClick={onReset} disabled={saving}>Discard</Button>}
      <Button onMouseDown={(event) => event.preventDefault()} onClick={onSave} loading={saving} disabled={!dirty}>{label}</Button>
    </>
  )
}

export interface ToggleRowProps {
  id: string
  label: string
  description?: ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
}

/** A labelled switch with a line of explanation. */
export function ToggleRow({ id, label, description, checked, onCheckedChange, disabled, className }: ToggleRowProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
        {description && <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">{description}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} className="mt-0.5" />
    </div>
  )
}
