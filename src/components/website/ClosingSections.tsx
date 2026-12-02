import { Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/shared/Logo'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { paths } from '@/navigation/paths'
import { CLOSING, FAQ, FOOTER, FOUNDING } from './content'
import { scrollToSection } from './scroll'
import { Section } from './Section'

/** Centred dark card. */
export function FoundingCustomers() {
  return (
    <Section id="founding" divider={false} className="bg-white [&>div]:pt-4">
      <div className="mx-auto max-w-[570px] rounded-2xl bg-panel p-8 text-white">
        <p className="text-eyebrow uppercase text-white/80">{FOUNDING.eyebrow}</p>
        <h2 className="mt-3 text-[25px] font-bold leading-8 tracking-[-0.6px]">{FOUNDING.title}</h2>
        <p className="mt-3 text-[15.5px] leading-[23px] text-white/85">{FOUNDING.text}</p>
        <ul className="mt-4 space-y-2.5">
          {FOUNDING.points.map((point) => (
            <li key={point} className="flex items-start gap-3 text-[15.5px] text-white/95"><Check className="mt-1 size-4 shrink-0" strokeWidth={2.5} /> {point}</li>
          ))}
        </ul>
        <Button asChild size="lg" className="mt-6 w-full"><Link to={paths.signUp}>{FOUNDING.cta}</Link></Button>
      </div>
    </Section>
  )
}

/** Narrow centred column. Rows start open; each opens and closes with a 200ms height animation. */
export function FaqSection() {
  return (
    <Section id="faq" className="bg-white">
      <div className="mx-auto max-w-[764px]">
        <h2 className="text-display-sm text-ink md:text-[42px] md:leading-[46px] md:tracking-[-1.2px]">{FAQ.title}</h2>
        <Accordion type="multiple" defaultValue={FAQ.items.map((item) => item.q)} className="mt-8">
          {FAQ.items.map((item) => (
            <AccordionItem key={item.q} value={item.q} className="border-[#E4E2EA]">
              <AccordionTrigger className="text-ink">{item.q}</AccordionTrigger>
              <AccordionContent><p className="max-w-[620px] text-[15.5px] leading-[23px] text-body">{item.a}</p></AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </Section>
  )
}

/** Wide dark rounded panel. */
export function ClosingBanner() {
  return (
    <Section id="start" className="bg-white">
      <div className="rounded-3xl bg-panel px-6 py-16 text-center text-white md:py-20">
        <h2 className="text-display-sm md:text-[42px] md:leading-[46px] md:tracking-[-1.2px]">{CLOSING.title}</h2>
        <p className="mt-3 text-[17px] text-white/85">{CLOSING.text}</p>
        <Button asChild size="lg" className="mt-7 min-w-[200px] text-[17px]"><Link to={paths.signUp}>{CLOSING.cta}</Link></Button>
      </div>
    </Section>
  )
}

export function SiteFooter() {
  return (
    <footer className="bg-panel text-white">
      <div className="mx-auto max-w-[1264px] px-5 sm:px-6">
        <div className="grid gap-10 py-12 sm:grid-cols-2">
          {FOOTER.columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h3 className="text-eyebrow uppercase text-white/80">{column.title}</h3>
              <ul className="mt-4 space-y-4">
                {column.links.map((label) => (
                  <li key={label}>
                    <button type="button" onClick={() => scrollToSection(label === 'Pricing' ? 'pricing' : column.title === 'Industries' ? 'industries' : 'why')} className="text-[14.5px] text-white/85 hover:text-white hover:underline">
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 py-6">
          <Logo tone="light" size="sm" />
          <p className="flex items-center gap-5 text-[13.5px] text-white/80">
            <span>© {new Date().getFullYear()}</span>
            <Link to={paths.privacy} className="hover:text-white hover:underline">Privacy</Link>
            <Link to={paths.terms} className="hover:text-white hover:underline">Terms</Link>
          </p>
        </div>
      </div>
    </footer>
  )
}
