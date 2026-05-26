import { NextRequest, NextResponse } from 'next/server';
import { getStore, recomputeProjectDerived } from '@/lib/mockData';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const store = getStore();
  const project = store.projects.find((p) => p.id === params.id);
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const items = store.items
    .filter((it) => it.project_id === params.id)
    .sort((a, b) => {
      const s = (a.section_code || '').localeCompare(b.section_code || '');
      if (s !== 0) return s;
      return (a.sl_no || '').localeCompare(b.sl_no || '');
    });
  return NextResponse.json({ project, items });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const store = getStore();
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const project = store.projects.find((p) => p.id === params.id);
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  for (const k of ['project_name', 'client_name', 'quotation_date', 'status', 'total_quoted_amount', 'total_cost_amount', 'competitor_amount', 'notes']) {
    if (k in body) (project as any)[k] = body[k];
  }
  recomputeProjectDerived(project);
  return NextResponse.json({ project });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const store = getStore();
  const idx = store.projects.findIndex((p) => p.id === params.id);
  if (idx === -1) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  store.projects.splice(idx, 1);
  for (let i = store.items.length - 1; i >= 0; i--) {
    if (store.items[i].project_id === params.id) store.items.splice(i, 1);
  }
  return NextResponse.json({ success: true });
}
