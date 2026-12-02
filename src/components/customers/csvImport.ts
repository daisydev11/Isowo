/** Reads CSV text into rows of cells. Handles quoted cells, doubled quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const source = text.replace(/^﻿/, '')
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i += 1 }
      else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(cell); cell = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row) }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''))
}

export interface ImportCheck<T> {
  ready: T[]
  problems: { line: number; message: string }[]
}

/**
 * Matches a CSV to the expected headers (case and spacing ignored) and runs
 * `toRecord` on each line. A line that returns a string is reported as a problem.
 */
export function checkCsv<T>(text: string, headers: string[], required: string[], toRecord: (cells: Record<string, string>) => T | string): ImportCheck<T> {
  const rows = parseCsv(text)
  if (rows.length === 0) return { ready: [], problems: [{ line: 1, message: 'The file is empty.' }] }
  const norm = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
  const found = rows[0].map(norm)
  const missing = required.filter((header) => !found.includes(norm(header)))
  if (missing.length > 0) return { ready: [], problems: [{ line: 1, message: `Missing column: ${missing.join(', ')}. Download the template to see the layout.` }] }
  const result: ImportCheck<T> = { ready: [], problems: [] }
  rows.slice(1).forEach((cells, index) => {
    const record: Record<string, string> = {}
    // Strip the leading apostrophe our own export adds to formula-looking cells.
    headers.forEach((header) => { record[header] = (cells[found.indexOf(norm(header))] ?? '').trim().replace(/^'(?=[=+\-@])/, '') })
    const outcome = toRecord(record)
    if (typeof outcome === 'string') result.problems.push({ line: index + 2, message: outcome })
    else result.ready.push(outcome)
  })
  if (result.ready.length === 0 && result.problems.length === 0) result.problems.push({ line: 2, message: 'The file has headings but no rows.' })
  return result
}
