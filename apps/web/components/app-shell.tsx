'use client';

// Navigation adapted from OpenReview app/(Home)/NavLg.js, NavSm.js and
// styles/components/legacy-bootstrap-nav.module.scss (AGPL-3.0-or-later).
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/providers/session-provider';
import { queryKeys } from '@/lib/api/query-keys';
import LoadingSpinner from './upstream/LoadingSpinner';
import { ErrorState } from './ui';
import { ProViewBrand } from './proview-brand';
import { WorkspaceFooter } from './workspace-footer';
import { Banner, BannerProvider } from './banner';
import { DemoBar } from './demo';
import { Icon } from './icon';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading, logout, api } = useSession();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<unknown>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const unread = useQuery({
    queryKey: queryKeys.resource(user?.id ?? '', 'notifications', 'nav-count'),
    queryFn: ({ signal }) =>
      api.get<{ unread: number }>('/notifications?page=1&pageSize=1', signal),
    enabled: !!user,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (!loading && !user) router.replace(api.demo ? '/demo' : '/login');
  }, [loading, user, router, api.demo]);
  useEffect(() => {
    setExpanded(false);
    setMenuOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !menuRef.current?.contains(event.target as Node)
      )
        setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menuOpen]);
  if (loading || !user)
    return (
      <div className="full-loading">
        <LoadingSpinner text="Opening your workspace" />
      </div>
    );
  const forbidden =
    (pathname.startsWith('/admin/') && user.role !== 'ADMIN') ||
    (['/review-management', '/grading', '/similarity-checks'].some(
      (path) => pathname === path || pathname.startsWith(`${path}/`),
    ) &&
      user.role === 'STUDENT');
  const unreadCount = unread.data?.unread ?? 0;
  const admin = user.role === 'ADMIN';

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      if (api.demo) window.location.replace('/demo');
      else router.replace('/login');
    } catch (error) {
      setLogoutError(error);
    } finally {
      setLoggingOut(false);
    }
  }

  const navLink = (href: string, label: ReactNode, name: string) => (
    <Link
      className={`nav-link ${pathname === href ? 'active' : ''}`}
      href={href}
      prefetch={false}
      aria-current={pathname === href ? 'page' : undefined}
      aria-label={name}
    >
      {label}
    </Link>
  );

  return (
    <BannerProvider>
      {(bannerLink) => (
        <div className="app-shell">
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <header className="site-header">
            <div className="topbar">
              <div className="nav-left">
                <Link className="brand" href="/dashboard" aria-label="ProView home">
                  <ProViewBrand />
                </Link>
                <form
                  className="header-search"
                  role="search"
                  aria-label={admin ? 'User account search' : 'Course search'}
                  action={admin ? '/admin/users' : '/courses'}
                  method="get"
                >
                  <input
                    key={`${pathname}:${searchParams.get('search') ?? ''}`}
                    name="search"
                    type="search"
                    aria-label={admin ? 'Search user accounts' : 'Search courses and offerings'}
                    placeholder={admin ? 'Search user accounts...' : 'Search ProView...'}
                    defaultValue={searchParams.get('search') ?? ''}
                    maxLength={200}
                  />
                  <button type="submit" aria-label="Search">
                    <Icon name="search" />
                  </button>
                </form>
              </div>
              <button
                className="nav-toggle"
                aria-label="Toggle navigation"
                aria-controls="workspace-navigation"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                <span className="icon-bar" />
                <span className="icon-bar" />
                <span className="icon-bar" />
              </button>
              <nav
                id="workspace-navigation"
                className={`workspace-navigation ${expanded ? 'is-open' : ''}`}
                aria-label="Main navigation"
              >
                {navLink(
                  '/notifications',
                  <>
                    Notifications
                    {unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
                  </>,
                  unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications',
                )}
                {navLink('/tasks', 'Tasks', 'Tasks')}
                <div className="nav-user" ref={menuRef}>
                  <button
                    id="user-menu"
                    className={`nav-user-trigger ${menuOpen ? 'is-open' : ''}`}
                    aria-haspopup="true"
                    aria-expanded={menuOpen}
                    aria-controls="user-menu-items"
                    onClick={() => setMenuOpen(!menuOpen)}
                  >
                    <span className="nav-user-name">{user.displayName}</span>
                    <span className={`nav-caret ${menuOpen ? 'is-open' : ''}`} />
                  </button>
                  <ul
                    id="user-menu-items"
                    className={`nav-dropdown ${menuOpen ? 'is-open' : ''}`}
                    aria-label="Account"
                  >
                    <li>
                      <Link className="nav-dropdown-item" href="/profile">
                        Profile
                      </Link>
                    </li>
                    <li>
                      <Link className="nav-dropdown-item" href="/profile#password">
                        Security settings
                      </Link>
                    </li>
                    <li className="divider" aria-hidden="true" />
                    <li>
                      <button
                        className="nav-dropdown-item"
                        onClick={() => void handleLogout()}
                        disabled={loggingOut}
                      >
                        {loggingOut ? 'Signing out…' : 'Sign out'}
                      </button>
                    </li>
                  </ul>
                </div>
              </nav>
            </div>
          </header>
          {api.demo && <DemoBar username={user.username} />}
          <Banner link={bannerLink} />
          <div className="main-column">
            <main id="main-content" className="main-content">
              {logoutError ? <ErrorState error={logoutError} /> : null}
              {forbidden ? (
                <section className="error-display">
                  <header className="page-header">
                    <div>
                      <h1>Error 403</h1>
                    </div>
                  </header>
                  <p className="error-message">
                    This area requires staff access. Your account does not have access to this
                    console.
                  </p>
                  <p className="error-help">
                    <Link href="/dashboard">Return to the ProView homepage</Link>
                  </p>
                </section>
              ) : (
                children
              )}
            </main>
            <WorkspaceFooter authenticated />
          </div>
        </div>
      )}
    </BannerProvider>
  );
}
