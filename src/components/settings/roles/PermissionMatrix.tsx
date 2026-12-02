import { Lock } from 'lucide-react'
import { Fragment } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { PAGE_GROUPS, type RoleColumn } from './roleModel'

export interface PermissionMatrixProps {
  columns: RoleColumn[]
  onToggle: (roleId: string, pageId: string, on: boolean) => void
}

/** Pages down the side, roles across the top. A tick means the role may open the page. */
export function PermissionMatrix({ columns, onToggle }: PermissionMatrixProps) {
  return (
    <div className="scrollbar-thin overflow-x-auto border-t border-border">
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth: 260 + columns.length * 104 }}>
        <thead>
          <tr className="bg-muted/50">
            <th scope="col" className="sticky left-0 z-10 bg-muted px-5 py-3 text-[13px] font-semibold">Page</th>
            {columns.map((column) => (
              <th key={column.id} scope="col" className="px-3 py-3 text-center text-[13px] font-semibold">
                <span className="inline-flex items-center gap-1.5">{column.kind === 'owner' && <Lock className="size-3.5 text-warning" />}{column.name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PAGE_GROUPS.map((group) => (
            <Fragment key={group.id}>
              <tr className="border-t border-border">
                <th scope="colgroup" colSpan={columns.length + 1} className="px-5 pb-1.5 pt-4 text-left text-xs font-semibold uppercase tracking-[0.6px] text-muted-foreground">{group.label}</th>
              </tr>
              {group.pages.map((page) => (
                <tr key={page.id} className="border-t border-border/60">
                  <th scope="row" className="sticky left-0 z-10 bg-card px-5 py-3 text-left font-medium">{page.label}</th>
                  {columns.map((column) => (
                    <td key={column.id} className="px-3 py-3 text-center">
                      <span className="inline-flex">
                        <Checkbox
                          aria-label={`${column.name} may open ${page.label}`}
                          checked={column.allowed.includes(page.id)}
                          disabled={column.kind === 'owner'}
                          onCheckedChange={(state) => onToggle(column.id, page.id, state === true)}
                        />
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
