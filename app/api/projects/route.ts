import { NextRequest, NextResponse } from 'next/server';
import { getStore, newId, recomputeProjectDerived, type MockProject, type MockItem, type MockRate } from '@/lib/mockData';
import { normalizeItemDescription, inferCategory } from '@/lib/normalize';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type IncomingItem = {
  sl_no?: string | null;
  section_code?: string | null;
  item_description: string;
  unit?: string | null;
  quantity: number;
  supply_rate: number;
  erection_rate: number;
};

type IncomingProject = {
  project_name: string;
  client_name?: string | null;
  quotation_date?: string | null;
  status?: 'won' | 'lost' | 'pending';
  total_cost_amount?: number;
  competitor_amount?: number | null;
  notes?: string | null;
  source_file?: string | null;
  items: IncomingItem[];
};

export async function GET() {
  const { projects } = getStore();
  const sorted = [...projects].sort((a, b) => {
    const ad = a.quotation_date || '';
    const bd = b.quotation_date || '';
    return bd.localeCompare(ad);
  });
  return NextResponse.json({ projects: sorted });
}

export async function POST(req: NextRequest) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const projectsIn: IncomingProject[] = body.projects || (body.project ? [body.project] : []);
  if (!projectsIn.length) return NextResponse.json({ error: 'No projects provided' }, { status: 400 });

  const store = getStore();
  let projectsInserted = 0;
  let itemsInserted = 0;
  let rateNew = 0;
  let rateUpdated = 0;
  const newProjects: MockProject[] = [];

  for (const proj of projectsIn) {
    const items = proj.items || [];
    const totalQuoted = items.reduce(
      (s, it) => s + (Number(it.supply_rate) + Number(it.erection_rate)) * Number(it.quantity || 0),
      0,
    );

    const projectRow: MockProject = {
      id: newId('pj'),
      project_name: proj.project_name,
      client_name: proj.client_name || null,
      quotation_date: proj.quotation_date || null,
      status: proj.status || 'pending',
      total_quoted_amount: totalQuoted,
      total_cost_amount: proj.total_cost_amount ?? totalQuoted * 0.85,
      competitor_amount: proj.competitor_amount ?? null,
      profit_loss: 0,
      margin_percent: 0,
      notes: proj.notes || null,
      source_file: proj.source_file || null,
      created_at: new Date().toISOString(),
    };
    recomputeProjectDerived(projectRow);
    store.projects.push(projectRow);
    projectsInserted += 1;
    newProjects.push(projectRow);

    for (const it of items) {
      const supply = Number(it.supply_rate || 0);
      const erection = Number(it.erection_rate || 0);
      const qty = Number(it.quantity || 0);
      const itemRow: MockItem = {
        id: newId('it'),
        project_id: projectRow.id,
        item_description: it.item_description,
        unit: it.unit || null,
        quantity: qty,
        supply_rate: supply,
        erection_rate: erection,
        total_rate: supply + erection,
        supply_amount: supply * qty,
        erection_amount: erection * qty,
        total_amount: (supply + erection) * qty,
        item_category: inferCategory(it.item_description),
        section_code: it.section_code || null,
        sl_no: it.sl_no ? String(it.sl_no) : null,
        created_at: new Date().toISOString(),
      };
      store.items.push(itemRow);
      itemsInserted += 1;

      if (supply === 0 && erection === 0) continue;
      const norm = normalizeItemDescription(it.item_description);
      if (!norm) continue;
      const category = inferCategory(it.item_description);

      const existing = store.rates.find((r) => r.normalized_item_description === norm);
      if (existing) {
        const newCount = (existing.usage_count || 0) + 1;
        existing.avg_supply_rate = ((existing.avg_supply_rate || 0) * (existing.usage_count || 0) + supply) / newCount;
        existing.avg_erection_rate = ((existing.avg_erection_rate || 0) * (existing.usage_count || 0) + erection) / newCount;
        existing.min_supply_rate = supply > 0 ? Math.min(existing.min_supply_rate || supply, supply) : existing.min_supply_rate;
        existing.max_supply_rate = Math.max(existing.max_supply_rate || 0, supply);
        existing.min_erection_rate = erection > 0 ? Math.min(existing.min_erection_rate || erection, erection) : existing.min_erection_rate;
        existing.max_erection_rate = Math.max(existing.max_erection_rate || 0, erection);
        existing.last_supply_rate = supply;
        existing.last_erection_rate = erection;
        existing.usage_count = newCount;
        existing.last_used_date = proj.quotation_date || new Date().toISOString().slice(0, 10);
        existing.last_project_id = projectRow.id;
        existing.item_category = category || existing.item_category;
        existing.unit = it.unit || existing.unit;
        existing.updated_at = new Date().toISOString();
        rateUpdated += 1;
      } else {
        const rateRow: MockRate = {
          id: newId('rt'),
          item_description: it.item_description,
          normalized_item_description: norm,
          unit: it.unit || null,
          avg_supply_rate: supply,
          avg_erection_rate: erection,
          min_supply_rate: supply,
          max_supply_rate: supply,
          min_erection_rate: erection,
          max_erection_rate: erection,
          last_supply_rate: supply,
          last_erection_rate: erection,
          usage_count: 1,
          last_used_date: proj.quotation_date || new Date().toISOString().slice(0, 10),
          last_project_id: projectRow.id,
          item_category: category,
          updated_at: new Date().toISOString(),
        };
        store.rates.push(rateRow);
        rateNew += 1;
      }
    }
  }

  return NextResponse.json({
    success: true,
    projects_imported: projectsInserted,
    items_imported: itemsInserted,
    rate_database_new: rateNew,
    rate_database_updated: rateUpdated,
    projects: newProjects,
  });
}
