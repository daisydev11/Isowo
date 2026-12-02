import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ContactForm } from '@/components/help/ContactForm'
import { HELP_AREAS } from '@/components/help/helpContent'
import { HelpTopics } from '@/components/help/HelpTopics'
import { ShortcutsCard } from '@/components/help/ShortcutsCard'
import { PageHeader } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'
import { plural } from '@/utils/format'

export default function HelpPage() {
  const [search, setSearch] = useState('')
  const [areaId, setAreaId] = useState<string>('all')
  const needle = search.trim().toLowerCase()

  const areas = useMemo(
    () =>
      HELP_AREAS.filter((area) => areaId === 'all' || area.id === areaId)
        .map((area) => ({
          ...area,
          articles: needle ? area.articles.filter((a) => `${a.question} ${a.answer} ${(a.steps ?? []).join(' ')} ${area.label}`.toLowerCase().includes(needle)) : area.articles,
        }))
        .filter((area) => area.articles.length > 0),
    [areaId, needle],
  )
  const matches = areas.reduce((sum, area) => sum + area.articles.length, 0)
  const chip = (active: boolean) => cn('h-9 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors', active ? 'border-primary bg-primary text-primary-foreground' : 'border-card-border bg-card hover:bg-muted/70')

  return (
    <div className="space-y-6">
      <PageHeader title="Help & Support" subtitle="Quick answers for every part of Isowo, and a way to reach us" />
      <div className="space-y-3">
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search help, e.g. receipt, VAT, low stock" aria-label="Search help" leading={<Search />} className="h-12" />
        <div className="scrollbar-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Help areas">
          <button type="button" aria-pressed={areaId === 'all'} onClick={() => setAreaId('all')} className={chip(areaId === 'all')}>All topics</button>
          {HELP_AREAS.map((area) => (
            <button key={area.id} type="button" aria-pressed={areaId === area.id} onClick={() => setAreaId(area.id)} className={chip(areaId === area.id)}>{area.label}</button>
          ))}
        </div>
        {needle && <p className="text-[13px] text-muted-foreground" role="status">{plural(matches, 'answer')} for "{search.trim()}"</p>}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <HelpTopics areas={areas} searching={needle !== ''} onClear={() => { setSearch(''); setAreaId('all') }} />
        <div className="space-y-6">
          <ContactForm />
          <ShortcutsCard />
        </div>
      </div>
    </div>
  )
}
