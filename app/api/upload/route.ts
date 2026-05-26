import { NextRequest, NextResponse } from 'next/server';
import { parseFirstSheet } from '@/lib/excel';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    const buffer = await file.arrayBuffer();
    const { sheetName, headerRowIndex, headers, columnMap, rows } = parseFirstSheet(buffer);
    return NextResponse.json({
      filename: file.name,
      sheet_name: sheetName,
      header_row_index: headerRowIndex,
      headers,
      column_map: columnMap,
      rows,
      row_count: rows.length,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to parse file' }, { status: 500 });
  }
}
