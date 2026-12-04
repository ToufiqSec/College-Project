import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { DnaMarker, ReferenceDatabaseName } from '../../types/edna';

interface LocalUserSettings {
  defaultMarker: DnaMarker;
  defaultDatabase: ReferenceDatabaseName;
  emailNotifications: boolean;
  compactTables: boolean;
}

function loadUserSettings(uid: string): LocalUserSettings {
  try {
    const raw = localStorage.getItem(`edna_user_settings_${uid}`);
    if (raw) {
      return JSON.parse(raw) as LocalUserSettings;
    }
  } catch {
    // Ignore storage errors
  }
  return {
    defaultMarker: 'COI',
    defaultDatabase: 'BOLD Systems',
    emailNotifications: true,
    compactTables: false,
  };
}

function saveUserSettings(uid: string, settings: LocalUserSettings) {
  try {
    localStorage.setItem(`edna_user_settings_${uid}`, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

interface ProfileSettingsViewProps {
  onNavigate: (to: string) => void;
}

export function ProfileSettingsView({ onNavigate }: ProfileSettingsViewProps) {
  const {
    user,
    profile,
    updateResearcherProfile,
    changeUserPassword,
    deleteAccount,
  } = useAuth();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [researchField, setResearchField] = useState(profile?.researchField || '');
  const [country, setCountry] = useState(profile?.country || '');

  const [defaultMarker, setDefaultMarker] = useState<DnaMarker>('COI');
  const [defaultDatabase, setDefaultDatabase] = useState<ReferenceDatabaseName>('BOLD Systems');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [compactTables, setCompactTables] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [saving, setSaving] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setInstitution(profile.institution || '');
      setResearchField(profile.researchField || '');
      setCountry(profile.country || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    const s = loadUserSettings(user.uid);
    setDefaultMarker(s.defaultMarker);
    setDefaultDatabase(s.defaultDatabase);
    setEmailNotifications(s.emailNotifications);
    setCompactTables(s.compactTables);
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await updateResearcherProfile({ fullName, institution, researchField, country });
      if (user) {
        saveUserSettings(user.uid, {
          defaultMarker,
          defaultDatabase,
          emailNotifications,
          compactTables,
        });
      }
      setMessage('Profile details and preferences updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    setUpdatingPassword(true);
    try {
      await changeUserPassword(newPassword);
      setNewPassword('');
      setMessage('Password updated successfully via Supabase Authentication.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    setError(null);
    setDeletingAccount(true);
    try {
      await deleteAccount();
      onNavigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete account.');
      setDeletingAccount(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {message && (
        <div className="flex items-center gap-2 p-3.5 text-sm text-[#115E3B] bg-[#F2F8F4] border border-[#115E3B]/20 rounded-xl">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-3.5 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Profile Details & Preferences */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Researcher Profile</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Account created:{' '}
              <span className="font-mono">
                {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'Active'}
              </span>{' '}
              · Email: {profile?.email}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Institution</label>
            <input
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Research Field</label>
            <input
              type="text"
              value={researchField}
              onChange={(e) => setResearchField(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Country</label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Analysis Preferences (Saved in Browser)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Default Marker</label>
              <select
                value={defaultMarker}
                onChange={(e) => setDefaultMarker(e.target.value as DnaMarker)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="16S">16S</option>
                <option value="18S">18S</option>
                <option value="COI">COI</option>
                <option value="ITS">ITS</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Reference Database
              </label>
              <select
                value={defaultDatabase}
                onChange={(e) => setDefaultDatabase(e.target.value as ReferenceDatabaseName)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="NCBI GenBank">NCBI GenBank</option>
                <option value="NCBI BLAST">NCBI BLAST</option>
                <option value="BOLD Systems">BOLD Systems</option>
                <option value="SILVA">SILVA</option>
                <option value="UNITE">UNITE</option>
              </select>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] disabled:opacity-60 cursor-pointer"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Save Profile &amp; Settings</span>
        </button>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <h3 className="font-display text-base font-semibold text-slate-900">
          Security &amp; Password Management
        </h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min. 6 characters)"
            className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={updatingPassword}
            className="px-4 py-2 text-sm font-medium text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            {updatingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Account Deletion */}
      <div className="bg-white border border-rose-200 rounded-xl p-6 space-y-3">
        <h3 className="font-display text-base font-semibold text-rose-900">Delete Account</h3>
        <p className="text-xs text-slate-600">
          Permanently removes your researcher profile, uploaded DNA datasets, taxonomy results, and
          generated reports from our databases and Supabase Authentication.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Request Account Deletion</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={deletingAccount}
              onClick={handleDeleteAccount}
              className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800 disabled:opacity-60 cursor-pointer"
            >
              {deletingAccount ? 'Deleting...' : 'Confirm Permanent Deletion'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
