import { FormField } from '@/components/shared'
import { ReceiptPreview } from '@/components/settings/ReceiptPreview'
import { SaveBar } from '@/components/settings/SaveBar'
import { SettingsSection, SettingsShell, ToggleRow } from '@/components/settings/SettingsShell'
import { toNumber, useDraft } from '@/components/settings/useDraft'
import { Input, Textarea } from '@/components/ui/input'
import { useStoreSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { updateStoreSettings } from '@/services'
import type { PayRules } from '@/types'
import { formatMoney } from '@/utils/format'

interface Values {
  receiptHeader: string
  receiptFooter: string
  showLogoOnReceipt: boolean
  showTaxOnReceipt: boolean
  lowStockAlerts: boolean
  defaultReorderLevel: number
  payRules: PayRules
  loyaltyEnabled: boolean
  loyaltyPointsPerThousand: number
}

const DEFAULT_PAY: PayRules = { payDay: 28, commissionEnabled: false, latePenalty: 0 }

/** Settings → Store details: receipts, stock alerts, pay rules and loyalty for the selected store. */
export default function StoreDetailsSettingsPage() {
  const { business, store } = useSession()
  const settings = useStoreSettings()
  const s = settings.data
  const { draft, patch, dirty, reset } = useDraft<Values>({
    receiptHeader: s?.receiptHeader ?? '', receiptFooter: s?.receiptFooter ?? '', showLogoOnReceipt: s?.showLogoOnReceipt ?? true, showTaxOnReceipt: s?.showTaxOnReceipt ?? true,
    lowStockAlerts: s?.lowStockAlerts ?? true, defaultReorderLevel: s?.defaultReorderLevel ?? 5, payRules: { ...DEFAULT_PAY, ...s?.payRules },
    loyaltyEnabled: s?.loyaltyEnabled ?? false, loyaltyPointsPerThousand: s?.loyaltyPointsPerThousand ?? 1,
  })
  const save = useAppMutation((values: Values) => updateStoreSettings(values, `Updated store details for ${store.name}`), {
    success: () => ({ title: 'Store details saved', detail: `Receipts, alerts, pay rules and loyalty are updated for ${store.name}.` }),
    errorTitle: 'Store details not saved',
  })
  const pay = (part: Partial<PayRules>) => patch({ payRules: { ...draft.payRules, ...part } })
  const problem =
    draft.defaultReorderLevel < 0 ? 'Reorder level cannot be below 0.'
    : draft.payRules.payDay < 1 || draft.payRules.payDay > 28 ? 'Pay day must be between 1 and 28.'
    : draft.payRules.latePenalty < 0 ? 'The lateness deduction cannot be below ₦0.'
    : draft.loyaltyEnabled && draft.loyaltyPointsPerThousand <= 0 ? 'Loyalty needs at least 1 point for each ₦1,000.'
    : null

  return (
    <SettingsShell title="Store details" subtitle="Receipts, stock alerts, pay rules and loyalty for this store." storeOnly loading={settings.isLoading} error={settings.error} onRetry={() => void settings.refetch()}>
      <div className="space-y-4">
        <SettingsSection title="Receipts" description="What prints at the top and bottom of every receipt from this store.">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-5">
              <FormField label="Receipt header" htmlFor="receipt-header" hint="Printed under your business name. Good for an address or phone number.">
                <Textarea id="receipt-header" value={draft.receiptHeader} onChange={(e) => patch({ receiptHeader: e.target.value })} placeholder="e.g. 12 Allen Avenue, Ikeja · 0803 123 4567" rows={2} />
              </FormField>
              <FormField label="Receipt footer" htmlFor="receipt-footer" hint="Printed at the bottom. A thank-you or your returns rule works well.">
                <Textarea id="receipt-footer" value={draft.receiptFooter} onChange={(e) => patch({ receiptFooter: e.target.value })} placeholder="e.g. Thank you for your purchase. Goods can be exchanged within 7 days." rows={2} />
              </FormField>
              <ToggleRow id="receipt-logo" label="Show logo" description="Prints your business logo at the top." checked={draft.showLogoOnReceipt} onCheckedChange={(showLogoOnReceipt) => patch({ showLogoOnReceipt })} />
              <ToggleRow id="receipt-tax" label="Show tax" description="Adds a line for the tax charged on the sale." checked={draft.showTaxOnReceipt} onCheckedChange={(showTaxOnReceipt) => patch({ showTaxOnReceipt })} />
            </div>
            <ReceiptPreview businessName={business.name} logoUrl={business.logoUrl} header={draft.receiptHeader} footer={draft.receiptFooter} showLogo={draft.showLogoOnReceipt} showTax={draft.showTaxOnReceipt} />
          </div>
        </SettingsSection>

        <div className="grid gap-4 lg:grid-cols-2">
          <SettingsSection title="Stock alerts" description="When an item counts as running low.">
            <ToggleRow id="stock-alerts" label="Low stock alerts" description="Flags items in Inventory and on your dashboard once they reach their reorder level." checked={draft.lowStockAlerts} onCheckedChange={(lowStockAlerts) => patch({ lowStockAlerts })} />
            <FormField label="Default reorder level" htmlFor="stock-reorder" hint="Used for new items unless you set a level on the item itself.">
              <Input id="stock-reorder" type="number" min={0} inputMode="numeric" value={draft.defaultReorderLevel} onChange={(e) => patch({ defaultReorderLevel: Math.round(toNumber(e.target.value)) })} placeholder="e.g. 5" className="max-w-[160px]" />
            </FormField>
          </SettingsSection>

          <SettingsSection title="Loyalty points" description="Reward customers who keep coming back.">
            <ToggleRow id="loyalty-on" label="Give loyalty points" description="Named customers earn points on each sale. Walk-in sales earn none." checked={draft.loyaltyEnabled} onCheckedChange={(loyaltyEnabled) => patch({ loyaltyEnabled })} />
            <FormField label="Points for each ₦1,000 spent" htmlFor="loyalty-rate" hint={draft.loyaltyEnabled ? `A ${formatMoney(10000, { compact: true })} sale earns ${Math.floor(draft.loyaltyPointsPerThousand * 10)} points.` : 'Turn loyalty on to use this rate.'}>
              <Input id="loyalty-rate" type="number" min={0} step="0.5" inputMode="decimal" disabled={!draft.loyaltyEnabled} value={draft.loyaltyPointsPerThousand} onChange={(e) => patch({ loyaltyPointsPerThousand: toNumber(e.target.value) })} placeholder="e.g. 1" className="max-w-[160px]" />
            </FormField>
          </SettingsSection>
        </div>

        <SettingsSection title="Pay rules" description="How staff in this store are paid. These feed payslips.">
          <div className="grid gap-5 md:grid-cols-2">
            <FormField label="Pay day" htmlFor="pay-day" hint="Day of the month salaries go out, from 1 to 28.">
              <Input id="pay-day" type="number" min={1} max={28} inputMode="numeric" value={draft.payRules.payDay} onChange={(e) => pay({ payDay: Math.round(toNumber(e.target.value)) })} placeholder="e.g. 28" />
            </FormField>
            <FormField label="Deduction for each late arrival (₦)" htmlFor="pay-late" hint="Enter 0 to leave pay untouched when someone is late.">
              <Input id="pay-late" type="number" min={0} inputMode="numeric" value={draft.payRules.latePenalty} onChange={(e) => pay({ latePenalty: toNumber(e.target.value) })} placeholder="e.g. 500" />
            </FormField>
          </div>
          <ToggleRow id="pay-commission" label="Pay commission on sales" description="Adds each person’s commission rate, set on their staff profile, to their payslip." checked={draft.payRules.commissionEnabled} onCheckedChange={(commissionEnabled) => pay({ commissionEnabled })} />
        </SettingsSection>

        <SaveBar dirty={dirty} saving={save.isPending} problem={dirty ? problem : null} onReset={reset} onSave={() => !problem && save.mutate(draft)} />
      </div>
    </SettingsShell>
  )
}
