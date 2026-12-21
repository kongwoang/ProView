'use client';

import Link from 'next/link';
import { useState } from 'react';
import { clearDemo, demoPassword, demoRole, demoRoles, openDemo, type DemoRole } from '@/lib/demo';
import { ErrorState } from './ui';
import { Icon } from './icon';

function useRolePicker() {
  const [opening, setOpening] = useState('');
  const [error, setError] = useState<unknown>();
  async function choose(role: DemoRole) {
    if (opening) return;
    setError(undefined);
    setOpening(role.username);
    try {
      await openDemo(role);
    } catch (cause) {
      setError(cause);
      setOpening('');
    }
  }
  return { opening, error, choose };
}

export function DemoPicker({
  full = false,
  disabled = false,
}: {
  full?: boolean;
  disabled?: boolean;
}) {
  const { opening, error, choose } = useRolePicker();
  const Heading = full ? 'h1' : 'h2';
  return (
    <section className="demo-picker" aria-labelledby="access-heading">
      <Heading id="access-heading">Try ProView</Heading>
      <p>Choose a role to explore a sample class. No sign-up needed.</p>
      <div className="demo-list">
        {demoRoles.map((role) => (
          <button
            key={role.username}
            disabled={disabled || !!opening}
            onClick={() => void choose(role)}
            aria-label={'Try as ' + role.label}
          >
            <span className="demo-icon">
              <Icon name={role.icon} />
            </span>
            <span>
              <strong>{role.label}</strong> <code>{role.username}</code>
              <span className="demo-summary">{role.description}</span>
            </span>
            <Icon name="chevron-right" />
          </button>
        ))}
      </div>
      {error ? <ErrorState error={error} /> : null}
      {opening && <p role="status">Opening your demo…</p>}
      <p className="demo-manual">
        Prefer to type? Use the username above and <code>{demoPassword}</code>
        {full ? (
          <>
            {' '}
            on the <Link href="/login">login page</Link>
          </>
        ) : null}
        .
      </p>
      <p className="demo-privacy">
        Changes stay in this browser’s demo for up to two hours. Use sample data only.
      </p>
    </section>
  );
}

export function DemoBar({ username }: { username: string }) {
  const role = demoRole(username);
  const { opening, choose, error } = useRolePicker();
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<unknown>();
  async function reset() {
    if (!window.confirm('Reset this demo? Your changes across all demo roles will be removed.'))
      return;
    setResetting(true);
    try {
      const res = await fetch('/demo-api/v1/reset', {
        method: 'POST',
        headers: { 'X-Requested-With': 'ProView' },
      });
      if (!res.ok) throw new Error('Reset failed');
      clearDemo();
      window.location.replace('/demo');
    } catch (cause) {
      setResetError(cause);
      setResetting(false);
    }
  }
  return (
    <div className="demo-bar">
      <div className="demo-tools">
        <strong>Demo</strong>
        <select
          aria-label="Switch demo role"
          value={opening || username}
          disabled={!!opening || resetting}
          onChange={(e) => {
            const next = demoRole(e.target.value);
            if (next) void choose(next);
          }}
        >
          {demoRoles.map((r) => (
            <option key={r.username} value={r.username}>
              {r.label}
            </option>
          ))}
        </select>
        <nav aria-label="Demo shortcuts">
          {role?.links.map(([label, url]) => (
            <Link key={url} prefetch={false} href={url}>
              {label}
            </Link>
          ))}
        </nav>
        <button
          className="text-button"
          type="button"
          disabled={!!opening || resetting}
          onClick={() => void reset()}
        >
          Reset demo
        </button>
      </div>
      {error || resetError ? <ErrorState error={error || resetError} /> : null}
    </div>
  );
}
