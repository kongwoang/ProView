'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSession } from '@/providers/session-provider';
import { authApi } from '@/lib/api/auth';
import type { PageResult } from '@/lib/api/contracts';
import type { Notification } from '@/lib/api/domain';
import { Field } from '@/components/ui';
import Table from '@/components/upstream/Table';
import SpinnerButton from '@/components/upstream/SpinnerButton';
import PaginationLinks from '@/components/upstream/PaginationLinks';
import { useResource, QueryState, useAction, dateTime, formText } from './shared';

/** Inbox layout adapted from OpenReview app/notifications/page.js, NotificationsTable.js,
 * Notifications.module.scss and styles/components/messages-table.scss (AGPL-3.0-or-later). */
export function NotificationsPage() {
  const { api, user } = useSession();
  const action = useAction();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string[]>([]);
  const query = useResource<PageResult<Notification> & { unread: number }>(
    'notifications',
    `/notifications?page=${page}&pageSize=25`,
  );
  function toggle(notification: Notification) {
    const expanded = open.includes(notification.id);
    setOpen(expanded ? open.filter((id) => id !== notification.id) : [...open, notification.id]);
    if (!expanded && !notification.readAt)
      void action.run(
        () => api.post(`/notifications/${notification.id}/read`),
        'Message marked as viewed.',
      );
  }
  return (
    <>
      <header className="page-header" id="header">
        <div>
          <h1>Notifications</h1>
        </div>
      </header>
      {action.error ? action.feedback : null}
      <QueryState query={query}>
        {(data) => (
          <div className="notifications-layout">
            <div className="filters-col">
              <Table
                caption="Inboxes"
                className="filters-table"
                headings={[{ id: 'inboxes', content: 'Inboxes' }]}
              >
                <tr>
                  <td>
                    <ul className="inbox-list">
                      <li>
                        <button aria-pressed="true" title={user?.email}>
                          <span>{user?.email ?? 'Your inbox'}</span>
                          {data.unread > 0 && <span className="badge">{data.unread}</span>}
                        </button>
                      </li>
                    </ul>
                  </td>
                </tr>
              </Table>
            </div>
            <div className="messages-col">
              <Table
                caption="Message details"
                className="messages-table"
                headings={[
                  {
                    id: 'details',
                    content: (
                      <div>
                        <span>Message Details</span>
                        <button
                          className="button secondary small"
                          disabled={action.pending || data.unread === 0}
                          onClick={() =>
                            void action.run(
                              () => api.post('/notifications/read-all'),
                              'All notifications marked as read.',
                            )
                          }
                        >
                          Mark All Read
                        </button>
                      </div>
                    ),
                  },
                ]}
              >
                {data.items.length ? (
                  data.items.map((notification) => {
                    const expanded = open.includes(notification.id);
                    const internal =
                      notification.targetUrl?.startsWith('/') &&
                      !notification.targetUrl.startsWith('//');
                    return (
                      <tr key={notification.id}>
                        <td className={notification.readAt ? 'viewed' : undefined}>
                          <div className="message-header">
                            <span
                              className={`message-status ${notification.readAt ? '' : 'unread'}`}
                            >
                              {notification.type
                                .toLowerCase()
                                .split('_')
                                .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                                .join(' ')}
                              {notification.readAt ? ', Viewed' : ', Unread'}
                            </span>
                            <span className="message-sent">
                              Sent: {dateTime(notification.createdAt)}
                            </span>
                          </div>
                          <div className="message-title">
                            <h4>
                              {internal ? (
                                <Link prefetch={false} href={notification.targetUrl!}>
                                  {notification.title}
                                </Link>
                              ) : (
                                notification.title
                              )}
                            </h4>
                          </div>
                          <button
                            className="text-button collapse-toggle"
                            aria-expanded={expanded}
                            onClick={() => toggle(notification)}
                          >
                            {expanded ? 'Hide Message' : 'Show Message'}
                          </button>
                          {expanded && <div className="message-body">{notification.body}</div>}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td>
                      <p className="empty-message">No messages to display</p>
                    </td>
                  </tr>
                )}
              </Table>
              <PaginationLinks
                currentPage={page}
                itemsPerPage={25}
                totalCount={data.total}
                setCurrentPage={setPage}
              />
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}

interface AcademicProject {
  id: string;
  title: string;
  offering: { semester: string; course: { code: string; title: string } };
  submissions: { id: string; stage: { name: string }; grade: { overall: number | null } | null }[];
}

/** Profile layout adapted from OpenReview app/profile/Profile.js, components/profile/
 * ProfileViewSection.js and Profile.module.scss (AGPL-3.0-or-later). */
export function ProfilePage() {
  const { user, api, reloadUser, logout } = useSession();
  const [historyPage, setHistoryPage] = useState(1);
  const history = useResource<PageResult<AcademicProject>>(
    'profile-history',
    `/archive/own?page=${historyPage}&pageSize=5`,
    user?.role === 'STUDENT',
  );
  const action = useAction();
  if (!user) return null;
  const role = user.role.charAt(0) + user.role.slice(1).toLowerCase();
  return (
    <>
      <header className="page-header profile-header" id="header">
        <div>
          <h1>{user.displayName}</h1>
          <h4 className="pronouns">
            {role} · {user.email}
          </h4>
        </div>
      </header>
      {action.feedback}
      <div className={user.role === 'STUDENT' ? 'content-grid profile-grid' : 'profile-grid'}>
        <div className="profile-sections">
          <form
            key={`${user.displayName}:${user.email}`}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void action.run(async () => {
                const result = await authApi(api).updateProfile({
                  displayName: formText(f, 'displayName'),
                  email: formText(f, 'email'),
                });
                await reloadUser();
                return result;
              }, 'Your profile has been updated.');
            }}
          >
            <section>
              <h4>Names</h4>
              <p className="instructions hint">
                How your name appears to course staff and, when reviews are named, to other teams.
              </p>
              <div className="form-stack">
                <Field label="Display name">
                  <input
                    name="displayName"
                    required
                    maxLength={120}
                    defaultValue={user.displayName}
                  />
                </Field>
                <Field label="Username" help="Usernames are assigned by an administrator.">
                  <input value={user.username} disabled readOnly />
                </Field>
              </div>
            </section>
            <section>
              <h4>Emails</h4>
              <p className="instructions hint">
                Used to sign in and to identify your notifications inbox.
              </p>
              <Field label="Email">
                <input name="email" type="email" required defaultValue={user.email} />
              </Field>
            </section>
            <section>
              <h4>Role</h4>
              <dl className="profile-field">
                <dt>Account role</dt>
                <dd>{role}</dd>
              </dl>
              <p className="hint">Contact an administrator for role changes.</p>
            </section>
            <div className="form-actions">
              <SpinnerButton type="submit" loading={action.pending}>
                Save Profile Changes
              </SpinnerButton>
            </div>
          </form>
          <section id="password">
            <h4>Security Settings</h4>
            <p className="instructions hint">
              Changing your password signs out every active session, including this one.
            </p>
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void action.run(async () => {
                  await authApi(api).changePassword(
                    formText(f, 'currentPassword'),
                    formText(f, 'newPassword'),
                  );
                  await logout();
                  return true;
                }, 'Password changed. Sign in again with your new password.');
              }}
            >
              <Field label="Current password">
                <input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </Field>
              <Field label="New password" help="Use at least 12 characters.">
                <input
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={256}
                  required
                />
              </Field>
              <div className="form-actions">
                <SpinnerButton type="submit" loading={action.pending}>
                  Change password
                </SpinnerButton>
              </div>
            </form>
          </section>
        </div>
        {user.role === 'STUDENT' && (
          <div className="profile-sections publications-section">
            <section>
              <h4>Academic History</h4>
              <p className="instructions hint">
                Past project work remains available through historical group membership.
              </p>
              <QueryState query={history}>
                {(data) => (
                  <>
                    {data.items.length ? (
                      <ul className="submissions-list publications-list">
                        {data.items.map((project) => (
                          <li className="note" key={project.id}>
                            <h4>{project.title}</h4>
                            <div className="note-authors">{project.offering.course.title}</div>
                            <ul className="note-meta-info">
                              <li>{project.offering.course.code}</li>
                              <li>{project.offering.semester}</li>
                              {project.submissions
                                .filter((submission) => submission.grade)
                                .map((submission) => (
                                  <li key={submission.id}>
                                    {submission.stage.name} · Published grade:{' '}
                                    <strong>{submission.grade!.overall ?? '—'} / 10</strong>
                                  </li>
                                ))}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="empty-message">No completed projects yet.</p>
                    )}
                    <PaginationLinks
                      currentPage={historyPage}
                      itemsPerPage={5}
                      totalCount={data.total}
                      setCurrentPage={setHistoryPage}
                    />
                  </>
                )}
              </QueryState>
              <Link href="/archive">View my project archive</Link>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
