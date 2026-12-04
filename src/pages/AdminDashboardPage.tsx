import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Database,
  FileCode2,
  FolderOpen,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/apiClient';
import {
  AnalysisJobRecord,
  AuditLogRecord,
  DatasetRecord,
  ReferenceDatabaseRecord,
  SystemSettingsRecord,
  UserProfileRecord,
} from '../types/edna';

interface AdminDashboardPageProps {
  onNavigate: (to: string) => void;
}

type AdminTab =
  | 'overview'
  | 'users'
  | 'datasets'
  | 'analyses'
  | 'databases'
  | 'settings'
  | 'audit';

export function AdminDashboardPage({ onNavigate }: AdminDashboardPageProps) {
  const { user, profile, loading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [accessDenied, setAccessDenied] = useState(false);

  const [overviewStats, setOverviewStats] = useState<{
    totalUsers: number;
    totalDatasets: number;
    totalAnalyses: number;
    totalTaxa: number;
    storageBytes: number;
  } | null>(null);
  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisJobRecord[]>([]);
  const [databases, setDatabases] = useState<ReferenceDatabaseRecord[]>([]);
  const [settings, setSettings] = useState<SystemSettingsRecord | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [fetching, setFetching] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAllAdminData = async () => {
    setFetching(true);
    setErrorMessage(null);
    try {
      const [ov, us, ds, an, dbRes, setRes, logsRes] = await Promise.all([
        apiRequest<{
          stats: {
            totalUsers: number;
            totalDatasets: number;
            totalAnalyses: number;
            totalTaxa: number;
            storageBytes: number;
          };
        }>('/api/admin/overview'),
        apiRequest<{ users: UserProfileRecord[] }>('/api/admin/users'),
        apiRequest<{ datasets: DatasetRecord[] }>('/api/admin/datasets'),
        apiRequest<{ analyses: AnalysisJobRecord[] }>('/api/admin/analyses'),
        apiRequest<{ databases: ReferenceDatabaseRecord[] }>('/api/admin/databases'),
        apiRequest<{ settings: SystemSettingsRecord }>('/api/admin/settings'),
        apiRequest<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs'),
      ]);

      setOverviewStats(ov.stats);
      setUsers(us.users);
      setDatasets(ds.datasets);
      setAnalyses(an.analyses);
      setDatabases(dbRes.databases);
      setSettings(setRes.settings);
      setAuditLogs(logsRes.logs);
      setAccessDenied(false);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 403) {
        setAccessDenied(true);
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load admin console.');
      }
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setAccessDenied(true);
      setFetching(false);
      return;
    }
    if (profile && profile.role !== 'ADMIN') {
      setAccessDenied(true);
      setFetching(false);
      return;
    }
    void loadAllAdminData();
  }, [loading, user, profile]);

  // Redirect non-admins automatically after brief Access Denied display
  useEffect(() => {
    if (!accessDenied) return;
    const timer = setTimeout(() => {
      onNavigate(user ? '/dashboard' : '/login');
    }, 2600);
    return () => clearTimeout(timer);
  }, [accessDenied, user, onNavigate]);

  if (loading || fetching) {
    return (
      <div className="min-h-screen bg-[#F7FAF8] flex items-center justify-center p-6">
        <div className="text-sm text-slate-600 font-mono">Verifying administrator authorization...</div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-[#F7FAF8] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-rose-200 rounded-xl p-8 text-center space-y-4">
          <AlertOctagon className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">Access Denied (HTTP 403)</h1>
          <p className="text-sm text-slate-600">
            Administrator privileges verified on the server are required to access this panel.
            Redirecting you to your workspace...
          </p>
          <button
            type="button"
            onClick={() => onNavigate(user ? '/dashboard' : '/login')}
            className="px-5 py-2 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] cursor-pointer"
          >
            Return Now
          </button>
        </div>
      </div>
    );
  }

  const handleUpdateUser = async (
    uid: string,
    updates: { role?: 'USER' | 'ADMIN'; status?: 'active' | 'suspended' }
  ) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await apiRequest<{ user: UserProfileRecord }>(`/api/admin/users/${uid}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      setUsers((prev) => prev.map((u) => (u.firebaseUid === uid ? res.user : u)));
      setStatusMessage(`Updated access for ${res.user.email}.`);
      const logsRes = await apiRequest<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs');
      setAuditLogs(logsRes.logs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update user.');
    }
  };

  const handleDeleteUser = async (uid: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiRequest(`/api/admin/users/${uid}`, { method: 'DELETE' });
      setUsers((prev) => prev.filter((u) => u.firebaseUid !== uid));
      setStatusMessage('User account removed.');
      const logsRes = await apiRequest<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs');
      setAuditLogs(logsRes.logs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete user.');
    }
  };

  const handleDeleteDataset = async (id: number) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiRequest(`/api/admin/datasets/${id}`, { method: 'DELETE' });
      setDatasets((prev) => prev.filter((d) => d.id !== id));
      setStatusMessage(`Dataset #${id} removed.`);
      const logsRes = await apiRequest<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs');
      setAuditLogs(logsRes.logs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete dataset.');
    }
  };

  const handleRetryAnalysis = async (id: number) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await apiRequest<{ analysis: AnalysisJobRecord }>(
        `/api/admin/analyses/${id}/retry`,
        { method: 'POST' }
      );
      setAnalyses((prev) => prev.map((a) => (a.id === id ? res.analysis : a)));
      setStatusMessage(`Retried analysis job #${id}.`);
      const logsRes = await apiRequest<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs');
      setAuditLogs(logsRes.logs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to retry analysis.');
    }
  };

  const handleUpdateDatabase = async (id: number, status: string, version: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await apiRequest<{ database: ReferenceDatabaseRecord }>(
        `/api/admin/databases/${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, version }),
        }
      );
      setDatabases((prev) => prev.map((d) => (d.id === id ? res.database : d)));
      setStatusMessage(`Updated ${res.database.name} configuration.`);
      const logsRes = await apiRequest<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs');
      setAuditLogs(logsRes.logs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update reference DB.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setStatusMessage(null);
    setErrorMessage(null);
    const maxFileSizeMb = Math.min(500, Math.max(1, Number(settings.maxFileSizeMb) || 25));
    const rateLimitPerMin = Math.min(1000, Math.max(5, Number(settings.rateLimitPerMin) || 60));
    try {
      const res = await apiRequest<{ settings: SystemSettingsRecord }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          maxFileSizeMb,
          allowedFormats: settings.allowedFormats,
          rateLimitPerMin,
          maintenanceMode: settings.maintenanceMode,
        }),
      });
      setSettings(res.settings);
      setStatusMessage('System configuration saved.');
      const logsRes = await apiRequest<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs');
      setAuditLogs(logsRes.logs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update settings.');
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    return (
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.institution || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#F7FAF8] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-[#115E3B]" />
          <span className="font-display font-bold text-slate-900">
            eDNA Explorer · Administrator Console
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Researcher View
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 bg-white border border-slate-200 rounded-xl">
          {(
            [
              ['overview', 'Overview', Activity],
              ['users', 'User Management', Users],
              ['datasets', 'Dataset Management', FolderOpen],
              ['analyses', 'Analysis Management', FileCode2],
              ['databases', 'Scientific Databases', Database],
              ['settings', 'System Settings', Settings],
              ['audit', 'Audit Logs', Shield],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === id
                  ? 'bg-[#115E3B] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {statusMessage && (
          <div className="p-3 text-sm text-[#115E3B] bg-[#F2F8F4] border border-[#115E3B]/20 rounded-lg">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
            {errorMessage}
          </div>
        )}

        {/* Tab A: Overview */}
        {activeTab === 'overview' && overviewStats && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500">Total Registered Users</div>
                <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {overviewStats.totalUsers}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500">Total Datasets</div>
                <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {overviewStats.totalDatasets}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500">Total Analyses</div>
                <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {overviewStats.totalAnalyses}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500">Identified Taxa Rows</div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#115E3B] tabular-nums">
                  {overviewStats.totalTaxa}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500">Storage Usage</div>
                <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {(overviewStats.storageBytes / 1024).toFixed(1)} KB
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
                Recent System Activity
              </h2>
              {auditLogs.length === 0 ? (
                <p className="text-sm text-slate-500">No administrative events recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {auditLogs.slice(0, 8).map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                        <span className="text-slate-600 ml-2">
                          ({log.targetType} #{log.targetId}) — {log.details}
                        </span>
                      </div>
                      <span className="font-mono text-slate-400 shrink-0">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab B: User Management */}
        {activeTab === 'users' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="relative max-w-sm flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search users by name, email, institution..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4">Researcher</th>
                    <th className="py-3 px-4">Institution / Field</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.firebaseUid}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{u.fullName}</div>
                        <div className="text-slate-500 font-mono">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {u.institution || '—'} · {u.researchField || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            void handleUpdateUser(u.firebaseUid, {
                              role: e.target.value as 'USER' | 'ADMIN',
                            })
                          }
                          className="px-2 py-1 border border-slate-300 rounded bg-white font-mono"
                        >
                          <option value="USER">USER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={u.status}
                          onChange={(e) =>
                            void handleUpdateUser(u.firebaseUid, {
                              status: e.target.value as 'active' | 'suspended',
                            })
                          }
                          className="px-2 py-1 border border-slate-300 rounded bg-white font-mono"
                        >
                          <option value="active">active</option>
                          <option value="suspended">suspended</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteUser(u.firebaseUid)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Delete user account"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab C: Dataset Management */}
        {activeTab === 'datasets' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4">Dataset</th>
                    <th className="py-3 px-4">Owner UID</th>
                    <th className="py-3 px-4">Marker / Format</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {datasets.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {d.isDemo ? '[DEMO] ' : ''}
                          {d.datasetName}
                        </div>
                        <div className="text-slate-500 font-mono">{d.sampleId}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{d.userId}</td>
                      <td className="py-3 px-4 font-mono">
                        {d.dnaMarker} · .{d.fileFormat}
                      </td>
                      <td className="py-3 px-4">{d.uploadStatus}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteDataset(d.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Remove dataset"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab D: Analysis Management */}
        {activeTab === 'analyses' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4">Job ID</th>
                    <th className="py-3 px-4">Method &amp; Database</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Started</th>
                    <th className="py-3 px-4 text-right">Retry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analyses.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-mono font-semibold">
                        #{a.id} {a.isDemo ? '(DEMO)' : ''}
                      </td>
                      <td className="py-3 px-4">
                        <div>{a.analysisMethod}</div>
                        <div className="text-slate-500">{a.referenceDatabase}</div>
                      </td>
                      <td className="py-3 px-4 font-mono">{a.status}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {new Date(a.startedAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleRetryAnalysis(a.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab E: Scientific Database Management */}
        {activeTab === 'databases' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {databases.map((dbItem) => (
              <div key={dbItem.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-semibold text-slate-900">{dbItem.name}</h3>
                  <select
                    value={dbItem.status}
                    onChange={(e) => void handleUpdateDatabase(dbItem.id, e.target.value, dbItem.version)}
                    className="px-2 py-1 text-xs border border-slate-300 rounded bg-white font-mono"
                  >
                    <option value="Available">Available</option>
                    <option value="Degraded">Degraded</option>
                    <option value="Disabled">Disabled</option>
                  </select>
                </div>
                <p className="text-xs text-slate-600">{dbItem.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-500">
                  <span>Markers: {dbItem.supportedMarkers}</span>
                  <label className="inline-flex items-center gap-1.5">
                    <span>Version:</span>
                    <input
                      type="text"
                      defaultValue={dbItem.version}
                      onBlur={(e) => {
                        const next = e.target.value.trim();
                        if (next && next !== dbItem.version) {
                          void handleUpdateDatabase(dbItem.id, dbItem.status, next);
                        }
                      }}
                      className="w-28 px-2 py-0.5 text-xs border border-slate-300 rounded bg-white text-slate-800"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab F: System Settings */}
        {activeTab === 'settings' && !settings && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
            System settings are unavailable right now.
          </div>
        )}
        {activeTab === 'settings' && settings && (
          <form
            onSubmit={handleSaveSettings}
            className="max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900">
              Platform Upload &amp; Security Settings
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Max Upload Size (MB)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={settings.maxFileSizeMb || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maxFileSizeMb: e.target.value === '' ? 0 : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Allowed Formats (comma-separated)
              </label>
              <input
                type="text"
                value={settings.allowedFormats}
                onChange={(e) => setSettings({ ...settings, allowedFormats: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                API Rate Limit (requests/min)
              </label>
              <input
                type="number"
                min={5}
                max={1000}
                value={settings.rateLimitPerMin || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    rateLimitPerMin: e.target.value === '' ? 0 : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.maintenanceMode}
                onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                className="rounded border-slate-300 text-[#115E3B]"
              />
              <span>Enable Maintenance Mode (pauses non-admin uploads)</span>
            </label>
            <div>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] cursor-pointer"
              >
                Save System Settings
              </button>
            </div>
          </form>
        )}

        {/* Tab G: Audit Logs */}
        {activeTab === 'audit' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono">{log.adminEmail || log.adminUid}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {log.targetType} #{log.targetId}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
