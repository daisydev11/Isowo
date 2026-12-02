type Cell = string | number | boolean | null | undefined

/** Builds a CSV string. Cells are quoted, and formula-leading characters are neutralised. */
export function toCsv(headers: string[], rows: Cell[][]): string {
  const escape = (cell: Cell) => {
    let text = cell === null || cell === undefined ? '' : String(cell)
    if (typeof cell === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`
    return `"${text.replace(/"/g, '""')}"`
  }
  return [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n')
}

/** Offers a text file to the browser as a download. */
export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8'): void {
  try {
    const url = URL.createObjectURL(new Blob([content], { type: mime }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch {
    /* downloads blocked in this context */
  }
}
