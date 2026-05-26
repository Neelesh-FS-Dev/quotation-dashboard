import { NextResponse } from 'next/server';
import { getStore } from '@/lib/mockData';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { projects, items } = getStore();

  const projectsArr = projects;
  const itemsArr = items;

  const total_projects = projectsArr.length;
  const won = projectsArr.filter((p) => p.status === 'won');
  const lost = projectsArr.filter((p) => p.status === 'lost');
  const pending = projectsArr.filter((p) => p.status === 'pending');
  const win_rate =
    won.length + lost.length === 0 ? 0 : (won.length / (won.length + lost.length)) * 100;

  const total_revenue = won.reduce((s, p) => s + Number(p.total_quoted_amount || 0), 0);
  const total_profit = won.reduce((s, p) => s + Number(p.profit_loss || 0), 0);
  const total_cost   = won.reduce((s, p) => s + Number(p.total_cost_amount || 0), 0);
  const avg_margin = total_revenue === 0 ? 0 : (total_profit / total_revenue) * 100;

  const sortedByProfit = [...projectsArr].sort(
    (a, b) => Number(b.profit_loss || 0) - Number(a.profit_loss || 0),
  );
  const best_project = sortedByProfit[0] || null;
  const worst_project = sortedByProfit[sortedByProfit.length - 1] || null;

  const monthMap: Record<string, { month: string; won: number; lost: number; pending: number; revenue: number }> = {};
  for (const p of projectsArr) {
    if (!p.quotation_date) continue;
    const d = new Date(p.quotation_date);
    if (isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const entry = monthMap[key] || (monthMap[key] = { month: key, won: 0, lost: 0, pending: 0, revenue: 0 });
    if (p.status === 'won') {
      entry.won += 1;
      entry.revenue += Number(p.total_quoted_amount || 0);
    } else if (p.status === 'lost') {
      entry.lost += 1;
    } else {
      entry.pending += 1;
    }
  }
  const monthly = Object.values(monthMap).sort((a, b) => a.month.localeCompare(b.month));

  const top_profitable = [...projectsArr]
    .filter((p) => p.status === 'won')
    .sort((a, b) => Number(b.profit_loss || 0) - Number(a.profit_loss || 0))
    .slice(0, 10);

  const top_loss = [...projectsArr]
    .sort((a, b) => Number(a.profit_loss || 0) - Number(b.profit_loss || 0))
    .slice(0, 10);

  const clientMap: Record<string, { client: string; won: number; lost: number; pending: number; revenue: number; profit: number }> = {};
  for (const p of projectsArr) {
    const c = p.client_name || 'Unknown';
    const e = clientMap[c] || (clientMap[c] = { client: c, won: 0, lost: 0, pending: 0, revenue: 0, profit: 0 });
    if (p.status === 'won') {
      e.won += 1;
      e.revenue += Number(p.total_quoted_amount || 0);
      e.profit  += Number(p.profit_loss || 0);
    } else if (p.status === 'lost') {
      e.lost += 1;
    } else {
      e.pending += 1;
    }
  }
  const win_rate_by_client = Object.values(clientMap)
    .map((c) => ({
      ...c,
      total: c.won + c.lost,
      win_rate: c.won + c.lost === 0 ? 0 : (c.won / (c.won + c.lost)) * 100,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);

  const wonProjectIds = new Set(won.map((p) => p.id));
  const catMap: Record<string, { category: string; supply: number; erection: number; total: number; items: number }> = {};
  for (const it of itemsArr) {
    if (!wonProjectIds.has(it.project_id)) continue;
    const cat = it.item_category || 'Other';
    const e = catMap[cat] || (catMap[cat] = { category: cat, supply: 0, erection: 0, total: 0, items: 0 });
    e.supply  += Number(it.supply_amount || 0);
    e.erection += Number(it.erection_amount || 0);
    e.total   += Number(it.total_amount || 0);
    e.items += 1;
  }
  const margin_by_category = Object.values(catMap).map((c) => ({
    category: c.category,
    revenue: c.total,
    supply: c.supply,
    erection: c.erection,
    items: c.items,
  })).sort((a, b) => b.revenue - a.revenue);

  const monthly_revenue_trend = monthly.map((m) => ({ month: m.month, revenue: m.revenue }));

  return NextResponse.json({
    total_projects,
    won_count: won.length,
    lost_count: lost.length,
    pending_count: pending.length,
    win_rate,
    total_revenue,
    total_profit,
    total_cost,
    avg_margin,
    best_project,
    worst_project,
    monthly,
    monthly_revenue_trend,
    top_profitable,
    top_loss,
    win_rate_by_client,
    margin_by_category,
  });
}
