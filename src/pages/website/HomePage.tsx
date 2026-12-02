import { ClosingBanner, FaqSection, FoundingCustomers, SiteFooter } from '@/components/website/ClosingSections'
import { Hero } from '@/components/website/Hero'
import { Industries, ReferralBand } from '@/components/website/IndustriesAndReferral'
import { PricingSection, TrialExplainer } from '@/components/website/PricingSection'
import { SiteHeader } from '@/components/website/SiteHeader'
import { HowItWorks, WhySwitch } from '@/components/website/WhyAndHow'

/** The public website: one long page, twelve sections, always in the light palette. */
export default function HomePage() {
  return (
    <div className="force-light min-h-dvh bg-[#FAFAFC] text-ink">
      <SiteHeader />
      <main>
        <Hero />
        <WhySwitch />
        <HowItWorks />
        <Industries />
        <ReferralBand />
        <PricingSection />
        <TrialExplainer />
        <FoundingCustomers />
        <FaqSection />
        <ClosingBanner />
      </main>
      <SiteFooter />
    </div>
  )
}
