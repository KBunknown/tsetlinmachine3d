import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { RawTable } from '../ml/types';

const MAX_ROWS = 5000; // keep the in-browser simulation responsive

function normalizeCell(v: unknown): string | number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim();
  if (s === '' || s.toLowerCase() === 'na' || s.toLowerCase() === 'nan' || s === '?') return null;
  return s;
}

function tableFromAOA(aoa: unknown[][]): RawTable {
  const rowsRaw = aoa.filter((r) => r && r.length > 0);
  if (rowsRaw.length === 0) throw new Error('The file appears to be empty.');
  const header = rowsRaw[0].map((c, i) => {
    const name = normalizeCell(c);
    return name === null ? `column_${i + 1}` : String(name);
  });
  const body = rowsRaw.slice(1, 1 + MAX_ROWS);
  const rows = body.map((r) =>
    header.map((_, i) => normalizeCell(r[i])),
  );
  return { columns: header, rows };
}

/** Parse a user-uploaded CSV file into a RawTable. */
function parseCSV(text: string): RawTable {
  const result = Papa.parse<string[]>(text, {
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
  });
  if (result.errors.length > 0 && result.data.length === 0) {
    throw new Error(`Could not parse CSV: ${result.errors[0].message}`);
  }
  return tableFromAOA(result.data as unknown[][]);
}

/** Parse a user-uploaded Excel (.xlsx/.xls) file into a RawTable. */
function parseExcel(buffer: ArrayBuffer): RawTable {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) throw new Error('The workbook has no sheets.');
  const sheet = wb.Sheets[firstSheet];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false });
  return tableFromAOA(aoa);
}

/** Detect type from extension and parse to a RawTable. */
export async function parseFile(file: File): Promise<RawTable> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const text = await file.text();
    return parseCSV(text);
  }
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    return parseExcel(buffer);
  }
  // Fall back to sniffing: try CSV.
  const text = await file.text();
  return parseCSV(text);
}
