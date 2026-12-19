import { CellValue, RawDataset } from '../types/har';

// Robust RFC-4180 style CSV line parser handling quoted fields
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvToTable(text: string): { headers: string[]; rows: Record<string, CellValue>[] } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and at least one data row.');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.replace(/^"|"$/g, '').trim());
  if (headers.length < 2) {
    throw new Error('CSV file must contain at least 2 columns.');
  }

  const uniqueCheck = new Set(headers);
  if (uniqueCheck.size !== headers.length) {
    throw new Error('CSV file contains duplicate column names. Please ensure headers are unique.');
  }

  const rows: Record<string, CellValue>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    if (values.length === 1 && values[0] === '') continue;

    const row: Record<string, CellValue> = {};
    for (let c = 0; c < headers.length; c++) {
      const raw = values[c] ?? '';
      if (raw === '' || raw.toLowerCase() === 'nan' || raw.toLowerCase() === 'null' || raw.toLowerCase() === 'na') {
        row[headers[c]] = null;
      } else {
        const num = Number(raw);
        row[headers[c]] = Number.isFinite(num) ? num : raw;
      }
    }
    rows.push(row);
  }

  return { headers, rows };
}

export function parseUploadedDataset(text: string, fileName: string): RawDataset {
  const { headers, rows } = parseCsvToTable(text);
  if (rows.length < 20) {
    throw new Error(`Dataset has only ${rows.length} rows. Please upload at least 20 records for stratified training and evaluation.`);
  }

  // Locate target column (case-insensitive match against Activity / activity / label / class)
  const targetCandidates = ['activity', 'activity_name', 'label', 'target', 'class'];
  const targetColumn =
    headers.find((h) => targetCandidates.includes(h.toLowerCase())) ?? null;

  if (!targetColumn) {
    throw new Error(
      'Missing target column. Please include an "Activity" (or "label"/"target") column containing activity names.'
    );
  }

  const subjectColumn =
    headers.find((h) => h.toLowerCase() === 'subject' || h.toLowerCase() === 'subject_id') ?? null;

  // Identify numeric feature columns (exclude target and subject)
  const featureColumns = headers.filter((h) => {
    if (h === targetColumn || h === subjectColumn) return false;
    let numericCount = 0;
    let nonNullCount = 0;
    for (let i = 0; i < Math.min(rows.length, 200); i++) {
      const v = rows[i][h];
      if (v !== null) {
        nonNullCount++;
        if (typeof v === 'number') numericCount++;
      }
    }
    return nonNullCount > 0 && numericCount / nonNullCount >= 0.8;
  });

  if (featureColumns.length < 2) {
    throw new Error('Dataset must contain at least 2 numeric sensor feature columns.');
  }

  // If the uploaded dataset has a huge number of columns (e.g. full 561 UCI HAR), cap gracefully to first 40 numeric columns?
  // No — keep all if <= 60, or select first 40 for fast browser training with a clear note!
  const cappedFeatures = featureColumns.length > 50 ? featureColumns.slice(0, 50) : featureColumns;
  const note =
    featureColumns.length > 50
      ? ` (Using first 50 of ${featureColumns.length} numeric features for responsive browser training)`
      : '';

  return {
    name: fileName,
    sourceType: 'uploaded',
    description: `Uploaded CSV dataset containing ${rows.length} rows, ${cappedFeatures.length} numeric sensor features, and target column "${targetColumn}".${note}`,
    columns: headers,
    featureColumns: cappedFeatures,
    targetColumn,
    subjectColumn,
    rows,
  };
}

export function serializeToCsv(headers: string[], rows: Record<string, CellValue>[]): string {
  const escapeCell = (v: CellValue): string => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const headerLine = headers.map(escapeCell).join(',');
  const dataLines = rows.map((row) => headers.map((h) => escapeCell(row[h])).join(','));
  return [headerLine, ...dataLines].join('\n');
}

export function triggerFileDownload(content: string | Blob, fileName: string, mimeType = 'text/csv;charset=utf-8;') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
