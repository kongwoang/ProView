import { now, uuid, fail, unavailable, clone, byId, each, update, notify } from './common';

export function storeReview({ roles, data, user }, assignmentId, body, submit) {
  const key = '/reviewer-assignments/' + assignmentId + '/review';
  const entry = data[key];
  const { assignment } = entry;
  const path = '/submissions/' + assignment.submissionId;
  const review = entry.review ?? {
    id: uuid(),
    assignmentId,
    submissionId: assignment.submissionId,
    submissionVersionId: assignment.submissionVersionId,
    reviewCycle: assignment.reviewCycle,
    reviewerLabel: user.displayName,
    submittedRevision: null,
  };
  if (!submit) {
    review.draftRevision = {
      id: uuid(),
      revisionNumber: (review.submittedRevision?.revisionNumber || 0) + 1,
      ...review.draftRevision,
      ...body,
      revision: body.revision + 1,
      status: 'DRAFT',
    };
  } else {
    if (!review.draftRevision) fail('Save a review draft first.');
    review.submittedRevision = { ...review.draftRevision, submittedAt: now(), status: 'SUBMITTED' };
    review.draftRevision = null;
  }
  const status = submit ? 'SUBMITTED' : 'IN_PROGRESS';
  update(roles, assignmentId, { status, reviewId: review.id });
  each(roles, (view) => {
    if (view[key]) view[key].review = clone(review);
    if (view[path]?.viewerContext === 'STAFF') {
      const list = view[path + '/reviews']?.items;
      const existing = byId(list, review.id);
      if (existing) Object.assign(existing, clone(review));
      else list?.push(clone(review));
      const row = byId(view[path + '/grading-context']?.assignments, assignmentId);
      if (row && submit)
        row.review = { ...clone(review.submittedRevision), submittedBy: clone(user) };
      if (submit) notify(view, 'Review submitted', assignment.projectTitle, path);
    }
  });
  if (submit) {
    const dash = data['/dashboard'];
    dash.assignedReviews = dash.assignedReviews.filter((a) => a.id !== assignmentId);
    dash.counts.assignedReviews = dash.assignedReviews.length;
  }
  return { id: review.id, revision: review.draftRevision?.revision || body.revision };
}

export function assignment(ctx, id, action, body) {
  const { roles, data } = ctx;
  const list = data['/reviewer-assignments'].items;
  if (!id || action === 'replacement') return addAssignment(ctx, body, id);
  if (action === 'review') return storeReview(ctx, id, body, false);
  const current = byId(list, id);
  if (action === 'cancel' || action === 'conflicts') {
    const conflict = { id: uuid(), reason: body.reason, status: 'PENDING', createdAt: now() };
    const changes =
      action === 'cancel'
        ? { status: 'CANCELLED' }
        : { status: 'COI_REQUESTED', conflicts: [...current.conflicts, conflict] };
    update(roles, id, changes);
    return current;
  }
  if (action === 'decision') {
    const row = list.find((x) => byId(x.conflicts, id));
    if (!row) unavailable();
    update(roles, id, { status: body.decision, decisionNote: body.note });
    update(roles, row.id, {
      status: body.decision === 'APPROVED' ? 'REASSIGNMENT_APPROVED' : 'IN_PROGRESS',
    });
    data['/dashboard'].counts.pendingConflicts = list.filter(
      (x) => x.status === 'COI_REQUESTED',
    ).length;
    return row;
  }
  unavailable();
}

// Small deterministic preview for the seeded groups. The full service handles scheduling.
export function makePlan(data, offeringId, stageId) {
  const key = '/offerings/' + offeringId;
  const stage = byId(data[key].stages, stageId);
  const groups = data[key + '/groups'];
  const existing = data['/reviewer-assignments'].items.filter(
    (x) => x.offeringId === offeringId && x.status !== 'CANCELLED',
  );
  const workloadBefore = Object.fromEntries(
    groups.map((g) => [g.id, existing.filter((x) => x.reviewerGroupId === g.id).length]),
  );
  const workloadAfter = { ...workloadBefore };
  const pairs = [],
    excludedPairs = [],
    unmetDemand = [];
  for (const report of data[key + '/submissions'].items) {
    if (report.stage.id !== stageId || !['SUBMITTED', 'UNDER_REVIEW'].includes(report.status))
      continue;
    const assigned = existing.filter((x) => x.submissionId === report.id);
    let needed = stage.peerReviewCount - assigned.length;
    const choices = [...groups].sort((a, b) => workloadAfter[a.id] - workloadAfter[b.id]);
    for (const group of choices) {
      const pair = { submissionId: report.id, reviewerGroupId: group.id };
      if (group.id === report.project.group.id)
        excludedPairs.push({ ...pair, reason: 'Own project' });
      else if (assigned.some((x) => x.reviewerGroupId === group.id))
        excludedPairs.push({ ...pair, reason: 'Existing assignment or conflict' });
      else if (needed > 0) {
        pairs.push(pair);
        workloadAfter[group.id]++;
        needed--;
      }
    }
    if (needed > 0) unmetDemand.push({ submissionId: report.id, missing: needed });
  }
  if (!pairs.length && !unmetDemand.length)
    fail('This stage has no outstanding reviews to assign.');
  const plan = {
    id: uuid(),
    pairs,
    excludedPairs,
    workloadBefore,
    workloadAfter,
    unmetDemand,
    status: unmetDemand.length ? 'INFEASIBLE' : 'READY',
  };
  data.pendingPlan = plan;
  return plan;
}

export function applyPlan(ctx, id) {
  const plan = ctx.data.pendingPlan;
  if (plan?.id !== id || plan.status !== 'READY') fail('Generate a new preview for this stage.');
  for (const pair of plan.pairs) addAssignment(ctx, { ...pair, reviewerType: 'GROUP' });
  delete ctx.data.pendingPlan;
  return true;
}

function addAssignment({ data, roles }, body, previous) {
  const path = '/submissions/' + body.submissionId;
  const report = data[path];
  const { stage, offeringId } = report;
  const key = '/offerings/' + offeringId;
  const group = byId(data[key + '/groups'], body.reviewerGroupId);
  const teacher = byId(roles.admin['/users'].items, body.reviewerUserId);
  if (!stage.allowReviews || !stage.rubricRevision)
    fail('Select a stage with peer review and a rubric.');
  if (group?.id === report.project.group.id) fail('Choose a reviewer outside the author group.');
  const list = data['/reviewer-assignments'].items;
  const current = list.filter((a) => a.submissionId === report.id && a.status !== 'CANCELLED');
  if (
    current.some((a) => (group ? a.reviewerGroupId === group.id : a.reviewerUserId === teacher.id))
  )
    fail('This reviewer is already assigned or has a conflict.');
  if (previous) update(roles, previous, { status: 'CANCELLED' });
  const row = {
    ...body,
    id: uuid(),
    offeringId,
    submissionVersionId: report.submittedVersionId,
    projectTitle: report.project.title,
    stageName: stage.name,
    deadline: stage.reviewDeadline,
    timezone: report.offering.timezone,
    status: 'ASSIGNED',
    reviewerLabel: group?.name ?? teacher.displayName,
    required: true,
    aliasNumber: current.length + 1,
    reviewId: null,
    conflicts: [],
  };
  update(roles, report.id, { status: 'UNDER_REVIEW', inputLockedAt: now() });
  const entry = {
    assignment: {
      ...row,
      reviewCycle: report.reviewCycle,
      commentsOnly: stage.peerFeedbackMode === 'COMMENTS_ONLY',
      peerFeedbackMode: stage.peerFeedbackMode,
      feedbackAudience: stage.feedbackAudience,
    },
    rubric: stage.rubricRevision,
    review: null,
  };
  data['/reviewer-assignments?offeringId=' + offeringId]?.items.unshift(clone(row));
  const reviewer = group
    ? { name: group.name, members: group.members.map((m) => m.membership?.user).filter(Boolean) }
    : { displayName: teacher.displayName };
  data[path + '/grading-context']?.assignments.push({
    id: row.id,
    status: row.status,
    reviewer: clone(reviewer),
    review: null,
  });
  for (const view of [roles.teacher, roles.author, roles.reviewer]) {
    const self = view['/me'];
    const assigned = group
      ? group.members.some((m) => m.userId === self.id && !m.leftAt)
      : teacher.id === self.id;
    if (view !== data && !assigned) continue;
    view['/reviewer-assignments'].items.unshift(clone(row));
    view['/reviewer-assignments/' + row.id + '/review'] = clone(entry);
    if (!assigned) continue;
    const dash = view['/dashboard'];
    dash.assignedReviews.unshift({ ...row, reviewDeadline: row.deadline });
    dash.counts.assignedReviews = dash.assignedReviews.length;
    notify(view, 'New review assignment', row.projectTitle, '/reviews/' + row.id);
  }
  return row;
}

export function releaseReviews({ data, roles }, path, body) {
  const report = data[path],
    releasedAt = now();
  const list = data[path + '/reviews'].items.filter((r) => r.submittedRevision);
  if (!list.length) fail('Wait for a submitted review before releasing feedback.');
  const status = report.stage.allowRebuttal ? 'REBUTTAL_OPEN' : 'FINALIZED';
  update(roles, report.id, {
    reviewsReleasedAt: releasedAt,
    status,
    revision: report.revision + 1,
  });
  const window = {
    id: uuid(),
    submissionId: report.id,
    reviewCycle: report.reviewCycle,
    status: 'DRAFT',
    responses: [],
    generalResponse: '',
    revision: 0,
    history: [],
    deadline: body.rebuttalDeadline ?? report.stage.rebuttalDeadline,
  };
  for (const review of list) review.releasedAt = releasedAt;
  each(roles, (view) => {
    const item = view[path];
    if (!item) return;
    const author = item.viewerContext === 'AUTHOR';
    if (author) {
      view[path + '/reviews'] = {
        items: list.map((r, i) => ({
          id: r.id,
          submissionId: report.id,
          reviewerLabel: 'Reviewer ' + (i + 1),
          reviewCycle: report.reviewCycle,
          submittedRevision: clone(r.submittedRevision),
          releasedAt,
        })),
      };
      notify(view, 'Peer feedback released', item.project.title, path);
    }
    if ((author || view === data) && report.stage.allowRebuttal)
      view[path + '/rebuttal'] = { ...clone(window), canEdit: author };
  });
  return true;
}
