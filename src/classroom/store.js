import { uuid, fail } from './common';
import { applyChange } from './actions';

export async function classroom() {
  const response = await fetch('./assets/classroom.json');
  if (!response.ok) throw Error('Missing classroom');
  const { asOf, roles, files } = await response.json();
  // Keep deadlines open relative to each visit. Only the static fixture is date-shifted.
  const offset = Date.now() - Date.parse(asOf);
  function shift(value) {
    if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d+Z$/.test(value))
      return new Date(Date.parse(value) + offset).toISOString();
    if (value && typeof value === 'object') for (const key in value) value[key] = shift(value[key]);
    return value;
  }
  shift(roles);
  const uploads = new Map();
  const clients = {};
  for (const data of Object.values(roles)) {
    clients[data['/me'].username] = client(roles, data, files, uploads);
  }
  return clients;
}

function listing(data, params) {
  const includes = (field, key) =>
    !params.get(key) ||
    String(field ?? '')
      .toLowerCase()
      .includes(params.get(key).trim().toLowerCase());
  const items = data.items.filter((row) => {
    const course = row.course || row.offering?.course;
    const words = [
      row.title,
      row.code,
      row.displayName,
      row.email,
      row.username,
      row.project?.title,
      course?.code,
      course?.title,
      row.semester,
      row.academicYear,
    ];
    return (
      includes(words.join(' '), 'search') &&
      includes(row.semester || row.offering?.semester, 'semester') &&
      includes(JSON.stringify(row.group || row.project?.group), 'student') &&
      includes(row.action, 'action') &&
      includes(row.entityType, 'entityType') &&
      (!params.get('status') || row.status === params.get('status')) &&
      (!params.get('courseId') || course?.id === params.get('courseId')) &&
      (!params.get('offeringId') || row.offeringId === params.get('offeringId'))
    );
  });
  const page = Number(params.get('page')) || 1;
  const pageSize = Number(params.get('pageSize')) || items.length;
  return {
    ...data,
    total: items.length,
    page,
    pageSize,
    items: items.slice((page - 1) * pageSize, page * pageSize),
  };
}

function client(roles, data, files, uploads) {
  const user = data['/me'];
  const write = async (path, body = {}) =>
    structuredClone(applyChange({ data, roles, user }, path, body));
  async function upload(path, form, progress) {
    const file = form.get('file');
    if (!file || file.size > 20 * 1024 * 1024 || (await file.slice(0, 5).text()) !== '%PDF-')
      fail('Select a sample PDF up to 20 MB.');
    const id = uuid();
    const metadata = { displayName: file.name, sizeBytes: file.size, mimeType: 'application/pdf' };
    const result = await write(path, {
      id,
      file: metadata,
      changeNote: form.get('changeNote') || '',
    });
    uploads.set(id, file.slice(0, file.size, 'application/pdf'));
    progress?.(100);
    return result;
  }
  return {
    demo: true,
    hasPage(href) {
      const { pathname } = new URL(href, location.origin);
      if (/^\/(offerings|projects|submissions)\//.test(pathname)) return !!data[pathname];
      if (pathname.startsWith('/grading/'))
        return !!data[pathname.replace('/grading/', '/submissions/') + '/grading-context'];
      if (pathname.startsWith('/reviews/'))
        return !!data[pathname.replace('/reviews/', '/reviewer-assignments/') + '/review'];
      return true;
    },
    me: () => structuredClone(user),
    async get(path) {
      const { pathname, searchParams } = new URL(path, location.origin);
      let result = data[path] ?? data[pathname];
      if (result === undefined) {
        if (pathname.endsWith('/grade')) result = { grade: null };
        else if (pathname.endsWith('/rebuttal')) result = null;
        else if (pathname === '/projects/mine') result = [];
        else if (/\/(reviews|discussions|released-feedback)$/.test(pathname))
          result = { items: [] };
        else fail('This record is unavailable for the selected demo role.');
      }
      if (Array.isArray(result?.items)) result = listing(result, searchParams);
      return structuredClone(result);
    },
    async file(path, signal) {
      const parts = path.split('/');
      let id = parts.at(-2);
      if (parts[1] === 'archive')
        id = data['/archive/references'].items.find((p) => p.id === id)?.version.id;
      if (uploads.has(id)) return uploads.get(id);
      if (!Object.hasOwn(files, id)) fail('This document is unavailable in the sample classroom.');
      const res = await fetch('./assets/papers/' + files[id], { signal });
      if (!res.ok) fail('The sample PDF could not be loaded.');
      return res.blob();
    },
    post: write,
    patch: write,
    put: write,
    delete: write,
    upload,
    request: (path, options) => upload(path, options.body),
  };
}
