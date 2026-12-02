import { Download, FileSpreadsheet } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CountTabs } from '@/components/shared'
import { SettingsSection, SettingsShell } from '@/components/settings/SettingsShell'
import { ImportCard } from '@/components/settings/bulk/ImportCard'
import { BULK_ENTITIES, bulkEntity, type BulkEntityId } from '@/components/settings/bulk/entities'
import { Button } from '@/components/ui/button'
import { recordActivity } from '@/services'
import { toCsv, downloadTextFile } from '@/utils/csv'
import { dayKey } from '@/utils/date'
import { plural } from '@/utils/format'
import { errorMessage, notify } from '@/utils/toast'

/** Settings → Bulk operations: bring records in from a CSV file, or take them out as one. */
export default function BulkOperationsSettingsPage() {
  const [params, setParams] = useSearchParams()
  const entity = bulkEntity(params.get('type'))
  const [exporting, setExporting] = useState(false)
  const [one, many] = entity.noun
  const headers = entity.columns.map((c) => c.header)

  const onExport = async () => {
    setExporting(true)
    try {
      const rows = await entity.exportRows()
      if (rows.length === 0) return notify.info(`No ${many} to export`, `Add a ${one} first, or import some from a file.`)
      downloadTextFile(`isowo-${entity.id}-${dayKey(new Date())}.csv`, toCsv(headers, rows))
      await recordActivity({ action: 'EXPORT', resourceType: entity.resource, summary: `Exported ${plural(rows.length, one, many)} to CSV` })
      notify.success(`${entity.label} exported`, `${plural(rows.length, one, many)} saved to a CSV file in your downloads.`)
    } catch (error) {
      notify.error('Export did not work', errorMessage(error))
    } finally {
      setExporting(false)
    }
  }
  const onTemplate = () => {
    downloadTextFile(`isowo-${entity.id}-template.csv`, toCsv(headers, [entity.columns.map((c) => c.example)]))
    notify.success('Template downloaded', `Fill it in with your ${many}, then choose the file below.`)
  }

  return (
    <SettingsShell title="Bulk operations" subtitle="Import or export staff, expenses, stock and customers in one go.">
      <div className="space-y-4">
        <CountTabs
          value={entity.id}
          onValueChange={(value: BulkEntityId) => setParams({ type: value }, { replace: true })}
          tabs={BULK_ENTITIES.map((e) => ({ value: e.id, label: e.label, icon: e.icon }))}
        />
        <SettingsSection title={`Export ${many}`} description={`Download your ${many} as a CSV file you can open in Excel or Google Sheets.`}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" loading={exporting} onClick={() => void onExport()}><Download /> Export {many}</Button>
            <Button variant="ghost" onClick={onTemplate}><FileSpreadsheet /> Download template</Button>
          </div>
          <p className="text-[13px] leading-5 text-muted-foreground">The export uses the same headings as the import, so you can export, edit and bring new rows back in.</p>
        </SettingsSection>
        <ImportCard key={entity.id} entity={entity} />
      </div>
    </SettingsShell>
  )
}
