import { Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { paths } from '@/navigation/paths'
import { cn } from '@/utils/cn'
import { PRICE_PLACEHOLDER, PRICING, TRIAL } from './content'
import { Eyebrow, Section, SectionTitle } from './Section'

function Tick({ children, muted }: { children: string; muted?: boolean }) {
  return (
    <li className={cn('flex items-start gap-3 text-[15.5px] leading-[22px]', muted ? 'text-body/75' : 'text-body')}>
      <Check className="mt-[3px] size-4 shrink-0 text-success" strokeWidth={2.5} /> {children}
    </li>
  )
}

/** Four plan cards and the dashed "Build your own" strip. Prices are placeholders: see TODO(owner) in content.ts. */
export function PricingSection() {
  return (
    <Section id="pricing" className="bg-white">
      <Eyebrow>{PRICING.eyebrow}</Eyebrow>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <SectionTitle className="max-w-[720px]">{PRICING.title}</SectionTitle>
        <p className="max-w-sm text-[14.5px] text-body/80 lg:pb-2 lg:text-right">{PRICING.note}</p>
      </div>
      <div className="mt-12 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {PRICING.plans.map((plan) => (
          <article key={plan.id} className="flex flex-col rounded-2xl border border-[#E4E2EA] bg-white p-6">
            <h3 className="text-card-title text-ink">{plan.name}</h3>
            <p className="text-[13.5px] leading-5 text-body/80">{plan.audience}</p>
            <p className="mt-4 min-h-[18px] text-[12.5px] text-body/70">{plan.yearly ? <s>{plan.yearly}</s> : null}</p>
            <p className={cn('tabular mt-1 font-bold text-ink', plan.price === PRICE_PLACEHOLDER ? 'text-[20px] leading-7 tracking-[-0.4px]' : 'text-[36px] leading-10 tracking-[-1px]')}>
              {plan.price}
              {plan.price === PRICE_PLACEHOLDER && <span className="ml-1 text-[13px] font-normal tracking-normal text-body/70">/month</span>}
            </p>
            <ul className="mb-8 mt-6 space-y-2.5">
              {plan.features.map((feature) => <Tick key={feature}>{feature}</Tick>)}
              {plan.more && <Tick muted>{plan.more}</Tick>}
            </ul>
            <Button asChild variant="outline" size="lg" className="mt-auto w-full border-[#CFCBDA] bg-white text-ink">
              <Link to={paths.signUp}>{plan.cta}</Link>
            </Button>
          </article>
        ))}
      </div>
      <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-dashed border-[#CFCBDA] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-card-title text-ink">{PRICING.custom.title}</h3>
          <p className="text-[15px] text-body">{PRICING.custom.text}</p>
        </div>
        <Button asChild variant="outline" size="lg" className="shrink-0 border-[#CFCBDA] bg-white text-ink"><Link to={paths.signUp}>{PRICING.custom.cta}</Link></Button>
      </div>
    </Section>
  )
}

const STAGE_TONE: Record<string, string> = { primary: 'border-t-primary', deep: 'border-t-[#4C1D95]', grey: 'border-t-[#8C879B]' }

/** Left: nothing is deleted. Right: three cards with a coloured top border. */
export function TrialExplainer() {
  return (
    <Section id="trial" className="bg-white">
      <div className="grid gap-10 lg:grid-cols-[1fr_minmax(0,1.15fr)] lg:gap-20">
        <div>
          <Eyebrow>{TRIAL.eyebrow}</Eyebrow>
          <h2 className="mt-3 text-display-sm text-ink md:text-[42px] md:leading-[46px] md:tracking-[-1.2px]">{TRIAL.title}</h2>
          <p className="mt-5 text-[17px] leading-[26px] text-body">{TRIAL.text}</p>
        </div>
        <ol className="grid gap-5 sm:grid-cols-3 lg:self-start">
          {TRIAL.stages.map((stage) => (
            <li key={stage.title} className={cn('rounded-xl border border-t-[3px] border-[#E4E2EA] bg-white p-4 pb-6', STAGE_TONE[stage.tone])}>
              <p className="text-eyebrow uppercase text-body/80">{stage.when}</p>
              <h3 className="mt-2 text-card-title text-ink">{stage.title}</h3>
              <p className="mt-1.5 text-[15px] leading-[22px] text-body">{stage.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  )
}
