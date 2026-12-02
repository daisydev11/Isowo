import { Link } from 'react-router-dom'
import { Logo } from '@/components/shared/Logo'
import { paths } from '@/navigation/paths'

const DOCUMENTS = {
  terms: { title: 'Terms and Conditions', about: 'the rules for using Isowo' },
  privacy: { title: 'Privacy Policy', about: 'what personal information we collect and why' },
  'data-usage': { title: 'Data Usage Policy', about: 'how your business records are stored and used' },
} as const

export type LegalDocument = keyof typeof DOCUMENTS

// TODO(owner): replace these placeholder pages with the final Terms, Privacy Policy and Data Usage Policy.
export default function LegalPage({ document: doc }: { document: LegalDocument }) {
  const { title, about } = DOCUMENTS[doc]
  return (
    <div className="force-light min-h-dvh bg-white text-ink">
      <header className="border-b border-border">
        <div className="mx-auto flex h-[72px] max-w-3xl items-center justify-between px-5">
          <Link to={paths.home} aria-label="Isowo home"><Logo /></Link>
          <Link to={paths.signUp} className="text-[15px] font-semibold text-primary hover:underline">Create an account</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-14">
        <p className="text-eyebrow uppercase text-primary">Legal</p>
        <h1 className="mt-2 text-display-sm">{title}</h1>
        <p className="mt-5 text-lead text-body">
          This document will set out {about}. The final wording is being prepared and will be published here before Isowo opens to the public.
        </p>
        <div className="mt-8 rounded-2xl border border-dashed border-input/60 bg-primary-soft/60 p-6 text-[15px] leading-6 text-body">
          <p className="font-semibold text-ink">Placeholder page</p>
          <p className="mt-1">Nothing on this page is a binding agreement yet. If you have a question in the meantime, contact the Isowo team from Help &amp; Support inside the app.</p>
        </div>
        <nav className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[15px] font-medium" aria-label="Legal documents">
          <Link className="underline underline-offset-4 hover:text-primary" to={paths.terms}>Terms and Conditions</Link>
          <Link className="underline underline-offset-4 hover:text-primary" to={paths.privacy}>Privacy Policy</Link>
          <Link className="underline underline-offset-4 hover:text-primary" to={paths.dataUsage}>Data Usage Policy</Link>
        </nav>
      </main>
    </div>
  )
}
