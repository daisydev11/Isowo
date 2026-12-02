import { Checkbox } from '@/components/ui/checkbox'
import { paths } from '@/navigation/paths'
import { LegalLink } from './LegalLink'

export type PolicyKey = 'terms' | 'privacy' | 'dataUsage'

const POLICIES: { key: PolicyKey; label: string; to: string }[] = [
  { key: 'terms', label: 'Terms and Conditions', to: paths.terms },
  { key: 'privacy', label: 'Privacy Policy', to: paths.privacy },
  { key: 'dataUsage', label: 'Data Usage Policy', to: paths.dataUsage },
]

export interface PolicyChecksProps {
  value: Record<PolicyKey, boolean>
  onChange: (key: PolicyKey, checked: boolean) => void
  error?: string | null
}

/** Three separate agreements, each with its own checkbox and a link that opens in a new tab. */
export function PolicyChecks({ value, onChange, error }: PolicyChecksProps) {
  return (
    <div>
      <ul className="space-y-2.5">
        {POLICIES.map((policy) => (
          <li key={policy.key} className="flex items-center gap-2.5 text-[15px]">
            <Checkbox id={`policy-${policy.key}`} checked={value[policy.key]} onCheckedChange={(checked) => onChange(policy.key, checked === true)} aria-invalid={Boolean(error) && !value[policy.key]} />
            <span>
              <label htmlFor={`policy-${policy.key}`} className="cursor-pointer">I have read and accept the </label>
              <LegalLink to={policy.to} external>{policy.label}</LegalLink>
            </span>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-[13px] font-medium text-destructive dark:text-red-300">{error}</p>}
    </div>
  )
}
