import { Search, SearchX } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, PageHeader, SampleDataCard, SettingsCardLink } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { useSession } from '@/hooks/useAuth'
import { BUSINESS_SETTINGS, STORE_SETTINGS, type SettingsCard } from '@/navigation/settingsCards'

function Group({ title, note, cards }: { title: string; note: string; cards: SettingsCard[] }) {
  if (cards.length === 0) return null
  return (
    <section>
      <h2 className="text-[17px] font-semibold">{title}</h2>
      <p className="mt-0.5 text-[13px] text-muted-foreground">{note}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => <SettingsCardLink key={card.title} {...card} />)}
      </div>
    </section>
  )
}

/** Settings: two groups of cards and a "Find a setting" search. Each card opens its own page. */
export default function SettingsPage() {
  const { store } = useSession()
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const match = (card: SettingsCard) => !needle || `${card.title} ${card.description}`.toLowerCase().includes(needle)
  const business = BUSINESS_SETTINGS.filter(match)
  const storeCards = STORE_SETTINGS.filter(match)

  return (
    <div className="space-y-7">
      <PageHeader
        title="Settings"
        subtitle="Set up your business, your stores and the rules they follow."
        actions={<div className="w-full lg:w-[290px]"><Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a setting" aria-label="Find a setting" leading={<Search />} /></div>}
      />
      {business.length + storeCards.length === 0 ? (
        <EmptyState icon={SearchX} title="No setting matches that" description="Try a shorter word, such as “tax” or “store”." />
      ) : (
        <>
          <Group title="Business Settings" note="Shared by every store in your business." cards={business} />
          <Group title={`Store Settings – ${store.name}`} note="Changes here touch only the store you have selected. Pick another store in the top bar to set that one up." cards={storeCards} />
        </>
      )}
      {!needle && <SampleDataCard />}
    </div>
  )
}
