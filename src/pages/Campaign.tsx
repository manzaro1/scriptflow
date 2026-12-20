import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

interface CampaignStats {
  waitlist: { total: number; today: number; week: number };
  users: number;
  scripts: number;
  lastUpdated: string;
}

interface LeadData {
  email: string;
  name: string;
  source: string;
  utm_source: string;
  utm_campaign: string;
  created_at: string;
}

export default function Campaign() {
  const [stats, setStats] = useState<CampaignStats | null>(null);
  const [leads, setLeads] = useState<LeadData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/campaign/stats').then(r => r.json()),
      fetch('/api/campaign/leads').then(r => r.json())
    ]).then(([s, l]) => {
      setStats(s);
      setLeads(l);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center min-h-screen">Loading...</div>;

  const sourceData = leads.reduce((acc: Record<string, number>, l) => {
    const source = l.utm_source || l.source || 'direct';
    acc[source] = (acc[source] || 0) + 1;
    return acc;
  }, {});

  const chartData = Object.entries(sourceData).map(([name, value]) => ({ name, value }));

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">ScriptFlow Campaign Tracker</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-sm text-gray-500">Waitlist Total</div>
            <div className="text-3xl font-bold">{stats?.waitlist.total || 0}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-sm text-gray-500">Today</div>
            <div className="text-3xl font-bold">{stats?.waitlist.today || 0}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-sm text-gray-500">This Week</div>
            <div className="text-3xl font-bold">{stats?.waitlist.week || 0}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-sm text-gray-500">Registered Users</div>
            <div className="text-3xl font-bold">{stats?.users || 0}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Source Distribution</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={chartData} cx="50%" cy="50%" labelLine={false} outerRadius={80} fill="#8884d8" dataKey="value">
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Recent Signups</h2>
            <div className="max-h-80 overflow-y-auto">
              {leads.slice(0, 20).map((lead, i) => (
                <div key={i} className="flex justify-between items-center py-2 border-b">
                  <div className="text-sm">
                    <div className="font-medium">{lead.name || lead.email.split('@')[0]}</div>
                    <div className="text-gray-500 text-xs">{lead.utm_source || lead.source || 'direct'}</div>
                  </div>
                  <div className="text-xs text-gray-400">{new Date(lead.created_at).toLocaleDateString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 text-sm text-gray-500">
          Last updated: {new Date(stats?.lastUpdated || Date.now()).toLocaleString()}
        </div>
      </div>
    </div>
  );
}
