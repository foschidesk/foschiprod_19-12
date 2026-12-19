const FORMULA_TRIGGER_RE = /^[\s\u0000-\u001F]*[=+\-@\t\r]/

/**
 * Escapes a single CSV cell against quote breaking and spreadsheet formula
 * injection (=, +, -, @, leading tab/CR).
 */
export function escapeCsvCell(value: unknown, flattenNewlines = true): string {
  let str = value === null || value === undefined ? '' : String(value)
  if (flattenNewlines) {
    str = str.replace(/\r?\n/g, ' ')
  }
  if (FORMULA_TRIGGER_RE.test(str)) {
    str = `'${str}`
  }
  const safe = str.replace(/"/g, '""')
  return `"${safe}"`
}

/**
 * Triggers a safe Blob-based UTF-8 CSV download (with BOM for Excel) and
 * revokes the temporary object URL after click.
 */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: unknown[][],
  flattenNewlines = true
): void {
  const headerLine = headers.map((h) => escapeCsvCell(h, flattenNewlines)).join(',')
  const bodyLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell, flattenNewlines)).join(','))
  const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
