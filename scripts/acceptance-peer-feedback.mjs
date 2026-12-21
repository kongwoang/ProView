// Acceptance check for the per-stage peer feedback policy:
//   - peerFeedbackMode COMMENTS_ONLY: peer groups write comments, never scores
//   - feedbackAudience OFFERING_MEMBERS: released feedback readable by classmates
// Run against an isolated, seeded database (never production):
//   SMOKE_API_URL=http://127.0.0.1:3011 FRONTEND_URL=http://localhost:3010 node scripts/acceptance-peer-feedback.mjs
import assert from 'node:assert/strict';

if (process.env.APP_ENV === 'production') throw new Error('Never run acceptance in production.');
const base = process.env.SMOKE_API_URL || 'http://127.0.0.1:3001';
const origin = process.env.FRONTEND_URL || 'http://localhost:3000';
const password = process.env.DEMO_PASSWORD || 'ProViewDemo!2026';
let assertions = 0;
async function api(path, actor, method = 'GET', body, expected = 200) {
  const response = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: {
      Origin: origin,
      ...(actor ? { Authorization: `Bearer ${actor.accessToken}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  assert.equal(response.status, expected, `${method} ${path}: ${text}`);
  assertions++;
  return data;
}
async function raw(path, actor) {
  const response = await fetch(`${base}/api/v1${path}`, {
    headers: { Origin: origin, Authorization: `Bearer ${actor.accessToken}` },
  });
  await response.arrayBuffer();
  return response.status;
}
async function upload(id, actor, content) {
  const form = new FormData();
  form.append('file', new Blob([content], { type: 'application/pdf' }), 'report.pdf');
  form.append('changeNote', 'Peer feedback acceptance');
  const response = await fetch(`${base}/api/v1/submissions/${id}/versions`, {
    method: 'POST',
    headers: { Origin: origin, Authorization: `Bearer ${actor.accessToken}` },
    body: form,
  });
  const data = await response.json();
  assert.equal(response.status, 201, JSON.stringify(data));
  assertions++;
  return data;
}
const login = (identifier) => api('/auth/login', null, 'POST', { identifier, password });
const admin = await login('admin');
const instructor = await login('instructor');
const [author, reviewer, classmate, outsider] = await Promise.all(
  ['student1', 'student3', 'student5', 'student7'].map(login),
);
const suffix = Date.now().toString(36);
const course = await api(
  '/courses',
  admin,
  'POST',
  { code: `PF-${suffix}`, title: 'Peer feedback acceptance' },
  201,
);
const offering = await api(
  '/offerings',
  instructor,
  'POST',
  {
    courseId: course.id,
    semester: suffix,
    academicYear: '2026-2027',
    termStartAt: new Date(Date.now() - 86400_000).toISOString(),
    termEndAt: new Date(Date.now() + 90 * 86400_000).toISOString(),
  },
  201,
);
const created = await api(`/offerings/${offering.id}`, instructor);
// New offerings default to comments-only feedback released to the author group.
for (const stage of created.stages) {
  assert.equal(stage.peerFeedbackMode, 'COMMENTS_ONLY');
  assert.equal(stage.feedbackAudience, 'AUTHOR_GROUP');
  assertions += 2;
}
const emails = ['student1', 'student2', 'student3', 'student4', 'student5'].map(
  (u) => `${u}@proview.local`,
);
const preview = await api(
  `/offerings/${offering.id}/roster/preview`,
  instructor,
  'POST',
  { csv: `email\n${emails.join('\n')}` },
  201,
);
await api(
  `/offerings/${offering.id}/roster/import`,
  instructor,
  'POST',
  { previewId: preview.previewId },
  201,
);
const roster = await api(`/offerings/${offering.id}/roster`, instructor);
const member = (username) => roster.find((row) => row.user.username === username).userId;
const authors = await api(
  `/offerings/${offering.id}/groups`,
  instructor,
  'POST',
  {
    name: 'Authors',
    title: 'Comments-only project',
    memberIds: [member('student1'), member('student2')],
  },
  201,
);
const reviewers = await api(
  `/offerings/${offering.id}/groups`,
  instructor,
  'POST',
  {
    name: 'Reviewers',
    title: 'Reviewer project',
    memberIds: [member('student3'), member('student4')],
  },
  201,
);
await api(`/offerings/${offering.id}`, instructor, 'PATCH', {
  revision: created.revision,
  status: 'ACTIVE',
});
const now = Date.now();
const stage = await api(
  `/offerings/${offering.id}/stages`,
  instructor,
  'POST',
  {
    name: 'Comments-only checkpoint',
    sequence: 3,
    rubricRevisionId: created.stages[0].rubricRevisionId,
    openAt: new Date(now - 3600_000).toISOString(),
    submissionDeadline: new Date(now + 86400_000).toISOString(),
    reviewDeadline: new Date(now + 2 * 86400_000).toISOString(),
    rebuttalDeadline: new Date(now + 3 * 86400_000).toISOString(),
    allowReviews: true,
    allowRebuttal: true,
    requireSimilarityCheck: false,
    peerReviewCount: 1,
    peerFeedbackMode: 'COMMENTS_ONLY',
    feedbackAudience: 'OFFERING_MEMBERS',
  },
  201,
);
assert.equal(stage.peerFeedbackMode, 'COMMENTS_ONLY');
assert.equal(stage.feedbackAudience, 'OFFERING_MEMBERS');
assertions += 2;
const submission = await api(
  `/projects/${authors.project.id}/submissions`,
  author,
  'POST',
  { stageId: stage.id },
  201,
);
const version = await upload(
  submission.id,
  author,
  Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n'),
);
const draft = await api(`/submissions/${submission.id}`, author);
await api(
  `/submissions/${submission.id}/submit`,
  author,
  'POST',
  { versionId: version.id, revision: draft.revision },
  201,
);
// Classmates cannot read the submission before release.
await api(`/submissions/${submission.id}`, classmate, 'GET', undefined, 404);
const assignment = await api(
  '/reviewer-assignments',
  instructor,
  'POST',
  { submissionId: submission.id, reviewerType: 'GROUP', reviewerGroupId: reviewers.id },
  201,
);
const context = await api(`/reviewer-assignments/${assignment.id}/review`, reviewer);
assert.equal(context.assignment.commentsOnly, true);
assertions++;
const criterion = context.rubric.criteria[0];
// Scores are rejected on a comments-only stage.
await api(
  `/reviewer-assignments/${assignment.id}/review`,
  reviewer,
  'PUT',
  {
    revision: 0,
    strengths: 'Clear goal',
    weaknesses: '',
    overallComment: '',
    responses: [{ criterionId: criterion.id, score: criterion.scoreMax, comment: 'x' }],
  },
  422,
);
// An empty comments-only review cannot be submitted.
const empty = await api(`/reviewer-assignments/${assignment.id}/review`, reviewer, 'PUT', {
  revision: 0,
  strengths: '',
  weaknesses: '',
  overallComment: '',
  responses: [],
});
await api(`/reviews/${empty.id}/submit`, reviewer, 'POST', { revision: empty.revision }, 422);
const saved = await api(`/reviewer-assignments/${assignment.id}/review`, reviewer, 'PUT', {
  revision: empty.revision,
  strengths: 'The problem statement is specific and measurable.',
  weaknesses: 'Add a comparison with at least one existing tool.',
  overallComment: '',
  responses: [],
});
await api(`/reviews/${saved.id}/submit`, reviewer, 'POST', { revision: saved.revision }, 201);
const beforeRelease = await api(`/submissions/${submission.id}`, instructor);
await api(
  `/submissions/${submission.id}/reviews/release`,
  instructor,
  'POST',
  { revision: beforeRelease.revision },
  201,
);
// Course-visible feedback: listed and readable by a classmate, read-only.
const listed = await api(`/offerings/${offering.id}/released-feedback`, classmate);
assert.equal(listed.items.length, 1);
assert.equal(listed.items[0].reviewCount, 1);
assertions += 2;
const shared = await api(`/submissions/${submission.id}`, classmate);
assert.equal(shared.viewerContext, 'COURSE_READER');
assert.equal(shared.latestDraftVersionId, null);
assert.deepEqual(
  shared.versions.map((v) => v.id),
  [version.id],
);
assert.deepEqual(shared.allowedActions, []);
assertions += 4;
const sharedReviews = await api(`/submissions/${submission.id}/reviews`, classmate);
assert.equal(sharedReviews.items.length, 1);
assert.equal(sharedReviews.items[0].submittedRevision.responses.length, 0);
assert.equal(sharedReviews.items[0].reviewerGroupId, undefined);
assertions += 3;
assert.equal(await raw(`/versions/${version.id}/file`, classmate), 200);
assertions++;
// Draft rebuttal stays private to the author group until finalized.
assert.equal(await api(`/submissions/${submission.id}/rebuttal`, classmate), null);
assertions++;
// Grades and discussion remain private.
await api(`/submissions/${submission.id}/grade`, classmate, 'GET', undefined, 404);
await api(`/submissions/${submission.id}/discussions`, classmate, 'GET', undefined, 404);
// Non-members of the offering see nothing.
await api(`/submissions/${submission.id}`, outsider, 'GET', undefined, 404);
await api(`/offerings/${offering.id}/released-feedback`, outsider, 'GET', undefined, 404);
assert.equal(await raw(`/versions/${version.id}/file`, outsider), 404);
assertions++;
console.log(`PASS peer feedback policy acceptance (${assertions} assertions).`);
