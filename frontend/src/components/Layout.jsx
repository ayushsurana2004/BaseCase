import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Code2,
  BarChart2,
  Bookmark,
  Settings,
  LogOut,
  Search,
  Sun,
  Moon,
  Terminal,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Layout({ children, range, onRangeChange, searchQuery, onSearchSubmit }) {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [localSearch, setLocalSearch] = useState(searchQuery || '');
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutGrid },
    { to: '/questions', label: 'Problems', icon: Code2 },
    { to: '/analytics', label: 'Patterns', icon: BarChart2 },
    { to: '/notes', label: 'Revision', icon: Bookmark },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const handleSearch = (e) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(localSearch);
    } else {
      navigate(`/questions?q=${encodeURIComponent(localSearch)}`);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = user?.name ? user.name.slice(0, 1).toUpperCase() : 'A';

  return (
    <div className="min-h-screen flex flex-col bg-workbench text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Top Command Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#0c0c0f]/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Left: Brand + Nav Tabs */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="md:hidden p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <NavLink to="/" className="flex items-center gap-2.5 group">
                <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-amber-500 text-white dark:text-zinc-950 flex items-center justify-center font-mono font-bold text-xs shadow-sm">
                  <Terminal className="w-4 h-4" />
                </div>
                <span className="font-display font-bold text-sm tracking-tight text-zinc-900 dark:text-white">
                  BaseCase <span className="text-emerald-600 dark:text-amber-400 font-mono text-xs">// 0→1</span>
                </span>
              </NavLink>
            </div>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-amber-400'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right: Search, Range, Theme, User */}
          <div className="flex items-center gap-2.5">
            <form onSubmit={handleSearch} className="relative hidden sm:block w-56 lg:w-72">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search problems..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:focus:ring-amber-500 transition"
              />
            </form>

            {onRangeChange && (
              <select
                value={range || 'all'}
                onChange={(e) => onRangeChange(e.target.value)}
                className="text-xs font-mono font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 focus:outline-none"
              >
                <option value="all">ALL_TIME</option>
                <option value="7d">LAST_7D</option>
                <option value="30d">LAST_30D</option>
              </select>
            )}

            <button
              onClick={toggleTheme}
              title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-mono font-semibold text-zinc-700 dark:text-amber-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition"
            >
              {dark ? <><Sun className="w-3.5 h-3.5" /> LIGHT</> : <><Moon className="w-3.5 h-3.5" /> DARK</>}
            </button>

            <div className="flex items-center gap-1.5 pl-1 border-l border-zinc-200 dark:border-zinc-800">
              <div
                title={user?.name}
                className="w-7 h-7 rounded-lg bg-emerald-600 dark:bg-amber-500 text-white dark:text-zinc-950 font-mono font-bold text-xs flex items-center justify-center"
              >
                {initials}
              </div>
              <button
                onClick={handleLogout}
                title="Logout"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-zinc-200 dark:border-zinc-800 px-4 py-3 space-y-1 bg-white dark:bg-[#0c0c0f]">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                    isActive
                      ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-amber-400'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {children}
      </main>
    </div>
  );
}
