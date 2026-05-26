import { NextRequest, NextResponse } from 'next/server';
import { fillRatesIntoWorkbook } from '@/lib/excel';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const filledJson = formData.get('filled') as string | null;
    const columnMapJson = formData.get('column_map') as string | null;
    const headerRowIndex = Number(formData.get('header_row_index') ?? 0);

    if (!file) return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    if (!filledJson) return NextResponse.json({ error: 'Missing filled rates' }, { status: 400 });
    if (!columnMapJson) return NextResponse.json({ error: 'Missing column_map' }, { status: 400 });

    const filled = JSON.parse(filledJson);
    const columnMap = JSON.parse(columnMapJson);
    const buffer = await file.arrayBuffer();
    const result = fillRatesIntoWorkbook(buffer, filled, columnMap, headerRowIndex);
    const body = new Uint8Array(result);

    return new NextResponse(body as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="filled-${file.name}"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to generate file' }, { status: 500 });
  }
}
