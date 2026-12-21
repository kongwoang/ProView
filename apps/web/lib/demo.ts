// Only the isolated classroom server accepts these public sample accounts.
import { ApiClient } from './api/client';
import { authApi } from './api/auth';

export const demoEnabled = process.env.NEXT_PUBLIC_CLASSROOM_DEMO === 'true';
export const demoPassword = 'Password@123';
const demoFlag = 'proview.classroom';
const forum = '/submissions/538dd35a-a515-422d-a689-0e3072ac6077';
const assessment = '2533a0d1-950d-4167-a62b-0c1e8773de28';
const reviewer = '/reviews/94989f21-edcb-48f5-a7eb-81c1b41e94b3';

export interface DemoRole {
  label: string;
  username: string;
  description: string;
  icon: string;
  links: [string, string][];
}

export const demoRoles: DemoRole[] = [
  {
    label: 'Instructor',
    username: 'demo.teacher',
    icon: 'instructor',
    description: 'Grade a report and manage peer reviews.',
    links: [
      ['Grade a report', '/grading/' + assessment],
      ['Manage reviews', '/review-management'],
      ['Similarity checks', '/similarity-checks'],
      ['Courses', '/courses'],
    ],
  },
  {
    label: 'Student author',
    username: 'demo.author',
    icon: 'file',
    description: 'Read two reviews and respond as the author.',
    links: [
      ['Review forum', forum],
      ['My grade', '/submissions/' + assessment + '?tab=grade'],
      ['Upload a version', '/submissions/f5b733c8-fb96-4462-aaf6-1aa34e309ff7'],
      ['Archive', '/archive'],
    ],
  },
  {
    label: 'Peer reviewer',
    username: 'demo.reviewer',
    icon: 'review',
    description: 'Open an assigned PDF and finish a draft.',
    links: [
      ['Review a PDF', reviewer],
      ['Assignments', '/reviews'],
      ['Released feedback', forum],
      ['Tasks', '/tasks'],
    ],
  },
  {
    label: 'Administrator',
    username: 'demo.admin',
    icon: 'admin',
    description: 'Explore accounts, courses and the audit log.',
    links: [
      ['Accounts', '/admin/users'],
      ['Course catalog', '/admin/courses'],
      ['Offerings', '/courses'],
      ['Audit log', '/admin/audit'],
    ],
  },
];

export function inDemo() {
  return demoEnabled && typeof window !== 'undefined' && sessionStorage.getItem(demoFlag) === 'yes';
}

export function clearDemo() {
  sessionStorage.removeItem(demoFlag);
}

export function demoRole(username: string) {
  return demoRoles.find((r) => r.username === username.trim().toLowerCase());
}

export async function openDemo(role: DemoRole, password = demoPassword) {
  if (!demoEnabled) throw new Error('Classroom demo is disabled');
  // A separate client never sends an existing account token to the classroom API.
  const session = await authApi(new ApiClient(undefined, true)).login(role.username, password);
  if (session.user.username !== role.username) throw new Error('Unexpected demo account');
  sessionStorage.setItem(demoFlag, 'yes');
  // A full navigation discards all prior queries, drafts and access tokens.
  window.location.replace(role.links[0][1]);
}
