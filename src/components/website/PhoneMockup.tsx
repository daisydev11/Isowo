import { Bell, CheckCheck, Clock, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/utils/cn'
import { PHONE_SCREENS, type PhoneScreen } from './phoneScreens'

const CHIP_ICONS: Record<PhoneScreen['chips'][number]['icon'], { icon: LucideIcon; className: string }> = {
  check: { icon: CheckCheck, className: 'bg-emerald-50 text-emerald-700' },
  bell: { icon: Bell, className: 'bg-primary-soft text-primary' },
  alert: { icon: TriangleAlert, className: 'bg-amber-50 text-amber-700' },
  cash: { icon: Wallet, className: 'bg-emerald-50 text-emerald-700' },
  clock: { icon: Clock, className: 'bg-primary-soft text-primary' },
}

function Chip({ chip, className }: { chip: PhoneScreen['chips'][number]; className: string }) {
  const { icon: Icon, className: tone } = CHIP_ICONS[chip.icon]
  return (
    <div className={cn('absolute z-10 flex items-center gap-2.5 rounded-xl border border-black/5 bg-white py-2 pl-2.5 pr-4 shadow-[0_10px_30px_rgba(23,17,43,0.14)]', className)}>
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', tone)}><Icon className="size-4" /></span>
      <span className="whitespace-nowrap">
        <span className="block text-[12.5px] font-semibold leading-4 text-ink">{chip.title}</span>
        <span className="block text-[11.5px] leading-4 text-body/80">{chip.detail}</span>
      </span>
    </div>
  )
}

/** Tall phone showing a mini dashboard. Cross-fades to the next business every 4 seconds. */
export function PhoneMockup() {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % PHONE_SCREENS.length), 4000)
    return () => window.clearInterval(timer)
  }, [])
  const screen = PHONE_SCREENS[index]

  return (
    <div className="relative mx-auto w-[300px] max-w-full" aria-label={`Example: ${screen.location} on Isowo`} role="img">
      <div className="relative h-[596px] rounded-[46px] border-[10px] border-panel bg-white p-4 pt-3">
        <div className="mx-auto h-[17px] w-[72px] rounded-full bg-panel" />
        <div key={screen.id} className="phone-fade mt-5 flex h-[calc(100%-37px)] flex-col">
          <p className="text-[11.5px] text-body/80">{screen.location} · Today</p>
          <p className="mt-0.5 text-[17px] font-semibold leading-6 tracking-[-0.3px] text-ink">{screen.greeting}</p>
          <div className="mt-3 rounded-2xl bg-panel p-4 text-white">
            <p className="text-[11.5px] text-white/70">Today&apos;s sales</p>
            <p className="tabular mt-0.5 text-[27px] font-bold leading-8 tracking-[-0.5px]">{screen.sales}</p>
            <p className="mt-1 text-[11.5px] text-white/80">{screen.salesNote}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {screen.tiles.map((tile) => (
              <div key={tile.label} className="rounded-xl bg-[#EFEEF3] p-3">
                <p className="text-[11.5px] text-body/80">{tile.label}</p>
                <p className="tabular mt-0.5 text-[14px] font-bold text-ink">{tile.value}</p>
              </div>
            ))}
          </div>
          <ul className="mt-3 divide-y divide-[#E9E7EE] rounded-xl border border-[#E9E7EE]">
            {screen.lines.map((line) => (
              <li key={line.label} className="flex items-center justify-between gap-2 px-3 py-2.5 text-[12.5px] text-ink">
                <span className="truncate">{line.label}</span>
                <span className="tabular shrink-0 font-semibold">{line.amount}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex h-11 items-center justify-center rounded-lg bg-primary text-[13.5px] font-semibold text-white">+ New sale</div>
        </div>
      </div>
      <div key={`chips-${screen.id}`}>
        <Chip chip={screen.chips[0]} className="chip-a -left-3 top-[104px] sm:-left-24" />
        <Chip chip={screen.chips[1]} className="chip-b -right-3 top-[372px] sm:-right-24" />
      </div>
    </div>
  )
}
