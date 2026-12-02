import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useActivity } from '@/hooks/queries'
import { paths } from '@/navigation/paths'
import { formatDateTime } from '@/utils/format'

/** The bell: the latest things that happened in this business. */
export function NotificationsMenu() {
  const { data } = useActivity()
  const recent = (data ?? []).filter((entry) => entry.action !== 'AUTH_ATTEMPT' && entry.action !== 'LOGOUT').slice(0, 6)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Notifications" className="relative flex size-10 items-center justify-center rounded-lg hover:bg-muted">
          <Bell className="size-[18px]" />
          {recent.length > 0 && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-primary ring-2 ring-background" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80 p-0">
        <p className="border-b border-border px-4 py-3 text-[15px] font-semibold">Notifications</p>
        {recent.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing new yet. Sales, stock changes and team updates will show here.</p>
        ) : (
          <ul className="max-h-80 overflow-y-auto">
            {recent.map((entry) => (
              <li key={entry.id} className="border-b border-border px-4 py-3 last:border-0">
                <p className="text-sm font-medium leading-5">{entry.summary ?? entry.resourceType}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{entry.userName} · {formatDateTime(entry.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
        <Link to={paths.activityLog} className="block border-t border-border px-4 py-3 text-center text-sm font-semibold text-primary hover:underline">Open Activity Log</Link>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
