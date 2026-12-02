import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/shared/Logo'
import { paths } from '@/navigation/paths'
import { LegalLink } from './LegalLink'

export interface AuthLayoutProps {
  heading: string
  lead: string
  points: string[]
  children: ReactNode
  /** Sign-up starts at the top of the page; login sits in the middle. */
  align?: 'top' | 'center'
}

/** Split screen: dark panel on the left (hidden on phones), form on the right. */
export function AuthLayout({ heading, lead, points, children, align = 'center' }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh bg-white text-foreground dark:bg-background">
      <aside className="sticky top-0 hidden h-dvh w-[33.4%] min-w-[360px] max-w-[480px] shrink-0 flex-col bg-panel px-12 py-10 text-white lg:flex">
        <Link to={paths.home} aria-label="Isowo home"><Logo tone="light" size="lg" /></Link>
        <h2 className="mt-14 text-[34px] font-bold leading-[1.12] tracking-[-1px]">{heading}</h2>
        <p className="mt-5 text-[17px] leading-[25px] text-white/85">{lead}</p>
        <ul className="mt-8 space-y-4">
          {points.map((point) => (
            <li key={point} className="flex items-center gap-3.5 text-[15px] text-white/95">
              <Check className="size-4 shrink-0" strokeWidth={2.5} /> {point}
            </li>
          ))}
        </ul>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col px-5 sm:px-8">
        <Link to={paths.home} className="pt-6 lg:hidden" aria-label="Isowo home"><Logo /></Link>
        <div className={align === 'center' ? 'flex flex-1 flex-col justify-center py-10' : 'flex-1 pb-8 pt-8 lg:pt-6'}>{children}</div>
        <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 pb-6 text-[13px]">
          <LegalLink to={paths.terms}>Terms</LegalLink>
          <LegalLink to={paths.privacy}>Privacy Policy</LegalLink>
          <LegalLink to={paths.dataUsage}>Data Usage Policy</LegalLink>
        </footer>
      </main>
    </div>
  )
}
