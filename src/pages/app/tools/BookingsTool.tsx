import { Ban, CalendarCheck, CalendarClock, CalendarDays, Pencil, Trash2, UserX, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MoneyText } from '@/components/shared'
import { useCatalogue } from '@/components/tools/catalogue'
import { RecordToolPage } from '@/components/tools/RecordToolPage'
import { useCustomers } from '@/hooks/queries'
import { paths } from '@/navigation/paths'
import { dayKey } from '@/utils/date'
import { plural } from '@/utils/format'

export default function BookingsTool() {
  const customers = useCustomers({ archived: false })
  const services = useCatalogue('service')
  const everything = useCatalogue('all')
  // Bookings are usually for services; fall back to the whole catalogue when none are set up.
  const options = services.options.length > 0 ? services.options : everything.options

  return (
    <RecordToolPage
      title="Bookings"
      subtitle="Appointments your customers have made, and how each one turned out"
      help="Book a saved customer in for a service at a set time. Afterwards, mark the booking completed, cancelled or a no-show."
      icon={CalendarClock}
      form={{ kind: 'booking', noun: 'booking', partyLabel: 'Customer', partyPlaceholder: 'Choose a customer', partyEmpty: <>No saved customers yet. <Link to={paths.customers} className="font-medium text-primary hover:underline">Add one in Customers</Link></>, dateLabel: 'Appointment', dateType: 'datetime-local', linesLabel: 'Services', priceFrom: 'price', priceLabel: 'Price' }}
      statuses={['booked', 'completed', 'no_show', 'cancelled']}
      open={['booked']}
      parties={(customers.data ?? []).filter((c) => !c.isWalkIn).map((c) => ({ id: c.id, name: c.name }))}
      options={options}
      totalHeader="Value"
      emptyDescription="Take an appointment for a saved customer and it will sit here until the day."
      stats={(records) => {
        const upcoming = records.filter((r) => r.status === 'booked')
        const today = upcoming.filter((r) => dayKey(r.date) === dayKey(new Date()))
        const done = records.filter((r) => r.status === 'completed')
        return [
          { label: 'Upcoming', icon: CalendarClock, value: upcoming.length, caption: <><MoneyText value={upcoming.reduce((sum, r) => sum + r.total, 0)} /> booked</> },
          { label: 'Today', icon: CalendarDays, variant: today.length ? 'highlight' : 'default', value: today.length, caption: today.length ? `Next: ${today.map((r) => r.partyName)[today.length - 1]}` : 'Nothing booked for today' },
          { label: 'Completed', icon: Wallet, value: <MoneyText value={done.reduce((sum, r) => sum + r.total, 0)} />, caption: plural(done.length, 'booking') },
        ]
      }}
      rowActions={(record, { edit, remove, setStatus }) => record.status === 'booked'
        ? [
            { label: 'Mark as completed', icon: CalendarCheck, onSelect: () => setStatus(record, 'completed') },
            { label: 'Edit', icon: Pencil, onSelect: () => edit(record) },
            { label: 'Mark as no-show', icon: UserX, onSelect: () => setStatus(record, 'no_show') },
            { label: 'Cancel booking', icon: Ban, onSelect: () => setStatus(record, 'cancelled') },
          ]
        : [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => remove(record) }]}
    />
  )
}
