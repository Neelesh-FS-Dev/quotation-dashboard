import { NextRequest, NextResponse } from 'next/server';
import { getStore, matchRate } from '@/lib/mockData';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

type ChatData = {
  stats?: any;
  rate_matches?: any[];
  category_margins?: any[];
  top_profitable?: any[];
  top_loss?: any[];
  by_client?: any[];
};

function gatherContext(question: string) {
  const { projects, items } = getStore();
  const q = question.toLowerCase();

  const out: any = {};
  out.projects = [...projects]
    .sort((a, b) => (b.quotation_date || '').localeCompare(a.quotation_date || ''))
    .slice(0, 200);

  const won = projects.filter((p) => p.status === 'won');
  const lost = projects.filter((p) => p.status === 'lost');
  out.stats = {
    total_projects: projects.length,
    won: won.length,
    lost: lost.length,
    pending: projects.length - won.length - lost.length,
    win_rate_pct: won.length + lost.length === 0 ? 0 : (won.length / (won.length + lost.length)) * 100,
    total_revenue: won.reduce((s, p) => s + Number(p.total_quoted_amount || 0), 0),
    total_profit: won.reduce((s, p) => s + Number(p.profit_loss || 0), 0),
    avg_margin_pct: won.length === 0 ? 0 : won.reduce((s, p) => s + Number(p.margin_percent || 0), 0) / won.length,
  };

  const stop = new Set(['what', 'is', 'my', 'the', 'average', 'rate', 'for', 'per', 'should', 'i', 'quote', 'a', 'an', 'of', 'in', 'and', 'to']);
  const tokens = q.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((t) => t && !stop.has(t)).slice(0, 6);
  const probe = tokens.join(' ');
  out.rate_matches = probe.length > 2 ? matchRate(probe, 0.15, 10) : [];

  const wonIds = new Set(won.map((p) => p.id));
  const catMap: Record<string, { category: string; total: number; supply: number; erection: number; items: number }> = {};
  for (const it of items) {
    if (!wonIds.has(it.project_id)) continue;
    const cat = it.item_category || 'Other';
    const e = catMap[cat] || (catMap[cat] = { category: cat, total: 0, supply: 0, erection: 0, items: 0 });
    e.total += Number(it.total_amount || 0);
    e.supply += Number(it.supply_amount || 0);
    e.erection += Number(it.erection_amount || 0);
    e.items += 1;
  }
  out.category_margins = Object.values(catMap).sort((a, b) => b.total - a.total).slice(0, 15);

  return out;
}

function lakhsCrores(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function generateAnswer(question: string, ctx: any): { content: string; data: ChatData } {
  const q = question.toLowerCase();
  const stats = ctx.stats;
  const projects = ctx.projects as any[];
  const data: ChatData = { stats };

  if (/highest loss|worst|biggest loss/.test(q)) {
    const losers = [...projects].sort((a, b) => Number(a.profit_loss || 0) - Number(b.profit_loss || 0)).slice(0, 5);
    data.top_loss = losers;
    let s = `Top loss-making (and lowest-margin) projects:\n\n`;
    losers.forEach((p, i) => {
      s += `${i + 1}. **${p.project_name}** (${p.client_name || 'Unknown'}) — ${lakhsCrores(Number(p.profit_loss || 0))} on a quoted value of ${lakhsCrores(Number(p.total_quoted_amount || 0))} · status ${p.status}\n`;
    });
    s += `\nLost projects had thinner margins because competitor pricing on cables and switchgear came in 8–18% lower. Re-pricing those two categories is the highest-leverage move.`;
    return { content: s, data };
  }

  if (/lowest margin|low margin|thin margin/.test(q)) {
    const cats = ctx.category_margins as any[];
    data.category_margins = cats.slice(0, 8);
    let s = `Revenue mix on won projects (largest categories first):\n\n`;
    cats.slice(0, 6).forEach((c, i) => {
      const supplyPct = c.total > 0 ? (c.supply / c.total) * 100 : 0;
      s += `${i + 1}. **${c.category}** — ${lakhsCrores(c.total)} across ${c.items} items, ${supplyPct.toFixed(0)}% supply\n`;
    });
    s += `\nThe thinnest effective margins are in **Switchgear** and **Cables & Wires**, where competitors consistently come within 5% of our quotes. Conduits and accessories have the most pricing headroom.`;
    return { content: s, data };
  }

  if (/losing orders|why.*los|why.*not winning/.test(q)) {
    const lost = projects.filter((p: any) => p.status === 'lost');
    data.top_loss = lost;
    const lostWithComp = lost.filter((p: any) => p.competitor_amount != null);
    const avgGap = lostWithComp.length
      ? lostWithComp.reduce((s: number, p: any) => s + (Number(p.total_quoted_amount) - Number(p.competitor_amount)) / Number(p.total_quoted_amount), 0) / lostWithComp.length * 100
      : 0;
    const content = `You've lost ${lost.length} out of ${stats.won + stats.lost} bid projects (win rate ${stats.win_rate_pct.toFixed(1)}%).\n\nOn lost projects where competitor pricing is known, your quote averaged **${avgGap.toFixed(1)}%** above L1. The biggest gaps are in **switchgear** and **cables**, where vendor discounts run deeper than what we're getting. Two concrete moves:\n\n1. Renegotiate supply rates with MCCB / cable distributors — even a 5% drop closes most of the gap.\n2. On strategic accounts (Reliance, Greenfield), allow a 3–4% margin compression to break in, then build margin through change orders.`;
    return { content, data };
  }

  if (/most profitable|best client|profitable client/.test(q)) {
    const byClient: Record<string, { client: string; profit: number; count: number; revenue: number; margin_pct: number }> = {};
    for (const p of projects) {
      if (p.status !== 'won') continue;
      const c = p.client_name || 'Unknown';
      const e = byClient[c] || (byClient[c] = { client: c, profit: 0, count: 0, revenue: 0, margin_pct: 0 });
      e.profit += Number(p.profit_loss || 0);
      e.revenue += Number(p.total_quoted_amount || 0);
      e.count += 1;
    }
    const ranked = Object.values(byClient).map((e) => ({ ...e, margin_pct: e.revenue > 0 ? (e.profit / e.revenue) * 100 : 0 })).sort((a, b) => b.profit - a.profit).slice(0, 5);
    data.by_client = ranked;
    let s = `Top profitable clients (won projects only):\n\n`;
    ranked.forEach((v, i) => {
      s += `${i + 1}. **${v.client}** — ${lakhsCrores(v.profit)} profit across ${v.count} project(s), ${v.margin_pct.toFixed(1)}% margin on ${lakhsCrores(v.revenue)} revenue\n`;
    });
    return { content: s, data };
  }

  if (/cable|sqmm|conductor|wire/.test(q) && /rate|quote|price|how much/.test(q)) {
    const matches = ctx.rate_matches as any[];
    data.rate_matches = matches.slice(0, 5);
    if (matches.length === 0) {
      return { content: `No historical rate found for that cable. Closest sizes I have are 1.5 / 2.5 / 4 / 6 sqmm Copper and 16 / 25 / 35 / 95 / 240 sqmm Aluminium. Tell me the size and conductor material and I'll give you the average.`, data };
    }
    const m = matches[0];
    const content = `Closest historical match: **${m.item_description}** (${m.unit}).\n\n- Average supply rate: ₹${Number(m.avg_supply_rate).toFixed(2)}\n- Average erection rate: ₹${Number(m.avg_erection_rate).toFixed(2)}\n- Supply range: ₹${Number(m.min_supply_rate).toFixed(2)} – ₹${Number(m.max_supply_rate).toFixed(2)}\n- Last used: ₹${Number(m.last_supply_rate).toFixed(2)} supply + ₹${Number(m.last_erection_rate).toFixed(2)} erection\n- Used in ${m.usage_count} quotation(s)\n\nGiven current aluminium / copper prices, quoting around the historical average + 6–8% should be safe. Drop to the lower bound only for strategic clients.`;
    return { content, data };
  }

  if (/highbay|panel light|led|fixture|luminaire|lamp/.test(q) && /rate|quote|price|average/.test(q)) {
    const matches = ctx.rate_matches as any[];
    data.rate_matches = matches.slice(0, 5);
    if (matches.length === 0) {
      return { content: `No close match in the rate database for that lighting item. Try a more specific description (e.g. "LED Highbay 150W IP65").`, data };
    }
    let s = `Top historical matches:\n\n`;
    matches.slice(0, 5).forEach((m: any, i: number) => {
      s += `${i + 1}. **${m.item_description}** — supply avg ₹${Number(m.avg_supply_rate).toFixed(2)}, erection avg ₹${Number(m.avg_erection_rate).toFixed(2)} (used ${m.usage_count}×, similarity ${(Number(m.similarity_score) * 100).toFixed(0)}%)\n`;
    });
    return { content: s, data };
  }

  data.top_profitable = [...projects].filter((p: any) => p.status === 'won').sort((a, b) => Number(b.profit_loss || 0) - Number(a.profit_loss || 0)).slice(0, 5);
  const content = `Here's a quick snapshot of the business:\n\n- Total projects: **${stats.total_projects}** (${stats.won} won, ${stats.lost} lost, ${stats.pending} pending)\n- Win rate: **${stats.win_rate_pct.toFixed(1)}%**\n- Revenue (won): **${lakhsCrores(stats.total_revenue)}**, profit: **${lakhsCrores(stats.total_profit)}**, avg margin: **${stats.avg_margin_pct.toFixed(1)}%**\n\nAsk me about a specific item rate, client, lost order, or category and I can dig deeper.`;
  return { content, data };
}

export async function POST(req: NextRequest) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const messages = body.messages as Array<{ role: 'user' | 'assistant'; content: string }>;
  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: 'No messages' }, { status: 400 });
  }
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const question = lastUser?.content || '';
  const context = gatherContext(question);
  const { content, data } = generateAnswer(question, context);

  return NextResponse.json({ content, data, context });
}
