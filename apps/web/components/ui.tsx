'use client';

import { cloneElement, isValidElement, useId, type ReactNode } from 'react';
import { ApiError } from '@/lib/api/client';
import Alert from './upstream/Alert';

/** Console header adapted from OpenReview components/webfield/BasicHeader.js (AGPL-3.0-or-later). */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header" id="header">
      <div>
        <h1>{title}</h1>
        {eyebrow && <h3 className="eyebrow">{eyebrow}</h3>}
        {description && (
          <div className="description">
            <p>{description}</p>
          </div>
        )}
      </div>
      {actions && <div className="button-row">{actions}</div>}
    </header>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      <p className="empty-message">{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const message =
    error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
  const conflict = error instanceof ApiError && error.status === 409;
  return (
    <Alert color="error">
      <div>
        <strong>{conflict ? 'This content has changed' : 'Unable to complete this request'}</strong>
        <p>{message}</p>
        {conflict && (
          <>
            <p>
              Your changes have not been saved. Copy any unsaved text before loading the latest
              version.
            </p>
            <button
              className="button secondary"
              onClick={() => {
                if (window.confirm('Reload this page and discard unsaved edits?'))
                  window.location.reload();
              }}
            >
              Load latest version
            </button>
          </>
        )}
        {retry && (
          <button className="button secondary" onClick={retry}>
            Try again
          </button>
        )}
      </div>
    </Alert>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`status-badge status-${status.toLowerCase().replaceAll('_', '-')}`}>
      {status.replaceAll('_', ' ')}
    </span>
  );
}

export function Section({
  title,
  actions,
  children,
  id,
  className = '',
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`} id={id}>
      <div className="section-heading">
        <h2>{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Field header adapted from OpenReview components/EditorComponents/EditorComponentHeader.js:
 * title, required marker and description precede the control. */
export function Field({
  label,
  children,
  help,
  required,
}: {
  label: string;
  children: ReactNode;
  help?: string;
  /** Show the required marker when submission (not draft saving) requires a value. */
  required?: boolean;
}) {
  const generatedId = useId();
  const element = isValidElement<{ id?: string; required?: boolean; 'aria-describedby'?: string }>(
    children,
  )
    ? children
    : null;
  const id = element?.props.id ?? generatedId;
  const helpId = help ? `${id}-description` : undefined;
  const control = element
    ? cloneElement(element, {
        id,
        'aria-describedby':
          [element.props['aria-describedby'], helpId].filter(Boolean).join(' ') || undefined,
      })
    : children;
  return (
    <div className="field">
      <div className="field-title">
        <label htmlFor={id}>{label}</label>
        {(required ?? element?.props.required) && (
          <span className="required-field" aria-hidden="true">
            *
          </span>
        )}
      </div>
      {help && (
        <small className="field-description" id={helpId}>
          {help}
        </small>
      )}
      {control}
    </div>
  );
}
