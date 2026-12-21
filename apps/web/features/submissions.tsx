'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useSession } from '@/providers/session-provider';
import type { PageResult } from '@/lib/api/contracts';
import type { Project, Submission } from '@/lib/api/domain';
import { PageHeader, Section, EmptyState, StatusBadge, Field } from '@/components/ui';
import SpinnerButton from '@/components/upstream/SpinnerButton';
import {
  useResource,
  QueryState,
  useAction,
  itemsOf,
  dateTime,
  formText,
  formDate,
  AuthorizedPdf,
  dueDateStatus,
} from './shared';
import Table from '@/components/upstream/Table';
import { Icon } from '@/components/icon';
import { useBanner } from '@/components/banner';
import { ConferenceForum } from './conference-forum';
import { SubmissionReviews } from './reviews';
import { RebuttalPanel, DiscussionPanel } from './discussion';
import { GradePanel } from './grades';

/** Console layout adapted from OpenReview components/webfield/AuthorConsole.js, NoteSummary.js,
 * components/Tabs.js and the console-table styles (AGPL-3.0-or-later). */
function AuthorStages({ project }: { project: Project }) {
  const detail = useResource<Project>('project', `/projects/${project.id}`);
  const stages = detail.data ? (detail.data.stages ?? detail.data.offering.stages ?? []) : [];
  if (detail.isPending) return <span className="text-muted small">Loading…</span>;
  if (!stages.length) return <span className="text-muted">No submission stages</span>;
  return (
    <ul className="console-list">
      {stages.map((stage) => {
        const submission = (detail.data?.submissions ?? project.submissions).find(
          (s) => s.stageId === stage.id,
        );
        return (
          <li key={stage.id}>
            <strong>{stage.name}:</strong>{' '}
            {submission ? <StatusBadge status={submission.status} /> : <span>Not started</span>}
            <br />
            {submission ? (
              <Link prefetch={false} href={`/submissions/${submission.id}`}>
                {['UNDER_REVIEW', 'REBUTTAL_OPEN', 'REVIEW_COMPLETED', 'FINALIZED'].includes(
                  submission.status,
                )
                  ? 'Read Reviews'
                  : 'Open Submission'}
              </Link>
            ) : (
              <Link prefetch={false} href={`/projects/${project.id}`}>
                Start Submission
              </Link>
            )}
            <span className="text-muted small">
              {' '}
              · Due {dateTime(stage.submissionDeadline, project.offering.timezone)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function AuthorTasks({ projects }: { projects: Project[] }) {
  return (
    <>
      {projects.map((project) => (
        <AuthorProjectTasks key={project.id} project={project} />
      ))}
    </>
  );
}

function AuthorProjectTasks({ project }: { project: Project }) {
  const detail = useResource<Project>('project', `/projects/${project.id}`);
  if (!detail.data) return null;
  const tz = project.offering.timezone;
  const tasks = (detail.data.stages ?? detail.data.offering.stages ?? []).flatMap((stage) => {
    const submission = detail.data!.submissions.find((s) => s.stageId === stage.id);
    const href = submission ? `/submissions/${submission.id}` : `/projects/${project.id}`;
    return [
      {
        key: `${stage.id}:submission`,
        title: `${stage.name} Submission`,
        href,
        due: stage.submissionDeadline,
        completed: !!submission?.submittedVersionId,
      },
      ...(stage.allowRebuttal && stage.rebuttalDeadline
        ? [
            {
              key: `${stage.id}:rebuttal`,
              title: `${stage.name} Author Rebuttal`,
              href: submission ? `/submissions/${submission.id}#discussion` : href,
              due: stage.rebuttalDeadline,
              completed: ['REVIEW_COMPLETED', 'FINALIZED'].includes(submission?.status ?? ''),
            },
          ]
        : []),
    ];
  });
  return (
    <ul className="submissions-list task-list">
      {tasks.map((task) => (
        <li key={task.key} className={`note${task.completed ? ' completed' : ''}`}>
          <h4>
            <Link prefetch={false} href={task.href}>
              {task.title}
            </Link>
            {task.completed ? (
              <span className="completed-date">Completed</span>
            ) : (
              <span className={`duedate ${dueDateStatus(task.due)}`}>
                Due: {dateTime(task.due, tz)}
              </span>
            )}
          </h4>
          <div className="parent-title">
            <Icon name="share-alt" />
            <span className="title">
              <Link prefetch={false} href={`/projects/${project.id}`}>
                {project.title}
              </Link>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ProjectsPage() {
  const query = useResource<PageResult<Project> | Project[]>('projects', '/projects/mine');
  const [tab, setTab] = useState<'projects' | 'tasks'>('projects');
  useBanner({ href: '/dashboard', name: 'Homepage', kind: 'back' });
  return (
    <>
      <PageHeader
        title="Author Console"
        description="Your course projects and submissions. Open a submission to upload a PDF, read released reviews and write your rebuttal."
      />
      <div className="tabs" role="tablist" aria-label="Author console">
        <button
          role="tab"
          aria-selected={tab === 'projects'}
          className={`tab ${tab === 'projects' ? 'active' : ''}`}
          onClick={() => setTab('projects')}
        >
          Your Projects
        </button>
        <button
          role="tab"
          aria-selected={tab === 'tasks'}
          className={`tab ${tab === 'tasks' ? 'active' : ''}`}
          onClick={() => setTab('tasks')}
        >
          Author Tasks
        </button>
      </div>
      <div className="tab-pane" role="tabpanel">
        <QueryState query={query}>
          {(data) => {
            const projects = itemsOf(data);
            if (!projects.length)
              return <p className="empty-message">No projects to display at this time</p>;
            if (tab === 'tasks') return <AuthorTasks projects={projects} />;
            return (
              <Table
                caption="Your projects"
                className="console-table"
                headings={[
                  { id: 'number', content: '#', width: '55px' },
                  { id: 'summary', content: 'Project Summary', width: '40%' },
                  { id: 'stages', content: 'Submissions' },
                ]}
              >
                {projects.map((project, index) => (
                  <tr key={project.id}>
                    <td>
                      <strong className="note-number">{index + 1}</strong>
                    </td>
                    <td>
                      <div className="note console-summary">
                        <h4>
                          <Link prefetch={false} href={`/projects/${project.id}`}>
                            {project.title}
                          </Link>
                        </h4>
                        <div className="note-authors">{project.group.name}</div>
                        <p className="text-muted">
                          {project.offering.course.code} · {project.offering.semester}{' '}
                          {project.offering.academicYear}
                        </p>
                      </div>
                    </td>
                    <td>
                      <AuthorStages project={project} />
                    </td>
                  </tr>
                ))}
              </Table>
            );
          }}
        </QueryState>
      </div>
    </>
  );
}

export function ProjectPage({ id }: { id: string }) {
  const { api, user } = useSession();
  const action = useAction();
  const query = useResource<Project>('project', `/projects/${id}`);
  useBanner(
    query.data
      ? { href: `/offerings/${query.data.offering.id}`, name: query.data.offering.course.title }
      : null,
  );
  return (
    <QueryState query={query}>
      {(project) => (
        <>
          <header className="page-header venue-header" id="header">
            <div>
              <h1>{project.title}</h1>
              <h3>{project.group.name}</h3>
              <h4>
                <span>
                  <Icon name="globe" />
                  {project.offering.course.code} · {project.offering.semester}
                </span>
                <span>
                  <Icon name="user" />
                  {(() => {
                    const count = project.group.members.filter((m) => !m.leftAt).length;
                    return `${count} team ${count === 1 ? 'member' : 'members'}`;
                  })()}
                </span>
              </h4>
              {project.description && (
                <div className="description">
                  <p>{project.description}</p>
                </div>
              )}
            </div>
          </header>
          {action.feedback}
          <div className="content-grid">
            <Section title="Submission milestones">
              {(project.stages ?? project.offering.stages).map((stage) => {
                const submission = project.submissions.find((s) => s.stageId === stage.id);
                return (
                  <div className="list-row note" key={stage.id}>
                    <div className="row-content">
                      <h3>{stage.name}</h3>
                      <ul className="note-meta-info">
                        <li>
                          <span
                            className={`duedate ${submission?.submittedVersionId ? '' : dueDateStatus(stage.submissionDeadline)}`}
                          >
                            Due: {dateTime(stage.submissionDeadline, project.offering.timezone)}
                          </span>
                        </li>
                        {stage.allowReviews && <li>Peer review</li>}
                        {stage.allowRebuttal && <li>Author rebuttal</li>}
                        {submission && (
                          <li>
                            <StatusBadge status={submission.status} />
                          </li>
                        )}
                      </ul>
                    </div>
                    {submission ? (
                      <Link
                        prefetch={false}
                        className="button secondary small"
                        href={`/submissions/${submission.id}`}
                      >
                        Open submission →
                      </Link>
                    ) : user?.role === 'STUDENT' ? (
                      <button
                        className="button small"
                        disabled={action.pending}
                        onClick={() => {
                          void action
                            .run(
                              () =>
                                api.post<Submission>(`/projects/${id}/submissions`, {
                                  stageId: stage.id,
                                }),
                              'Submission created.',
                            )
                            .then((result) => {
                              // A new record needs a fresh document; a stalled RSC response must
                              // not strand the user on the project after a successful creation.
                              if (result) window.location.assign(`/submissions/${result.id}`);
                            });
                        }}
                      >
                        Start submission
                      </button>
                    ) : (
                      <span className="muted small">Not started</span>
                    )}
                  </div>
                );
              })}
            </Section>
            <Section title="Project team">
              {project.group.members
                .filter((m) => !m.leftAt)
                .map((m) => (
                  <div className="list-row" key={m.id}>
                    <span className="avatar">
                      {(m.user?.displayName ?? m.membership?.user.displayName ?? 'T').slice(0, 1)}
                    </span>
                    <div className="row-content">
                      <h3>
                        {m.user?.displayName ?? m.membership?.user.displayName ?? 'Team member'}
                      </h3>
                      <p className="muted">{project.group.name}</p>
                    </div>
                  </div>
                ))}
            </Section>
          </div>
        </>
      )}
    </QueryState>
  );
}

export function SubmissionPage({ id, showGrade = false }: { id: string; showGrade?: boolean }) {
  const { api, user } = useSession();
  const action = useAction();
  const query = useResource<Submission>('submission', `/submissions/${id}`);
  useBanner(
    query.data
      ? {
          href: `/offerings/${query.data.offering.id}`,
          name: `${query.data.offering.course.code} ${query.data.offering.semester}`,
        }
      : null,
  );
  const [tab, setTab] = useState(api.demo && showGrade ? 'Grade' : 'Document');
  const [workspace, setWorkspace] = useState(api.demo && showGrade);
  const [selectedId, setSelectedId] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showReopen, setShowReopen] = useState(false);
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setUploadProgress(0);
    const result = await action.run(
      () => api.upload<{ id: string }>(`/submissions/${id}/versions`, form, setUploadProgress),
      'PDF uploaded as a new version. Choose Submit version when it is ready for review.',
    );
    if (result) {
      setSelectedId(result.id);
      setShowUpload(false);
    }
  }
  return (
    <QueryState query={query}>
      {(submission) => {
        const currentId =
          selectedId ||
          submission.submittedVersionId ||
          submission.latestDraftVersionId ||
          submission.versions[0]?.id;
        const selected = submission.versions.find((v) => v.id === currentId);
        const can = (actionName: string) => submission.allowedActions.includes(actionName);
        const staff = user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN';
        const courseReader = submission.viewerContext === 'COURSE_READER';
        if (submission.stage.perReviewRebuttal && !workspace)
          return (
            <ConferenceForum
              submission={submission}
              openWorkspace={(name) => {
                setTab(name);
                setWorkspace(true);
              }}
            />
          );
        return (
          <>
            <div className="or-forum">
              {submission.stage.perReviewRebuttal && (
                <button className="text-button venue-link" onClick={() => setWorkspace(false)}>
                  ← Return to forum
                </button>
              )}
              <article className="forum-paper">
                <div className="paper-title">
                  <h1>{submission.project.title}</h1>
                  {submission.versions.length > 0 && (
                    <button onClick={() => setTab('Document')} aria-label="Open submission PDF">
                      PDF
                    </button>
                  )}
                </div>
                <h3 className="authors">
                  {(submission.project.group ?? submission.group)?.name ?? 'Project team'}
                </h3>
                <div className="paper-meta">
                  <span>
                    {submission.submittedAt
                      ? dateTime(submission.submittedAt, submission.offering.timezone)
                      : 'Not submitted'}
                  </span>
                  <span>
                    {submission.offering.course.code} {submission.offering.semester} ·{' '}
                    {submission.stage.name}
                  </span>
                  <StatusBadge status={submission.status} />
                  <button onClick={() => setTab('Version history')}>Revisions</button>
                  {can('UPLOAD_VERSION') && (
                    <button className="button small" onClick={() => setShowUpload(!showUpload)}>
                      ↑ Upload revision
                    </button>
                  )}
                </div>
                <p>
                  <strong>Submission deadline:</strong>{' '}
                  {dateTime(submission.stage.submissionDeadline, submission.offering.timezone)}
                </p>
                <p>
                  <strong>Current submitted version:</strong>{' '}
                  {submission.versions.find((v) => v.id === submission.submittedVersionId)
                    ?.versionNumber ?? 'None'}
                  {' · '}
                  <strong>Latest draft:</strong>{' '}
                  {submission.versions.find((v) => v.id === submission.latestDraftVersionId)
                    ?.versionNumber ?? 'None'}
                </p>
                {submission.reopenUntil && (
                  <p>
                    <strong>Reopened until:</strong>{' '}
                    {dateTime(submission.reopenUntil, submission.offering.timezone)}
                  </p>
                )}
                {submission.project.description && (
                  <p>
                    <strong>Abstract:</strong> {submission.project.description}
                  </p>
                )}
              </article>
            </div>
            {action.feedback}
            {showUpload && (
              <Section title="Upload a new PDF version">
                <form className="form-stack" onSubmit={(e) => void upload(e)}>
                  <Field
                    label="PDF document"
                    help="Uploading preserves every previous version. Upload does not submit the document."
                  >
                    <input type="file" name="file" accept="application/pdf,.pdf" required />
                  </Field>
                  <Field label="What changed?">
                    <textarea name="changeNote" maxLength={4000} required />
                  </Field>
                  {action.pending && (
                    <label className="field">
                      Upload progress: {uploadProgress}%
                      <progress value={uploadProgress} max={100} />
                    </label>
                  )}
                  <div className="form-actions">
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => setShowUpload(false)}
                    >
                      Cancel
                    </button>
                    <SpinnerButton type="submit" loading={action.pending}>
                      Upload PDF
                    </SpinnerButton>
                  </div>
                </form>
              </Section>
            )}
            <div className="tabs" role="tablist">
              {[
                'Document',
                'Reviews',
                ...(submission.stage.allowRebuttal ? ['Rebuttal'] : []),
                ...(courseReader ? [] : ['Discussion', 'Grade', 'Version history']),
              ].map((name) => (
                <button
                  key={name}
                  role="tab"
                  aria-selected={tab === name}
                  className={`tab ${tab === name ? 'active' : ''}`}
                  onClick={() => setTab(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            {tab === 'Document' && (
              <Section
                title={selected ? `Document · version ${selected.versionNumber}` : 'Document'}
                actions={
                  <div className="button-row">
                    {submission.versions.length > 0 && (
                      <select
                        aria-label="Choose document version"
                        value={currentId}
                        onChange={(e) => setSelectedId(e.target.value)}
                      >
                        {submission.versions.map((v) => (
                          <option key={v.id} value={v.id}>
                            Version {v.versionNumber}
                            {v.id === submission.submittedVersionId ? ' · submitted' : ''}
                          </option>
                        ))}
                      </select>
                    )}
                    {can('SUBMIT') && selected && (
                      <SpinnerButton
                        loading={action.pending}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Submit version ${selected.versionNumber} for ${submission.stage.name}? This version will become the official submission.`,
                            )
                          )
                            void action.run(
                              () =>
                                api.post(`/submissions/${id}/submit`, {
                                  versionId: selected.id,
                                  revision: submission.revision,
                                }),
                              'Version submitted.',
                            );
                        }}
                      >
                        Submit version {selected.versionNumber}
                      </SpinnerButton>
                    )}
                  </div>
                }
              >
                {selected ? (
                  <AuthorizedPdf
                    key={currentId}
                    path={`/versions/${currentId}/file`}
                    title={`${submission.project.title} v${selected.versionNumber}`}
                    download
                  />
                ) : (
                  <EmptyState
                    title="No document uploaded"
                    description="Upload your project PDF to create the first version. Your team can review it before submission."
                  />
                )}
              </Section>
            )}
            {tab === 'Reviews' && <SubmissionReviews submission={submission} />}
            {tab === 'Rebuttal' && <RebuttalPanel submission={submission} />}
            {tab === 'Discussion' && <DiscussionPanel submissionId={id} />}
            {tab === 'Grade' && <GradePanel submission={submission} />}
            {tab === 'Version history' && (
              <Section title="Version history">
                {submission.versions.map((version) => (
                  <div className="timeline-item" key={version.id}>
                    <div className="section-heading">
                      <h3>
                        Version {version.versionNumber}{' '}
                        {version.id === submission.submittedVersionId && (
                          <StatusBadge status="SUBMITTED" />
                        )}
                      </h3>
                      <button
                        className="text-button"
                        onClick={() => {
                          setSelectedId(version.id);
                          setTab('Document');
                        }}
                      >
                        View PDF
                      </button>
                    </div>
                    <p className="muted">
                      {dateTime(version.uploadedAt, submission.offering.timezone)} ·{' '}
                      {version.file?.displayName}
                    </p>
                    <p className="review-content">{version.changeNote}</p>
                    {version.file?.sha256 && (
                      <p className="small muted" style={{ overflowWrap: 'anywhere' }}>
                        SHA-256: {version.file.sha256}
                      </p>
                    )}
                  </div>
                ))}
              </Section>
            )}
            {can('FINALIZE_INPUT') && (
              <div className="button-row">
                <SpinnerButton
                  loading={action.pending}
                  onClick={() => {
                    if (
                      window.confirm('Lock submission input and complete this stage for grading?')
                    )
                      void action.run(
                        () =>
                          api.post(`/submissions/${id}/finalize-input`, {
                            revision: submission.revision,
                          }),
                        'Submission input finalized.',
                      );
                  }}
                >
                  Finalize input for grading
                </SpinnerButton>
              </div>
            )}
            {staff && can('REOPEN') && (
              <div className="button-row">
                <button className="text-button" onClick={() => setShowReopen(!showReopen)}>
                  Reopen submission window
                </button>
              </div>
            )}
            {showReopen && (
              <Section title="Reopen submission">
                <form
                  className="form-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      window.confirm(
                        'Reopen this submission? The reason and new deadline will be recorded.',
                      )
                    )
                      void action.run(
                        () =>
                          api.post(`/submissions/${id}/reopen`, {
                            revision: submission.revision,
                            reason: formText(f, 'reason'),
                            until: formDate(f, 'until', submission.offering.timezone),
                          }),
                        'Submission window reopened.',
                      );
                  }}
                >
                  <Field label="Reason">
                    <textarea name="reason" required />
                  </Field>
                  <Field
                    label="Allow changes until"
                    help={`Time in ${submission.offering.timezone}`}
                  >
                    <input type="datetime-local" name="until" required />
                  </Field>
                  <SpinnerButton type="submit" loading={action.pending}>
                    Reopen
                  </SpinnerButton>
                </form>
              </Section>
            )}
          </>
        );
      }}
    </QueryState>
  );
}
