import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi, brandsApi } from '@reelbazaar/api';
import { useAuth } from '../context/AuthContext';
import { useRole } from '../context/RoleContext';
import ConductorPanel from './ConductorPanel';
import type { Role } from '@reelbazaar/config';

export interface PortalNavItem {
  id: string;
  label: string;
  to?: string;
  badge?: number;
  icon: React.ReactNode;
}

interface PortalShellProps {
  activeSection?: string;
  onSelectSection?: (id: string) => void;
  searchValue?: string;
  onSearchChange?: (v: string) => void;
  searchPlaceholder?: string;
  pendingCount?: number;
  children: React.ReactNode;
}

const Icons = {
  overview: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12l4-3" />
      <circle cx="12" cy="12" r="1.5" />
    </svg>
  ),
  deals: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <path d="M11 17l-5-5 3-3 5 5" />
      <path d="M13 7l5 5-3 3-5-5" />
      <path d="M3 12l3-3" />
      <path d="M18 15l3-3" />
    </svg>
  ),
  campaigns: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" />
      <path d="M15 9a4 4 0 0 1 0 6" />
      <path d="M18 6a8 8 0 0 1 0 12" />
    </svg>
  ),
  reels: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <line x1="8" y1="5" x2="10" y2="10" />
      <line x1="14" y1="5" x2="16" y2="10" />
    </svg>
  ),
  payouts: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M16 12.5h5" />
      <circle cx="17" cy="12.5" r="0.8" />
    </svg>
  ),
  compliance: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  ),
  accounts: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <path d="M10 13a4 4 0 0 0 5.66 0l2.12-2.12a4 4 0 0 0-5.66-5.66L10.5 6.84" />
      <path d="M14 11a4 4 0 0 0-5.66 0L6.22 13.12a4 4 0 1 0 5.66 5.66l1.62-1.62" />
    </svg>
  ),
  creators: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  analytics: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0">
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
      <circle cx="9" cy="6" r="2" fill="#111111" />
      <circle cx="15" cy="12" r="2" fill="#111111" />
      <circle cx="10" cy="18" r="2" fill="#111111" />
    </svg>
  ),
};

export default function PortalShell({
  activeSection,
  onSelectSection,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search creators, campaigns, deals…',
  pendingCount = 0,
  children,
}: PortalShellProps) {
  const { user, refreshUser, signOut } = useAuth();
  const { role } = useRole();
  const location = useLocation();
  const navigate = useNavigate();
  const [switchingRole, setSwitchingRole] = useState(false);
  const [conductorOpen, setConductorOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const creatorWorkspaceNav: PortalNavItem[] = [
    { id: 'overview', label: 'Overview', to: '/influencer', icon: Icons.overview },
    { id: 'deals', label: 'Deals & Pipeline', to: '/influencer', icon: Icons.deals },
    { id: 'campaigns', label: 'Campaigns', to: '/influencer', icon: Icons.campaigns },
    { id: 'reels', label: 'Media Kit & Reels', to: '/reels', icon: Icons.reels },
    { id: 'payouts', label: 'Earnings & Payouts', to: '/payouts', icon: Icons.payouts },
    { id: 'compliance', label: 'Compliance Vault', to: '/influencer', icon: Icons.compliance },
  ];

  const brandWorkspaceNav: PortalNavItem[] = [
    { id: 'overview', label: 'Overview', to: '/brand', icon: Icons.overview },
    { id: 'campaigns', label: 'Campaigns', to: '/brand', icon: Icons.campaigns },
    { id: 'creators', label: 'Creator Discovery', to: '/matches/influencers', icon: Icons.creators },
    { id: 'deals', label: 'Deals & Approvals', to: '/brand', icon: Icons.deals },
    { id: 'performance', label: 'Analytics & ROI', to: '/brand/performance', icon: Icons.analytics },
    { id: 'reels', label: 'Reels Feed', to: '/reels', icon: Icons.reels },
  ];

  const workspaceNav = role === 'brand' ? brandWorkspaceNav : creatorWorkspaceNav;

  async function handleRoleSwitch(targetRole: Role) {
    if (targetRole === role || switchingRole) return;
    setSwitchingRole(true);
    try {
      await authApi.updateProfile({
        role: targetRole,
        persona: targetRole === 'brand' ? 'Brand' : 'Creator',
      });
      if (targetRole === 'brand') {
        const { brand } = await brandsApi.me().catch(() => ({ brand: null }));
        if (!brand) {
          await brandsApi.create({ name: user?.brandName || user?.name || 'My Brand' }).catch(() => {});
        }
      }
      await refreshUser();
      navigate(targetRole === 'brand' ? '/brand' : '/influencer', { replace: true });
    } catch {
      // Fallback navigate even if profile update is offline/guest
      navigate(targetRole === 'brand' ? '/brand' : '/influencer');
    } finally {
      setSwitchingRole(false);
    }
  }

  function handleNavClick(item: PortalNavItem) {
    setMobileNavOpen(false);
    const isHomeRoute = location.pathname === '/influencer' || location.pathname === '/brand';
    if (
      onSelectSection &&
      isHomeRoute &&
      (item.to === '/influencer' || item.to === '/brand')
    ) {
      onSelectSection(item.id);
      return;
    }
    if (item.to) {
      navigate(item.to, { state: { section: item.id } });
    }
  }

  function isItemActive(item: PortalNavItem): boolean {
    if (activeSection && (location.pathname === '/influencer' || location.pathname === '/brand')) {
      return activeSection === item.id;
    }
    if (!item.to) return false;
    if (item.to === '/influencer' || item.to === '/brand') {
      return location.pathname === item.to && item.id === 'overview';
    }
    return location.pathname.startsWith(item.to);
  }

  return (
    <div className="flex min-h-screen w-full bg-[#fafafa] text-[#171717]">
      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Dark Sidebar (224px, exact Juice #111111) */}
      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-[224px] shrink-0 flex-col border-r border-[#242424] bg-[#111111] px-3 pt-3.5 text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-1 py-0.5">
          <Link to={role === 'brand' ? '/brand' : '/influencer'} className="flex items-center gap-2.5">
            <svg className="h-[22px] w-[22px] shrink-0" viewBox="0 0 22 22" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="11" fill="#ffffff" />
              <path d="M7.5 8.5L11 12L14.5 8.5" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="8" y1="14.5" x2="14" y2="14.5" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="text-[17px] font-medium leading-[22px] tracking-[-0.3px] text-white">
              Rava
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded p-1 text-[#999999] hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            ✕
          </button>
        </div>

        {/* Role Switcher */}
        <div
          className="mt-4 grid grid-cols-2 gap-1 rounded-[8px] border border-[#222222] bg-[#171717] p-[3px]"
          role="tablist"
          aria-label="Workspace role"
        >
          <button
            type="button"
            role="tab"
            disabled={switchingRole}
            aria-selected={role === 'influencer'}
            onClick={() => void handleRoleSwitch('influencer')}
            className={`flex h-7 items-center justify-center rounded-[6px] text-[11.5px] font-medium transition-colors ${
              role === 'influencer'
                ? 'bg-[#17ba85] text-white'
                : 'text-[#aaaaaa] hover:text-white'
            }`}
          >
            Creator Studio
          </button>
          <button
            type="button"
            role="tab"
            disabled={switchingRole}
            aria-selected={role === 'brand'}
            onClick={() => void handleRoleSwitch('brand')}
            className={`flex h-7 items-center justify-center rounded-[6px] text-[11.5px] font-medium transition-colors ${
              role === 'brand'
                ? 'bg-[#17ba85] text-white'
                : 'text-[#aaaaaa] hover:text-white'
            }`}
          >
            Brand
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="mt-[22px] flex flex-1 flex-col gap-5 overflow-y-auto">
          <div>
            <div className="mb-2 px-2 text-[11.5px] leading-4 text-[#999999]">Workspace</div>
            <ul className="flex flex-col gap-1">
              {workspaceNav.map((item) => {
                const active = isItemActive(item);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className={`relative flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[13px] transition-colors ${
                        active
                          ? 'bg-[#333333] font-medium text-white'
                          : 'text-[#e5e5e5] hover:bg-[#242424] hover:text-white'
                      }`}
                    >
                      {active && (
                        <span
                          className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded bg-[#17ba85]"
                          aria-hidden="true"
                        />
                      )}
                      <span className={active ? 'text-white' : 'text-[#aaaaaa]'}>{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <div className="mb-2 px-2 text-[11.5px] leading-4 text-[#999999]">Platform</div>
            <ul className="flex flex-col gap-1">
              {role === 'influencer' && (
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      handleNavClick({
                        id: 'accounts',
                        label: 'Connected Accounts',
                        to: '/influencer',
                        icon: Icons.accounts,
                      })
                    }
                    className={`relative flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[13px] transition-colors ${
                      activeSection === 'accounts'
                        ? 'bg-[#333333] font-medium text-white'
                        : 'text-[#e5e5e5] hover:bg-[#242424] hover:text-white'
                    }`}
                  >
                    {activeSection === 'accounts' && (
                      <span className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded bg-[#17ba85]" />
                    )}
                    <span className="text-[#aaaaaa]">{Icons.accounts}</span>
                    <span>Connected Accounts</span>
                  </button>
                </li>
              )}
              <li>
                <Link
                  to="/discover"
                  onClick={() => setMobileNavOpen(false)}
                  className={`relative flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-[13px] transition-colors ${
                    location.pathname === '/discover'
                      ? 'bg-[#333333] font-medium text-white'
                      : 'text-[#e5e5e5] hover:bg-[#242424] hover:text-white'
                  }`}
                >
                  {location.pathname === '/discover' && (
                    <span className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded bg-[#17ba85]" />
                  )}
                  <span className="text-[#aaaaaa]">{Icons.creators}</span>
                  <span>Explore Network</span>
                </Link>
              </li>
            </ul>

            <div className="my-2 h-px bg-[#242424]" />

            <ul className="flex flex-col gap-1">
              <li>
                <Link
                  to="/profile"
                  onClick={() => setMobileNavOpen(false)}
                  className={`relative flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-[13px] transition-colors ${
                    location.pathname.startsWith('/profile')
                      ? 'bg-[#333333] font-medium text-white'
                      : 'text-[#e5e5e5] hover:bg-[#242424] hover:text-white'
                  }`}
                >
                  {location.pathname.startsWith('/profile') && (
                    <span className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded bg-[#17ba85]" />
                  )}
                  <span className="text-[#aaaaaa]">{Icons.settings}</span>
                  <span>Settings &amp; Profile</span>
                </Link>
              </li>
            </ul>
          </div>
        </nav>

        {/* Sidebar Footer */}
        <div className="mt-4 flex items-center justify-between border-t border-[#202020] px-2 py-3.5 text-[12px] text-[#999999]">
          <div className="flex items-center gap-3.5">
            <a href="https://rava.one/myvalue" target="_blank" rel="noreferrer" className="hover:text-white">
              Rate Card
            </a>
            <a href="https://rava.one" target="_blank" rel="noreferrer" className="hover:text-white">
              rava.one
            </a>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-[#999999] hover:text-white"
          >
            Log out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#fafafa]">
        {/* Top Bar (76px height, max-w-1196px inner) */}
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-center border-b border-[#f0f0f0] bg-[#fafafa]/95 px-4 backdrop-blur-sm sm:h-[76px] sm:px-6">
          <div className="flex w-full max-w-[1196px] items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#eeeeee] bg-white text-[#171717] lg:hidden"
                aria-label="Open menu"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>

              <div className="relative hidden w-[260px] sm:block md:w-[300px]">
                <svg
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888888]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <line x1="20" y1="20" x2="16.2" y2="16.2" />
                </svg>
                <input
                  type="search"
                  value={searchValue}
                  onChange={(e) => onSearchChange?.(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label="Search workspace"
                  className="rava-input !h-[34px] !pl-8"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConductorOpen(true)}
                className="rava-btn-dark"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="12 3 3 8 12 13 21 8 12 3" />
                  <polyline points="3 13 12 18 21 13" />
                  <polyline points="3 18 12 23 21 18" />
                </svg>
                <span>Conductor AI</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onSelectSection) onSelectSection('overview');
                  const el = document.getElementById('approval-inbox');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                aria-label={`Approval notifications (${pendingCount} pending)`}
                className="relative inline-flex h-[34px] w-[34px] items-center justify-center rounded-[8px] border border-[#eeeeee] bg-[#fafafa] text-[#171717] transition-colors hover:bg-[#f2f2f2]"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
                  <path d="M10.3 20a2 2 0 0 0 3.4 0" />
                </svg>
                {pendingCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-[6px] bg-[#fa8b76] px-1 text-[10.5px] font-semibold text-white">
                    {pendingCount}
                  </span>
                )}
              </button>

              <Link
                to="/profile"
                title={user?.name || 'Profile'}
                className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-[#eeeeee] bg-[#e5e3df] text-xs font-semibold text-[#171717]"
              >
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name || 'Avatar'} className="h-full w-full object-cover" />
                ) : (
                  (user?.name?.[0] || user?.username?.[0] || 'R').toUpperCase()
                )}
              </Link>
            </div>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="mx-auto flex w-full max-w-[1244px] flex-1 flex-col px-4 pb-12 pt-6 sm:px-6 sm:pt-7">
          {children}
        </main>
      </div>

      {/* Conductor AI Drawer */}
      <ConductorPanel open={conductorOpen} onOpenChange={setConductorOpen} />
    </div>
  );
}
