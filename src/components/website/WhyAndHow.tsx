import { HOW, WHY } from './content'
import { Eyebrow, Section, SectionTitle } from './Section'

/** "Why owners switch": three cards, each with a grey inset panel of two example rows. */
export function WhySwitch() {
  return (
    <Section id="why" className="bg-white">
      <Eyebrow>{WHY.eyebrow}</Eyebrow>
      <SectionTitle>{WHY.title}</SectionTitle>
      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {WHY.cards.map((card) => (
          <article key={card.title} className="rounded-2xl border border-[#E4E2EA] bg-white p-6">
            <div className="space-y-2 rounded-xl bg-[#F1F0F5] p-3">
              {card.rows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E2EA] bg-white px-3.5 py-2.5 text-[14px] text-ink">
                  <span className="truncate">{row.label}</span>
                  <span className="shrink-0 rounded-full bg-[#EDEBF2] px-2.5 py-0.5 text-[12.5px] font-semibold">{row.pill}</span>
                </div>
              ))}
            </div>
            <h3 className="mt-6 text-card-title text-ink">{card.title}</h3>
            <p className="mt-3 text-[16px] leading-[25px] text-body">{card.text}</p>
          </article>
        ))}
      </div>
    </Section>
  )
}

/** "How it works": three cards with purple numbered circles. */
export function HowItWorks() {
  return (
    <Section id="how" className="bg-white">
      <Eyebrow>{HOW.eyebrow}</Eyebrow>
      <SectionTitle>{HOW.title}</SectionTitle>
      <ol className="mt-12 grid gap-6 lg:grid-cols-3">
        {HOW.steps.map((step, index) => (
          <li key={step.title} className="rounded-2xl border border-[#E4E2EA] bg-white p-6 pb-8">
            <span className="tabular flex size-8 items-center justify-center rounded-full bg-primary text-[14px] font-bold text-white">{index + 1}</span>
            <h3 className="mt-6 text-card-title text-ink">{step.title}</h3>
            <p className="mt-2 text-[15.5px] leading-[23px] text-body">{step.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  )
}
