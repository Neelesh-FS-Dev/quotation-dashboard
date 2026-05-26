// In-memory mock store used in place of Supabase while running without a backend.
// Singleton lives on globalThis so it survives Next.js dev-mode module reloads.

import { normalizeItemDescription, inferCategory } from './normalize';

export type MockProject = {
  id: string;
  project_name: string;
  client_name: string | null;
  quotation_date: string | null;
  status: 'won' | 'lost' | 'pending';
  total_quoted_amount: number;
  total_cost_amount: number;
  competitor_amount: number | null;
  profit_loss: number;
  margin_percent: number;
  notes: string | null;
  source_file: string | null;
  created_at: string;
};

export type MockItem = {
  id: string;
  project_id: string;
  item_description: string;
  unit: string | null;
  quantity: number;
  supply_rate: number;
  erection_rate: number;
  total_rate: number;
  supply_amount: number;
  erection_amount: number;
  total_amount: number;
  item_category: string | null;
  section_code: string | null;
  sl_no: string | null;
  created_at: string;
};

export type MockRate = {
  id: string;
  item_description: string;
  normalized_item_description: string;
  unit: string | null;
  avg_supply_rate: number;
  avg_erection_rate: number;
  min_supply_rate: number;
  max_supply_rate: number;
  min_erection_rate: number;
  max_erection_rate: number;
  last_supply_rate: number;
  last_erection_rate: number;
  usage_count: number;
  last_used_date: string | null;
  item_category: string | null;
  last_project_id: string | null;
  updated_at: string;
};

type Store = {
  projects: MockProject[];
  items: MockItem[];
  rates: MockRate[];
  seeded: boolean;
};

const g = globalThis as unknown as { __MOCK_STORE__?: Store };

let idCounter = 1;
function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter.toString(36)}-${Date.now().toString(36)}`;
}

function recomputeProject(p: MockProject) {
  p.profit_loss = round2(p.total_quoted_amount - p.total_cost_amount);
  p.margin_percent =
    p.total_quoted_amount === 0
      ? 0
      : round2((p.profit_loss / p.total_quoted_amount) * 100);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function makeItem(
  project_id: string,
  desc: string,
  unit: string,
  qty: number,
  supply: number,
  erection: number,
  section: string,
  sl: string,
): MockItem {
  return {
    id: uid('it'),
    project_id,
    item_description: desc,
    unit,
    quantity: qty,
    supply_rate: supply,
    erection_rate: erection,
    total_rate: round2(supply + erection),
    supply_amount: round2(supply * qty),
    erection_amount: round2(erection * qty),
    total_amount: round2((supply + erection) * qty),
    item_category: inferCategory(desc),
    section_code: section,
    sl_no: sl,
    created_at: new Date().toISOString(),
  };
}

function seed(): Store {
  const projects: MockProject[] = [];
  const items: MockItem[] = [];

  function addProject(
    p: Omit<MockProject, 'id' | 'profit_loss' | 'margin_percent' | 'created_at'> & {
      created_at?: string;
    },
    its: Array<{
      desc: string;
      unit: string;
      qty: number;
      supply: number;
      erection: number;
      section: string;
      sl: string;
    }>,
  ) {
    const id = uid('pj');
    const proj: MockProject = {
      id,
      project_name: p.project_name,
      client_name: p.client_name,
      quotation_date: p.quotation_date,
      status: p.status,
      total_quoted_amount: p.total_quoted_amount,
      total_cost_amount: p.total_cost_amount,
      competitor_amount: p.competitor_amount,
      profit_loss: 0,
      margin_percent: 0,
      notes: p.notes,
      source_file: p.source_file,
      created_at: p.created_at || new Date().toISOString(),
    };
    recomputeProject(proj);
    projects.push(proj);
    for (const it of its) {
      items.push(makeItem(id, it.desc, it.unit, it.qty, it.supply, it.erection, it.section, it.sl));
    }
  }

  addProject(
    {
      project_name: 'ABC Tower MEP Phase 1',
      client_name: 'Acme Constructions',
      quotation_date: '2026-04-10',
      status: 'won',
      total_quoted_amount: 8500000,
      total_cost_amount: 6800000,
      competitor_amount: 8800000,
      notes: 'Repeat client. Negotiated supply rate down by 4%.',
      source_file: 'abc-tower-mep.xlsx',
    },
    [
      { desc: '3 core 16 sqmm XLPE Aluminium Cable', unit: 'metre', qty: 800, supply: 420, erection: 35, section: 'A', sl: '1' },
      { desc: '4 core 25 sqmm XLPE Aluminium Cable', unit: 'metre', qty: 600, supply: 680, erection: 45, section: 'A', sl: '2' },
      { desc: 'LED Highbay Fixture 150W IP65', unit: 'numbers', qty: 60, supply: 4200, erection: 350, section: 'B', sl: '1' },
      { desc: 'MCB 32A Single Pole C-curve', unit: 'numbers', qty: 120, supply: 280, erection: 40, section: 'C', sl: '1' },
      { desc: 'GI Conduit 25mm heavy duty', unit: 'metre', qty: 1200, supply: 95, erection: 22, section: 'D', sl: '1' },
      { desc: 'Distribution Board 8 way TPN', unit: 'numbers', qty: 8, supply: 9800, erection: 1200, section: 'E', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'Sunrise Mall Electrical',
      client_name: 'Builders Inc.',
      quotation_date: '2026-03-15',
      status: 'won',
      total_quoted_amount: 12000000,
      total_cost_amount: 10500000,
      competitor_amount: 11500000,
      notes: 'Tight margin – mall fitout, fast schedule.',
      source_file: 'sunrise-mall.xlsx',
    },
    [
      { desc: '4 core 35 sqmm XLPE Aluminium Cable', unit: 'metre', qty: 1500, supply: 920, erection: 55, section: 'A', sl: '1' },
      { desc: 'LED Panel Light 36W recessed', unit: 'numbers', qty: 380, supply: 1450, erection: 180, section: 'B', sl: '1' },
      { desc: 'LED Highbay Fixture 200W IP65', unit: 'numbers', qty: 45, supply: 5600, erection: 380, section: 'B', sl: '2' },
      { desc: 'MCCB 100A 4 pole', unit: 'numbers', qty: 18, supply: 8400, erection: 600, section: 'C', sl: '1' },
      { desc: 'Cable Tray 300mm perforated', unit: 'metre', qty: 850, supply: 480, erection: 90, section: 'D', sl: '1' },
      { desc: 'Distribution Board 12 way TPN', unit: 'numbers', qty: 14, supply: 12400, erection: 1500, section: 'E', sl: '1' },
      { desc: 'Earthing Pit GI plate type', unit: 'numbers', qty: 6, supply: 8500, erection: 2500, section: 'F', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'Greenfield Phase 2',
      client_name: 'Greenfield Realty',
      quotation_date: '2026-02-20',
      status: 'lost',
      total_quoted_amount: 24000000,
      total_cost_amount: 20000000,
      competitor_amount: 21500000,
      notes: 'Lost to L1. Competitor undercut on cables and panels.',
      source_file: 'greenfield-p2.xlsx',
    },
    [
      { desc: '3.5 core 95 sqmm XLPE Aluminium Cable', unit: 'metre', qty: 2400, supply: 1850, erection: 95, section: 'A', sl: '1' },
      { desc: 'Distribution Board 12 way TPN', unit: 'numbers', qty: 28, supply: 12800, erection: 1500, section: 'E', sl: '1' },
      { desc: 'MCCB 250A 4 pole', unit: 'numbers', qty: 12, supply: 22500, erection: 1800, section: 'C', sl: '1' },
      { desc: 'Transformer 500 KVA oil filled', unit: 'numbers', qty: 2, supply: 850000, erection: 75000, section: 'G', sl: '1' },
      { desc: 'LED Streetlight 90W with pole', unit: 'numbers', qty: 90, supply: 9800, erection: 1800, section: 'B', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'Tech Park Block C',
      client_name: 'Tata Realty',
      quotation_date: '2026-02-05',
      status: 'won',
      total_quoted_amount: 35000000,
      total_cost_amount: 31000000,
      competitor_amount: null,
      notes: 'Sole vendor – existing relationship.',
      source_file: 'tata-techpark-c.xlsx',
    },
    [
      { desc: '3.5 core 240 sqmm XLPE Aluminium Cable', unit: 'metre', qty: 1800, supply: 3950, erection: 180, section: 'A', sl: '1' },
      { desc: 'Bus Duct 1000A sandwich type', unit: 'metre', qty: 220, supply: 24000, erection: 3500, section: 'A', sl: '2' },
      { desc: 'LED Panel Light 36W recessed', unit: 'numbers', qty: 1200, supply: 1380, erection: 180, section: 'B', sl: '1' },
      { desc: 'MCCB 400A 4 pole', unit: 'numbers', qty: 18, supply: 38500, erection: 2500, section: 'C', sl: '1' },
      { desc: 'Cable Tray 600mm perforated', unit: 'metre', qty: 1400, supply: 880, erection: 120, section: 'D', sl: '1' },
      { desc: 'Transformer 1000 KVA oil filled', unit: 'numbers', qty: 2, supply: 1450000, erection: 95000, section: 'G', sl: '1' },
      { desc: 'Earthing Pit copper plate type', unit: 'numbers', qty: 12, supply: 14500, erection: 3500, section: 'F', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'Riverside Apartments',
      client_name: 'Lodha Group',
      quotation_date: '2026-05-10',
      status: 'pending',
      total_quoted_amount: 18500000,
      total_cost_amount: 15800000,
      competitor_amount: null,
      notes: 'Submitted last week. Awaiting decision.',
      source_file: 'lodha-riverside.xlsx',
    },
    [
      { desc: '4 core 25 sqmm XLPE Aluminium Cable', unit: 'metre', qty: 2400, supply: 695, erection: 48, section: 'A', sl: '1' },
      { desc: 'LED Panel Light 24W recessed', unit: 'numbers', qty: 620, supply: 980, erection: 150, section: 'B', sl: '1' },
      { desc: 'MCB 16A Single Pole C-curve', unit: 'numbers', qty: 480, supply: 195, erection: 35, section: 'C', sl: '1' },
      { desc: 'Distribution Board 6 way SPN', unit: 'numbers', qty: 96, supply: 4200, erection: 800, section: 'E', sl: '1' },
      { desc: 'PVC Conduit 20mm heavy duty', unit: 'metre', qty: 4800, supply: 38, erection: 18, section: 'D', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'Hospital Wing Lighting',
      client_name: 'Apollo Group',
      quotation_date: '2026-01-22',
      status: 'won',
      total_quoted_amount: 6500000,
      total_cost_amount: 5000000,
      competitor_amount: 6800000,
      notes: 'Premium fixtures, healthcare grade.',
      source_file: 'apollo-wing.xlsx',
    },
    [
      { desc: 'LED Panel Light 36W recessed clean room', unit: 'numbers', qty: 280, supply: 2400, erection: 220, section: 'B', sl: '1' },
      { desc: 'LED Surgical Light fixture', unit: 'numbers', qty: 18, supply: 38500, erection: 2500, section: 'B', sl: '2' },
      { desc: '3 core 4 sqmm Copper Cable FRLS', unit: 'metre', qty: 3200, supply: 145, erection: 28, section: 'A', sl: '1' },
      { desc: 'MCB 10A Single Pole C-curve', unit: 'numbers', qty: 180, supply: 175, erection: 35, section: 'C', sl: '1' },
      { desc: 'Earthing Pit copper plate type', unit: 'numbers', qty: 4, supply: 14000, erection: 3200, section: 'F', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'Industrial Plant Switchgear',
      client_name: 'Reliance Industries',
      quotation_date: '2026-01-08',
      status: 'lost',
      total_quoted_amount: 9500000,
      total_cost_amount: 7800000,
      competitor_amount: 8400000,
      notes: 'Competitor priced switchgear 18% lower.',
      source_file: 'reliance-switchgear.xlsx',
    },
    [
      { desc: 'MCCB 630A 4 pole', unit: 'numbers', qty: 8, supply: 68000, erection: 4500, section: 'C', sl: '1' },
      { desc: 'MCCB 250A 4 pole', unit: 'numbers', qty: 24, supply: 23500, erection: 1800, section: 'C', sl: '2' },
      { desc: 'PLC Panel custom 24 IO', unit: 'numbers', qty: 6, supply: 145000, erection: 12000, section: 'E', sl: '1' },
      { desc: 'Motor 7.5 KW 3 phase TEFC', unit: 'numbers', qty: 10, supply: 38000, erection: 4500, section: 'H', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'School Campus Wiring',
      client_name: 'Vidya Foundation',
      quotation_date: '2025-12-15',
      status: 'won',
      total_quoted_amount: 4200000,
      total_cost_amount: 3500000,
      competitor_amount: 4400000,
      notes: null,
      source_file: 'vidya-school.xlsx',
    },
    [
      { desc: '3 core 2.5 sqmm Copper Cable FR', unit: 'metre', qty: 5400, supply: 88, erection: 18, section: 'A', sl: '1' },
      { desc: 'LED Tube Light 18W 4ft', unit: 'numbers', qty: 480, supply: 380, erection: 80, section: 'B', sl: '1' },
      { desc: 'Modular Socket 6A 3 pin', unit: 'numbers', qty: 320, supply: 145, erection: 45, section: 'I', sl: '1' },
      { desc: 'Ceiling Fan 1200mm 70W', unit: 'numbers', qty: 96, supply: 2400, erection: 250, section: 'J', sl: '1' },
      { desc: 'PVC Conduit 20mm light duty', unit: 'metre', qty: 4200, supply: 28, erection: 14, section: 'D', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'Office Renovation Wipro HQ',
      client_name: 'Wipro Ltd',
      quotation_date: '2025-11-20',
      status: 'won',
      total_quoted_amount: 2800000,
      total_cost_amount: 2600000,
      competitor_amount: null,
      notes: 'Thin margin due to rushed delivery.',
      source_file: 'wipro-reno.xlsx',
    },
    [
      { desc: 'LED Panel Light 18W recessed', unit: 'numbers', qty: 240, supply: 780, erection: 120, section: 'B', sl: '1' },
      { desc: 'Modular Switch 6A 1 way', unit: 'numbers', qty: 460, supply: 95, erection: 35, section: 'I', sl: '1' },
      { desc: '3 core 1.5 sqmm Copper Cable FR', unit: 'metre', qty: 2800, supply: 56, erection: 14, section: 'A', sl: '1' },
      { desc: 'Distribution Board 4 way SPN', unit: 'numbers', qty: 22, supply: 2800, erection: 600, section: 'E', sl: '1' },
    ],
  );

  addProject(
    {
      project_name: 'Resort Phase 1 Goa',
      client_name: 'Taj Hotels',
      quotation_date: '2025-10-30',
      status: 'lost',
      total_quoted_amount: 18000000,
      total_cost_amount: 15500000,
      competitor_amount: 16200000,
      notes: 'Lost on price. Specs were heavily premium.',
      source_file: 'taj-goa-p1.xlsx',
    },
    [
      { desc: 'LED Decorative Wall Light 12W brass', unit: 'numbers', qty: 320, supply: 4800, erection: 380, section: 'B', sl: '1' },
      { desc: '3 core 6 sqmm Copper Cable FRLS', unit: 'metre', qty: 4800, supply: 195, erection: 32, section: 'A', sl: '1' },
      { desc: 'MCB 25A Single Pole C-curve', unit: 'numbers', qty: 280, supply: 240, erection: 38, section: 'C', sl: '1' },
      { desc: 'Distribution Board 8 way TPN', unit: 'numbers', qty: 36, supply: 9600, erection: 1200, section: 'E', sl: '1' },
      { desc: 'Cable Tray 200mm perforated', unit: 'metre', qty: 1200, supply: 360, erection: 75, section: 'D', sl: '1' },
    ],
  );

  // Build the rate database by aggregating items by normalized description.
  const rateMap = new Map<string, MockRate>();
  for (const it of items) {
    const norm = normalizeItemDescription(it.item_description);
    if (!norm) continue;
    const proj = projects.find((p) => p.id === it.project_id) || null;
    const date = proj?.quotation_date || null;
    const existing = rateMap.get(norm);
    if (existing) {
      const count = existing.usage_count + 1;
      existing.avg_supply_rate = round2((existing.avg_supply_rate * existing.usage_count + it.supply_rate) / count);
      existing.avg_erection_rate = round2((existing.avg_erection_rate * existing.usage_count + it.erection_rate) / count);
      existing.min_supply_rate = it.supply_rate > 0 ? Math.min(existing.min_supply_rate || it.supply_rate, it.supply_rate) : existing.min_supply_rate;
      existing.max_supply_rate = Math.max(existing.max_supply_rate, it.supply_rate);
      existing.min_erection_rate = it.erection_rate > 0 ? Math.min(existing.min_erection_rate || it.erection_rate, it.erection_rate) : existing.min_erection_rate;
      existing.max_erection_rate = Math.max(existing.max_erection_rate, it.erection_rate);
      existing.last_supply_rate = it.supply_rate;
      existing.last_erection_rate = it.erection_rate;
      existing.usage_count = count;
      existing.last_used_date = date || existing.last_used_date;
      existing.last_project_id = it.project_id;
      existing.updated_at = new Date().toISOString();
    } else {
      rateMap.set(norm, {
        id: uid('rt'),
        item_description: it.item_description,
        normalized_item_description: norm,
        unit: it.unit,
        avg_supply_rate: it.supply_rate,
        avg_erection_rate: it.erection_rate,
        min_supply_rate: it.supply_rate,
        max_supply_rate: it.supply_rate,
        min_erection_rate: it.erection_rate,
        max_erection_rate: it.erection_rate,
        last_supply_rate: it.supply_rate,
        last_erection_rate: it.erection_rate,
        usage_count: 1,
        last_used_date: date,
        item_category: it.item_category,
        last_project_id: it.project_id,
        updated_at: new Date().toISOString(),
      });
    }
  }
  const rates = Array.from(rateMap.values());

  return { projects, items, rates, seeded: true };
}

export function getStore(): Store {
  if (!g.__MOCK_STORE__) {
    g.__MOCK_STORE__ = seed();
  }
  return g.__MOCK_STORE__;
}

export function resetStore(): void {
  g.__MOCK_STORE__ = { projects: [], items: [], rates: [], seeded: true };
}

export function newId(prefix: string): string {
  return uid(prefix);
}

// Trigram similarity, approximating pg_trgm's similarity() function.
function trigrams(s: string): Set<string> {
  const padded = `  ${s.toLowerCase().trim()} `;
  const out = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) out.add(padded.slice(i, i + 3));
  return out;
}

export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const ta = trigrams(a);
  const tb = trigrams(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let intersect = 0;
  ta.forEach((t) => { if (tb.has(t)) intersect += 1; });
  const union = ta.size + tb.size - intersect;
  return union === 0 ? 0 : intersect / union;
}

export function matchRate(queryText: string, threshold = 0.2, maxResults = 3): Array<MockRate & { similarity_score: number }> {
  const store = getStore();
  const q = normalizeItemDescription(queryText);
  if (!q) return [];
  const scored = store.rates
    .map((r) => ({ rate: r, score: similarity(r.normalized_item_description, q) }))
    .filter((x) => x.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults);
  return scored.map((x) => ({ ...x.rate, similarity_score: x.score }));
}

export function recomputeProjectDerived(p: MockProject): void {
  recomputeProject(p);
}
