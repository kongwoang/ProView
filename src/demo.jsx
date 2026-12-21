import Link, { navigate } from './router';
import { demoRoles } from '@/lib/demo';
import { Icon } from '@/components/icon';
import { ProViewBrand } from '@/components/proview-brand';
import { WorkspaceFooter } from '@/components/workspace-footer';

function choose(role) {
  if (role) navigate(role.links[0][1], role.username.split('.')[1]);
}

function reset() {
  if (window.confirm('Reset all four roles and discard changes in this tab?')) {
    history.replaceState({}, '', location.pathname);
    location.reload();
  }
}

export function DemoBar({ username }) {
  const current = demoRoles.find((r) => r.username === username);
  return (
    <div className="demo-bar">
      <div className="demo-tools">
        <Link href="/" aria-label="Choose a demo role">
          <strong>Demo</strong>
        </Link>
        <select
          aria-label="Switch demo role"
          value={username}
          onChange={(e) => choose(demoRoles.find((r) => r.username === e.target.value))}
        >
          {demoRoles.map((r) => (
            <option value={r.username} key={r.username}>
              {r.label}
            </option>
          ))}
        </select>
        <nav aria-label="Demo shortcuts">
          {current.links.map(([label, url]) => (
            <Link key={url} href={url}>
              {label}
            </Link>
          ))}
        </nav>
        <span className="reset-note">Resets on refresh</span>
        <button className="text-button" type="button" onClick={reset}>
          Reset demo
        </button>
      </div>
    </div>
  );
}

export function Picker() {
  return (
    <div className="login-page">
      <header className="site-header">
        <div className="topbar">
          <Link className="brand" href="/" aria-label="ProView home">
            <ProViewBrand />
          </Link>
          <a
            className="header-login"
            href="https://github.com/kongwoang/ProView"
            target="_blank"
            rel="noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </header>
      <main id="main-content" className="demo-page">
        <section className="demo-picker" aria-labelledby="access-heading">
          <h1 id="access-heading">Try ProView</h1>
          <p>Choose a role to explore a sample class. You can switch roles at any time.</p>
          <div className="demo-list">
            {demoRoles.map((role) => (
              <button
                key={role.username}
                onClick={() => choose(role)}
                aria-label={'Try as ' + role.label}
              >
                <span className="demo-icon">
                  <Icon name={role.icon} />
                </span>
                <span>
                  <strong>{role.label}</strong>
                  <span className="demo-summary">{role.description}</span>
                </span>
                <Icon name="chevron-right" />
              </button>
            ))}
          </div>
          <p className="demo-privacy">
            <strong>Use sample data only.</strong> Changes stay in this tab across roles. Refresh
            the page or choose <strong>Reset demo</strong> to start over.
          </p>
        </section>
      </main>
      <WorkspaceFooter />
    </div>
  );
}

const repo = 'https://github.com/kongwoang/ProView';
const web = repo + '/tree/2231fd253ee22a27a8e6dbd025dac2531f1009f0/apps/web';
export function Source({ active }) {
  return (
    <main className="legal-page">
      <Link href={active ? '/dashboard' : '/'}>← Back to ProView</Link>
      <h1>Source &amp; acknowledgments</h1>
      <p>
        ProView is a student project for course submissions, peer review and grading. This browser
        demo runs on fictional classroom data. Files and changes stay in memory for this visit.
      </p>
      <p>
        <a href={repo + '/tree/gh-pages'}>Demo source and build instructions</a> ·{' '}
        <a href={web}>ProView frontend source</a>
      </p>
      <p id="upstream">
        The frontend adapts{' '}
        <a href="https://github.com/openreview/openreview-web/tree/3548cc359a3c8e3048112d10de39f45c1f0e7cc9">
          OpenReview Web
        </a>
        . See the <a href={web + '/NOTICE.md'}>adaptation notice</a>. ProView is independent of
        OpenReview.
      </p>
      <p id="license">
        Copyright © 2019–2026 OpenReview. The frontend is available under the{' '}
        <a href={web + '/LICENSE.md'}>GNU Affero General Public License, version 3 or later</a>,
        without warranty.
      </p>
      <p>
        <a href="./assets/Montserrat-OFL.txt">Montserrat</a> ·{' '}
        <a href="./assets/NotoSans-OFL.txt">Noto Sans</a> ·{' '}
        <a href="./assets/KaTeX-LICENSE.txt">KaTeX</a>
      </p>
    </main>
  );
}
