import { now, uuid, fail, unavailable, clone, byId, each, update } from './common';
import { makePlan } from './reviews';

export function manage({ roles, user }, kind, id, body) {
  const records = roles.admin['/' + kind].items;
  const account = kind === 'users';
  const keys = account ? ['email', 'username'] : ['code'];
  if (
    records.some(
      (row) =>
        row.id !== id &&
        keys.some((k) => body[k] && row[k].toLowerCase() === body[k].toLowerCase()),
    )
  )
    fail('This identifier is already in use in the sample classroom.');
  const current = byId(records, id);
  if (
    account &&
    current?.username.startsWith('demo.') &&
    (!body.isActive || body.role !== current.role)
  )
    fail('The four preset roles must stay active so you can switch between them.');
  if (current) update(roles, id, { ...body, updatedAt: now() });
  else {
    const row = { id: uuid(), ...body, isActive: true, createdAt: now(), updatedAt: now() };
    each(roles, (view) => view['/' + kind]?.items.unshift(clone(row)));
    roles.admin['/dashboard'].counts[kind] = records.length;
  }
  const result = current || records[0];
  const entityType = account ? 'User' : 'Course';
  roles.admin['/audit-logs'].items.unshift({
    id: uuid(),
    actorId: user.id,
    actor: clone(user),
    entityId: result.id,
    entityType,
    action: entityType.toUpperCase() + (current ? '_UPDATED' : '_CREATED'),
    createdAt: now(),
  });
  return result;
}

export function offering({ roles, data, user }, id, action, memberId, body) {
  const path = '/offerings/' + id;
  if (!id) {
    const course = byId(data['/courses'].items, body.courseId);
    const stages = clone(data['/offerings/' + body.copyFromOfferingId]?.stages || []);
    const entry = {
      ...body,
      id: uuid(),
      course: clone(course),
      status: 'DRAFT',
      revision: 0,
      createdAt: now(),
      updatedAt: now(),
      _count: { groups: 0, stages: stages.length },
    };
    const key = '/offerings/' + entry.id;
    for (const stage of stages) {
      stage.id = uuid();
      stage.offeringId = entry.id;
    }
    for (const view of [roles.admin, roles.teacher]) {
      if (view !== data && view !== roles.admin && !body.instructorIds?.includes(view['/me'].id))
        continue;
      view['/offerings'].items.unshift(clone(entry));
      view[key] = { ...clone(entry), groups: [], stages: clone(stages) };
      view[key + '/groups'] = [];
      view[key + '/roster'] = (body.instructorIds || [user.id]).map((userId) => ({
        id: uuid(),
        userId,
        offeringId: entry.id,
        role: 'INSTRUCTOR',
        joinedAt: now(),
        user: clone(byId(roles.admin['/users'].items, userId)),
      }));
      view[key + '/rubrics'] = clone(
        view['/offerings/' + body.copyFromOfferingId + '/rubrics'] || [],
      );
      view[key + '/submissions'] = { items: [] };
      view[key + '/released-feedback'] = { items: [] };
    }
    return entry;
  }
  if (!action) {
    update(roles, id, { ...body, revision: body.revision + 1 });
    return data[path];
  }
  if (action === 'assignment-plans') return makePlan(data, id, body.stageId);
  if (action === 'stages' || action === 'rubrics')
    return addStageOrRubric(roles, data, id, action, body);
  if (action === 'groups') return saveGroup(roles, data, id, null, body);
  if (action === 'roster') {
    if (memberId === 'preview') return rosterPreview(roles, data, id, body.csv);
    if (memberId === 'import') {
      const preview = data.rosterPreview;
      if (
        preview?.previewId !== body.previewId ||
        preview.offeringId !== id ||
        preview.summary.errors
      )
        fail('Validate the roster again.');
      for (const row of preview.rows)
        if (row.action === 'Add') offering({ roles, data, user }, id, action, null, row);
      delete data.rosterPreview;
      return true;
    }
    if (memberId) {
      update(roles, memberId, { endedAt: now() });
      return true;
    }
    const member = roles.admin['/users'].items.find((u) => u.email === body.email);
    if (!member) fail('Use an email from the sample account list.');
    const key = path + '/roster';
    if (data[key].some((row) => row.userId === member.id && !row.endedAt))
      fail('This member is already enrolled.');
    const newRow = {
      id: uuid(),
      offeringId: id,
      userId: member.id,
      role: body.role,
      joinedAt: now(),
      endedAt: null,
      user: member,
    };
    each(roles, (view) => view[key]?.push(clone(newRow)));
    return newRow;
  }
  unavailable();
}

function addStageOrRubric(roles, data, offeringId, action, body) {
  const path = '/offerings/' + offeringId;
  if (action === 'rubrics') {
    const id = uuid();
    const rev = {
      ...body,
      id: uuid(),
      rubricId: id,
      offeringId,
      revisionNumber: 1,
      criteria: body.criteria.map((c, i) => ({ ...c, sequence: i + 1, id: uuid() })),
    };
    const rubric = { id, offeringId, name: body.name, revisions: [rev] };
    each(roles, (view) => view[path + '/rubrics']?.unshift(clone(rubric)));
    return rubric;
  }
  const stage = {
    ...body,
    id: uuid(),
    offeringId,
    revision: 0,
    rubricRevision: clone(data[path].stages[0]?.rubricRevision),
  };
  each(roles, (view) => {
    if (!view[path]) return;
    view[path].stages.push(clone(stage));
    const row = byId(view['/offerings'].items, offeringId);
    if (row?._count) row._count.stages = view[path].stages.length;
    for (const project of view['/projects/mine'] || []) {
      if (project.offeringId === offeringId)
        view['/projects/' + project.id]?.stages.push(clone(stage));
    }
  });
  return stage;
}

export function changeStage({ roles, data }, id, body) {
  const rubric = Object.entries(data)
    .filter(([key]) => key.endsWith('/rubrics'))
    .flatMap(([, list]) => list.flatMap((r) => r.revisions))
    .find((r) => r.id === body.rubricRevisionId);
  update(roles, id, { ...body, revision: body.revision + 1, rubricRevision: rubric });
  return true;
}

function rosterPreview(roles, data, offeringId, csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const cols = header
    .toLowerCase()
    .split(',')
    .map((x) => x.trim());
  if (!cols.includes('email') || !lines.length)
    fail('Use an email header followed by a sample account on each line.');
  const roster = data['/offerings/' + offeringId + '/roster'];
  const seen = new Set(roster.filter((m) => !m.endedAt).map((m) => m.user.email));
  const rows = lines.filter(Boolean).map((line, i) => {
    const fields = line.split(',').map((s) => s.trim().replace(/^"|"$/g, ''));
    const email = fields[cols.indexOf('email')]?.toLowerCase();
    const role = fields[cols.indexOf('role')]?.toUpperCase() || 'STUDENT';
    const account = roles.admin['/users'].items.find((u) => u.email === email && u.isActive);
    const error = !account
      ? 'Unknown sample account'
      : !['STUDENT', 'INSTRUCTOR'].includes(role)
        ? 'Invalid course role'
        : null;
    const action = error ? 'Check' : seen.has(email) ? 'Existing' : 'Add';
    seen.add(email);
    return { row: i + 2, email, role, error, action };
  });
  data.rosterPreview = {
    offeringId,
    previewId: uuid(),
    rows,
    summary: { errors: rows.filter((r) => r.error).length },
  };
  return data.rosterPreview;
}

export function saveGroup(roles, data, offeringId, current, body) {
  const key = '/offerings/' + offeringId;
  const roster = data[key + '/roster'];
  const teamId = current?.id || uuid();
  const projectId = current?.project?.id || uuid();
  if (current?.membershipLockedAt) {
    const ids = current.members.filter((m) => !m.leftAt).map((m) => m.userId);
    if (ids.length !== body.memberIds.length || ids.some((id) => !body.memberIds.includes(id)))
      fail('Membership is locked for groups with past submissions.');
  }
  const group = {
    id: teamId,
    offeringId,
    name: body.name,
    revision: (current?.revision || 0) + 1,
    project: {
      id: projectId,
      groupId: teamId,
      offeringId,
      title: body.title,
      description: body.description,
    },
    members: body.memberIds.map((userId) => {
      const membership = roster.find((m) => m.userId === userId && !m.endedAt);
      return {
        id: uuid(),
        groupId: teamId,
        userId,
        membershipId: membership.id,
        membership: clone(membership),
        leftAt: null,
      };
    }),
  };
  if (current) {
    update(roles, projectId, { title: body.title, description: body.description });
    update(roles, teamId, { name: body.name, revision: group.revision });
  }
  for (const view of [roles.teacher, roles.admin]) {
    if (!view[key]) continue;
    if (current) {
      for (const groups of [view[key + '/groups'], view[key].groups]) {
        const match = byId(groups, teamId);
        if (match) Object.assign(match, clone(group));
      }
    } else {
      view[key + '/groups'].push(clone(group));
      view[key].groups.push(clone(group));
      byId(view['/offerings'].items, offeringId)._count.groups = view[key].groups.length;
    }
  }
  return group;
}
