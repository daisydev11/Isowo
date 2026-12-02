import { Clock, MapPin, Phone, ShoppingBag } from 'lucide-react'
import { FormField } from '@/components/shared'
import { SaveBar } from '@/components/settings/SaveBar'
import { SettingsSection, SettingsShell, ToggleRow } from '@/components/settings/SettingsShell'
import { useDraft, useValidation, type Rules } from '@/components/settings/useDraft'
import { Badge } from '@/components/ui/badge'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useBusiness, useSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { updateSettings } from '@/services'
import type { ShopListing } from '@/types'
import { initials } from '@/utils/format'

const CATEGORIES = ['Groceries and provisions', 'Fashion and tailoring', 'Beauty and salon', 'Food and drinks', 'Pharmacy and health', 'Electronics and phones', 'Home and furniture', 'Services', 'Other']
const EMPTY: ShopListing = { listed: false, headline: '', description: '', category: '', openingHours: '' }

const RULES: Rules<ShopListing> = {
  headline: (v) => (v.listed && v.headline.trim().length < 3 ? 'Add a short headline so customers know what you sell' : v.headline.length > 60 ? 'Keep the headline to 60 characters' : null),
  category: (v) => (v.listed && !v.category ? 'Choose a category so customers can find you' : null),
  description: (v) => (v.listed && v.description.trim().length < 20 ? 'Write at least 20 characters about your business' : v.description.length > 300 ? 'Keep the description to 300 characters' : null),
}

/** Settings → Isowo Shop: the public listing customers can find. */
export default function ShopSettingsPage() {
  const settings = useSettings()
  const business = useBusiness()
  const { draft, patch, dirty, reset } = useDraft<ShopListing>({ ...EMPTY, ...settings.data?.shop })
  const form = useValidation(draft, RULES, 'shop')
  const save = useAppMutation((shop: ShopListing) => updateSettings({ shop }, shop.listed ? 'Listed the business on Isowo Shop' : 'Updated the Isowo Shop listing'), {
    success: (_data, shop) => (shop.listed ? { title: 'Your shop listing is live', detail: 'Customers nearby can now find your business on Isowo Shop.' } : { title: 'Shop listing saved', detail: 'Your business is not listed publicly. Turn the listing on when you are ready.' }),
    errorTitle: 'Shop listing not saved',
    onSuccess: form.reset,
  })
  const b = business.data
  const name = b?.name ?? 'Your business'

  return (
    <SettingsShell title="Isowo Shop" subtitle="List your business where customers nearby can find it." loading={settings.isLoading || business.isLoading} error={settings.error ?? business.error} onRetry={() => { void settings.refetch(); void business.refetch() }}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <SettingsSection title="Public listing" description="Your listing shows your name, what you sell and how to reach you. It never shows your sales or stock counts.">
            <ToggleRow id="shop-listed" label="List my business publicly" description="Turn this off at any time and the listing disappears straight away." checked={draft.listed} onCheckedChange={(listed) => patch({ listed })} className="rounded-xl bg-muted/50 p-4" />
            <FormField label="Headline" htmlFor={form.id('headline')} error={form.error('headline')} hint={`${draft.headline.length}/60. One line that says what you sell.`}>
              <Input id={form.id('headline')} value={draft.headline} onChange={(e) => patch({ headline: e.target.value })} onBlur={form.blur('headline')} invalid={Boolean(form.error('headline'))} placeholder="e.g. Fresh provisions and household goods" />
            </FormField>
            <FormField label="Category" htmlFor={form.id('category')} error={form.error('category')}>
              <Select value={draft.category || undefined} onValueChange={(category) => patch({ category })}>
                <SelectTrigger id={form.id('category')} invalid={Boolean(form.error('category'))}><SelectValue placeholder="Choose a category" /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
            <FormField label="Public description" htmlFor={form.id('description')} error={form.error('description')} hint={`${draft.description.length}/300`}>
              <Textarea id={form.id('description')} value={draft.description} onChange={(e) => patch({ description: e.target.value })} onBlur={form.blur('description')} invalid={Boolean(form.error('description'))} placeholder="Tell customers what you sell, what makes you different and where to find you." rows={4} />
            </FormField>
            <FormField label="Opening hours" htmlFor="shop-hours" hint="Written the way you would say it to a customer.">
              <Input id="shop-hours" value={draft.openingHours ?? ''} onChange={(e) => patch({ openingHours: e.target.value })} placeholder="e.g. Monday to Saturday, 8am to 7pm" />
            </FormField>
          </SettingsSection>
          <SaveBar dirty={dirty} saving={save.isPending} onReset={() => { reset(); form.reset() }} onSave={() => form.check() && save.mutate(draft)} label="Save listing" />
        </div>

        <SettingsSection title="Preview" description="How your card looks to a customer.">
          <div className="overflow-hidden rounded-xl border border-card-border">
            <div className="flex h-20 items-end bg-primary-soft px-4">
              <span className="flex size-14 translate-y-5 items-center justify-center overflow-hidden rounded-xl border-2 border-card bg-primary text-lg font-semibold text-primary-foreground">
                {b?.logoUrl ? <img src={b.logoUrl} alt="" className="size-full object-cover" /> : initials(name)}
              </span>
            </div>
            <div className="space-y-2 px-4 pb-4 pt-8">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-semibold">{name}</p>
                <Badge variant={draft.listed ? 'success' : 'neutral'} shape="pill">{draft.listed ? 'Listed' : 'Not listed'}</Badge>
              </div>
              {draft.category && <Badge variant="primary">{draft.category}</Badge>}
              <p className="text-sm font-medium">{draft.headline || 'Your headline goes here'}</p>
              <p className="text-[13px] leading-5 text-muted-foreground">{draft.description || 'Your description goes here. Tell customers what you sell.'}</p>
              <ul className="space-y-1.5 pt-1 text-[13px] text-muted-foreground">
                <li className="flex items-start gap-2"><Clock className="mt-0.5 size-4 shrink-0" /> {draft.openingHours || 'Opening hours not set'}</li>
                <li className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0" /> {b?.address || 'Add an address in Business profile'}</li>
                <li className="flex items-start gap-2"><Phone className="mt-0.5 size-4 shrink-0" /> {b?.phone || 'Add a phone number in Business profile'}</li>
              </ul>
            </div>
          </div>
          <p className="flex items-start gap-2 text-[13px] leading-5 text-muted-foreground"><ShoppingBag className="mt-0.5 size-4 shrink-0" /> Name, logo, address and phone come from your Business profile.</p>
        </SettingsSection>
      </div>
    </SettingsShell>
  )
}
