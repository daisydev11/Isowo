import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/shared/Logo'
import { Button } from '@/components/ui/button'
import { paths } from '@/navigation/paths'
import { cn } from '@/utils/cn'
import { notify } from '@/utils/toast'
import { NAV_LINKS } from './content'
import { scrollToSection } from './scroll'

/** Sticky header. Gains a grey background and bottom border once the page scrolls. */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const go = (target: string) => {
    setMenuOpen(false)
    scrollToSection(target)
  }
  const shopSoon = () => {
    setMenuOpen(false)
    notify.info('Isowo Shop is on its way', 'A directory of businesses near you opens soon.')
  }
  const linkClass = 'text-[17px] text-body transition-colors hover:text-ink'
  const purpleClass = 'text-[17px] font-semibold text-primary hover:underline'

  return (
    <header className={cn('sticky top-0 z-40 border-b transition-colors duration-200', scrolled || menuOpen ? 'border-[#E4E2EA] bg-[#F4F3F7]' : 'border-transparent bg-transparent')}>
      <div className="mx-auto flex h-[74px] max-w-[1264px] items-center justify-between gap-4 px-5 sm:px-6">
        <Link to={paths.home} aria-label="Isowo home" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <Logo size="lg" className="[&>span>span]:text-ink" />
        </Link>
        <nav aria-label="Website" className="hidden items-center gap-8 xl:flex">
          {NAV_LINKS.map((link) => (
            <button key={link.target} type="button" className={linkClass} onClick={() => go(link.target)}>{link.label}</button>
          ))}
          <button type="button" className={purpleClass} onClick={shopSoon}>Shop near you</button>
          <button type="button" className={purpleClass} onClick={() => go('earn')}>Earn with Isowo</button>
          <Link to={paths.login} className="ml-4 text-[17px] font-semibold text-ink hover:text-primary">Log in</Link>
          <Button asChild size="lg" className="h-[46px] px-6 text-[17px]"><Link to={paths.signUp}>Start free</Link></Button>
        </nav>
        <div className="flex items-center gap-2 xl:hidden">
          <Button asChild className="hidden sm:inline-flex"><Link to={paths.signUp}>Start free</Link></Button>
          <button type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex size-11 items-center justify-center rounded-lg text-ink hover:bg-black/5">
            {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav aria-label="Website menu" className="page-in border-t border-[#E4E2EA] bg-[#F4F3F7] px-5 pb-6 pt-3 xl:hidden">
          <ul className="flex flex-col">
            {NAV_LINKS.map((link) => (
              <li key={link.target}><button type="button" className={cn(linkClass, 'w-full py-3 text-left')} onClick={() => go(link.target)}>{link.label}</button></li>
            ))}
            <li><button type="button" className={cn(purpleClass, 'w-full py-3 text-left')} onClick={shopSoon}>Shop near you</button></li>
            <li><button type="button" className={cn(purpleClass, 'w-full py-3 text-left')} onClick={() => go('earn')}>Earn with Isowo</button></li>
          </ul>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Button asChild variant="outline" size="lg" className="bg-white"><Link to={paths.login}>Log in</Link></Button>
            <Button asChild size="lg"><Link to={paths.signUp}>Start free</Link></Button>
          </div>
        </nav>
      )}
    </header>
  )
}
