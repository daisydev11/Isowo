import { Crown, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/shared'
import { SaveFooter, SettingsSection, SettingsShell } from '@/components/settings/SettingsShell'
import { PermissionMatrix } from '@/components/settings/roles/PermissionMatrix'
import { RoleFormPanel } from '@/components/settings/roles/RoleFormPanel'
import { ALL_PAGE_IDS, columnsOf, draftFrom, togglePage, type RolesDraft } from '@/components/settings/roles/roleModel'
import { useDraft } from '@/components/settings/useDraft'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { updateSettings } from '@/services'
import type { CustomRole } from '@/types'

type Saved = { draft: RolesDraft; title: string; detail: string }

/** Settings → Roles: the roles in the business and the pages each may open. */
export default function RolesSettingsPage() {
  const settings = useSettings()
  const { draft, set, dirty, reset } = useDraft<RolesDraft>(draftFrom(settings.data))
  const [panel, setPanel] = useState<{ open: boolean; role: CustomRole | null }>({ open: false, role: null })
  const [removing, setRemoving] = useState<CustomRole | null>(null)
  const columns = columnsOf(draft)

  const save = useAppMutation((input: Saved) => updateSettings(input.draft, 'Updated roles and permissions'), {
    success: (_data, input) => ({ title: input.title, detail: input.detail }),
    errorTitle: 'Roles not saved',
    onSuccess: () => { setPanel((p) => ({ ...p, open: false })); setRemoving(null) },
  })

  const saveRole = (role: CustomRole) => {
    const exists = draft.customRoles.some((r) => r.id === role.id)
    const customRoles = exists ? draft.customRoles.map((r) => (r.id === role.id ? role : r)) : [...draft.customRoles, role]
    save.mutate({ draft: { ...draft, customRoles }, title: exists ? 'Role saved' : 'Role added', detail: exists ? `${role.name} has been updated.` : `${role.name} can open ${role.allowed.length} pages. Tick or untick pages in the table.` })
  }
  const removeRole = (role: CustomRole) =>
    save.mutate({ draft: { ...draft, customRoles: draft.customRoles.filter((r) => r.id !== role.id) }, title: 'Role removed', detail: `${role.name} is no longer in your list of roles.` })

  return (
    <SettingsShell
      title="Roles"
      subtitle="Decide which pages each role may open. Give staff a role when you add them."
      loading={settings.isLoading}
      error={settings.error}
      onRetry={() => void settings.refetch()}
      actions={<Button onClick={() => setPanel({ open: true, role: null })}><Plus /> Add role</Button>}
    >
      <div className="space-y-4">
        <SettingsSection title="Roles in your business" description="Four roles come built in. Add your own for jobs they do not cover.">
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {columns.map((column) => {
              const custom = draft.customRoles.find((r) => r.id === column.id)
              return (
                <li key={column.id} className="flex flex-col rounded-xl border border-card-border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[15px] font-semibold">{column.name}</p>
                    {column.kind === 'owner' ? <Badge variant="warning"><Crown /> Locked</Badge> : column.kind === 'builtIn' ? <Badge variant="neutral">Built in</Badge> : <Badge variant="primary">Added by you</Badge>}
                  </div>
                  <p className="mt-1 flex-1 text-[13px] leading-5 text-muted-foreground">{column.description}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium">{column.kind === 'owner' ? 'Every page' : `${column.allowed.filter((id) => ALL_PAGE_IDS.includes(id)).length} of ${ALL_PAGE_IDS.length} pages`}</span>
                    {custom ? (
                      <span className="flex gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${column.name}`} onClick={() => setPanel({ open: true, role: custom })}><Pencil /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${column.name}`} onClick={() => setRemoving(custom)}><Trash2 /></Button>
                      </span>
                    ) : column.kind === 'owner' ? <Lock className="size-4 text-muted-foreground" aria-hidden /> : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </SettingsSection>

        <SettingsSection
          flush
          title="What each role can open"
          description="Tick a box to let a role open that page. The Owner column cannot be changed."
          footer={<SaveFooter dirty={dirty} saving={save.isPending} onReset={reset} label="Save permissions" onSave={() => save.mutate({ draft, title: 'Permissions saved', detail: 'Staff see the change the next time they open Isowo.' })} />}
        >
          <PermissionMatrix columns={columns} onToggle={(roleId, pageId, on) => set(togglePage(draft, roleId, pageId, on))} />
        </SettingsSection>
      </div>

      <RoleFormPanel open={panel.open} onOpenChange={(open) => setPanel((p) => ({ ...p, open }))} role={panel.role} columns={columns} saving={save.isPending} onSave={saveRole} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove the ${removing?.name ?? ''} role?`}
        description="The role and its page permissions are deleted. Built-in roles are not affected."
        confirmLabel="Remove role"
        destructive
        loading={save.isPending}
        onConfirm={() => removing && removeRole(removing)}
      />
    </SettingsShell>
  )
}
