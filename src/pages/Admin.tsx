import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Users, 
  FileText, 
  Database, 
  Trash2, 
  Search,
  Loader2,
  LayoutDashboard,
  Terminal,
  RefreshCw,
  Download,
  UserPlus,
  MailPlus,
  Activity,
  CreditCard,
  Send
} from 'lucide-react';
import { showSuccess, showError } from '@/utils/toast';

interface User {
  id: string;
  email: string;
  created_at: string;
  is_admin: number;
  updated_at?: string;
  last_seen_at?: string | null;
  last_login_at?: string | null;
  plan_id?: string;
  subscription_status?: string;
  billing_cycle?: string;
  scripts_count?: number;
  active_sessions?: number;
  signup_source?: string;
}

interface Script {
  id: string;
  title: string;
  author: string;
  user_id: string;
  owner_email: string;
  genre: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface Stats {
  users: { count: number };
  scripts: { count: number };
  collaborations: { count: number };
  waitlist?: { count: number };
  waitlistInvited?: { count: number };
  waitlistPending?: { count: number };
  waitlistConverted?: { count: number };
  active7d?: { count: number };
  paid?: { count: number };
  newUsers7d?: { count: number };
  newUsers30d?: { count: number };
  newScripts7d?: { count: number };
  signupTrend?: { day: string; count: number }[];
  topOwners?: { id: string; email: string; scripts: number }[];
  plans?: { plan: string; count: number }[];
  recentActivity?: { id: number; type: string; detail?: string; created_at: string; email?: string }[];
}

interface WaitlistEntry {
  id: number;
  email: string;
  name?: string;
  source?: string;
  created_at: string;
  invited?: number;
  converted_user_id?: string | null;
  registered_user_id?: string | null;
  registered_at?: string | null;
  last_seen_at?: string | null;
}

export default function Admin() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const token = api.getToken();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  
  // Data states
  const [users, setUsers] = useState<User[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [query, setQuery] = useState('SELECT * FROM users LIMIT 10');
  const [queryResults, setQueryResults] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [newWaitlistEmail, setNewWaitlistEmail] = useState('');
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  // Always render as a standalone page; api.fetch attaches the auth token.
  void isAuthenticated;

  // Check if admin
  useEffect(() => {
    if (authLoading) return;
    if (!user && !token) {
      navigate('/login?redirect=%2Fadmin');
      return;
    }
    if (user && user.is_admin !== 1 && user.is_admin !== true) {
      navigate('/dashboard');
      return;
    }
    fetchData();
  }, [token, isAuthenticated, authLoading, user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, scriptsRes, statsRes, waitlistRes] = await Promise.all([
        api.fetch('/api/admin/users'),
        api.fetch('/api/admin/scripts'),
        api.fetch('/api/admin/stats'),
        api.fetch('/api/admin/waitlist'),
      ]);
      if (usersRes.status === 401) {
        navigate('/login?redirect=%2Fadmin');
        return;
      }
      if (usersRes.status === 403) {
        showError('Admin access required for this account');
        navigate('/dashboard');
        return;
      }
      if (!usersRes.ok || !scriptsRes.ok || !statsRes.ok) throw new Error('Failed to load admin data');
      setUsers(await usersRes.json());
      setScripts(await scriptsRes.json());
      setStats(await statsRes.json());
      if (waitlistRes.ok) setWaitlist(await waitlistRes.json());
      setLastUpdated(Date.now());
    } catch (err) {
      showError('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  const executeQuery = async () => {
    try {
      const res = await api.fetch('/api/admin/query', { method: 'POST', body: JSON.stringify({ sql: query, params: [] }) });
      const data = await res.json();
      if (data.results) {
        setQueryResults(data.results);
        showSuccess('Query executed');
      } else {
        showError(data.error || 'Query failed');
      }
    } catch (err) {
      showError('Query execution failed');
    }
  };

  const deleteUser = async (id: string) => {
    if (!confirm('Delete this user and all their data?')) return;
    try {
      const response = await api.fetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete user');
      showSuccess('User deleted');
      fetchData();
    } catch {
      showError('Failed to delete user');
    }
  };

  const deleteScript = async (id: string) => {
    if (!confirm('Delete this script?')) return;
    try {
      const response = await api.fetch(`/api/admin/scripts/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete script');
      showSuccess('Script deleted');
      fetchData();
    } catch {
      showError('Failed to delete script');
    }
  };

  const filteredUsers = users.filter(u => 
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredScripts = scripts.filter(s => 
    (s.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.owner_email || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredWaitlist = waitlist.filter(w =>
    (w.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (w.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (w.source || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const addWaitlist = async () => {
    const email = newWaitlistEmail.trim().toLowerCase();
    if (!email) return;
    try {
      const res = await api.fetch('/api/admin/waitlist', { method: 'POST', body: JSON.stringify({ email }) });
      if (!res.ok) throw new Error('Failed');
      setNewWaitlistEmail('');
      showSuccess('Added to waitlist');
      fetchData();
    } catch {
      showError('Failed to add waitlist email');
    }
  };

  const markInvited = async (id: number) => {
    try {
      const res = await api.fetch(`/api/admin/waitlist/${id}/invited`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed');
      showSuccess('Marked as invited');
      fetchData();
    } catch {
      showError('Failed to update waitlist');
    }
  };

  const toggleAdminStatus = async (u: User) => {
    try {
      const res = await api.fetch(`/api/admin/users/${encodeURIComponent(u.id)}/admin`, {
        method: 'POST',
        body: JSON.stringify({ is_admin: !u.is_admin }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.error || 'Failed');
      }
      showSuccess(u.is_admin ? 'Admin removed' : 'Admin granted');
      fetchData();
    } catch (err: any) {
      showError(err?.message || 'Failed to update admin status');
    }
  };

  const reinvite = async (w: WaitlistEntry) => {
    if (!confirm(`Send the ScriptFlow invite email to ${w.email}?`)) return;
    try {
      const res = await api.fetch(`/api/admin/waitlist/${w.id}/reinvite`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Failed to send invite');
      showSuccess(`Invite sent to ${w.email}`);
      fetchData();
    } catch (err: any) {
      showError(err?.message || 'Failed to send invite');
    }
  };

  const exportCsv = (rows: any[], filename: string) => {
    if (!rows.length) return showError('Nothing to export');
    const headers = Object.keys(rows[0]);
    const esc = (v: any) => {
      const str = v == null ? '' : String(v);
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fmtDate = (v?: string | null) => v ? new Date(v).toLocaleString() : '-';
  const fmtShort = (v?: string | null) => v ? new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '-';
  const pct = (n: number, d: number) => d > 0 ? Math.round((n / d) * 100) : 0;

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="animate-spin" size={32} />
      </div>
    );
  }

  const maxTrend = Math.max(1, ...(stats?.signupTrend?.map((d) => d.count) || [1]));
  const totalWaitlist = stats?.waitlist?.count || 0;
  const invitedCount = stats?.waitlistInvited?.count || 0;
  const convertedCount = stats?.waitlistConverted?.count || 0;

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">Admin Panel</h1>
            <p className="text-muted-foreground">ScriptFlow CRM — users, scripts, waitlist and analytics</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Updated {lastUpdated ? new Date(lastUpdated).toLocaleTimeString() : '-'}</span>
            <Button onClick={fetchData} variant="outline"><RefreshCw className="w-4 h-4 mr-2" />Refresh</Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap h-auto">
            <TabsTrigger value="overview"><LayoutDashboard className="w-4 h-4 mr-2" />Overview</TabsTrigger>
            <TabsTrigger value="users"><Users className="w-4 h-4 mr-2" />Users ({users.length})</TabsTrigger>
            <TabsTrigger value="scripts"><FileText className="w-4 h-4 mr-2" />Scripts ({scripts.length})</TabsTrigger>
            <TabsTrigger value="waitlist"><Users className="w-4 h-4 mr-2" />Waitlist ({waitlist.length})</TabsTrigger>
            <TabsTrigger value="database"><Database className="w-4 h-4 mr-2" />Database</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard label="Total Users" value={stats?.users.count || 0} sub={`+${stats?.newUsers7d?.count || 0} this week`} icon={<Users className="w-4 h-4" />} accent="text-blue-600" />
              <StatCard label="Active (7d)" value={stats?.active7d?.count || 0} sub={`${pct(stats?.active7d?.count || 0, stats?.users.count || 0)}% of total`} icon={<Activity className="w-4 h-4" />} accent="text-emerald-600" />
              <StatCard label="Paid" value={stats?.paid?.count || 0} sub={`${pct(stats?.paid?.count || 0, stats?.users.count || 0)}% conversion`} icon={<CreditCard className="w-4 h-4" />} accent="text-violet-600" />
              <StatCard label="Scripts" value={stats?.scripts.count || 0} sub={`+${stats?.newScripts7d?.count || 0} this week`} icon={<FileText className="w-4 h-4" />} accent="text-amber-600" />
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
              <Card className="lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Signups — last 14 days</CardTitle>
                  <CardDescription>{stats?.newUsers30d?.count || 0} new users in the last 30 days</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end gap-1 h-40">
                    {(stats?.signupTrend || []).map((d) => (
                      <div key={d.day} className="flex-1 flex flex-col items-center justify-end group">
                        <div className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100">{d.count}</div>
                        <div
                          className="w-full rounded-t bg-primary/70 group-hover:bg-primary transition-all"
                          style={{ height: `${Math.max(2, (d.count / maxTrend) * 100)}%` }}
                          title={`${d.day}: ${d.count}`}
                        />
                        <div className="text-[9px] text-muted-foreground mt-1 whitespace-nowrap">{fmtShort(d.day)}</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Waitlist funnel</CardTitle>
                  <CardDescription>{pct(convertedCount, totalWaitlist)}% converted</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <FunnelRow label="Signed up" value={totalWaitlist} total={totalWaitlist} />
                  <FunnelRow label="Invited" value={invitedCount} total={totalWaitlist} />
                  <FunnelRow label="Registered" value={convertedCount} total={totalWaitlist} tone="bg-emerald-500" />
                </CardContent>
              </Card>
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Top users by scripts</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {(stats?.topOwners || []).length === 0 && <p className="text-sm text-muted-foreground">No data yet.</p>}
                  {(stats?.topOwners || []).map((o: any, i: number) => (
                    <div key={o.id} className="flex items-center justify-between text-sm">
                      <span className="truncate"><span className="text-muted-foreground mr-2">{i + 1}.</span>{o.email}</span>
                      <span className="font-semibold">{o.scripts}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Recent activity</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {(stats?.recentActivity || []).length === 0 && <p className="text-sm text-muted-foreground">No activity yet.</p>}
                  {(stats?.recentActivity || []).slice(0, 6).map((a: any) => (
                    <div key={a.id} className="flex items-center justify-between text-sm gap-2">
                      <span className="truncate"><span className="font-medium">{a.email?.split('@')[0] || 'system'}</span> <span className="text-muted-foreground">{a.type}</span></span>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">{fmtShort(a.created_at)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base">Quick actions</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button onClick={() => setActiveTab('users')} variant="outline" className="justify-start"><Users className="w-4 h-4 mr-2" />Manage users</Button>
                <Button onClick={() => setActiveTab('waitlist')} variant="outline" className="justify-start"><MailPlus className="w-4 h-4 mr-2" />Waitlist</Button>
                <Button onClick={() => setActiveTab('database')} variant="outline" className="justify-start"><Terminal className="w-4 h-4 mr-2" />Run SQL</Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users" className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search users..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
              </div>
              <Button variant="outline" onClick={() => exportCsv(filteredUsers, 'scriptflow-users.csv')}><Download className="w-4 h-4 mr-2" />CSV</Button>
            </div>

            <div className="border rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-3 font-medium">Email</th>
                    <th className="text-left p-3 font-medium">Plan</th>
                    <th className="text-left p-3 font-medium">Scripts</th>
                    <th className="text-left p-3 font-medium">Last Seen</th>
                    <th className="text-left p-3 font-medium">Joined</th>
                    <th className="text-left p-3 font-medium">Admin</th>
                    <th className="text-right p-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-muted/40">
                      <td className="p-3">
                        <div>{u.email}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">{u.id}</div>
                      </td>
                      <td className="p-3">
                        <span className={`inline-flex rounded px-2 py-0.5 text-xs ${u.plan_id && u.plan_id !== 'free' ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>{u.plan_id || 'free'}</span>
                      </td>
                      <td className="p-3">{u.scripts_count ?? 0}</td>
                      <td className="p-3 text-xs">{fmtDate(u.last_seen_at)}</td>
                      <td className="p-3 text-xs">{fmtDate(u.created_at)}</td>
                      <td className="p-3">
                        <button
                          onClick={() => toggleAdminStatus(u)}
                          className={`text-xs rounded px-2 py-1 ${u.is_admin ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                        >
                          {u.is_admin ? 'Admin' : 'Make admin'}
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => deleteUser(u.id)} className="text-destructive" disabled={u.id === user?.id} title={u.id === user?.id ? 'Cannot delete yourself' : 'Delete'}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="scripts" className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search scripts..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
              </div>
              <Button variant="outline" onClick={() => exportCsv(filteredScripts, 'scriptflow-scripts.csv')}><Download className="w-4 h-4 mr-2" />CSV</Button>
            </div>

            <div className="border rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-3 font-medium">Title</th>
                    <th className="text-left p-3 font-medium">Owner</th>
                    <th className="text-left p-3 font-medium">Genre</th>
                    <th className="text-left p-3 font-medium">Status</th>
                    <th className="text-left p-3 font-medium">Updated</th>
                    <th className="text-right p-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredScripts.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/40">
                      <td className="p-3">{s.title || 'Untitled'}</td>
                      <td className="p-3 text-xs">{s.owner_email || s.user_id}</td>
                      <td className="p-3">{s.genre || '-'}</td>
                      <td className="p-3"><span className="text-xs rounded px-2 py-0.5 bg-muted">{s.status || 'Draft'}</span></td>
                      <td className="p-3 text-xs">{fmtDate(s.updated_at)}</td>
                      <td className="p-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => deleteScript(s.id)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="waitlist" className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Input className="flex-1 min-w-[220px]" placeholder="Add waitlist email..." value={newWaitlistEmail} onChange={(e) => setNewWaitlistEmail(e.target.value)} />
              <Button onClick={addWaitlist}><UserPlus className="w-4 h-4 mr-2" />Add</Button>
              <Button variant="outline" onClick={() => exportCsv(filteredWaitlist, 'scriptflow-waitlist.csv')}><Download className="w-4 h-4 mr-2" />CSV</Button>
            </div>
            <div className="border rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-3 font-medium">Email</th>
                    <th className="text-left p-3 font-medium">Source</th>
                    <th className="text-left p-3 font-medium">Signed Up</th>
                    <th className="text-left p-3 font-medium">Invite</th>
                    <th className="text-left p-3 font-medium">Account</th>
                    <th className="text-left p-3 font-medium">Last Seen</th>
                    <th className="text-right p-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredWaitlist.map((w) => (
                    <tr key={w.id} className="hover:bg-muted/40">
                      <td className="p-3">{w.email}</td>
                      <td className="p-3 text-xs">{w.source || '-'}</td>
                      <td className="p-3 text-xs">{fmtDate(w.created_at)}</td>
                      <td className="p-3">{w.invited ? <span className="text-emerald-600 text-xs">Invited</span> : <span className="text-amber-600 text-xs">Pending</span>}</td>
                      <td className="p-3 text-xs">{w.registered_user_id ? <span className="text-emerald-600">Registered</span> : <span className="text-muted-foreground">Not registered</span>}</td>
                      <td className="p-3 text-xs">{fmtDate(w.last_seen_at || w.registered_at)}</td>
                      <td className="p-3 text-right">
                        <div className="flex gap-1 justify-end">
                          <Button size="sm" variant="outline" onClick={() => reinvite(w)}>
                            <Send className="w-3.5 h-3.5 mr-1" />{w.invited ? 'Reinvite' : 'Invite'}
                          </Button>
                          {!w.invited && <Button size="sm" variant="ghost" onClick={() => markInvited(w.id)}>Mark invited</Button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="database" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">SQL Query</CardTitle>
                <CardDescription>Run SELECT queries on the database (admin only)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea value={query} onChange={(e) => setQuery(e.target.value)} placeholder="SELECT * FROM users" className="font-mono min-h-[100px]" />
                <Button onClick={executeQuery} className="w-full"><Terminal className="w-4 h-4 mr-2" />Execute Query</Button>
                {queryResults.length > 0 && (
                  <div className="border rounded-lg overflow-x-auto mt-2">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>{Object.keys(queryResults[0]).map((key) => (<th key={key} className="text-left p-2 font-medium">{key}</th>))}</tr>
                      </thead>
                      <tbody className="divide-y">
                        {queryResults.map((row, i) => (
                          <tr key={i}>
                            {Object.values(row).map((val: any, j) => (
                              <td key={j} className="p-2 font-mono text-xs truncate max-w-[200px]">{typeof val === 'string' ? val.slice(0, 100) : JSON.stringify(val).slice(0, 100)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Database Tables</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p><strong>users</strong> — accounts and authentication</p>
                <p><strong>scripts</strong> — screenplays and content</p>
                <p><strong>script_collaborators</strong> — sharing permissions</p>
                <p><strong>subscriptions</strong> — plans and billing state</p>
                <p><strong>waitlist</strong> — signups and invitations</p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon, accent }: { label: string; value: number | string; sub?: string; icon: React.ReactNode; accent?: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">{label}</span>
          <span className={accent}>{icon}</span>
        </div>
        <div className="text-3xl font-bold mt-2">{value}</div>
        {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function FunnelRow({ label, value, total, tone }: { label: string; value: number; total: number; tone?: string }) {
  const width = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm mb-1"><span>{label}</span><span className="font-semibold">{value}</span></div>
      <div className="h-2 rounded bg-muted overflow-hidden"><div className={`h-full ${tone || 'bg-primary'}`} style={{ width: `${width}%` }} /></div>
    </div>
  );
}
