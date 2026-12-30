/**
 * Safe export utilities for CSV, Excel (SpreadsheetML .xls), and print-clean PDF.
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) before export.
 */

export function sanitizeCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value: unknown): string {
  const safe = sanitizeCell(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function escapeXml(value: unknown): string {
  return sanitizeCell(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  const csv = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const safeSheet = escapeXml(sheetName.slice(0, 31) || 'Report');
  const headerXml = headers
    .map((h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('');
  const bodyXml = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          const isNum = typeof cell === 'number' && Number.isFinite(cell);
          return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(cell)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#202127" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="${safeSheet}">
    <Table>
      <Row>${headerXml}</Row>
      ${bodyXml}
    </Table>
  </Worksheet>
</Workbook>`;

  const finalName = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  triggerDownload(new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' }), finalName);
}

export function exportToPrintablePdf(title: string, subtitle: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): boolean {
  const win = window.open('', '_blank', 'width=1024,height=720');
  if (!win) {
    return false;
  }
  const headCells = headers.map((h) => `<th>${escapeXml(h)}</th>`).join('');
  const bodyRows = rows
    .map((r) => `<tr>${r.map((c) => `<td>${escapeXml(c ?? '—')}</td>`).join('')}</tr>`)
    .join('');
  win.document.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)}</title>
  <style>
    body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #16171c; margin: 32px; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #f47727; padding-bottom: 12px; margin-bottom: 20px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    p { font-size: 12px; color: #5e606b; margin: 0; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { text-align: left; background: #f6f7fa; padding: 8px 10px; border-bottom: 1px solid #cfd4df; font-weight: 600; }
    td { padding: 7px 10px; border-bottom: 1px solid #eef0f5; font-variant-numeric: tabular-nums; }
    tr:nth-child(even) td { background: #fafbfc; }
    footer { margin-top: 20px; font-size: 10px; color: #5e606b; display: flex; justify-content: space-between; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <header>
    <div><h1>${escapeXml(title)}</h1><p>${escapeXml(subtitle)}</p></div>
    <p>ChronoAttend Report<br/>Generated ${escapeXml(new Date().toLocaleString())}</p>
  </header>
  <table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table>
  <footer><span>ChronoAttend — Intelligent Attendance Operations</span><span>${rows.length} rows</span></footer>
  <script>setTimeout(function(){ window.focus(); window.print(); }, 180);</script>
</body>
</html>`);
  win.document.close();
  return true;
}
