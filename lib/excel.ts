import * as XLSX from 'xlsx';

export type ParsedRow = {
  rowIndex: number;
  raw: Record<string, any>;
  sl_no?: string;
  section_code?: string;
  item_description?: string;
  unit?: string;
  quantity?: number;
  supply_rate?: number;
  erection_rate?: number;
  supply_amount?: number;
  erection_amount?: number;
};

export type ColumnMap = {
  sl_no?: string;
  item_description?: string;
  unit?: string;
  quantity?: string;
  supply_rate?: string;
  erection_rate?: string;
  supply_amount?: string;
  erection_amount?: string;
};

const HEADER_PATTERNS: Record<keyof ColumnMap, RegExp[]> = {
  sl_no: [/^sl\.?\s*no/i, /^sr\.?\s*no/i, /^s\.?\s*no/i, /^serial/i, /^#$/, /^item\s*no/i],
  item_description: [/description/i, /particular/i, /^item$/i, /scope/i, /name of work/i, /^material/i],
  unit: [/^unit$/i, /^uom$/i, /units?/i],
  quantity: [/^qty$/i, /quantity/i, /^nos$/i, /^no\.?$/i],
  supply_rate: [/supply\s*rate/i, /supply\s*price/i, /^our\s*rate/i, /^unit\s*rate/i, /^rate\s*\(\s*supply/i, /material\s*rate/i, /^rate$/i],
  erection_rate: [/erection\s*rate/i, /installation\s*rate/i, /labour\s*rate/i, /labor\s*rate/i, /fixing\s*rate/i],
  supply_amount: [/supply\s*amount/i, /supply\s*total/i, /material\s*amount/i],
  erection_amount: [/erection\s*amount/i, /installation\s*amount/i, /labour\s*amount/i, /labor\s*amount/i],
};

function looksLikeHeaderRow(row: any[]): number {
  // Returns the count of matched header patterns.
  let matches = 0;
  for (const cell of row) {
    if (typeof cell !== 'string') continue;
    for (const patterns of Object.values(HEADER_PATTERNS)) {
      if (patterns.some((p) => p.test(cell))) {
        matches++;
        break;
      }
    }
  }
  return matches;
}

export function parseWorkbookBuffer(buffer: ArrayBuffer | Buffer): XLSX.WorkBook {
  return XLSX.read(buffer, { type: 'array', cellStyles: true });
}

export function detectHeader(sheet: XLSX.WorkSheet): { headerRowIndex: number; headers: string[]; allRows: any[][] } {
  const data = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: null, raw: false });
  let bestIndex = 0;
  let bestScore = 0;
  const limit = Math.min(data.length, 30);
  for (let i = 0; i < limit; i++) {
    const score = looksLikeHeaderRow(data[i] || []);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }
  const headerRow = (data[bestIndex] || []).map((c: any) => (c == null ? '' : String(c).trim()));
  return { headerRowIndex: bestIndex, headers: headerRow, allRows: data };
}

export function autoMapColumns(headers: string[]): ColumnMap {
  const map: ColumnMap = {};
  headers.forEach((h, idx) => {
    if (!h) return;
    (Object.keys(HEADER_PATTERNS) as (keyof ColumnMap)[]).forEach((key) => {
      if (map[key]) return;
      if (HEADER_PATTERNS[key].some((p) => p.test(h))) {
        map[key] = h;
      }
    });
    // tag index for later lookup
    void idx;
  });
  return map;
}

function toNumber(v: any): number {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return v;
  const s = String(v).replace(/[, ₹$\s]/g, '').replace(/[^0-9.\-]/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

const SECTION_RE = /^([A-Z])(?:\.|\)|\s)/;

export function extractRows(
  sheet: XLSX.WorkSheet,
  columnMap: ColumnMap,
  headerRowIndex: number,
): ParsedRow[] {
  const data = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: null, raw: false });
  const headers: string[] = (data[headerRowIndex] || []).map((c: any) => (c == null ? '' : String(c).trim()));

  const colIndex = (key: keyof ColumnMap): number => {
    const name = columnMap[key];
    if (!name) return -1;
    return headers.findIndex((h) => h === name);
  };

  const indices = {
    sl_no: colIndex('sl_no'),
    item_description: colIndex('item_description'),
    unit: colIndex('unit'),
    quantity: colIndex('quantity'),
    supply_rate: colIndex('supply_rate'),
    erection_rate: colIndex('erection_rate'),
    supply_amount: colIndex('supply_amount'),
    erection_amount: colIndex('erection_amount'),
  };

  const rows: ParsedRow[] = [];
  let currentSection = '';

  for (let r = headerRowIndex + 1; r < data.length; r++) {
    const row = data[r] || [];
    if (!row.length) continue;

    const desc =
      indices.item_description >= 0 ? row[indices.item_description] : null;

    if (desc == null || String(desc).trim() === '') continue;

    const descStr = String(desc).trim();

    // detect section headers like "A. CABLES" with no quantity/rate
    const qty = indices.quantity >= 0 ? toNumber(row[indices.quantity]) : 0;
    const m = descStr.match(SECTION_RE);
    if (m && qty === 0) {
      currentSection = m[1];
      continue;
    }

    const raw: Record<string, any> = {};
    headers.forEach((h, idx) => {
      if (h) raw[h] = row[idx];
    });

    rows.push({
      rowIndex: r,
      raw,
      sl_no: indices.sl_no >= 0 ? (row[indices.sl_no] != null ? String(row[indices.sl_no]) : undefined) : undefined,
      section_code: currentSection || undefined,
      item_description: descStr,
      unit: indices.unit >= 0 && row[indices.unit] != null ? String(row[indices.unit]).trim() : undefined,
      quantity: qty,
      supply_rate: indices.supply_rate >= 0 ? toNumber(row[indices.supply_rate]) : 0,
      erection_rate: indices.erection_rate >= 0 ? toNumber(row[indices.erection_rate]) : 0,
      supply_amount: indices.supply_amount >= 0 ? toNumber(row[indices.supply_amount]) : undefined,
      erection_amount: indices.erection_amount >= 0 ? toNumber(row[indices.erection_amount]) : undefined,
    });
  }

  return rows;
}

export function parseFirstSheet(buffer: ArrayBuffer | Buffer) {
  const wb = parseWorkbookBuffer(buffer);
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const { headerRowIndex, headers } = detectHeader(sheet);
  const columnMap = autoMapColumns(headers);
  const rows = extractRows(sheet, columnMap, headerRowIndex);
  return { workbook: wb, sheetName, headerRowIndex, headers, columnMap, rows };
}

// Write rates back into the original workbook, preserving formatting.
export function fillRatesIntoWorkbook(
  buffer: ArrayBuffer | Buffer,
  filled: Array<{ rowIndex: number; supply_rate?: number; erection_rate?: number }>,
  columnMap: ColumnMap,
  headerRowIndex: number,
): Uint8Array {
  const wb = XLSX.read(buffer, { type: 'array', cellStyles: true, cellNF: true });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  if (!sheet['!ref']) return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as Uint8Array;

  // determine column indices from header names in the header row
  const range = XLSX.utils.decode_range(sheet['!ref']);
  const headerCells: Record<string, number> = {};
  for (let c = range.s.c; c <= range.e.c; c++) {
    const addr = XLSX.utils.encode_cell({ r: headerRowIndex, c });
    const cell = sheet[addr];
    if (cell && cell.v != null) {
      headerCells[String(cell.v).trim()] = c;
    }
  }
  const supplyCol = columnMap.supply_rate ? headerCells[columnMap.supply_rate] : undefined;
  const erectionCol = columnMap.erection_rate ? headerCells[columnMap.erection_rate] : undefined;
  const qtyCol = columnMap.quantity ? headerCells[columnMap.quantity] : undefined;
  const supplyAmtCol = columnMap.supply_amount ? headerCells[columnMap.supply_amount] : undefined;
  const erectionAmtCol = columnMap.erection_amount ? headerCells[columnMap.erection_amount] : undefined;

  for (const f of filled) {
    if (supplyCol !== undefined && f.supply_rate !== undefined) {
      const addr = XLSX.utils.encode_cell({ r: f.rowIndex, c: supplyCol });
      const existing = sheet[addr] || {};
      sheet[addr] = { ...existing, t: 'n', v: f.supply_rate };
    }
    if (erectionCol !== undefined && f.erection_rate !== undefined) {
      const addr = XLSX.utils.encode_cell({ r: f.rowIndex, c: erectionCol });
      const existing = sheet[addr] || {};
      sheet[addr] = { ...existing, t: 'n', v: f.erection_rate };
    }
    // Write a formula for supply_amount = qty * supply_rate when both columns exist.
    if (qtyCol !== undefined && supplyAmtCol !== undefined && supplyCol !== undefined) {
      const addr = XLSX.utils.encode_cell({ r: f.rowIndex, c: supplyAmtCol });
      const qtyAddr = XLSX.utils.encode_cell({ r: f.rowIndex, c: qtyCol });
      const supplyAddr = XLSX.utils.encode_cell({ r: f.rowIndex, c: supplyCol });
      const existing = sheet[addr] || {};
      sheet[addr] = { ...existing, t: 'n', f: `${qtyAddr}*${supplyAddr}` };
    }
    if (qtyCol !== undefined && erectionAmtCol !== undefined && erectionCol !== undefined) {
      const addr = XLSX.utils.encode_cell({ r: f.rowIndex, c: erectionAmtCol });
      const qtyAddr = XLSX.utils.encode_cell({ r: f.rowIndex, c: qtyCol });
      const erectionAddr = XLSX.utils.encode_cell({ r: f.rowIndex, c: erectionCol });
      const existing = sheet[addr] || {};
      sheet[addr] = { ...existing, t: 'n', f: `${qtyAddr}*${erectionAddr}` };
    }
  }

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx', cellStyles: true }) as Uint8Array;
}

export function workbookToBlob(data: Uint8Array): Blob {
  return new Blob([data as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// Export an array of objects as an Excel file.
export function exportRowsToXlsx(rows: any[], sheetName = 'Sheet1'): Uint8Array {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as Uint8Array;
}
