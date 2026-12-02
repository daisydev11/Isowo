import { Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { paths } from '@/navigation/paths'
import { HERO } from './content'
import { PhoneMockup } from './PhoneMockup'
import { scrollToSection } from './scroll'
import { Eyebrow } from './Section'

export function Hero() {
  return (
    <section className="overflow-hidden">
      <div className="mx-auto grid max-w-[1264px] items-center gap-14 px-5 pb-20 pt-10 sm:px-6 lg:min-h-[calc(100dvh-74px)] lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-6 lg:pb-10 lg:pt-6">
        <div>
          <Eyebrow>{HERO.eyebrow}</Eyebrow>
          <h1 className="mt-4 text-display-sm text-ink md:text-display">
            {HERO.titleLines.map((line) => <span key={line} className="block">{line}</span>)}
          </h1>
          <p className="mt-6 max-w-[720px] text-lead text-body">{HERO.lead}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="px-7 text-[17px]"><Link to={paths.signUp}>{HERO.primary}</Link></Button>
            <Button variant="outline" size="lg" className="border-[#DAD7E2] bg-white px-7 text-[17px] text-ink" onClick={() => scrollToSection('how')}>{HERO.secondary}</Button>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {HERO.points.map((point) => (
              <li key={point} className="flex items-center gap-2 text-[15px] text-body">
                <Check className="size-4 text-success" strokeWidth={2.5} /> {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="px-4 sm:px-24 lg:px-0 lg:pr-16">
          <PhoneMockup />
        </div>
      </div>
    </section>
  )
}
