'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useDisconnect } from 'wagmi';
import { useWallet } from '@/hooks/useWallet';
import ConnectButton from './ConnectButton';
import NetworkSwitcher from './NetworkSwitcher';

interface SubItem {
  href: string;
  label: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  children?: SubItem[];
}

const navItems: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="9" />
        <rect x="14" y="3" width="7" height="5" />
        <rect x="14" y="12" width="7" height="9" />
        <rect x="3" y="16" width="7" height="5" />
      </svg>
    ),
  },
  {
    href: '/airdrop',
    label: 'Airdrop',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="8" width="18" height="4" rx="1" />
        <path d="M12 8v13" />
        <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
        <path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
      </svg>
    ),
    children: [
      { href: '/airdrop', label: 'Overview' },
      { href: '/airdrop/campaign', label: 'Exchange Campaign' },
      { href: '/airdrop/leaderboard', label: 'Leaderboard' },
      { href: '/airdrop/referrals', label: 'Invitations' },
      { href: '/airdrop/activity', label: 'Activity' },
    ],
  },
  {
    href: '/registry',
    label: 'Registry',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4h16v16H4z" />
        <path d="M4 10h16" />
        <path d="M10 10v10" />
      </svg>
    ),
    children: [
      { href: '/registry', label: 'Mint a File' },
      { href: '/registry/my-resources', label: 'My Files' },
      { href: '/registry/search', label: 'Search' },
    ],
  },
  {
    href: '/nota',
    label: '.nota Files',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="9" y1="15" x2="15" y2="15" />
      </svg>
    ),
    children: [
      { href: '/nota', label: 'Create .nota' },
      { href: '/nota/import', label: 'Import and Verify' },
    ],
  },
  {
    href: '/verification',
    label: 'Verification',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
    children: [
      { href: '/verification', label: 'Request Verification' },
      { href: '/verification/attest', label: 'Attest (Validators)' },
      { href: '/verification/disputes', label: 'Disputes' },
    ],
  },
  {
    href: '/staking',
    label: 'Staking',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="10" rx="2" />
        <path d="M6 11h.01" />
        <path d="M6 17v-6" />
        <path d="M18 17V7" />
      </svg>
    ),
    children: [
      { href: '/staking', label: 'Stake NOTA' },
      { href: '/staking/position', label: 'My Position' },
    ],
  },
  {
    href: '/governance',
    label: 'Governance',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 21h18" />
        <path d="M5 21V8l7-5 7 5v13" />
        <path d="M9 21v-8h6v8" />
      </svg>
    ),
    children: [
      { href: '/governance', label: 'Lock veNOTA' },
      { href: '/governance/locks', label: 'My Locks' },
    ],
  },
  {
    href: '/explorer',
    label: 'Explorer',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
];

function normalizePath(path: string) {
  if (path === '/') return '/';
  return path.replace(/\/+$/, '');
}

function truncateAddr(addr: string) {
  if (!addr) return '';
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // Hydration-safe: the static HTML has no wallet, so neither does the first client render.
  const { address, isConnected } = useWallet();
  const { disconnect } = useDisconnect();

  useEffect(() => setMounted(true), []);
  useEffect(() => setMobileOpen(false), [pathname]);

  // Auto-expand the section containing the active route
  useEffect(() => {
    const current = normalizePath(pathname || '/');
    for (const item of navItems) {
      if (item.children) {
        const match = item.children.some(c => normalizePath(c.href) === current);
        const parentMatch = normalizePath(item.href) === current || current.startsWith(normalizePath(item.href) + '/');
        if (match || parentMatch) {
          setExpandedSections(prev => new Set(prev).add(item.href));
        }
      }
    }
  }, [pathname]);

  const isDark = resolvedTheme === 'dark';
  const currentPath = normalizePath(pathname || '/');

  const isActive = (href: string) => {
    const n = normalizePath(href);
    return currentPath === n;
  };

  const isParentActive = (item: NavItem) => {
    if (isActive(item.href)) return true;
    // Pages under a section that are not listed in the menu still belong to it.
    if (item.children && currentPath.startsWith(normalizePath(item.href) + '/')) return true;
    return item.children?.some(c => isActive(c.href)) ?? false;
  };

  const toggleSection = (href: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(href)) next.delete(href);
      else next.add(href);
      return next;
    });
  };

  const widthClass = collapsed ? 'lg:w-[68px]' : 'lg:w-[240px]';

  return (
    <>
      {/* Mobile top bar */}
      <div
        className="lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 h-14 border-b backdrop-blur-sm"
        style={{ borderColor: 'var(--border)', backgroundColor: 'color-mix(in srgb, var(--bg) 92%, transparent)' }}
      >
        <Link href="/dashboard" className="flex items-center gap-2">
          <Image src="/logo.png" alt="Notareum" width={32} height={32} className="h-8 w-8" />
          <span className="font-semibold text-sm" style={{ color: 'var(--text)' }}>Notareum</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Toggle menu"
        >
          <div className="w-5 h-0.5 bg-current mb-1 transition-all" style={{ transform: mobileOpen ? 'rotate(45deg) translateY(6px)' : '' }} />
          <div className="w-5 h-0.5 bg-current mb-1 transition-all" style={{ opacity: mobileOpen ? 0 : 1 }} />
          <div className="w-5 h-0.5 bg-current transition-all" style={{ transform: mobileOpen ? 'rotate(-45deg) translateY(-6px)' : '' }} />
        </button>
      </div>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col
          transition-all duration-200
          ${widthClass}
          ${mobileOpen ? 'w-[260px] translate-x-0' : 'w-[260px] -translate-x-full lg:translate-x-0'}
        `}
        style={{
          background: 'var(--bg-alt)',
          borderRight: '1px solid var(--border)',
        }}
      >
        {/* Logo + collapse toggle */}
        <div
          className="flex items-center justify-between h-16 px-4 flex-shrink-0"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <Image src="/logo.png" alt="Notareum" width={36} height={36} className="h-9 w-9 flex-shrink-0" />
            {!collapsed && (
              <span className="font-semibold text-base truncate" style={{ color: 'var(--text)', letterSpacing: '-0.01em' }}>
                Notareum
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-md transition-colors sidebar-hover-btn"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Toggle sidebar"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: collapsed ? 'rotate(180deg)' : 'none' }}>
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <ul className="space-y-0.5">
            {navItems.map((item) => {
              const parentActive = isParentActive(item);
              const hasChildren = item.children && item.children.length > 0;
              const expanded = expandedSections.has(item.href) && !collapsed;

              return (
                <li key={item.href}>
                  {/* Parent nav item */}
                  <div className="flex items-center">
                    <Link
                      href={item.href}
                      onClick={(e) => {
                        if (hasChildren && !collapsed) {
                          e.preventDefault();
                          toggleSection(item.href);
                        }
                      }}
                      className={`
                        sidebar-nav-item flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
                        ${collapsed ? 'lg:justify-center lg:px-2' : ''}
                        ${parentActive ? 'sidebar-nav-active' : ''}
                      `}
                      title={collapsed ? item.label : undefined}
                    >
                      <span className="flex-shrink-0 sidebar-nav-icon" style={{ color: parentActive ? 'var(--brand)' : 'var(--text-muted)' }}>
                        {item.icon}
                      </span>
                      {!collapsed && (
                        <>
                          <span className="truncate flex-1">{item.label}</span>
                          {hasChildren && (
                            <svg
                              width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                              className="flex-shrink-0 transition-transform duration-200"
                              style={{
                                color: 'var(--text-muted)',
                                transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
                              }}
                            >
                              <polyline points="9 18 15 12 9 6" />
                            </svg>
                          )}
                        </>
                      )}
                    </Link>
                  </div>

                  {/* Sub-items (tree diagram style) */}
                  {hasChildren && expanded && !collapsed && (
                    <ul className="ml-5 mt-0.5 space-y-0.5 relative">
                      {/* Vertical tree line */}
                      <div
                        className="absolute left-[11px] top-0 bottom-2 w-px"
                        style={{ background: 'var(--border)' }}
                      />
                      {item.children!.map((child, idx) => {
                        const childActive = isActive(child.href);
                        const isLast = idx === item.children!.length - 1;
                        return (
                          <li key={child.href} className="relative">
                            {/* Horizontal branch line */}
                            <div
                              className="absolute left-[11px] top-1/2 w-3 h-px"
                              style={{ background: 'var(--border)' }}
                            />
                            {/* Corner for last item */}
                            {isLast && (
                              <div
                                className="absolute left-[11px] top-1/2 bottom-0 w-px"
                                style={{ background: 'var(--bg-alt)' }}
                              />
                            )}
                            <Link
                              href={child.href}
                              className={`
                                sidebar-sub-item flex items-center gap-2 pl-8 pr-3 py-2 rounded-lg text-[13px] transition-all duration-150
                                ${childActive ? 'sidebar-nav-active font-medium' : ''}
                              `}
                            >
                              {/* Dot indicator */}
                              <span
                                className="w-1.5 h-1.5 rounded-full flex-shrink-0 transition-colors"
                                style={{
                                  background: childActive ? 'var(--brand)' : 'var(--text-muted)',
                                  opacity: childActive ? 1 : 0.4,
                                }}
                              />
                              <span className="truncate">{child.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer: network, theme toggle + wallet */}
        <div className="flex-shrink-0 p-3 space-y-2" style={{ borderTop: '1px solid var(--border)' }}>
          <NetworkSwitcher variant="sidebar" collapsed={collapsed} />
          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className={`
                sidebar-nav-item flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm transition-all duration-150
                ${collapsed ? 'lg:justify-center lg:px-2' : ''}
              `}
              style={{ color: 'var(--text-muted)' }}
              title={collapsed ? 'Toggle theme' : undefined}
            >
              {isDark ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
              {!collapsed && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
            </button>
          )}

          {isConnected && address ? (
            <div
              className={`rounded-xl p-3 flex items-center gap-3 ${collapsed ? 'lg:p-2 lg:justify-center' : ''}`}
              style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
            >
              <div
                className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold text-white"
                style={{ background: 'linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%)' }}
              >
                {address.slice(2, 4).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-mono truncate" style={{ color: 'var(--text)' }}>
                    {truncateAddr(address)}
                  </div>
                  <button
                    type="button"
                    onClick={() => disconnect()}
                    className="text-xs transition-colors"
                    style={{ color: 'var(--text-muted)' }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'var(--brand)')}
                    onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
                  >
                    Disconnect
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className={collapsed ? 'lg:hidden' : ''}>
              <ConnectButton variant="secondary" fullWidth />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
