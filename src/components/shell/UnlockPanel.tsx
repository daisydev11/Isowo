import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { useAppMutation } from '@/hooks/useAppMutation'
import { TOOL_ICONS } from '@/navigation/nav'
import { showEveryTool } from '@/services'
import type { UnlockState } from '@/types'

export interface UnlockPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  state: UnlockState | undefined
}

/** "Unlock more": what each locked tool needs before it joins the menu. */
export function UnlockPanel({ open, onOpenChange, state }: UnlockPanelProps) {
  const navigate = useNavigate()
  const showAll = useAppMutation(showEveryTool, {
    success: () => ({ title: 'Every tool is on', detail: 'All twelve tools are now in your menu.' }),
    onSuccess: () => onOpenChange(false),
  })
  const locked = state?.groups.filter((group) => !group.unlocked) ?? []
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-[440px]">
        <div className="scrollbar-thin flex-1 overflow-y-auto p-6">
          <SheetTitle className="pr-10 text-xl font-semibold">More tools on the way</SheetTitle>
          <SheetDescription className="mt-2 text-[15px] leading-[22px] text-foreground">
            Each tool appears in your menu when it has something useful to show. Here is what switches each one on.
          </SheetDescription>
          <div className="mt-5 space-y-3">
            {locked.map((group) => (
              <section key={group.id} className="rounded-xl border border-card-border p-3.5">
                <div className="flex flex-wrap gap-1.5">
                  {group.tools.map((tool) => {
                    const Icon = TOOL_ICONS[tool.id]
                    return (
                      <span key={tool.id} className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[13px] font-medium">
                        {Icon && <Icon className="size-3.5" />} {tool.name}
                      </span>
                    )
                  })}
                </div>
                <p className="mt-2.5 text-[13px] leading-[18px] text-muted-foreground">{group.explanation}</p>
                <Button
                  size="sm"
                  className="mt-3 h-auto min-h-9 whitespace-normal py-1.5 text-left"
                  onClick={() => {
                    onOpenChange(false)
                    navigate(group.href)
                  }}
                >
                  {group.actionLabel} <ArrowRight />
                </Button>
              </section>
            ))}
          </div>
          <div className="mt-6 border-t border-border pt-5">
            <p className="text-[13px] text-muted-foreground">Already know what you need?</p>
            <Button variant="outline" className="mt-2 border-primary/50" loading={showAll.isPending} onClick={() => showAll.mutate()}>
              Show every tool now
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
