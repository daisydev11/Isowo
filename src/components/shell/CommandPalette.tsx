import { LogOut, Moon, Plus, Settings2, Sun, UserPlus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Kbd } from '@/components/ui/kbd'
import { useTheme } from '@/hooks/useTheme'
import type { NavGroup } from '@/navigation/nav'
import { paths } from '@/navigation/paths'

export interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: NavGroup[]
  onLogout: () => void
}

const SETTINGS_PAGES: { label: string; to: string }[] = [
  { label: 'Business profile', to: paths.settingsPage.businessProfile },
  { label: 'Your focus', to: paths.settingsPage.focus },
  { label: 'Stores', to: paths.settingsPage.stores },
  { label: 'Roles', to: paths.settingsPage.roles },
  { label: 'Staff profiles', to: paths.settingsPage.staffProfiles },
  { label: 'Billing', to: paths.settingsPage.billing },
  { label: 'Isowo Shop', to: paths.settingsPage.shop },
  { label: 'Store details', to: paths.settingsPage.storeDetails },
  { label: 'Attendance settings', to: paths.settingsPage.attendance },
  { label: 'Credit reminders', to: paths.settingsPage.creditReminders },
  { label: 'Payments', to: paths.settingsPage.payments },
  { label: 'Capital and assets', to: paths.settingsPage.capitalAssets },
  { label: 'Bulk operations', to: paths.settingsPage.bulkOperations },
  { label: 'Help & Support', to: paths.help },
]

/** ⌘K: jump to any page or run a common action. */
export function CommandPalette({ open, onOpenChange, groups, onLogout }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { resolved, toggle } = useTheme()
  const run = (action: () => void) => () => {
    onOpenChange(false)
    action()
  }
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Search Isowo">
      <CommandInput placeholder="Search pages and actions" />
      <CommandList>
        <CommandEmpty>Nothing matches that. Try a page name such as "Inventory".</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem onSelect={run(() => navigate(paths.newSale))}><Plus /> Start a new sale</CommandItem>
          <CommandItem onSelect={run(() => navigate(paths.customers, { state: { openCreate: true } }))}><UserPlus /> Add a customer</CommandItem>
          <CommandItem onSelect={run(toggle)}>{resolved === 'dark' ? <Sun /> : <Moon />} Switch to {resolved === 'dark' ? 'light' : 'dark'} mode</CommandItem>
          <CommandItem onSelect={run(onLogout)}><LogOut /> Log out</CommandItem>
        </CommandGroup>
        {groups.map((group) => (
          <CommandGroup key={group.id} heading={group.label}>
            {group.items.map((item) => (
              <CommandItem key={item.id} value={`${group.label} ${item.label}`} onSelect={run(() => navigate(item.to))}>
                <item.icon /> {item.label}
                {item.shortcut && <Kbd className="ml-auto">{item.shortcut.hint}</Kbd>}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
        <CommandGroup heading="Settings pages">
          {SETTINGS_PAGES.map((page) => (
            <CommandItem key={page.to} value={`settings ${page.label}`} onSelect={run(() => navigate(page.to))}><Settings2 /> {page.label}</CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}
