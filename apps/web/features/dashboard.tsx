'use client';

// Homepage layout adapted from OpenReview app/(Home)/page.js, OpenVenues.js, VenueList.js,
// VenueListItem.js, _ActiveVenueConsole and Home.module.scss (AGPL-3.0-or-later).
import Link from 'next/link';
import { useSession } from '@/providers/session-provider';
import { Icon } from '@/components/icon';
import { useResource, QueryState, dateTime } from './shared';

export interface Dashboard {
  offerings: {
    id: string;
    role: string;
    status: string;
    semester: string;
    academicYear: string;
    course: { id: string; code: string; title: string };
  }[];
  projects: {
    id: string;
    title: string;
    group: { id: string; name: string };
    offering: { id: string; semester: string; course: { code: string; title: string } };
  }[];
  upcomingDeadlines: {
    offeringId: string;
    stageId: string;
    stageName: string;
    courseCode: string;
    type: string;
    at: string;
    timezone: string;
  }[];
  assignedReviews: {
    id: string;
    status: string;
    submissionId: string;
    submissionVersionId: string;
    projectTitle: string;
    stageName: string;
    reviewDeadline: string | null;
    timezone: string;
  }[];
  notifications: { unread: number };
  counts: {
    activeOfferings: number;
    assignedReviews: number;
    pendingConflicts: number;
    pendingSimilarity: number;
    gradingQueue: number;
    users?: number;
    courses?: number;
  };
}

interface Console {
  title: string;
  href: string;
  note?: string;
}

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

function consolesFor(role: string, data: Dashboard): Console[] {
  if (role === 'ADMIN')
    return [
      {
        title: 'User Accounts',
        href: '/admin/users',
        note: plural(data.counts.users ?? 0, 'account'),
      },
      {
        title: 'Course Catalog',
        href: '/admin/courses',
        note: plural(data.counts.courses ?? 0, 'course'),
      },
      { title: 'Audit Logs', href: '/admin/audit', note: 'Recorded workflow changes' },
    ];
  if (role === 'INSTRUCTOR')
    return [
      {
        title: 'Course Offerings',
        href: '/courses',
        note: plural(data.counts.activeOfferings, 'active offering'),
      },
      {
        title: 'Review Management Console',
        href: '/review-management',
        note: plural(data.counts.pendingConflicts, 'pending conflict'),
      },
      {
        title: 'Grading Console',
        href: '/grading',
        note: plural(
          data.counts.gradingQueue,
          'submission awaiting a grade',
          'submissions awaiting a grade',
        ),
      },
      {
        title: 'Similarity Check Console',
        href: '/similarity-checks',
        note: plural(data.counts.pendingSimilarity, 'open check'),
      },
      { title: 'Reference Archive', href: '/archive', note: 'Approved reports' },
    ];
  return [
    {
      title: 'Author Console',
      href: '/projects',
      note: plural(data.projects.length, 'project'),
    },
    {
      title: 'Reviewer Console',
      href: '/reviews',
      note: plural(data.counts.assignedReviews, 'assigned review'),
    },
    {
      title: 'Course Offerings',
      href: '/courses',
      note: plural(data.counts.activeOfferings, 'active course'),
    },
    { title: 'Reference Archive', href: '/archive', note: 'Approved reports from earlier cohorts' },
  ];
}

export function DashboardPage() {
  const { user } = useSession();
  const query = useResource<Dashboard>('dashboard', '/dashboard');
  return (
    <div className="home">
      <h1 className="sr-only">ProView home</h1>
      <QueryState query={query}>
        {(data) => {
          const open = data.upcomingDeadlines.filter((d) => d.type === 'Submission');
          const consoles = consolesFor(user?.role ?? 'STUDENT', data);
          return (
            <>
              <div className="home-columns">
                <section id="active-consoles" aria-labelledby="active-consoles-heading">
                  <h1 id="active-consoles-heading">Your Active Consoles</h1>
                  <hr className="small" />
                  <ul className="conferences">
                    {consoles.map((item) => (
                      <li key={item.href}>
                        <h2>
                          <Link prefetch={false} href={item.href}>
                            {item.title}
                          </Link>
                        </h2>
                        {item.note && <p className="text-muted">{item.note}</p>}
                      </li>
                    ))}
                  </ul>
                </section>
                {user?.role !== 'ADMIN' && (
                  <section id="open-venues" aria-labelledby="open-venues-heading">
                    <h1 id="open-venues-heading">Open for Submissions</h1>
                    <hr className="small" />
                    {open.length ? (
                      <ul className="conferences">
                        {open.map((deadline) => (
                          <li key={`${deadline.stageId}:${deadline.type}`}>
                            <h2>
                              <Link prefetch={false} href={`/offerings/${deadline.offeringId}`}>
                                {deadline.courseCode} {deadline.stageName}
                              </Link>
                            </h2>
                            <p>
                              <Icon name="time" />
                              Due {dateTime(deadline.at, deadline.timezone)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="empty-message">
                        There are currently no open submission stages.
                      </p>
                    )}
                  </section>
                )}
              </div>
              {user?.role !== 'ADMIN' && (
                <section id="active-venues" aria-labelledby="active-venues-heading">
                  <h1 id="active-venues-heading">Active Courses</h1>
                  <hr className="small" />
                  {data.offerings.length ? (
                    <ul className="conferences">
                      {data.offerings.map((offering) => (
                        <li key={offering.id}>
                          <h2>
                            <Link prefetch={false} href={`/offerings/${offering.id}`}>
                              {offering.course.title}
                            </Link>
                          </h2>
                          <p className="text-muted">
                            {offering.course.code} · {offering.semester} {offering.academicYear}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="empty-message">There are currently no active courses.</p>
                  )}
                  <p className="mt-2">
                    <Link href="/courses">View all courses</Link>
                  </p>
                </section>
              )}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
