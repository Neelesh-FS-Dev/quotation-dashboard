import { NextRequest, NextResponse } from 'next/server';
import { getStore } from '@/lib/mockData';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const category = searchParams.get('category') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const pageSize = Math.min(200, Math.max(1, Number(searchParams.get('page_size') || '50')));
  const sortBy = searchParams.get('sort_by') || 'usage_count';
  const sortDir = (searchParams.get('sort_dir') || 'desc') === 'asc' ? 'asc' : 'desc';

  const { rates } = getStore();
  let list = rates;
  if (q) list = list.filter((r) => r.item_description.toLowerCase().includes(q));
  if (category) list = list.filter((r) => r.item_category === category);

  list = [...list].sort((a, b) => {
    const av: any = (a as any)[sortBy];
    const bv: any = (b as any)[sortBy];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return sortDir === 'asc' ? av - bv : bv - av;
    const cmp = String(av).localeCompare(String(bv));
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const total = list.length;
  const start = (page - 1) * pageSize;
  const paged = list.slice(start, start + pageSize);

  return NextResponse.json({
    rates: paged,
    total,
    page,
    page_size: pageSize,
  });
}
