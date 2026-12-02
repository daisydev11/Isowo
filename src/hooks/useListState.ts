import { useMemo, useState } from 'react'
import type { SortState } from '@/types'

export interface ListStateOptions<T> {
  rows: T[] | undefined
  /** Text the search box matches against, for one row. */
  searchText?: (row: T) => string
  /** Value to sort by for a column key. */
  sortValue?: (row: T, key: string) => string | number | null | undefined
  initialSort?: SortState | null
  initialPageSize?: number
}

export interface ListState<T> {
  search: string
  setSearch: (value: string) => void
  sort: SortState | null
  /** Click a header: ascending, then descending, then back to the default order. */
  toggleSort: (key: string) => void
  setSort: (sort: SortState | null) => void
  page: number
  setPage: (page: number) => void
  pageSize: number
  setPageSize: (size: number) => void
  /** Rows after search and sort, before paging. */
  filtered: T[]
  /** Rows for the current page. */
  pageRows: T[]
  total: number
  pageCount: number
}

/** Search, sort and paging for a list page. Feed the result to ListToolbar, DataTable and TablePagination. */
export function useListState<T>({ rows, searchText, sortValue, initialSort = null, initialPageSize = 10 }: ListStateOptions<T>): ListState<T> {
  const [search, setSearchValue] = useState('')
  const [sort, setSortValue] = useState<SortState | null>(initialSort)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSizeValue] = useState(initialPageSize)

  const filtered = useMemo(() => {
    let list = rows ?? []
    const needle = search.trim().toLowerCase()
    if (needle && searchText) list = list.filter((row) => searchText(row).toLowerCase().includes(needle))
    if (sort && sortValue) {
      const factor = sort.direction === 'asc' ? 1 : -1
      list = [...list].sort((a, b) => {
        const x = sortValue(a, sort.key) ?? ''
        const y = sortValue(b, sort.key) ?? ''
        if (typeof x === 'number' && typeof y === 'number') return (x - y) * factor
        return String(x).localeCompare(String(y), undefined, { numeric: true }) * factor
      })
    }
    return list
  }, [rows, search, searchText, sort, sortValue])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, pageCount)
  const pageRows = useMemo(() => filtered.slice((safePage - 1) * pageSize, safePage * pageSize), [filtered, safePage, pageSize])

  return {
    search,
    setSearch: (value) => { setSearchValue(value); setPage(1) },
    sort,
    setSort: (next) => { setSortValue(next); setPage(1) },
    toggleSort: (key) => {
      setSortValue((current) => {
        if (!current || current.key !== key) return { key, direction: 'asc' }
        return current.direction === 'asc' ? { key, direction: 'desc' } : null
      })
      setPage(1)
    },
    page: safePage,
    setPage,
    pageSize,
    setPageSize: (size) => { setPageSizeValue(size); setPage(1) },
    filtered,
    pageRows,
    total: filtered.length,
    pageCount,
  }
}
