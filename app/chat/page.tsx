'use client';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Send, Square, Sparkles, User } from 'lucide-react';
import { formatINR, formatLakhsCrores, formatPercent } from '@/lib/format';
import StatusBadge from '@/components/StatusBadge';

type ChatData = {
  stats?: any;
  rate_matches?: any[];
  category_margins?: any[];
  top_profitable?: any[];
  top_loss?: any[];
  by_client?: any[];
};

type Msg = {
  role: 'user' | 'assistant';
  content: string;
  data?: ChatData;
  context?: any;
};

const SUGGESTED = [
  'Which projects had the highest loss?',
  'Which items have the lowest margin?',
  'Why are we losing orders?',
  'Which client is most profitable?',
  'What should I quote for 185 sqmm cable per metre?',
  'What is my average rate for LED highbay fixtures?',
];

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold text-gray-900">{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

function Markdown({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-2 text-sm text-gray-800 leading-relaxed">
      {lines.map((line, i) => {
        if (line.trim() === '') return <div key={i} className="h-1" />;
        if (/^[-*]\s/.test(line)) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="text-brand-600">•</span>
              <span className="flex-1">{renderInline(line.replace(/^[-*]\s/, ''))}</span>
            </div>
          );
        }
        if (/^\d+\.\s/.test(line)) {
          const m = line.match(/^(\d+)\.\s(.*)$/);
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="text-brand-600 font-medium min-w-[1.25rem]">{m?.[1]}.</span>
              <span className="flex-1">{renderInline(m?.[2] || '')}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

function StatsGrid({ stats }: { stats: any }) {
  if (!stats) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <div className="rounded-lg bg-gray-50 p-2">
        <div className="text-[10px] uppercase tracking-wide text-gray-500">Win rate</div>
        <div className="text-sm font-bold text-emerald-700">{formatPercent(stats.win_rate_pct, 1)}</div>
      </div>
      <div className="rounded-lg bg-gray-50 p-2">
        <div className="text-[10px] uppercase tracking-wide text-gray-500">Revenue</div>
        <div className="text-sm font-bold text-brand-700">{formatLakhsCrores(stats.total_revenue)}</div>
      </div>
      <div className="rounded-lg bg-gray-50 p-2">
        <div className="text-[10px] uppercase tracking-wide text-gray-500">Profit</div>
        <div className="text-sm font-bold text-emerald-700">{formatLakhsCrores(stats.total_profit)}</div>
      </div>
      <div className="rounded-lg bg-gray-50 p-2">
        <div className="text-[10px] uppercase tracking-wide text-gray-500">Avg margin</div>
        <div className="text-sm font-bold text-amber-700">{formatPercent(stats.avg_margin_pct, 1)}</div>
      </div>
    </div>
  );
}

function RateMatchTable({ rows }: { rows: any[] }) {
  return (
    <div className="-mx-3 overflow-x-auto sm:mx-0">
      <table className="data min-w-[640px]">
        <thead>
          <tr>
            <th>Item</th>
            <th>Unit</th>
            <th className="text-right">Avg Supply ₹</th>
            <th className="text-right">Avg Erection ₹</th>
            <th className="text-right">Used</th>
            <th className="text-right">Similarity</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m, i) => (
            <tr key={i}>
              <td className="max-w-xs">{m.item_description}</td>
              <td>{m.unit || '-'}</td>
              <td className="text-right">{formatINR(Number(m.avg_supply_rate || 0), { decimals: 2 })}</td>
              <td className="text-right">{formatINR(Number(m.avg_erection_rate || 0), { decimals: 2 })}</td>
              <td className="text-right">{m.usage_count}</td>
              <td className="text-right">{(Number(m.similarity_score || 0) * 100).toFixed(0)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProjectTable({ rows }: { rows: any[] }) {
  return (
    <div className="-mx-3 overflow-x-auto sm:mx-0">
      <table className="data min-w-[640px]">
        <thead>
          <tr>
            <th>Project</th>
            <th>Client</th>
            <th>Status</th>
            <th className="text-right">Quoted</th>
            <th className="text-right">P/L</th>
            <th className="text-right">Margin</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr key={i}>
              <td className="font-medium">{p.project_name}</td>
              <td>{p.client_name || '-'}</td>
              <td><StatusBadge status={p.status} /></td>
              <td className="text-right">{formatINR(Number(p.total_quoted_amount || 0))}</td>
              <td className={`text-right ${Number(p.profit_loss) < 0 ? 'text-red-700 font-semibold' : 'text-emerald-700 font-semibold'}`}>{formatINR(Number(p.profit_loss || 0))}</td>
              <td className="text-right">{formatPercent(Number(p.margin_percent || 0))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClientTable({ rows }: { rows: any[] }) {
  return (
    <div className="-mx-3 overflow-x-auto sm:mx-0">
      <table className="data min-w-[480px]">
        <thead>
          <tr>
            <th>Client</th>
            <th className="text-right">Projects</th>
            <th className="text-right">Revenue</th>
            <th className="text-right">Profit</th>
            <th className="text-right">Margin</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c, i) => (
            <tr key={i}>
              <td className="font-medium">{c.client}</td>
              <td className="text-right">{c.count}</td>
              <td className="text-right">{formatINR(c.revenue)}</td>
              <td className="text-right text-emerald-700 font-semibold">{formatINR(c.profit)}</td>
              <td className="text-right">{formatPercent(c.margin_pct, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryTable({ rows }: { rows: any[] }) {
  return (
    <div className="-mx-3 overflow-x-auto sm:mx-0">
      <table className="data min-w-[480px]">
        <thead>
          <tr>
            <th>Category</th>
            <th className="text-right">Revenue</th>
            <th className="text-right">Supply</th>
            <th className="text-right">Erection</th>
            <th className="text-right">Items</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c, i) => (
            <tr key={i}>
              <td className="font-medium">{c.category}</td>
              <td className="text-right">{formatINR(c.total)}</td>
              <td className="text-right">{formatINR(c.supply)}</td>
              <td className="text-right">{formatINR(c.erection)}</td>
              <td className="text-right">{c.items}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DataPanel({ data }: { data?: ChatData }) {
  if (!data) return null;
  return (
    <div className="mt-4 space-y-4 border-t border-gray-100 pt-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Data</div>
      {data.stats && <StatsGrid stats={data.stats} />}
      {data.rate_matches && data.rate_matches.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-gray-600">Closest rate-database matches</div>
          <RateMatchTable rows={data.rate_matches} />
        </div>
      )}
      {data.top_loss && data.top_loss.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-gray-600">Loss-making / low-margin projects</div>
          <ProjectTable rows={data.top_loss} />
        </div>
      )}
      {data.top_profitable && data.top_profitable.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-gray-600">Most profitable projects</div>
          <ProjectTable rows={data.top_profitable} />
        </div>
      )}
      {data.by_client && data.by_client.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-gray-600">Profit by client</div>
          <ClientTable rows={data.by_client} />
        </div>
      )}
      {data.category_margins && data.category_margins.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-gray-600">Revenue by item category</div>
          <CategoryTable rows={data.category_margins} />
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRaw, setShowRaw] = useState<Record<number, boolean>>({});
  const abortRef = useRef<AbortController | null>(null);

  async function send(text?: string) {
    const userText = (text ?? input).trim();
    if (!userText || busy) return;
    setInput('');
    const newMessages: Msg[] = [...messages, { role: 'user', content: userText }, { role: 'assistant', content: '' }];
    setMessages(newMessages);
    setBusy(true);
    const lastIdx = newMessages.length - 1;

    abortRef.current = new AbortController();
    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages.slice(0, -1).map((m) => ({ role: m.role, content: m.content })) }),
        signal: abortRef.current.signal,
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Chat failed');
      setMessages((prev) => {
        const next = [...prev];
        next[lastIdx] = { ...next[lastIdx], content: json.content || '', data: json.data, context: json.context };
        return next;
      });
    } catch (e: any) {
      if (e?.name !== 'AbortError') toast.error(e.message || 'Chat error');
    } finally {
      setBusy(false);
    }
  }

  function stop() {
    abortRef.current?.abort();
    setBusy(false);
  }

  return (
    <div className="grid gap-4 md:grid-cols-[1fr_280px]">
      <div className="space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Ask your data</h1>
          <p className="text-sm text-gray-500">Ask anything about your projects, items, and rate database.</p>
        </div>

        {messages.length === 0 && (
          <div className="card p-4">
            <div className="text-sm font-semibold text-gray-700">Try one of these</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {SUGGESTED.map((s) => (
                <button key={s} className="rounded-full border border-gray-300 bg-white px-3 py-1 text-sm hover:bg-gray-50" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`card p-4 ${m.role === 'user' ? 'bg-brand-50 border-brand-100' : ''}`}>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
                {m.role === 'user' ? <User className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5 text-brand-600" />}
                {m.role === 'user' ? 'You' : 'Assistant'}
              </div>
              <div className="mt-2">
                {m.content ? (
                  <Markdown text={m.content} />
                ) : busy && i === messages.length - 1 ? (
                  <div className="flex gap-1 pt-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: '120ms' }} />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: '240ms' }} />
                  </div>
                ) : null}
              </div>
              {m.role === 'assistant' && m.data && <DataPanel data={m.data} />}
              {m.role === 'assistant' && m.context && (
                <div className="mt-3">
                  <button
                    className="text-xs text-brand-700 underline"
                    onClick={() => setShowRaw((p) => ({ ...p, [i]: !p[i] }))}
                  >
                    {showRaw[i] ? 'Hide' : 'Show'} raw JSON
                  </button>
                  {showRaw[i] && (
                    <pre className="mt-2 max-h-96 overflow-auto rounded bg-gray-900 p-3 text-[11px] text-gray-100">
                      {JSON.stringify(m.context, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="sticky bottom-2">
          <div className="card flex gap-2 p-2">
            <input
              className="input"
              placeholder="Ask anything about your quotations…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              disabled={busy}
            />
            {busy ? (
              <button className="btn-secondary inline-flex items-center gap-1.5" onClick={stop} aria-label="Stop">
                <Square className="h-4 w-4" /> <span className="hidden sm:inline">Stop</span>
              </button>
            ) : (
              <button className="btn-primary inline-flex items-center gap-1.5" onClick={() => send()} disabled={!input.trim()} aria-label="Send">
                <Send className="h-4 w-4" /> <span className="hidden sm:inline">Send</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <aside className="space-y-3">
        <div className="card p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-600">Tips</div>
          <ul className="mt-2 list-disc pl-4 text-xs text-gray-700 space-y-1">
            <li>Ask about specific items, e.g. "average rate for 50mm GI conduit".</li>
            <li>Ask about clients, months, win rates, or competitor pricing.</li>
            <li>Each response shows the supporting data tables inline.</li>
          </ul>
        </div>
        <div className="card p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-600">Suggested</div>
          <ul className="mt-2 space-y-2">
            {SUGGESTED.map((s) => (
              <li key={s}>
                <button className="text-left text-sm text-brand-700 hover:underline" onClick={() => send(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
