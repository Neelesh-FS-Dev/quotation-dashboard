'use client';
import { useEffect, useState } from 'react';
import MetricCard from '@/components/MetricCard';
import ChartCard from '@/components/ChartCard';
import { formatLakhsCrores, formatPercent, shortMonth } from '@/lib/format';
import {
  ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid,
  LineChart, Line,
} from 'recharts';
import {
  Briefcase,
  Trophy,
  IndianRupee,
  TrendingUp,
  Percent,
  Award,
  AlertTriangle,
  Clock,
} from 'lucide-react';

type Analytics = any;

const COLORS = {
  won: '#10b981',
  lost: '#ef4444',
  pending: '#f59e0b',
  blue: '#1976d2',
};

export default function DashboardPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/analytics')
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Failed');
        return j;
      })
      .then((j) => { if (active) { setData(j); setLoading(false); } })
      .catch((e) => { if (active) { setErr(e.message); setLoading(false); } });
    return () => { active = false; };
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Loading analytics…</div>;
  }
  if (err) {
    return (
      <div className="card p-6 text-red-700">
        <div className="font-semibold">Couldn't load analytics.</div>
        <div className="text-sm">{err}</div>
      </div>
    );
  }
  if (!data) return null;

  const monthly = (data.monthly || []).map((m: any) => ({ ...m, label: shortMonth(m.month + '-01') }));
  const revenueTrend = (data.monthly_revenue_trend || []).map((m: any) => ({ label: shortMonth(m.month + '-01'), revenue: m.revenue }));
  const topProf = (data.top_profitable || []).map((p: any) => ({ name: p.project_name?.slice(0, 22) || 'Unnamed', profit: Number(p.profit_loss || 0) }));
  const topLoss = (data.top_loss || []).map((p: any) => ({ name: p.project_name?.slice(0, 22) || 'Unnamed', profit: Number(p.profit_loss || 0) }));
  const clientWR = (data.win_rate_by_client || []).map((c: any) => ({ ...c, label: (c.client || 'Unknown').slice(0, 18) }));
  const catMargins = (data.margin_by_category || []).map((c: any) => ({
    category: c.category,
    revenue: Number(c.revenue || 0),
    supply: Number(c.supply || 0),
    erection: Number(c.erection || 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Dashboard</h1>
        <p className="text-sm text-gray-500">Performance, win/loss, margins.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <MetricCard label="Total Projects" value={data.total_projects} sublabel={`${data.won_count} won · ${data.lost_count} lost · ${data.pending_count} pending`} icon={<Briefcase className="h-5 w-5" />} />
        <MetricCard label="Win Rate" value={formatPercent(data.win_rate, 1)} accent="green" icon={<Trophy className="h-5 w-5" />} />
        <MetricCard label="Total Revenue" value={formatLakhsCrores(data.total_revenue)} accent="blue" icon={<IndianRupee className="h-5 w-5" />} />
        <MetricCard label="Total Profit" value={formatLakhsCrores(data.total_profit)} accent={data.total_profit >= 0 ? 'green' : 'red'} icon={<TrendingUp className="h-5 w-5" />} />
        <MetricCard label="Avg Margin" value={formatPercent(data.avg_margin, 1)} accent="amber" icon={<Percent className="h-5 w-5" />} />
        <MetricCard label="Best Project" value={data.best_project?.project_name?.slice(0, 22) || '-'} sublabel={data.best_project ? formatLakhsCrores(data.best_project.profit_loss) : '-'} accent="green" icon={<Award className="h-5 w-5" />} />
        <MetricCard label="Worst Project" value={data.worst_project?.project_name?.slice(0, 22) || '-'} sublabel={data.worst_project ? formatLakhsCrores(data.worst_project.profit_loss) : '-'} accent="red" icon={<AlertTriangle className="h-5 w-5" />} />
        <MetricCard label="Pending Quotes" value={data.pending_count} accent="amber" icon={<Clock className="h-5 w-5" />} />
      </div>

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <ChartCard title="Win vs Loss by Month">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="won" stackId="a" fill={COLORS.won} name="Won" />
              <Bar dataKey="lost" stackId="a" fill={COLORS.lost} name="Lost" />
              <Bar dataKey="pending" stackId="a" fill={COLORS.pending} name="Pending" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Monthly Revenue Trend (Won)">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={revenueTrend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" fontSize={12} />
              <YAxis tickFormatter={(v) => formatLakhsCrores(v)} fontSize={12} />
              <Tooltip formatter={(v: any) => formatLakhsCrores(Number(v))} />
              <Line type="monotone" dataKey="revenue" stroke={COLORS.blue} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Top 10 Profitable Projects">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topProf} layout="vertical" margin={{ left: 24 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => formatLakhsCrores(v)} fontSize={12} />
              <YAxis type="category" dataKey="name" width={110} fontSize={11} />
              <Tooltip formatter={(v: any) => formatLakhsCrores(Number(v))} />
              <Bar dataKey="profit" fill={COLORS.won} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Top 10 Loss-Making Projects">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topLoss} layout="vertical" margin={{ left: 24 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => formatLakhsCrores(v)} fontSize={12} />
              <YAxis type="category" dataKey="name" width={110} fontSize={11} />
              <Tooltip formatter={(v: any) => formatLakhsCrores(Number(v))} />
              <Bar dataKey="profit" fill={COLORS.lost} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Win Rate by Client">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={clientWR}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" fontSize={11} interval={0} angle={-20} textAnchor="end" height={60} />
              <YAxis tickFormatter={(v) => `${v}%`} domain={[0, 100]} fontSize={12} />
              <Tooltip formatter={(v: any) => `${Number(v).toFixed(1)}%`} />
              <Bar dataKey="win_rate" fill={COLORS.blue} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Revenue by Item Category (Won)">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={catMargins}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="category" interval={0} angle={-30} textAnchor="end" height={70} fontSize={11} />
              <YAxis tickFormatter={(v) => formatLakhsCrores(v)} fontSize={12} />
              <Tooltip formatter={(v: any) => formatLakhsCrores(Number(v))} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="supply" stackId="a" fill="#1976d2" name="Supply" />
              <Bar dataKey="erection" stackId="a" fill="#10b981" name="Erection" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}
