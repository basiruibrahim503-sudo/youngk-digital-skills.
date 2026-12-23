import React, { useState } from 'react';
import { Lock, Moon, Plus, Sun, Upload, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { formatCurrency, resizeImageToDataURL, ROLE_LABELS } from '../../utils/storage';
import {
  BrandLogo,
  btnPrimaryCls,
  btnSecondaryCls,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  statusTextTone,
} from '../ui/Common';

export const SettingsPage: React.FC = () => {
  const {
    db,
    currentUser,
    can,
    theme,
    setTheme,
    updateSettings,
    updateCourse,
    addUser,
    updateUser,
    changePassword,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<'institution' | 'sessions' | 'fees' | 'users' | 'security'>(
    can('manage_settings') ? 'institution' : 'security',
  );

  // Institution form
  const [inst, setInst] = useState({ ...db.settings });
  const [newSession, setNewSession] = useState('');

  // User creation modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: UserRole.REGISTRATION_OFFICER,
  });
  const [userError, setUserError] = useState('');

  // Password change
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSaveInst = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(inst);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataURL(file, 220);
      setInst((prev) => ({ ...prev, logoUrl: dataUrl }));
      updateSettings({ logoUrl: dataUrl });
    } catch {
      pushToast('error', 'Failed to upload logo image');
    }
  };

  const handleAddSession = () => {
    const trimmed = newSession.trim();
    if (!trimmed || db.settings.academicSessions.includes(trimmed)) return;
    const next = [...db.settings.academicSessions, trimmed];
    updateSettings({ academicSessions: next, currentSession: trimmed });
    setInst((prev) => ({ ...prev, academicSessions: next, currentSession: trimmed }));
    setNewSession('');
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    if (userForm.password.length < 6) {
      setUserError('Password must be at least 6 characters.');
      return;
    }
    const res = addUser(userForm);
    if (!res.ok) {
      setUserError(res.error ?? 'Could not create user');
      return;
    }
    setUserForm({ fullName: '', email: '', password: '', role: UserRole.REGISTRATION_OFFICER });
    setUserModalOpen(false);
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (!currentUser) return;
    if (pw.next !== pw.confirm) {
      setPwMsg({ type: 'err', text: 'New password and confirmation do not match.' });
      return;
    }
    const res = changePassword(currentUser.id, pw.current, pw.next);
    if (!res.ok) {
      setPwMsg({ type: 'err', text: res.error ?? 'Failed to update password' });
      return;
    }
    setPwMsg({ type: 'ok', text: 'Password changed successfully.' });
    setPw({ current: '', next: '', confirm: '' });
  };

  return (
    <div>
      <PageHeader
        title="System Settings"
        description="Configure institution identity, sessions, course fees, user role accounts, password security, and theme."
      />

      <div className="flex flex-wrap gap-1.5 mb-5">
        {can('manage_settings') && (
          <>
            <button type="button" onClick={() => setTab('institution')} className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${tab === 'institution' ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white' : 'bg-white dark:bg-[#0D1A30] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
              Institution Profile
            </button>
            <button type="button" onClick={() => setTab('sessions')} className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${tab === 'sessions' ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white' : 'bg-white dark:bg-[#0D1A30] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
              Academic Sessions
            </button>
            <button type="button" onClick={() => setTab('fees')} className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${tab === 'fees' ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white' : 'bg-white dark:bg-[#0D1A30] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
              Course Fees
            </button>
          </>
        )}
        {can('manage_users') && (
          <button type="button" onClick={() => setTab('users')} className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${tab === 'users' ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white' : 'bg-white dark:bg-[#0D1A30] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
            User Accounts ({db.users.length})
          </button>
        )}
        <button type="button" onClick={() => setTab('security')} className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${tab === 'security' ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white' : 'bg-white dark:bg-[#0D1A30] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
          Password & Theme
        </button>
      </div>

      {tab === 'institution' && can('manage_settings') && (
        <form onSubmit={handleSaveInst} className="max-w-3xl rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <BrandLogo logoUrl={inst.logoUrl} size="lg" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Institution Crest / Logo</p>
              <p className="text-xs text-slate-500 mb-2">Displayed on dashboard, receipts, and generated certificates.</p>
              <label className={`${btnSecondaryCls} !py-1.5 !text-xs cursor-pointer`}>
                <Upload className="h-3.5 w-3.5" />
                Change Logo
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls}>Institution Name</label>
              <input value={inst.name} onChange={(e) => setInst((p) => ({ ...p, name: e.target.value }))} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Tagline</label>
              <input value={inst.tagline} onChange={(e) => setInst((p) => ({ ...p, tagline: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Official Email</label>
              <input type="email" value={inst.email} onChange={(e) => setInst((p) => ({ ...p, email: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Phone Number</label>
              <input value={inst.phone} onChange={(e) => setInst((p) => ({ ...p, phone: e.target.value }))} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Office Address</label>
              <input value={inst.address} onChange={(e) => setInst((p) => ({ ...p, address: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Director's Full Name</label>
              <input value={inst.directorName} onChange={(e) => setInst((p) => ({ ...p, directorName: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Currency Symbol</label>
              <input value={inst.currencySymbol} onChange={(e) => setInst((p) => ({ ...p, currencySymbol: e.target.value }))} className={inputCls} />
            </div>
          </div>
          <div className="pt-2">
            <button type="submit" className={btnPrimaryCls}>Save Institution Settings</button>
          </div>
        </form>
      )}

      {tab === 'sessions' && can('manage_settings') && (
        <div className="max-w-xl rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div>
            <label className={labelCls}>Active Academic Session</label>
            <select
              value={db.settings.currentSession}
              onChange={(e) => {
                updateSettings({ currentSession: e.target.value });
                setInst((p) => ({ ...p, currentSession: e.target.value }));
              }}
              className={inputCls}
            >
              {db.settings.academicSessions.map((ses) => (
                <option key={ses} value={ses}>{ses}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Add New Academic Session</label>
            <div className="flex gap-2">
              <input
                value={newSession}
                onChange={(e) => setNewSession(e.target.value)}
                placeholder="e.g. 2027/2028"
                className={inputCls}
              />
              <button type="button" onClick={handleAddSession} className={btnPrimaryCls}>Add</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'fees' && can('manage_settings') && (
        <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Course</th>
                <th className="text-right px-4 py-3">Course Fee ({db.settings.currencySymbol})</th>
                <th className="text-right px-4 py-3">Registration Fee ({db.settings.currencySymbol})</th>
                <th className="text-right px-5 py-3">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.courses.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{c.title}</td>
                  <td className="px-4 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      defaultValue={c.fee}
                      onBlur={(e) => updateCourse(c.id, { fee: Number(e.target.value) })}
                      className={`${inputCls} !w-32 text-right tabular-nums !py-1.5 ml-auto`}
                    />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      defaultValue={c.registrationFee}
                      onBlur={(e) => updateCourse(c.id, { registrationFee: Number(e.target.value) })}
                      className={`${inputCls} !w-28 text-right tabular-nums !py-1.5 ml-auto`}
                    />
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs font-bold tabular-nums">
                    {formatCurrency(c.fee + c.registrationFee, db.settings.currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && can('manage_users') && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setUserModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="h-4 w-4" />
              Add User Account
            </button>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-[#091428] text-xs font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3">User</th>
                    <th className="text-left px-4 py-3">Email</th>
                    <th className="text-left px-4 py-3">Role</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {db.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{u.fullName}</td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500">{u.email}</td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => updateUser(u.id, { role: e.target.value as UserRole })}
                          className={`${inputCls} !w-auto !py-1 !text-xs`}
                        >
                          {Object.values(UserRole).map((role) => (
                            <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className={statusTextTone(u.active ? 'Active' : 'Inactive')}>
                          {u.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {u.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => updateUser(u.id, { active: !u.active })}
                            className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
                          >
                            {u.active ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 max-w-4xl">
          <form onSubmit={handlePasswordChange} className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Lock className="h-4 w-4 text-[#1D4ED8]" />
              Change Account Password
            </div>
            {pwMsg && (
              <div className={`p-3 rounded-lg text-xs font-medium border ${pwMsg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                {pwMsg.text}
              </div>
            )}
            <div>
              <label className={labelCls}>Current Password</label>
              <input type="password" required value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>New Password</label>
              <input type="password" required value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Confirm New Password</label>
              <input type="password" required value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} className={inputCls} />
            </div>
            <button type="submit" className={btnPrimaryCls}>Update Password</button>
          </form>

          <div className="rounded-xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <UserCheck className="h-4 w-4 text-[#C59B27]" />
              Application Appearance
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between crisp Daylight mode and Navy Dark mode for comfortable extended use.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-4 rounded-xl border flex flex-col items-center gap-2 text-xs font-semibold transition-colors ${
                  theme === 'light'
                    ? 'border-[#1D4ED8] bg-blue-50/70 text-[#0B1D3A]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="h-5 w-5" />
                Light Mode
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-4 rounded-xl border flex flex-col items-center gap-2 text-xs font-semibold transition-colors ${
                  theme === 'dark'
                    ? 'border-[#DFB743] bg-[#0B1D3A] text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="h-5 w-5" />
                Dark Mode
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Create User Account"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setUserModalOpen(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="user-form" className={btnPrimaryCls}>Create Account</button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleCreateUser} className="space-y-4">
          {userError && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{userError}</div>}
          <div>
            <label className={labelCls}>Full Name *</label>
            <input required value={userForm.fullName} onChange={(e) => setUserForm((f) => ({ ...f, fullName: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Email Address *</label>
            <input type="email" required value={userForm.email} onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Initial Password *</label>
            <input type="password" required value={userForm.password} onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Account Role</label>
            <select value={userForm.role} onChange={(e) => setUserForm((f) => ({ ...f, role: e.target.value as UserRole }))} className={inputCls}>
              {Object.values(UserRole).map((role) => (
                <option key={role} value={role}>{ROLE_LABELS[role]}</option>
              ))}
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
};
