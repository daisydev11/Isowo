import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { paths } from '@/navigation/paths'
import { notify } from '@/utils/toast'
import { INDUSTRIES, REFERRAL } from './content'
import { Eyebrow, Section, SectionTitle } from './Section'

/** One bordered 3 by 2 grid with internal dividers. */
export function Industries() {
  return (
    <Section id="industries" className="bg-white">
      <Eyebrow>{INDUSTRIES.eyebrow}</Eyebrow>
      <SectionTitle>{INDUSTRIES.title}</SectionTitle>
      <div className="mt-12 grid overflow-hidden rounded-2xl border border-[#E4E2EA] bg-[#E4E2EA] gap-px sm:grid-cols-2 lg:grid-cols-3">
        {INDUSTRIES.cells.map((cell) => (
          <article key={cell.title} className="bg-white p-6">
            <h3 className="text-card-title">
              <Link to={paths.signUp} className="text-primary underline decoration-primary/60 underline-offset-4 hover:decoration-primary">{cell.title}</Link>
            </h3>
            <p className="mt-2 text-[15.5px] leading-[23px] text-body">{cell.text}</p>
            <p className="mt-3 text-[13px] text-body/75">{cell.features.join(' · ')}</p>
          </article>
        ))}
      </div>
    </Section>
  )
}

/** Cream band: referral pitch on the left, three numbered rows on the right. */
export function ReferralBand() {
  return (
    <Section id="earn" divider={false} className="border-y border-[#F3E6CC] bg-cream">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_minmax(0,1.05fr)] lg:gap-16">
        <div>
          <Eyebrow className="text-[#8A5A0B]">{REFERRAL.eyebrow}</Eyebrow>
          <h2 className="mt-3 text-display-sm text-ink md:text-[42px] md:leading-[46px] md:tracking-[-1.2px]">{REFERRAL.title}</h2>
          <p className="mt-8 text-lead text-body">{REFERRAL.text}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg"><Link to={paths.signUp}>{REFERRAL.primary}</Link></Button>
            <Button variant="outline" size="lg" className="border-[#DAD7E2] bg-white text-ink" onClick={() => notify.info('Leaderboard opens soon', 'Top referrers will be listed here once the programme starts.')}>
              {REFERRAL.secondary}
            </Button>
          </div>
        </div>
        <ol className="space-y-3">
          {REFERRAL.steps.map((step, index) => (
            <li key={step.title} className="flex gap-4 rounded-2xl bg-white p-5">
              <span className="tabular flex size-9 shrink-0 items-center justify-center rounded-full bg-panel text-[14px] font-bold text-white">{index + 1}</span>
              <div>
                <h3 className="text-[16.5px] font-semibold leading-6 text-ink">{step.title}</h3>
                <p className="mt-0.5 text-[15.5px] leading-[23px] text-body">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  )
}
