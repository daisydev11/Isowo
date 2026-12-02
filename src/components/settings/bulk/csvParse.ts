/** Reads CSV text into rows of cells. Handles quoted cells, doubled quotes, commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const source = text.replace(/^﻿/, '')
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

const normalise = (header: string) => header.toLowerCase().replace(/[^a-z0-9]/g, '')

export interface ParsedSheet {
  /** One record per data row, keyed by the expected header. Missing cells are ''. */
  records: Record<string, string>[]
  /** Expected headers the file does not have. */
  missing: string[]
  /** Headers in the file that are not used. */
  ignored: string[]
}

/** Matches the file's header row to the expected headers, ignoring case, spaces and punctuation. */
export function readSheet(text: string, headers: string[]): ParsedSheet {
  const [first = [], ...body] = parseCsv(text)
  const found = first.map(normalise)
  const index = new Map(headers.map((header) => [header, found.indexOf(normalise(header))]))
  // Exports guard cells that start with = + - @ by adding a leading apostrophe; take it off again.
  const clean = (value: string) => value.trim().replace(/^'(?=[=+\-@])/, '')
  return {
    records: body.map((cells) => Object.fromEntries(headers.map((header) => [header, clean(cells[index.get(header) ?? -1] ?? '')]))),
    missing: headers.filter((header) => (index.get(header) ?? -1) < 0),
    ignored: first.filter((header) => header.trim() && !headers.some((h) => normalise(h) === normalise(header))),
  }
}
