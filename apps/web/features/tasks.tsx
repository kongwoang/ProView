'use client';

// Adapted from OpenReview app/tasks/page.js, app/tasks/HeadingLink.js, components/TaskList.js
// and app/tasks/Tasks.module.scss (AGPL-3.0-or-later). Tasks come from ProView deadlines and
// review assignments instead of OpenReview invitations.
import Link from 'next/link';
import { useSession } from '@/providers/session-provider';
import { Icon } from '@/components/icon';
import { useResource, QueryState, dateTime, dueDateStatus } from './shared';
import type { Dashboard } from './dashboard';

interface AssignmentItem {
  id: string;
  offeringId: string;
  projectTitle: string;
  stageName: string;
  deadline: string | null;
  timezone: string;
  status: string;
}

interface Task {
  key: string;
  title: string;
  href: string;
  due: string | null;
  timezone: string;
  completed?: boolean;
  parent?: { title: string; href: string };
  note?: string;
}

interface TaskGroup {
  id: string;
  title: string;
  href?: string;
  tasks: Task[];
}

function inflect(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

function buildGroups(role: string, data: Dashboard, assignments: AssignmentItem[]) {
  const groups = new Map<string, TaskGroup>();
  const group = (offeringId: string) => {
    let entry = groups.get(offeringId);
    if (!entry) {
      const offering = data.offerings.find((o) => o.id === offeringId);
      entry = {
        id: offeringId,
        title: offering
          ? `${offering.course.title} ${offering.semester}`
          : (data.upcomingDeadlines.find((d) => d.offeringId === offeringId)?.courseCode ??
            'Course'),
        href: `/offerings/${offeringId}`,
        tasks: [],
      };
      groups.set(offeringId, entry);
    }
    return entry;
  };
  const student = role === 'STUDENT';
  for (const deadline of data.upcomingDeadlines) {
    const projects = data.projects.filter((p) => p.offering.id === deadline.offeringId);
    if (student && deadline.type === 'Review') continue;
    const title =
      deadline.type === 'Submission'
        ? `${deadline.stageName} Submission`
        : deadline.type === 'Rebuttal'
          ? `${deadline.stageName} Author Rebuttal`
          : `${deadline.stageName} Official Review`;
    if (student && projects.length) {
      for (const project of projects)
        group(deadline.offeringId).tasks.push({
          key: `${deadline.stageId}:${deadline.type}:${project.id}`,
          title,
          href: `/projects/${project.id}`,
          due: deadline.at,
          timezone: deadline.timezone,
          parent: { title: project.title, href: `/projects/${project.id}` },
        });
    } else {
      group(deadline.offeringId).tasks.push({
        key: `${deadline.stageId}:${deadline.type}`,
        title,
        href:
          !student && deadline.type === 'Review'
            ? '/review-management'
            : `/offerings/${deadline.offeringId}`,
        due: deadline.at,
        timezone: deadline.timezone,
      });
    }
  }
  for (const assignment of assignments) {
    if (!['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED'].includes(assignment.status)) continue;
    group(assignment.offeringId).tasks.push({
      key: assignment.id,
      title: `${assignment.stageName} Official Review`,
      href: `/reviews/${assignment.id}`,
      due: assignment.deadline,
      timezone: assignment.timezone,
      completed: assignment.status === 'SUBMITTED',
      parent: { title: assignment.projectTitle, href: `/reviews/${assignment.id}` },
    });
  }
  const result = [...groups.values()];
  if (role === 'INSTRUCTOR') {
    const staff: Task[] = [
      {
        key: 'grading',
        title: 'Grade Submissions',
        href: '/grading',
        count: data.counts.gradingQueue,
        note: 'awaiting a published grade',
      },
      {
        key: 'similarity',
        title: 'Similarity Checks',
        href: '/similarity-checks',
        count: data.counts.pendingSimilarity,
        note: 'open external checks',
      },
      {
        key: 'conflicts',
        title: 'Conflict of Interest Decisions',
        href: '/review-management',
        count: data.counts.pendingConflicts,
        note: 'pending declarations',
      },
    ]
      .filter((t) => t.count > 0)
      .map(({ count, note, ...task }) => ({
        ...task,
        due: null,
        timezone: '',
        note: `${count} ${note}`,
      }));
    if (staff.length) result.unshift({ id: 'staff', title: 'Course Staff', tasks: staff });
  }
  for (const entry of result)
    entry.tasks.sort(
      (a, b) =>
        Number(!!a.completed) - Number(!!b.completed) ||
        (Date.parse(a.due ?? '') || Infinity) - (Date.parse(b.due ?? '') || Infinity),
    );
  return result;
}

function TaskList({ tasks }: { tasks: Task[] }) {
  if (!tasks.length) return <p className="empty-message">No current pending or completed tasks</p>;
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
            ) : task.due ? (
              <span className={`duedate ${dueDateStatus(task.due)}`}>
                Due: {dateTime(task.due, task.timezone)}
              </span>
            ) : null}
          </h4>
          {task.note && <div className="parent-title">{task.note}</div>}
          {task.parent && (
            <div className="parent-title">
              <Icon name="share-alt" />
              <span className="title">
                <Link prefetch={false} href={task.parent.href}>
                  {task.parent.title}
                </Link>
              </span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function TasksPage() {
  const { user } = useSession();
  const student = user?.role === 'STUDENT';
  const dashboard = useResource<Dashboard>('dashboard', '/dashboard');
  const assignments = useResource<{ items: AssignmentItem[] }>(
    'assignments',
    '/reviewer-assignments',
    student,
  );
  return (
    <>
      <header className="page-header" id="header">
        <div>
          <h1>Tasks</h1>
        </div>
      </header>
      <QueryState query={dashboard}>
        {(data) => {
          if (student && assignments.isPending) return null;
          const groups = buildGroups(user?.role ?? 'STUDENT', data, assignments.data?.items ?? []);
          if (!groups.length)
            return <p className="empty-message">No current pending or completed tasks</p>;
          return (
            <div className="tasks-container">
              {groups.map((entry, index) => {
                const pending = entry.tasks.filter((t) => !t.completed).length;
                const completed = entry.tasks.length - pending;
                return (
                  <details
                    className="task-group"
                    key={entry.id}
                    open={groups.length === 1 || index === 0}
                  >
                    <summary>
                      <Icon name="chevron-right" className="task-chevron" />
                      <h2>
                        {entry.href ? (
                          <Link
                            prefetch={false}
                            href={entry.href}
                            onClick={(event) => event.stopPropagation()}
                          >
                            {entry.title}
                          </Link>
                        ) : (
                          entry.title
                        )}
                      </h2>
                      <span className="task-count-message">
                        {inflect(pending, 'pending task', 'pending tasks')}
                        {completed
                          ? ` and ${inflect(completed, 'completed task', 'completed tasks')}`
                          : ''}
                      </span>
                    </summary>
                    <TaskList tasks={entry.tasks} />
                    <hr />
                  </details>
                );
              })}
            </div>
          );
        }}
      </QueryState>
    </>
  );
}
