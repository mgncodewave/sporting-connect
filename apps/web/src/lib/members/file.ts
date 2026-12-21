import 'server-only';
import { readSheet } from 'read-excel-file/node';
import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS, parseCsv, type Cell, type MessageKey } from '@sc/shared';

const XLSX_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // ZIP container

/** Reads an uploaded .xlsx or .csv into a table. Type is decided by content (magic bytes), not by the file name. */
export async function readTable(file: File): Promise<{ table: Cell[][] } | { error: MessageKey }> {
  if (file.size === 0) return { error: 'import.badFile' };
  if (file.size > IMPORT_MAX_BYTES) return { error: 'import.tooLarge' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  let table: Cell[][];
  try {
    if (XLSX_MAGIC.every((b, i) => bytes[i] === b)) {
      table = (await readSheet(Buffer.from(bytes))) as Cell[][];
    } else {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (text.includes('\u0000')) return { error: 'import.badFile' };
      table = parseCsv(text);
    }
  } catch {
    return { error: 'import.badFile' };
  }
  // Header + data rows.
  if (table.length - 1 > IMPORT_MAX_ROWS) return { error: 'import.tooManyRows' };
  return { table };
}
