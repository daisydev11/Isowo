import { FormField } from '@/components/shared'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAppMutation } from '@/hooks/useAppMutation'
import { updateBusiness } from '@/services'
import type { Business } from '@/types'
import { SaveFooter, SettingsSection } from '../SettingsShell'
import { useDraft, useValidation, type Rules } from '../useDraft'
import { LogoUpload } from './LogoUpload'

export const BUSINESS_TYPES = ['Retail shop', 'Supermarket or provisions', 'Salon or barbershop', 'Fashion or tailoring', 'Restaurant or food', 'Pharmacy', 'Wholesale or distribution', 'Electronics or phones', 'Services', 'Other']

interface Details {
  name: string
  logoUrl: string | undefined
  businessType: string
  address: string
  phone: string
  email: string
}

const RULES: Rules<Details> = {
  name: (v) => (v.name.trim().length < 2 ? 'Enter your business name' : null),
  phone: (v) => (v.phone.trim() && v.phone.replace(/\D/g, '').length < 7 ? 'Enter a phone number with at least 7 digits' : null),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()) ? null : 'Enter an email address, such as name@business.com'),
}

/** Name, logo and how to reach the business. */
export function BusinessDetailsCard({ business }: { business: Business }) {
  const saved: Details = {
    name: business.name, logoUrl: business.logoUrl, businessType: business.businessType ?? '',
    address: business.address ?? '', phone: business.phone ?? '', email: business.email,
  }
  const { draft, patch, dirty, reset } = useDraft(saved)
  const form = useValidation(draft, RULES, 'profile')
  const save = useAppMutation(updateBusiness, {
    refreshSession: true,
    success: (b) => ({ title: 'Business profile saved', detail: `${b.name} is up to date on receipts and in your menu.` }),
    errorTitle: 'Business profile not saved',
    onSuccess: form.reset,
  })
  const submit = () => {
    if (!form.check()) return
    save.mutate({
      name: draft.name.trim(), logoUrl: draft.logoUrl, businessType: draft.businessType || undefined,
      address: draft.address.trim() || undefined, phone: draft.phone.trim() || undefined, email: draft.email.trim().toLowerCase(),
    })
  }

  return (
    <SettingsSection
      title="Business details"
      description="Shown on receipts, invoices and your Isowo Shop listing."
      footer={<SaveFooter dirty={dirty} saving={save.isPending} onSave={submit} onReset={() => { reset(); form.reset() }} />}
    >
      <LogoUpload value={draft.logoUrl} businessName={draft.name} onChange={(logoUrl) => patch({ logoUrl })} />
      <div className="grid gap-5 md:grid-cols-2">
        <FormField label="Business name" htmlFor={form.id('name')} error={form.error('name')}>
          <Input id={form.id('name')} value={draft.name} onChange={(e) => patch({ name: e.target.value })} onBlur={form.blur('name')} invalid={Boolean(form.error('name'))} placeholder="e.g. Amaka Stores" />
        </FormField>
        <FormField label="Business type" htmlFor="profile-type">
          <Select value={draft.businessType || undefined} onValueChange={(businessType) => patch({ businessType })}>
            <SelectTrigger id="profile-type"><SelectValue placeholder="Choose what you do" /></SelectTrigger>
            <SelectContent>{BUSINESS_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
        <FormField label="Phone number" htmlFor={form.id('phone')} error={form.error('phone')}>
          <Input id={form.id('phone')} type="tel" value={draft.phone} onChange={(e) => patch({ phone: e.target.value })} onBlur={form.blur('phone')} invalid={Boolean(form.error('phone'))} placeholder="e.g. 0803 123 4567" />
        </FormField>
        <FormField label="Email address" htmlFor={form.id('email')} error={form.error('email')}>
          <Input id={form.id('email')} type="email" value={draft.email} onChange={(e) => patch({ email: e.target.value })} onBlur={form.blur('email')} invalid={Boolean(form.error('email'))} placeholder="e.g. hello@amakastores.com" />
        </FormField>
        <FormField label="Address" htmlFor="profile-address" className="md:col-span-2">
          <Textarea id="profile-address" value={draft.address} onChange={(e) => patch({ address: e.target.value })} placeholder="Street, area, city and state" rows={2} />
        </FormField>
        <FormField label="Currency" htmlFor="profile-currency" hint="Isowo works in naira for now.">
          <Select value={business.currency} disabled>
            <SelectTrigger id="profile-currency"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="NGN">Nigerian naira (₦)</SelectItem></SelectContent>
          </Select>
        </FormField>
      </div>
    </SettingsSection>
  )
}
