const assert = require('node:assert/strict');
const origin = process.env.CLASSROOM_ORIGIN || 'https://proview.hoangpc.io.vn';
const root = process.env.CLASSROOM_PROXY_URL || origin;
const proposal = '538dd35a-a515-422d-a689-0e3072ac6077';
const paper = '2533a0d1-950d-4167-a62b-0c1e8773de28';
const reviewer = '94989f21-edcb-48f5-a7eb-81c1b41e94b3';
const cookies = {};
let access;
async function call(path, method = 'GET', data, status = 200) {
  const res = await fetch(root + '/demo-api/v1' + path, {
    method,
    headers: {
      'X-Requested-With': 'ProView',
      Origin: origin,
      'Content-Type': 'application/json',
      Cookie: Object.entries(cookies)
        .map(([k, v]) => k + '=' + v)
        .join('; '),
      ...(access ? { authorization: 'Bearer ' + access } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(35000),
  });
  if (res.status !== status) {
    console.log(
      'Unexpected status',
      method,
      path,
      res.status,
      (await res.json().catch(() => ({}))).message?.slice(0, 100),
    );
    throw Error('Failed status');
  }
  for (const line of res.headers.getSetCookie()) {
    assert(
      line.includes('Secure') && line.includes('HttpOnly') && line.includes('Path=/demo-api/v1'),
    );
    const [key, val] = line.split(';')[0].split('=');
    cookies[key] = val;
  }
  if (status === 204) return;
  if (res.headers.get('content-type')?.startsWith('application/pdf'))
    return (await res.arrayBuffer()).byteLength;
  return res.json();
}
async function login(who) {
  access = undefined;
  let d = await call('/auth/login', 'POST', {
    identifier: 'demo.' + who,
    password: 'Password@123',
  });
  assert.equal(d.user.username, 'demo.' + who);
  d = await call('/auth/refresh', 'POST', {});
  access = d.accessToken;
  assert.equal(d.user.username, 'demo.' + who);
  console.log(who, (await call('/dashboard')).counts);
}
(async () => {
  try {
    await login('teacher');
    const g = await call('/submissions/' + paper + '/grading-context');
    assert.equal(Number(g.grade.draft.overall), 8.5);
    assert.equal(g.grade.draft.criterionScores.length, 4);
    console.log(
      'grade',
      g.grade.draft.overall,
      g.grade.draft.criterionScores.length,
      g.similarity.status,
    );
    const offerings = (await call('/offerings')).items.map((o) => o.course.code);
    assert.deepEqual(offerings, ['IT3120E', 'IT4043E', 'IT4868E', 'IT3120E']);
    console.log('Offerings', offerings);
    const response = await fetch(root + '/api/v1/me', {
      headers: { Authorization: 'Bearer ' + access },
    });
    assert.equal(response.status, 401);
    console.log('Production refuses demo session');
    await login('author');
    const s = await call('/submissions/' + proposal);
    assert.equal(s.versions.length, 2);
    assert.equal(s.stage.perReviewRebuttal, true);
    console.log(
      'Version count',
      s.versions.length,
      'mode',
      s.stage.perReviewRebuttal,
      'pdf',
      await call('/versions/' + s.submittedVersionId + '/file'),
    );
    for (const path of ['reviews', 'rebuttal', 'discussions']) {
      const x = await call('/submissions/' + proposal + '/' + path);
      const count = x.items?.length ?? x.responses?.length ?? x.length;
      assert.equal(count, { reviews: 2, rebuttal: 2, discussions: 6 }[path]);
      console.log(path, count);
    }
    await login('reviewer');
    const r = await call('/reviewer-assignments/' + reviewer + '/review');
    assert.equal(r.assignment.status, 'IN_PROGRESS');
    console.log('Assignment', r.assignment.status);
    await login('admin');
    const users = await call('/users');
    assert.equal(users.total, 14);
    console.log('accounts', users.total);
    const catalog = (await call('/courses?pageSize=100')).items.map((course) => course.code);
    assert.deepEqual(catalog, [
      'IT3120E',
      'IT3320E',
      'IT3940E',
      'IT4010E',
      'IT4043E',
      'IT4063E',
      'IT4142E',
      'IT4868E',
    ]);
    console.log('catalog', catalog.join(', '));
    await call('/auth/logout', 'POST', {});
  } finally {
    if (cookies['__Secure-pv-classroom']) await call('/reset', 'POST', {}, 204);
  }
})().catch((e) => {
  console.error(e.name, e.message.slice(0, 90));
  process.exitCode = 1;
});
