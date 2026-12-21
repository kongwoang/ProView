import '@/app/globals.css';
import { createRoot } from 'react-dom/client';
import { useEffect } from 'react';
import { AppShell } from '@/components/app-shell';
import { ArchivePage } from '@/features/archive';
import { CoursesPage, OfferingPage } from '@/features/courses';
import { DashboardPage } from '@/features/dashboard';
import { GradingPage, GradingWorkspace } from '@/features/grades';
import { NotificationsPage, ProfilePage } from '@/features/account';
import { ProjectsPage, ProjectPage, SubmissionPage } from '@/features/submissions';
import { ReviewsPage, ReviewEditorPage, ReviewManagementPage } from '@/features/reviews';
import { SimilarityPage } from '@/features/similarity';
import { TasksPage } from '@/features/tasks';
import { AuditPage, AdminUsersPage, AdminCoursesPage } from '@/features/admin';
import { Picker, Source } from './demo';
import { useRoute } from './router';
import { Workspace } from './session';
import { classroom } from './classroom/store';
import './demo.css';

const pages = {
  '/archive': ArchivePage,
  '/courses': CoursesPage,
  '/dashboard': DashboardPage,
  '/grading': GradingPage,
  '/notifications': NotificationsPage,
  '/profile': ProfilePage,
  '/projects': ProjectsPage,
  '/review-management': ReviewManagementPage,
  '/reviews': ReviewsPage,
  '/similarity-checks': SimilarityPage,
  '/tasks': TasksPage,
  '/admin/audit': AuditPage,
  '/admin/users': AdminUsersPage,
  '/admin/courses': AdminCoursesPage,
};
const details = {
  offerings: OfferingPage,
  grading: GradingWorkspace,
  projects: ProjectPage,
  submissions: SubmissionPage,
  reviews: ReviewEditorPage,
};

function App({ clients }) {
  const { path, role, params } = useRoute();
  const [, kind, id] = path.split('/');
  const Page =
    (Object.hasOwn(pages, path) && pages[path]) ||
    (id && Object.hasOwn(details, kind) && details[kind]) ||
    DashboardPage;
  useEffect(() => {
    document.title =
      path === '/source'
        ? 'About ProView'
        : role
          ? role.label + ' · ProView demo'
          : 'Try ProView · Classroom demo';
  }, [role, path]);
  if (path === '/source') return <Source active={!!role} />;
  if (!role) return <Picker />;
  return (
    <Workspace key={role.username} api={clients[role.username]}>
      <AppShell>
        <Page key={params.toString()} id={id} showGrade={params.get('tab') === 'grade'} />
      </AppShell>
    </Workspace>
  );
}

const root = createRoot(document.getElementById('root'));
classroom()
  .then((clients) => root.render(<App clients={clients} />))
  .catch(() => {
    root.render(
      <main className="legal-page">
        <h1>ProView</h1>
        <p>The sample classroom could not load.</p>
        <button className="button" onClick={() => location.reload()}>
          Try again
        </button>
      </main>,
    );
  });
