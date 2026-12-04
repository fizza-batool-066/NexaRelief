import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Activity, Bot, History, KeyRound, LayoutDashboard, ShieldCheck, X } from 'lucide-react'
import { usePlan } from '../context/PlanContext'
import { loadPrefs, savePrefs } from '../services/prefs'
import { Button, Logo } from './ui'

const LINKS = [
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/traces', label: 'AI Traces', icon: Activity },
  { to: '/history', label: 'History', icon: History },
]

export default function AppShell({ children }) {
  const { operation, history } = usePlan()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [prefs, setPrefs] = useState(() => loadPrefs())
  const [savedNotice, setSavedNotice] = useState(false)

  function handleSave(event) {
    event.preventDefault()
    const next = savePrefs({
      geminiKey: (prefs.geminiKey || '').trim(),
      autoReplay: prefs.autoReplay !== false,
    })
    setPrefs(next)
    setSavedNotice(true)
    setTimeout(() => {
      setSavedNotice(false)
      setSettingsOpen(false)
    }, 650)
  }

  return (
    <div className="bg-humanitarian flex min-h-screen flex-col overflow-x-clip text-[#374151]">
      <header className="sticky top-0 z-40 border-b border-[#D1E7D5] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <Logo className="h-9 w-9 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-[#374151]">NexaRelief</span>
                <span className="hidden rounded-full border border-[#C8E6C9] bg-[#E8F5E9] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#2E7D32] sm:inline-block">
                  Humanitarian AI
                </span>
              </div>
              <p className="hidden truncate text-xs text-[#6B7280] md:block">
                Where AI turns crisis data into life-saving decisions.
              </p>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                    isActive
                      ? 'bg-[#E8F5E9] text-[#2E7D32] ring-1 ring-[#A5D6A7]'
                      : 'text-[#6B7280] hover:bg-[#E8F5E9]/50 hover:text-[#2E7D32]'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                {to === '/traces' && (operation?.traces?.length || 0) > 0 && (
                  <span className="rounded-full bg-[#2E7D32] px-1.5 py-0.5 text-[10px] text-white">
                    {operation.traces.length}
                  </span>
                )}
                {to === '/history' && history.length > 0 && (
                  <span className="rounded-full bg-[#556B2F] px-1.5 py-0.5 text-[10px] text-white">
                    {history.length}
                  </span>
                )}
              </NavLink>
            ))}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-[#374151] transition hover:border-[#2E7D32]/40 hover:bg-[#E8F5E9]/40 sm:text-sm"
              title="Configure Gemini API key and preferences"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#2E7D32]" />
              <span className="hidden sm:inline">{prefs.geminiKey ? 'Gemini Key Set' : 'API Settings'}</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">{children}</main>

      <footer className="border-t border-[#D1E7D5] bg-[#E8F5E9]/40">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-[#6B7280] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#2E7D32]" />
            <span>NexaRelief · Where AI turns crisis data into life-saving decisions.</span>
          </div>
          <p className="font-semibold text-[#2E7D32]">Built by Team Eureka</p>
        </div>
      </footer>

      {settingsOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="card-surface w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2E7D32]">Local Settings</p>
                <h2 className="mt-1 text-lg font-bold text-[#374151]">Gemini AI &amp; Workspace Preferences</h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#E8F5E9] hover:text-[#2E7D32]"
                aria-label="Close settings"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  Gemini API Key (optional override)
                </label>
                <input
                  type="password"
                  value={prefs.geminiKey || ''}
                  onChange={(e) => setPrefs((p) => ({ ...p, geminiKey: e.target.value }))}
                  placeholder="Optional — backend .env key is used by default"
                  className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-[#374151] placeholder:text-gray-400 focus:border-[#2E7D32] focus:outline-none"
                />
                <p className="mt-1.5 text-xs text-[#6B7280]">
                  Stored locally in browser LocalStorage.
                </p>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#C8E6C9] bg-[#E8F5E9]/40 px-3 py-2.5 text-sm text-[#374151]">
                <span>Auto-play AI Decision Replay</span>
                <input
                  type="checkbox"
                  checked={prefs.autoReplay !== false}
                  onChange={(e) => setPrefs((p) => ({ ...p, autoReplay: e.target.checked }))}
                  className="h-4 w-4 accent-[#2E7D32]"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                {savedNotice && <span className="mr-auto text-xs font-medium text-[#2E7D32]">Saved locally ✓</span>}
                <Button type="button" variant="outline" onClick={() => setSettingsOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save Preferences</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
