import { now, uuid, unavailable, update, recount } from './common';
import { publish, startSubmission, submissionAction, archive, similarity } from './assessments';
import { storeReview, assignment, applyPlan } from './reviews';
import { manage, offering, changeStage, saveGroup } from './courses';

export function applyChange(ctx, path, body) {
  const { data, roles, user } = ctx;
  const [, resource, id, action, sub, detail] = path.split('/');
  switch (resource) {
    case 'notifications':
      for (const item of data['/notifications'].items)
        if (id === 'read-all' || item.id === id) item.readAt ??= now();
      recount(data);
      return true;
    case 'me':
      update(roles, user.id, body);
      return user;
    case 'users':
    case 'courses':
      return manage(ctx, resource, id, body);
    case 'assignment-plans':
      return applyPlan(ctx, id);
    case 'groups': {
      const group = Object.entries(data)
        .filter(([key]) => key.endsWith('/groups'))
        .flatMap(([, groups]) => groups)
        .find((g) => g.id === id);
      if (!group) unavailable();
      return saveGroup(roles, data, group.offeringId, group, body);
    }
    case 'stages':
      return changeStage(ctx, id, body);
    case 'offerings':
      return offering(ctx, id, action, sub, body);
    case 'projects':
      if (action === 'submissions') return startSubmission(ctx, id, body.stageId);
      break;
    case 'submissions':
      return submissionAction(ctx, id, action, detail, body);
    case 'reviewer-assignments':
    case 'conflicts':
      return assignment(ctx, id, action, body);
    case 'reviews': {
      const entry = Object.entries(data).find(
        ([key, x]) => key.endsWith('/review') && x.review?.id === id,
      )?.[1];
      if (entry && action === 'correction-authorizations') {
        const draftRevision = {
          ...entry.review.submittedRevision,
          id: uuid(),
          revisionNumber: entry.review.submittedRevision.revisionNumber + 1,
          revision: 0,
          status: 'DRAFT',
          submittedAt: null,
        };
        update(roles, id, { draftRevision });
        update(roles, entry.assignment.id, { status: 'IN_PROGRESS', deadline: body.deadline });
        return true;
      }
      if (entry && action === 'submit') return storeReview(ctx, entry.assignment.id, body, true);
      break;
    }
    case 'rebuttals': {
      const final = action === 'finalize';
      update(roles, id, {
        status: final ? 'FINALIZED' : 'DRAFT',
        finalizedAt: final ? now() : null,
        revision: body.revision + 1,
        canEdit: false,
      });
      for (const view of [roles.author, roles.reviewer])
        for (const [key, value] of Object.entries(view))
          if (key.endsWith('/rebuttal') && value?.id === id) value.canEdit = !final;
      return true;
    }
    case 'grades':
      return publish(ctx, id);
    case 'similarity-checks':
      return similarity(ctx, id, action, body);
    case 'archive':
      return archive(ctx, action, body);
  }
  unavailable();
}
