import { DatabaseZap } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useHasSampleData } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { loadSampleData } from '@/services'
import { ConfirmDialog } from './ConfirmDialog'

/** Settings → "Load sample data": fills the business with example records for review. */
export function SampleDataCard() {
  const [confirming, setConfirming] = useState(false)
  const loaded = useHasSampleData()
  const load = useAppMutation(loadSampleData, {
    success: (result) => ({ title: 'Sample data loaded', detail: `${result.items} items, ${result.customers} customers, ${result.staff} staff and ${result.sales} sales added.` }),
    errorTitle: 'Sample data not loaded',
    onSuccess: () => setConfirming(false),
  })
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-dashed border-input/60 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><DatabaseZap className="size-5" /></span>
        <div>
          <h3 className="text-[15px] font-semibold leading-6">Load sample data</h3>
          <p className="text-[13px] leading-5 text-muted-foreground">Adds example items, customers, staff, a month of sales and some expenses, so you can see how charts and tables look when busy.</p>
        </div>
      </div>
      <Button variant="outline" className="shrink-0" disabled={loaded.data === true} onClick={() => setConfirming(true)}>
        {loaded.data ? 'Sample data loaded' : 'Load sample data'}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Load sample data?"
        description="About 12 items, 8 customers, 4 staff, 30 days of sales and 8 expenses will be added to this business. They sit beside your own records and are not removed automatically."
        confirmLabel="Load sample data"
        loading={load.isPending}
        onConfirm={() => load.mutate()}
      />
    </div>
  )
}
