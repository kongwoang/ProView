'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useSession } from '@/providers/session-provider';
import type { PageResult } from '@/lib/api/contracts';
import type {
  Course,
  Offering,
  Project,
  Member,
  Group,
  Stage,
  RubricRevision,
  PeerFeedbackMode,
  FeedbackAudience,
} from '@/lib/api/domain';
import { peerFeedbackModeLabel, feedbackAudienceLabel } from '@/lib/api/domain';
import { PageHeader, Section, Field, EmptyState, StatusBadge } from '@/components/ui';
import Table from '@/components/upstream/Table';
import { Icon } from '@/components/icon';
import { useBanner } from '@/components/banner';
import SpinnerButton from '@/components/upstream/SpinnerButton';
import PaginationLinks from '@/components/upstream/PaginationLinks';
import {
  useResource,
  useAction,
  QueryState,
  itemsOf,
  dateTime,
  dateInput,
  formText,
  formNumber,
  formDate,
  dueDateStatus,
} from './shared';

export function CoursesPage() {
  const { user, api } = useSession();
  const [page, setPage] = useState(1);
  const searchFromUrl = useSearchParams().get('search') ?? '';
  const [search, setSearch] = useState(searchFromUrl);
  useEffect(() => {
    setSearch(searchFromUrl);
    setPage(1);
  }, [searchFromUrl]);
  const [create, setCreate] = useState(false);
  const [copySearch, setCopySearch] = useState('');
  const copySources = useResource<PageResult<Offering>>(
    'copy-sources',
    `/offerings?pageSize=100&search=${encodeURIComponent(copySearch)}`,
    create,
  );
  const offerings = useResource<PageResult<Offering>>(
    'offerings',
    `/offerings?page=${page}&pageSize=12&search=${encodeURIComponent(search)}`,
  );
  const catalog = useResource<PageResult<Course>>('courses', '/courses?pageSize=100');
  const instructors = useResource<PageResult<import('@/lib/api/contracts').SessionUser>>(
    'instructors',
    '/users?pageSize=100',
    user?.role === 'ADMIN',
  );
  const action = useAction();
  const staff = user?.role !== 'STUDENT';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await action.run(
      () =>
        api.post<Offering>('/offerings', {
          ...(user?.role === 'ADMIN'
            ? { instructorIds: form.getAll('instructorIds').map(String) }
            : {}),
          courseId: formText(form, 'courseId'),
          semester: formText(form, 'semester'),
          academicYear: formText(form, 'academicYear'),
          termStartAt: formDate(form, 'termStartAt', formText(form, 'timezone')),
          termEndAt: formDate(form, 'termEndAt', formText(form, 'timezone')),
          timezone: formText(form, 'timezone'),
          anonymityMode: formText(form, 'anonymityMode'),
          ...(formText(form, 'copyFromOfferingId')
            ? { copyFromOfferingId: formText(form, 'copyFromOfferingId') }
            : {}),
        }),
      'Course offering created.',
    );
    if (result) setCreate(false);
  }
  return (
    <>
      <PageHeader
        title="Course Offerings"
        description="Course offerings you belong to. Each offering has its own homepage with milestones, project groups and consoles."
        actions={
          staff ? (
            <button className="button" onClick={() => setCreate(!create)}>
              + New offering
            </button>
          ) : undefined
        }
      />
      {action.feedback}
      {create && (
        <Section title="Create a course offering">
          <form className="form-stack" onSubmit={(event) => void submit(event)}>
            <div className="form-grid">
              <Field label="Course">
                <select name="courseId" required>
                  <option value="">Choose from catalog</option>
                  {itemsOf(catalog.data).map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} — {course.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Semester">
                <input name="semester" required placeholder="Fall" />
              </Field>
              <Field label="Academic year">
                <input name="academicYear" required placeholder="2026–2027" />
              </Field>
              <Field label="Timezone">
                <input name="timezone" defaultValue="Asia/Ho_Chi_Minh" required />
              </Field>
              <Field label="Term starts" help="Times use the offering timezone entered above.">
                <input name="termStartAt" type="datetime-local" required />
              </Field>
              <Field label="Term ends" help="Times use the offering timezone entered above.">
                <input name="termEndAt" type="datetime-local" required />
              </Field>
              <Field label="Reviewer identities to authors">
                <select name="anonymityMode">
                  <option value="ANONYMOUS_TO_AUTHORS">Anonymous</option>
                  <option value="NAMED">Named</option>
                </select>
              </Field>
              <Field
                label="Find source offering"
                help="Search by course or semester to copy an older offering."
              >
                <input
                  value={copySearch}
                  onChange={(event) => setCopySearch(event.target.value)}
                  placeholder="Course or semester…"
                />
              </Field>
              <QueryState query={copySources}>
                {(sources) => (
                  <Field label="Copy configuration from">
                    <select name="copyFromOfferingId">
                      <option value="">Start with default stages</option>
                      {sources.items.map((o) => (
                        <option value={o.id} key={o.id}>
                          {o.course.code} · {o.semester} {o.academicYear}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              </QueryState>
            </div>
            {user?.role === 'ADMIN' && (
              <fieldset>
                <legend>Assigned instructors</legend>
                {instructors.data?.items
                  .filter((u) => u.role === 'INSTRUCTOR')
                  .map((u) => (
                    <label className="check-field" key={u.id}>
                      <input type="checkbox" name="instructorIds" value={u.id} />
                      {u.displayName}
                    </label>
                  ))}
              </fieldset>
            )}
            <div className="form-actions">
              <SpinnerButton type="submit" loading={action.pending}>
                Create offering
              </SpinnerButton>
            </div>
          </form>
        </Section>
      )}
      <div className="filters">
        <input
          className="filter-input"
          aria-label="Search courses"
          placeholder="Search courses…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <QueryState query={offerings}>
        {(data) => (
          <>
            {data.items.length ? (
              <ul className="conferences venue-directory">
                {data.items.map((offering) => (
                  <li key={offering.id}>
                    <h2>
                      <Link prefetch={false} href={`/offerings/${offering.id}`}>
                        {offering.course.title}
                      </Link>
                    </h2>
                    <p className="text-muted">
                      {offering.course.code} · {offering.semester} {offering.academicYear} ·{' '}
                      {offering.timezone} <StatusBadge status={offering.status} />
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No courses yet"
                description="Your course offerings will appear here when you are enrolled."
              />
            )}
            <PaginationLinks
              currentPage={page}
              itemsPerPage={12}
              totalCount={data.total}
              setCurrentPage={setPage}
            />
          </>
        )}
      </QueryState>
    </>
  );
}

export function OfferingPage({ id }: { id: string }) {
  const { user, api } = useSession();
  const query = useResource<Offering>('offering', `/offerings/${id}`);
  const [tab, setTab] = useState(user?.role === 'ADMIN' ? 'Milestones' : 'Your Consoles');
  const action = useAction();
  const staff = user?.role !== 'STUDENT';
  useBanner({ href: '/courses', name: 'Course Offerings', kind: 'back' });
  const projects = useResource<Project[]>('projects', '/projects/mine', !staff);
  return (
    <QueryState query={query}>
      {(offering) => (
        <>
          <header className="page-header venue-header" id="header">
            <div>
              <h1>{offering.course.title}</h1>
              <h3>
                {offering.course.code} · {offering.semester} {offering.academicYear}
              </h3>
              <h4>
                <span className="venue-location">
                  <Icon name="globe" />
                  {offering.timezone}
                </span>
                <span className="venue-date">
                  <Icon name="calendar" />
                  {new Intl.DateTimeFormat('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    timeZone: offering.timezone,
                  }).formatRange(new Date(offering.termStartAt), new Date(offering.termEndAt))}
                </span>
                <span className="venue-info">
                  <Icon name="eye-open" />
                  {offering.anonymityMode === 'NAMED'
                    ? 'Named reviews'
                    : 'Reviewers anonymous to authors'}
                </span>
                <span>
                  <StatusBadge status={offering.status} />
                </span>
              </h4>
              <div className="description">
                <p>
                  {offering.course.description ||
                    'Work with your team to submit, review, and improve your course projects.'}
                </p>
                <p>
                  Reviewer identities are{' '}
                  {offering.anonymityMode === 'NAMED'
                    ? 'visible to authors'
                    : 'anonymous to authors'}
                  . Instructors can always see reviewer identities.
                </p>
              </div>
            </div>
          </header>
          <div className="tabs" role="tablist">
            {[
              ...(user?.role === 'ADMIN' ? [] : ['Your Consoles']),
              'Milestones',
              ...(offering.stages.some((stage) => stage.feedbackAudience === 'OFFERING_MEMBERS')
                ? ['Released Feedback']
                : []),
              ...(staff ? ['Roster', 'Groups', 'Stages & rubrics', 'Settings'] : ['Groups']),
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
          {action.feedback}
          {tab === 'Your Consoles' && (
            <div className="tab-pane" role="tabpanel">
              <ul className="venues-list">
                {staff ? (
                  <>
                    <li>
                      <Link prefetch={false} href="/review-management">
                        Review Management Console
                      </Link>
                    </li>
                    <li>
                      <Link prefetch={false} href="/grading">
                        Grading Console
                      </Link>
                    </li>
                    <li>
                      <Link prefetch={false} href="/similarity-checks">
                        Similarity Check Console
                      </Link>
                    </li>
                    <li>
                      <Link prefetch={false} href="/archive">
                        Reference Archive
                      </Link>
                    </li>
                  </>
                ) : (
                  <>
                    <QueryState query={projects}>
                      {(rows) => {
                        const mine = rows.filter((p) => p.offering.id === id);
                        return (
                          <>
                            <li>
                              <Link
                                prefetch={false}
                                href={mine.length === 1 ? `/projects/${mine[0]!.id}` : '/projects'}
                              >
                                Author Console
                              </Link>
                            </li>
                            {mine.flatMap((p) =>
                              p.submissions
                                .filter(
                                  (s) =>
                                    offering.stages.find((stage) => stage.id === s.stageId)
                                      ?.perReviewRebuttal,
                                )
                                .map((s) => (
                                  <li key={s.id}>
                                    <Link prefetch={false} href={`/submissions/${s.id}#discussion`}>
                                      {
                                        offering.stages.find((stage) => stage.id === s.stageId)
                                          ?.name
                                      }{' '}
                                      Reviews &amp; Rebuttal
                                    </Link>
                                  </li>
                                )),
                            )}
                          </>
                        );
                      }}
                    </QueryState>
                    <li>
                      <Link prefetch={false} href="/reviews">
                        Reviewer Console
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>
          )}
          {tab === 'Milestones' && (
            <div className="tab-pane" role="tabpanel">
              <ul className="submissions-list">
                {offering.stages.map((stage) => (
                  <li className="note" key={stage.id}>
                    <h4>
                      {stage.name}
                      <span className={`duedate ${dueDateStatus(stage.submissionDeadline)}`}>
                        Due: {dateTime(stage.submissionDeadline, offering.timezone)}
                      </span>
                    </h4>
                    <ul className="note-meta-info">
                      <li>Opens {dateTime(stage.openAt, offering.timezone)}</li>
                      {stage.allowReviews && (
                        <li>
                          Review deadline: {dateTime(stage.reviewDeadline, offering.timezone)}
                        </li>
                      )}
                      {stage.allowRebuttal && (
                        <li>
                          Rebuttal deadline: {dateTime(stage.rebuttalDeadline, offering.timezone)}
                        </li>
                      )}
                    </ul>
                    <div className="note-meta-info">
                      <span>
                        {stage.allowReviews
                          ? `Peer review: ${peerFeedbackModeLabel[stage.peerFeedbackMode ?? 'COMMENTS_ONLY'].toLowerCase()}`
                          : 'No peer review'}
                      </span>
                      {stage.allowReviews && stage.feedbackAudience === 'OFFERING_MEMBERS' && (
                        <span>Released feedback visible to the class</span>
                      )}
                      {stage.allowRebuttal && <span>Author rebuttal</span>}
                      {stage.requireSimilarityCheck && <span>Similarity check required</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {tab === 'Released Feedback' && <ReleasedFeedback offering={offering} />}
          {tab === 'Roster' && staff && <Roster offeringId={id} />}
          {tab === 'Groups' && <Groups offeringId={id} staff={staff} />}
          {tab === 'Stages & rubrics' && staff && <StageSettings offering={offering} />}
          {tab === 'Settings' && staff && (
            <Section title="Offering settings">
              <form
                className="form-stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  if (
                    window.confirm(
                      'Apply these course settings? Changing the status may close student workflows.',
                    )
                  )
                    void action.run(() =>
                      api.patch(`/offerings/${id}`, {
                        revision: offering.revision,
                        status: formText(form, 'status'),
                        anonymityMode: formText(form, 'anonymityMode'),
                      }),
                    );
                }}
              >
                <Field label="Status">
                  <select name="status" defaultValue={offering.status}>
                    {['DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED'].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Reviewer identities">
                  <select name="anonymityMode" defaultValue={offering.anonymityMode}>
                    <option value="NAMED">Named</option>
                    <option value="ANONYMOUS_TO_AUTHORS">Anonymous to authors</option>
                  </select>
                </Field>
                <SpinnerButton type="submit" loading={action.pending}>
                  Save settings
                </SpinnerButton>
              </form>
            </Section>
          )}
        </>
      )}
    </QueryState>
  );
}

interface ReleasedFeedbackItem {
  id: string;
  status: string;
  reviewsReleasedAt: string;
  reviewCount: number;
  project: { id: string; title: string; groupName: string };
  stage: { id: string; name: string; peerFeedbackMode: PeerFeedbackMode };
}

/**
 * Course-visible feedback (stage audience OFFERING_MEMBERS): every current
 * member of the offering can read released reviews and finalized responses.
 * Layout follows the OpenReview venue "submissions" tab list.
 */
function ReleasedFeedback({ offering }: { offering: Offering }) {
  const query = useResource<{ items: ReleasedFeedbackItem[] }>(
    'released-feedback',
    `/offerings/${offering.id}/released-feedback`,
  );
  return (
    <div className="tab-pane" role="tabpanel">
      <p className="muted small">
        Stages configured with the class-wide audience publish reviews here after the instructor
        releases them. Reviewer identities follow the offering&apos;s anonymity setting.
      </p>
      <QueryState query={query}>
        {(data) =>
          data.items.length === 0 ? (
            <p className="muted">No feedback has been released to the class yet.</p>
          ) : (
            <ul className="submissions-list">
              {data.items.map((item) => (
                <li className="note" key={item.id}>
                  <h4>
                    <Link prefetch={false} href={`/submissions/${item.id}`}>
                      {item.project.title}
                    </Link>
                  </h4>
                  <div className="note-authors">{item.project.groupName}</div>
                  <div className="note-meta-info">
                    <span>{item.stage.name}</span>
                    <span>
                      {item.reviewCount} released review{item.reviewCount === 1 ? '' : 's'}
                    </span>
                    <span>{peerFeedbackModeLabel[item.stage.peerFeedbackMode]}</span>
                    <span>Released {dateTime(item.reviewsReleasedAt, offering.timezone)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </div>
  );
}

function Roster({ offeringId }: { offeringId: string }) {
  const { api } = useSession();
  const action = useAction();
  const roster = useResource<PageResult<Member> | Member[]>(
    'roster',
    `/offerings/${offeringId}/roster`,
  );
  const [preview, setPreview] = useState<{
    previewId: string;
    rows: { row: number; email: string; action: string; error?: string }[];
    summary: { total: number; add: number; existing: number; errors: number };
  } | null>(null);
  return (
    <>
      {action.feedback}
      <div className="two-column">
        <Section title="Add a member">
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void action.run(() =>
                api.post(`/offerings/${offeringId}/roster`, {
                  email: formText(f, 'email'),
                  role: formText(f, 'role'),
                }),
              );
            }}
          >
            <Field label="Account email">
              <input name="email" type="email" required />
            </Field>
            <Field label="Course role">
              <select name="role">
                <option value="STUDENT">Student</option>
                <option value="INSTRUCTOR">Instructor</option>
              </select>
            </Field>
            <SpinnerButton loading={action.pending} type="submit">
              Add member
            </SpinnerButton>
          </form>
        </Section>
        <Section title="Import a roster">
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void action
                .run(
                  () =>
                    api.post<NonNullable<typeof preview>>(
                      `/offerings/${offeringId}/roster/preview`,
                      { csv: formText(f, 'csv') },
                    ),
                  'CSV validated. Review the preview before importing.',
                )
                .then((result) => {
                  if (result) setPreview(result);
                });
            }}
          >
            <Field
              label="CSV content"
              help="Use an email column and optional role column. Accounts must already exist."
            >
              <textarea
                name="csv"
                required
                placeholder={'email,role\nstudent@example.edu,STUDENT'}
              />
            </Field>
            <SpinnerButton type="submit" loading={action.pending}>
              Validate CSV
            </SpinnerButton>
          </form>
          {preview && (
            <div className="inline-info">
              {preview.rows?.map((row, i) => (
                <p key={i}>
                  Row {row.row}: {row.email} · {row.action}
                  {row.error ? ` — ${row.error}` : ''}
                </p>
              ))}
              {preview.summary.errors === 0 && (
                <button
                  className="button"
                  disabled={action.pending}
                  onClick={() => {
                    if (window.confirm('Import this validated roster?'))
                      void action
                        .run(
                          () =>
                            api.post(`/offerings/${offeringId}/roster/import`, {
                              previewId: preview.previewId,
                            }),
                          'Roster imported.',
                        )
                        .then(() => setPreview(null));
                  }}
                >
                  Commit import
                </button>
              )}
            </div>
          )}
        </Section>
      </div>
      <Section title="Course members">
        <QueryState query={roster}>
          {(data) => (
            <Table
              caption="Course roster"
              headings={[
                { id: 'name', content: 'Member' },
                { id: 'role', content: 'Role' },
                { id: 'state', content: 'Membership' },
                { id: 'actions', content: 'Actions' },
              ]}
            >
              {itemsOf(data).map((member) => (
                <tr key={member.id}>
                  <td>
                    <strong>{member.user.displayName}</strong>
                    <p>{member.user.email}</p>
                  </td>
                  <td>{member.role}</td>
                  <td>{member.endedAt ? 'Ended' : 'Active'}</td>
                  <td>
                    {!member.endedAt && (
                      <button
                        className="button secondary"
                        disabled={action.pending}
                        onClick={() => {
                          if (
                            window.confirm(
                              `End ${member.user.displayName}’s membership? Historical work is preserved.`,
                            )
                          )
                            void action.run(
                              () => api.delete(`/offerings/${offeringId}/roster/${member.id}`),
                              'Membership ended.',
                            );
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </QueryState>
      </Section>
    </>
  );
}

function Groups({ offeringId, staff }: { offeringId: string; staff: boolean }) {
  const { api } = useSession();
  const action = useAction();
  const groups = useResource<PageResult<Group> | Group[]>(
    'groups',
    `/offerings/${offeringId}/groups`,
  );
  const roster = useResource<PageResult<Member> | Member[]>(
    'roster',
    `/offerings/${offeringId}/roster`,
    staff,
  );
  const [edit, setEdit] = useState<Group | 'new' | null>(null);
  const selected = typeof edit === 'object' ? edit : null;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const data = {
      name: formText(f, 'name'),
      title: formText(f, 'title'),
      description: formText(f, 'description'),
      memberIds: f.getAll('memberIds').map(String),
    };
    const result = await action.run(
      () =>
        selected
          ? api.patch(`/groups/${selected.id}`, { ...data, revision: selected.revision })
          : api.post(`/offerings/${offeringId}/groups`, data),
      'Group saved.',
    );
    if (result) setEdit(null);
  }
  return (
    <>
      {action.feedback}
      <Section
        title="Project groups"
        actions={
          staff ? (
            <button className="button small" onClick={() => setEdit('new')}>
              + Create group
            </button>
          ) : undefined
        }
      >
        {edit && (
          <form
            key={selected?.id ?? 'new'}
            className="form-stack panel"
            onSubmit={(e) => void submit(e)}
          >
            <div className="form-grid">
              <Field label="Group name">
                <input name="name" required defaultValue={selected?.name} />
              </Field>
              <Field label="Project title">
                <input name="title" required defaultValue={selected?.project?.title} />
              </Field>
            </div>
            <Field label="Project description">
              <textarea name="description" defaultValue={selected?.project?.description} />
            </Field>
            <fieldset>
              <legend>Team members</legend>
              {itemsOf(roster.data)
                .filter((m) => m.role === 'STUDENT' && !m.endedAt)
                .map((m) => (
                  <label className="check-field" key={m.id}>
                    <input
                      type="checkbox"
                      name="memberIds"
                      value={m.userId}
                      defaultChecked={selected?.members.some(
                        (gm) => gm.userId === m.userId && !gm.leftAt,
                      )}
                    />
                    {m.user.displayName} ({m.user.email})
                  </label>
                ))}
            </fieldset>
            {selected?.membershipLockedAt && (
              <p className="muted small">
                Membership has historical submissions. Changes may require an explicit correction
                supported by the backend.
              </p>
            )}
            <div className="form-actions">
              <button className="button secondary" type="button" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <SpinnerButton type="submit" loading={action.pending}>
                Save group
              </SpinnerButton>
            </div>
          </form>
        )}
        <QueryState query={groups}>
          {(data) =>
            itemsOf(data).length ? (
              <div className="cards-grid">
                {itemsOf(data).map((group) => (
                  <article className="project-card" key={group.id}>
                    <div className="section-heading">
                      <h3>{group.name}</h3>
                      {staff && (
                        <button className="text-button" onClick={() => setEdit(group)}>
                          Edit
                        </button>
                      )}
                    </div>
                    {group.project && (
                      <h3>
                        <Link prefetch={false} href={`/projects/${group.project.id}`}>
                          {group.project.title}
                        </Link>
                      </h3>
                    )}
                    <p className="muted small">
                      {group.members
                        .filter((m) => !m.leftAt)
                        .map(
                          (m) =>
                            m.user?.displayName ?? m.membership?.user.displayName ?? 'Team member',
                        )
                        .join(', ')}
                    </p>
                    {group.membershipLockedAt && (
                      <span className="status-badge">Membership preserved</span>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No groups yet"
                description="Create project groups and assign course members to start the workflow."
              />
            )
          }
        </QueryState>
      </Section>
    </>
  );
}

function StageSettings({ offering }: { offering: Offering }) {
  const { api } = useSession();
  const action = useAction();
  const [edit, setEdit] = useState<Stage | null>(null);
  const [rubricStage, setRubricStage] = useState<Stage | null>(null);
  return (
    <>
      {action.feedback}
      <Section
        title="Submission stages"
        actions={
          <button
            className="button small"
            onClick={() =>
              setEdit({
                ...offering.stages[0],
                id: 'new',
                name: '',
                sequence: offering.stages.length + 1,
                revision: 0,
                peerFeedbackMode: 'COMMENTS_ONLY',
                feedbackAudience: 'AUTHOR_GROUP',
              })
            }
          >
            + Add stage
          </button>
        }
      >
        {offering.stages.map((stage) => (
          <div className="list-row" key={stage.id}>
            <div className="row-content">
              <h3>
                {stage.sequence}. {stage.name}
              </h3>
              <p className="muted">
                Submission deadline {dateTime(stage.submissionDeadline, offering.timezone)} ·{' '}
                {stage.rubricRevision.criteria.length} rubric criteria
              </p>
              <p className="muted">
                Reviews {stage.allowReviews ? 'enabled' : 'disabled'} · Rebuttal{' '}
                {stage.allowRebuttal ? 'enabled' : 'disabled'} · Similarity{' '}
                {stage.requireSimilarityCheck ? 'required' : 'optional'}
              </p>
              {stage.allowReviews && (
                <p className="muted">
                  Peer feedback: {peerFeedbackModeLabel[stage.peerFeedbackMode ?? 'COMMENTS_ONLY']}{' '}
                  · Released to {feedbackAudienceLabel[stage.feedbackAudience ?? 'AUTHOR_GROUP']}
                </p>
              )}
            </div>
            <div className="button-row">
              <button className="button secondary small" onClick={() => setEdit(stage)}>
                Edit stage
              </button>
              <button className="button secondary small" onClick={() => setRubricStage(stage)}>
                Rubric
              </button>
            </div>
          </div>
        ))}
      </Section>
      {edit && (
        <Section title={`Configure ${edit.name}`}>
          <p className="muted small">Enter all times in {offering.timezone}.</p>
          <form
            className="form-stack"
            key={edit.id}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void action
                .run(() =>
                  edit.id === 'new'
                    ? api.post(`/offerings/${offering.id}/stages`, {
                        ...stagePayload(edit),
                        name: formText(f, 'name'),
                        openAt: formDate(f, 'openAt', offering.timezone),
                        submissionDeadline: formDate(f, 'submissionDeadline', offering.timezone),
                        reviewDeadline: formDate(f, 'reviewDeadline', offering.timezone),
                        rebuttalDeadline: formDate(f, 'rebuttalDeadline', offering.timezone),
                        peerReviewCount: formNumber(f, 'peerReviewCount'),
                        allowReviews: f.has('allowReviews'),
                        allowRebuttal: f.has('allowRebuttal'),
                        perReviewRebuttal: f.has('allowRebuttal') && f.has('perReviewRebuttal'),
                        requireSimilarityCheck: f.has('requireSimilarityCheck'),
                        peerFeedbackMode: formText(f, 'peerFeedbackMode') as PeerFeedbackMode,
                        feedbackAudience: formText(f, 'feedbackAudience') as FeedbackAudience,
                      })
                    : api.patch(`/stages/${edit.id}`, {
                        ...stagePayload(edit),
                        revision: edit.revision,
                        name: formText(f, 'name'),
                        openAt: formDate(f, 'openAt', offering.timezone),
                        submissionDeadline: formDate(f, 'submissionDeadline', offering.timezone),
                        reviewDeadline: formDate(f, 'reviewDeadline', offering.timezone),
                        rebuttalDeadline: formDate(f, 'rebuttalDeadline', offering.timezone),
                        peerReviewCount: formNumber(f, 'peerReviewCount'),
                        allowReviews: f.has('allowReviews'),
                        allowRebuttal: f.has('allowRebuttal'),
                        perReviewRebuttal: f.has('allowRebuttal') && f.has('perReviewRebuttal'),
                        requireSimilarityCheck: f.has('requireSimilarityCheck'),
                        peerFeedbackMode: formText(f, 'peerFeedbackMode') as PeerFeedbackMode,
                        feedbackAudience: formText(f, 'feedbackAudience') as FeedbackAudience,
                      }),
                )
                .then((result) => {
                  if (result) setEdit(null);
                });
            }}
          >
            <div className="form-grid">
              <Field label="Stage name">
                <input name="name" required defaultValue={edit.name} />
              </Field>
              <Field label="Peer reviews per submission">
                <input
                  name="peerReviewCount"
                  type="number"
                  min="0"
                  max="20"
                  defaultValue={edit.peerReviewCount}
                />
              </Field>
              <Field
                label="Peer feedback mode"
                help="Comments only collects strengths, areas for improvement and overall comments. Advisory scores never count toward the official grade."
              >
                <select
                  name="peerFeedbackMode"
                  defaultValue={edit.peerFeedbackMode ?? 'COMMENTS_ONLY'}
                >
                  {(Object.keys(peerFeedbackModeLabel) as PeerFeedbackMode[]).map((mode) => (
                    <option key={mode} value={mode}>
                      {peerFeedbackModeLabel[mode]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Released feedback audience"
                help="Reviewer identities follow the offering's anonymity setting for every audience."
              >
                <select
                  name="feedbackAudience"
                  defaultValue={edit.feedbackAudience ?? 'AUTHOR_GROUP'}
                >
                  {(Object.keys(feedbackAudienceLabel) as FeedbackAudience[]).map((audience) => (
                    <option key={audience} value={audience}>
                      {feedbackAudienceLabel[audience]}
                    </option>
                  ))}
                </select>
              </Field>
              {(
                ['openAt', 'submissionDeadline', 'reviewDeadline', 'rebuttalDeadline'] as const
              ).map((field) => (
                <Field
                  key={field}
                  label={
                    {
                      openAt: 'Opens at',
                      submissionDeadline: 'Submission deadline',
                      reviewDeadline: 'Review deadline',
                      rebuttalDeadline: 'Rebuttal deadline',
                    }[field]
                  }
                >
                  <input
                    type="datetime-local"
                    name={field}
                    defaultValue={dateInput(edit[field], offering.timezone)}
                    required={field === 'openAt' || field === 'submissionDeadline'}
                  />
                </Field>
              ))}
            </div>
            {(
              [
                'allowReviews',
                'allowRebuttal',
                'perReviewRebuttal',
                'requireSimilarityCheck',
              ] as const
            ).map((field) => (
              <label className="check-field" key={field}>
                <input type="checkbox" name={field} defaultChecked={edit[field]} />
                {
                  {
                    allowReviews: 'Enable reviews',
                    allowRebuttal: 'Enable rebuttal',
                    perReviewRebuttal:
                      'OpenReview format (one Markdown response per review, 2,500 characters each)',
                    requireSimilarityCheck:
                      'Require manual similarity check before grade publication',
                  }[field]
                }
              </label>
            ))}
            <div className="form-actions">
              <button type="button" className="button secondary" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <SpinnerButton type="submit" loading={action.pending}>
                Save stage
              </SpinnerButton>
            </div>
          </form>
        </Section>
      )}
      {rubricStage && (
        <RubricEditor
          key={rubricStage.id}
          stage={rubricStage}
          offeringId={offering.id}
          close={() => setRubricStage(null)}
        />
      )}
    </>
  );
}

function RubricEditor({
  stage,
  offeringId,
  close,
}: {
  stage: Stage;
  offeringId: string;
  close: () => void;
}) {
  const { api } = useSession();
  const action = useAction();
  const [criteria, setCriteria] = useState(
    stage.rubricRevision.criteria.map((c) => ({
      title: c.title,
      description: c.description,
      weight: Number(c.weight),
      scoreMin: Number(c.scoreMin),
      scoreMax: Number(c.scoreMax),
      required: c.required,
      requireComment: c.requireComment,
    })),
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    await action.run(async () => {
      const result = await api.post<{ revisions: RubricRevision[] }>(
        `/offerings/${offeringId}/rubrics`,
        {
          name: `${stage.name} rubric`,
          criteria,
          requireOverallComment: form.has('requireOverallComment'),
          requireRecommendation: form.has('requireRecommendation'),
          recommendationOptions: formText(form, 'recommendationOptions')
            .split('\n')
            .map((value) => value.trim())
            .filter(Boolean),
        },
      );
      const revision = result.revisions[0];
      await api.patch(`/stages/${stage.id}`, {
        ...stagePayload(stage),
        revision: stage.revision,
        rubricRevisionId: revision.id,
      });
      close();
      return result;
    }, 'A new immutable rubric revision is now assigned to the stage.');
  }
  return (
    <Section title={`${stage.name} · rubric`}>
      <p className="muted small">
        Saving creates a new rubric. Existing assignments and grades keep their original criteria.
      </p>
      {action.feedback}
      <form className="form-stack" onSubmit={(e) => void submit(e)}>
        <label className="check-field">
          <input
            type="checkbox"
            name="requireOverallComment"
            defaultChecked={stage.rubricRevision.requireOverallComment}
          />
          Require an overall review comment
        </label>
        <label className="check-field">
          <input
            type="checkbox"
            name="requireRecommendation"
            defaultChecked={stage.rubricRevision.requireRecommendation}
          />
          Require a recommendation
        </label>
        <Field label="Recommendation choices (one per line)">
          <textarea
            name="recommendationOptions"
            defaultValue={stage.rubricRevision.recommendationOptions.join('\n')}
          />
        </Field>
        {criteria.map((c, index) => (
          <div className="panel" key={index}>
            <div className="form-grid">
              <Field label="Criterion title">
                <input
                  required
                  value={c.title}
                  onChange={(e) =>
                    setCriteria(
                      criteria.map((x, i) => (i === index ? { ...x, title: e.target.value } : x)),
                    )
                  }
                />
              </Field>
              {(['weight', 'scoreMin', 'scoreMax'] as const).map((key) => (
                <Field
                  key={key}
                  label={
                    { weight: 'Weight', scoreMin: 'Minimum score', scoreMax: 'Maximum score' }[key]
                  }
                >
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={c[key]}
                    onChange={(e) =>
                      setCriteria(
                        criteria.map((x, i) =>
                          i === index ? { ...x, [key]: Number(e.target.value) } : x,
                        ),
                      )
                    }
                  />
                </Field>
              ))}
            </div>
            <Field label="Description">
              <textarea
                value={c.description}
                onChange={(e) =>
                  setCriteria(
                    criteria.map((x, i) =>
                      i === index ? { ...x, description: e.target.value } : x,
                    ),
                  )
                }
              />
            </Field>
            <label className="check-field">
              <input
                type="checkbox"
                checked={c.required}
                onChange={(e) =>
                  setCriteria(
                    criteria.map((x, i) =>
                      i === index ? { ...x, required: e.target.checked } : x,
                    ),
                  )
                }
              />
              Required criterion
            </label>
            <label className="check-field">
              <input
                type="checkbox"
                checked={c.requireComment}
                onChange={(e) =>
                  setCriteria(
                    criteria.map((x, i) =>
                      i === index ? { ...x, requireComment: e.target.checked } : x,
                    ),
                  )
                }
              />
              Require a comment
            </label>
            <button
              type="button"
              className="text-button"
              disabled={criteria.length === 1}
              onClick={() => setCriteria(criteria.filter((_, i) => i !== index))}
            >
              Remove criterion
            </button>
          </div>
        ))}
        <div className="button-row">
          <button
            type="button"
            className="button secondary"
            onClick={() =>
              setCriteria([
                ...criteria,
                {
                  title: '',
                  description: '',
                  weight: 1,
                  scoreMin: 0,
                  scoreMax: 10,
                  required: true,
                  requireComment: false,
                },
              ])
            }
          >
            + Add criterion
          </button>
          <button type="button" className="button secondary" onClick={close}>
            Cancel
          </button>
          <SpinnerButton type="submit" loading={action.pending}>
            Save new rubric
          </SpinnerButton>
        </div>
      </form>
    </Section>
  );
}

function stagePayload(stage: Stage) {
  return {
    name: stage.name,
    sequence: stage.sequence,
    openAt: stage.openAt,
    submissionDeadline: stage.submissionDeadline,
    reviewDeadline: stage.reviewDeadline ?? undefined,
    rebuttalDeadline: stage.rebuttalDeadline ?? undefined,
    allowReviews: stage.allowReviews,
    allowRebuttal: stage.allowRebuttal,
    perReviewRebuttal: stage.perReviewRebuttal,
    requireSimilarityCheck: stage.requireSimilarityCheck,
    peerReviewCount: stage.peerReviewCount,
    peerFeedbackMode: stage.peerFeedbackMode,
    feedbackAudience: stage.feedbackAudience,
    rubricRevisionId: stage.rubricRevisionId,
  };
}
