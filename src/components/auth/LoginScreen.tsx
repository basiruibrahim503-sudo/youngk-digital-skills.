import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS } from '../../data/assets';
import { ROLE_LABELS } from '../../utils/storage';
import { UserRole } from '../../types';
import { BrandLogo, btnPrimaryCls, inputCls, labelCls } from '../ui/Common';

const QUICK_ACCOUNTS = [
  { role: UserRole.SUPER_ADMIN, email: 'superadmin@youngk.edu.ng', pass: 'admin123', desc: 'Full system access' },
  { role: UserRole.ADMIN, email: 'admin@youngk.edu.ng', pass: 'admin123', desc: 'Students, courses & finance' },
  { role: UserRole.INSTRUCTOR, email: 'instructor@youngk.edu.ng', pass: 'teach123', desc: 'Attendance & exam scores' },
  { role: UserRole.ACCOUNTANT, email: 'accountant@youngk.edu.ng', pass: 'money123', desc: 'Payments & receipts' },
  { role: UserRole.REGISTRATION_OFFICER, email: 'registrar@youngk.edu.ng', pass: 'reg123', desc: 'Admissions & certificates' },
];

export const LoginScreen: React.FC = () => {
  const { db, login, theme, toggleTheme } = useApp();
  const [email, setEmail] = useState('superadmin@youngk.edu.ng');
  const [password, setPassword] = useState('admin123');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = login(email, password);
    if (!res.ok) setError(res.error || 'Login failed');
  };

  const applyQuick = (em: string, pw: string) => {
    setEmail(em);
    setPassword(pw);
    setError('');
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-[#071121]">
      {/* Left Institutional Visual Panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 overflow-hidden bg-[#0B1D3A]">
        <img
          src={ASSETS.heroTrainingLab}
          alt="YoungK Digital Skills modern training laboratory"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071121] via-[#0B1D3A]/80 to-[#0B1D3A]/55" />

        <div className="relative z-10 flex items-center gap-3.5">
          <BrandLogo logoUrl={db.settings.logoUrl} size="lg" />
          <div>
            <p className="text-xl font-extrabold tracking-tight text-white">{db.settings.name}</p>
            <p className="text-sm text-[#DFB743] font-medium">{db.settings.tagline}</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl">
          <h1 className="text-4xl font-bold leading-tight text-white tracking-tight">
            Institutional Data Management Built for Modern Digital Training
          </h1>
          <p className="mt-4 text-base text-slate-200 leading-relaxed">
            Centralize student admissions, course administration, instructor scheduling, attendance tracking, fee collection, examinations, and verifiable certificate issuance in one secure portal.
          </p>

          <div className="mt-10 grid grid-cols-3 gap-6 pt-8 border-t border-white/15">
            <div>
              <p className="text-2xl font-bold text-[#DFB743] tabular-nums">{db.courses.length}</p>
              <p className="text-xs text-slate-300 mt-1">Digital Courses</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white tabular-nums">{db.students.length}</p>
              <p className="text-xs text-slate-300 mt-1">Student Records</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white tabular-nums">5</p>
              <p className="text-xs text-slate-300 mt-1">Security Roles</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
          <span>{db.settings.address}</span>
          <span>Session {db.settings.currentSession}</span>
        </div>
      </div>

      {/* Right Sign-In Form Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandLogo logoUrl={db.settings.logoUrl} size="sm" />
            <span className="font-bold text-sm text-slate-900 dark:text-white">{db.settings.name}</span>
          </div>
          <div className="hidden lg:block" />
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-7">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#DFB743] mb-2">
              <ShieldCheck className="h-4 w-4" />
              Authorized Staff & Administrator Portal
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Sign in to your account</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Enter your institutional credentials to access the management dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className={labelCls}>Email Address</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${inputCls} pl-9`}
                  placeholder="name@youngk.edu.ng"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className={labelCls}>Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputCls} pl-9 pr-10`}
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 font-medium">
                {error}
              </div>
            )}

            <button type="submit" className={`${btnPrimaryCls} w-full py-2.5`}>
              Sign In
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
              Select a Role Account to Test Permissions
            </p>
            <div className="space-y-1.5">
              {QUICK_ACCOUNTS.map((acc) => {
                const selected = email.toLowerCase() === acc.email.toLowerCase();
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => applyQuick(acc.email, acc.pass)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left border transition-colors ${
                      selected
                        ? 'border-[#1D4ED8] bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">{ROLE_LABELS[acc.role]}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{acc.desc}</p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{acc.pass}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
          Local browser storage mode · Use Data Management to back up records regularly.
        </p>
      </div>
    </div>
  );
};
