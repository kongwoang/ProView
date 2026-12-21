import { now, uuid, fail, unavailable, clone, byId, each, update, notify } from './common';
import { releaseReviews } from './reviews';

function saveGrade(context, body) {
  if (!context.submission.submittedVersionId) fail('Select a submitted report to grade.');
  const { draft, published } = context.grade;
  const scores = body.criterionScores.map((item) => {
    const criterion = byId(context.rubric.criteria, item.criterionId);
    return { ...item, title: criterion.title };
  });
  let weighted = 0,
    total = 0;
  for (const c of context.rubric.criteria) {
    const item = scores.find((s) => s.criterionId === c.id);
    if (!item) continue;
    weighted += Number(c.weight) * item.score;
    total += Number(c.weight);
  }
  const calculatedOverall = total ? Math.round((100 * weighted) / total) / 100 : 0;
  if (body.overall != null && body.overall !== calculatedOverall && !body.overrideReason)
    fail('Explain the reason for overriding the calculated score.');
  context.grade = {
    id: context.grade.id || uuid(),
    published,
    draft: {
      id: uuid(),
      revisionNumber: (published?.revisionNumber || 0) + 1,
      ...draft,
      ...body,
      status: 'DRAFT',
      revision: body.revision + 1,
      calculatedOverall,
      overall: body.overall ?? calculatedOverall,
      criterionScores: scores,
      publishedAt: null,
    },
  };
  return context.grade;
}

export function publish({ roles, data }, id) {
  const context = Object.entries(data).find(
    ([key, x]) => key.endsWith('/grading-context') && x.grade.id === id,
  )?.[1];
  if (!context?.grade.draft) fail('Save a draft before publishing.');
  const published = { ...context.grade.draft, status: 'PUBLISHED', publishedAt: now() };
  const submissionId = context.submission.id;
  const path = '/submissions/' + submissionId;
  context.grade = { id, draft: null, published };
  update(roles, submissionId, { status: 'FINALIZED', inputLockedAt: now() });
  each(roles, (view) => {
    if (view[path]?.viewerContext !== 'AUTHOR') return;
    view[path + '/grade'] = { grade: clone(published) };
    update(view['/archive/own'], submissionId, {
      grade: { overall: published.overall, feedback: published.feedback },
    });
    notify(
      view,
      'Grade published',
      context.submission.project.title + ' has new feedback.',
      path + '?tab=grade',
    );
  });
  return context.grade;
}

export function startSubmission({ roles, data }, projectId, stageId) {
  const project = data['/projects/' + projectId];
  const stage = byId(project.stages, stageId);
  if (!stage || project.submissions.some((s) => s.stageId === stageId))
    fail('This stage is unavailable.');
  const summary = {
    id: uuid(),
    stageId,
    status: 'DRAFT',
    revision: 0,
    submittedVersionId: null,
    latestDraftVersionId: null,
  };
  const path = '/submissions/' + summary.id;
  each(roles, (view) => {
    const p = view['/projects/' + projectId];
    if (!p) return;
    for (const item of [p, byId(view['/projects/mine'], projectId)])
      item?.submissions.push(clone(summary));
    const author = view === data;
    view[path] = {
      ...summary,
      projectId,
      offeringId: p.offeringId,
      stage: clone(stage),
      offering: clone(p.offering),
      project: { id: p.id, title: p.title, description: p.description, group: clone(p.group) },
      reviewCycle: 1,
      versions: [],
      viewerContext: author ? 'AUTHOR' : 'STAFF',
      allowedActions: author ? ['UPLOAD_VERSION', 'SUBMIT'] : [],
    };
    if (!author && stage.rubricRevisionId) {
      const rubric = byId(view['/offerings/' + p.offeringId].stages, stage.id)?.rubricRevision;
      if (rubric)
        view[path + '/grading-context'] = {
          submission: { ...summary, project: clone(view[path].project), reviewCycle: 1 },
          rubric: clone(rubric),
          versions: [],
          assignments: [],
          discussions: [],
          grade: {},
        };
    }
    view[path + '/discussions'] = { items: [] };
    view[path + '/reviews'] = { items: [] };
  });
  return summary;
}

export function submissionAction(ctx, id, action, reviewId, body) {
  const { data, roles, user } = ctx;
  const path = '/submissions/' + id;
  const item = data[path];
  const key = path + '/' + action;
  if (action === 'reviews') return releaseReviews(ctx, path, body);
  if (action === 'grade') return saveGrade(data[path + '/grading-context'], body);
  if (action === 'versions') {
    const version = {
      ...body,
      versionNumber: (item.versions[0]?.versionNumber || 0) + 1,
      uploadedAt: now(),
      uploadedBy: clone(user),
    };
    each(roles, (view) => {
      view[path]?.versions.unshift(clone(version));
      view[path + '/grading-context']?.versions.unshift({
        ...clone(version),
        uploadedById: user.id,
      });
    });
    update(roles, id, { latestDraftVersionId: version.id, revision: item.revision + 1 });
    return version;
  }
  if (action === 'submit') {
    const version = byId(item.versions, body.versionId);
    if (!version) fail('Choose a PDF first.');
    const changes = {
      submittedVersionId: body.versionId,
      status: 'SUBMITTED',
      submittedAt: now(),
      revision: item.revision + 1,
    };
    update(roles, id, changes);
    each(roles, (view) => {
      if (view[path]?.viewerContext !== 'STAFF') return;
      const list = view['/offerings/' + item.offeringId + '/submissions']?.items;
      if (list && !byId(list, id))
        list.unshift({
          id,
          ...changes,
          project: clone(item.project),
          stage: clone(item.stage),
          reviewCycle: 1,
        });
      notify(
        view,
        'New submission',
        item.project.title + ' · Version ' + version.versionNumber,
        path,
      );
    });
    return changes;
  }
  if (action === 'rebuttal') {
    const response = { reviewId, ...body, revision: body.revision + 1 };
    each(roles, (view) => {
      const reply = view[key];
      if (!reply) return;
      if (!reviewId) Object.assign(reply, clone(body), { revision: body.revision + 1 });
      else
        reply.responses = [
          ...reply.responses.filter((x) => x.reviewId !== reviewId),
          clone(response),
        ];
    });
    return data[key];
  }
  if (action === 'discussions') {
    const comment = {
      ...body,
      id: uuid(),
      submissionId: id,
      createdAt: now(),
      authorLabel: user.role === 'INSTRUCTOR' ? 'Instructor' : user.displayName,
    };
    each(roles, (view) => {
      if (view[path]) (view[key] ??= { items: [] }).items.push(clone(comment));
      view[path + '/grading-context']?.discussions.push({ ...comment, author: clone(user) });
    });
    return comment;
  }
  if (action === 'finalize-input' || action === 'reopen') {
    const reopen = action === 'reopen';
    update(roles, id, {
      status: reopen ? 'REOPENED' : 'FINALIZED',
      reopenUntil: body.until || null,
      inputLockedAt: reopen ? null : now(),
      revision: item.revision + 1,
    });
    each(roles, (view) => {
      const s = view[path];
      if (s?.viewerContext === 'AUTHOR')
        s.allowedActions = reopen ? ['UPLOAD_VERSION', 'SUBMIT'] : [];
      if (s?.viewerContext === 'STAFF') s.allowedActions = [reopen ? 'FINALIZE_INPUT' : 'REOPEN'];
    });
    return item;
  }
  unavailable();
}

export function archive({ data, roles }, id, body) {
  const refs = '/archive/references',
    manage = '/archive/manage';
  const current = data[refs].items.find(
    (p) => p.id === id || p.version.id === body.submissionVersionId,
  );
  if (id) {
    each(roles, (view) => {
      view[refs].items = view[refs].items.filter((p) => p.id !== id);
      for (const project of view[manage]?.items || [])
        project.publications = project.publications.filter((p) => p.id !== id);
    });
    return true;
  }
  if (current) {
    update(roles, current.id, { allowDownload: body.allowDownload });
    return current;
  }
  const project = data[manage].items.find((p) =>
    p.submissions.some((s) => s.version?.id === body.submissionVersionId),
  );
  if (!project) unavailable();
  const submission = project.submissions.find((s) => s.version?.id === body.submissionVersionId);
  const { version, stage } = submission;
  const file = byId(roles.teacher['/submissions/' + submission.id]?.versions, version.id)?.file;
  if (!file) unavailable();
  const entry = {
    id: uuid(),
    project: { id: project.id, title: project.title },
    offering: project.offering,
    version,
    stage,
    file,
    approvedAt: now(),
    allowDownload: body.allowDownload,
  };
  each(roles, (view) => {
    view[refs].items.unshift(clone(entry));
    byId(view[manage]?.items, project.id)?.publications.push({
      id: entry.id,
      submissionVersionId: version.id,
      allowDownload: body.allowDownload,
    });
  });
  return entry;
}

export function similarity({ roles, data }, id, action, body) {
  const key = '/similarity-checks';
  const item = byId(data[key].items, id);
  if (action === 'result-files') {
    update(roles, id, {
      resultFiles: [...item.resultFiles, { id: body.id, displayName: body.file.displayName }],
    });
  } else {
    const status = {
      'mark-external': 'SUBMITTED_EXTERNALLY',
      complete: 'COMPLETED',
      fail: 'FAILED',
      waive: 'WAIVED',
      retry: 'PENDING',
    }[action];
    if (!status) unavailable();
    if (status === 'COMPLETED' && body.percentage == null)
      fail('Enter the percentage shown in the result.');
    update(roles, id, { percentage: null, ...body, revision: item.revision + 1, status });
    each(roles, (view) => {
      if (view[key])
        view['/dashboard'].counts.pendingSimilarity = view[key].items.filter((x) =>
          ['PENDING', 'SUBMITTED_EXTERNALLY'].includes(x.status),
        ).length;
    });
  }
  return item;
}
