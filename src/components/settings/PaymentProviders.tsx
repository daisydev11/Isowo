import { CreditCard, Landmark, Smartphone, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SettingsSection } from './SettingsShell'

// TODO(owner): decide which payment providers Isowo names and connects here.
// The names below are generic on purpose. Nothing on this card moves money.
const PROVIDERS: { id: string; name: string; text: string; icon: LucideIcon }[] = [
  { id: 'card', name: 'Card payments provider', text: 'Take debit and credit cards online and at the till.', icon: CreditCard },
  { id: 'pos', name: 'POS terminal provider', text: 'Match payments from your POS terminal to each sale.', icon: Smartphone },
  { id: 'transfer', name: 'Transfer confirmation provider', text: 'Confirm a bank transfer has landed before the customer leaves.', icon: Landmark },
]

/** Placeholder cards for payment providers that are still to be chosen. */
export function PaymentProviders() {
  return (
    <SettingsSection title="Payment providers" description="Connect a provider to confirm payments without checking your bank app. Providers are still being chosen.">
      <ul className="grid gap-3 md:grid-cols-3">
        {PROVIDERS.map((provider) => (
          <li key={provider.id} className="flex flex-col rounded-xl border border-card-border p-4">
            <div className="flex items-start justify-between gap-2">
              <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary"><provider.icon className="size-5" /></span>
              <Badge variant="neutral" shape="pill">Not connected</Badge>
            </div>
            <p className="mt-3 text-[15px] font-semibold">{provider.name}</p>
            <p className="mt-0.5 flex-1 text-[13px] leading-5 text-muted-foreground">{provider.text}</p>
            <Button variant="outline" size="sm" className="mt-4 self-start" disabled>Coming soon</Button>
          </li>
        ))}
      </ul>
    </SettingsSection>
  )
}
