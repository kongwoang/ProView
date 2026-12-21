'use client';

import { useState } from 'react';
import { ForumMarkdown } from './forum-markdown';
import { Field } from '@/components/ui';
import { useSession } from '@/providers/session-provider';
import { QueryState, useAction, useResource } from './shared';

interface ResponseRecord {
  reviewId: string;
  content: string;
  revision: number;
}
export interface ReplyWindow {
  deadline: string | null;
  canEdit: boolean;
  responses: ResponseRecord[];
}

export function ReviewResponse({
  submissionId,
  reviewId,
  label,
  showSaved = true,
  signature = 'Authors',
}: {
  submissionId: string;
  reviewId: string;
  label: string;
  showSaved?: boolean;
  signature?: string;
}) {
  const query = useResource<ReplyWindow | null>(
    'rebuttal',
    `/submissions/${submissionId}/rebuttal`,
  );
  return (
    <QueryState query={query}>
      {(window) =>
        window && (
          <ReplyEditor
            submissionId={submissionId}
            reviewId={reviewId}
            label={label}
            showSaved={showSaved}
            signature={signature}
            canEdit={window.canEdit}
            saved={window.responses.find((r) => r.reviewId === reviewId)}
          />
        )
      }
    </QueryState>
  );
}

function ReplyEditor({
  submissionId,
  reviewId,
  label,
  canEdit,
  saved,
  showSaved,
  signature,
}: {
  submissionId: string;
  reviewId: string;
  label: string;
  canEdit: boolean;
  saved?: ResponseRecord;
  showSaved: boolean;
  signature: string;
}) {
  const { api } = useSession();
  const action = useAction();
  const [draft, setDraft] = useState<{ content: string; revision: number } | null>(null);
  const [preview, setPreview] = useState(false);
  const [fileError, setFileError] = useState('');
  const count = Array.from(draft?.content ?? '').length;
  return (
    <section aria-label={`Author response to ${label}`}>
      {action.feedback}
      {saved && showSaved && (
        <div className="author-note">
          <h3>Author rebuttal</h3>
          <ForumMarkdown>{saved.content}</ForumMarkdown>
        </div>
      )}
      {canEdit && !draft && (
        <div className="add-rebuttal">
          Add:{' '}
          <button
            className="button secondary small"
            onClick={() => {
              setDraft({ content: saved?.content ?? '', revision: saved?.revision ?? 0 });
              setPreview(false);
              setFileError('');
            }}
          >
            {saved ? 'Edit rebuttal' : 'Rebuttal'}
          </button>
        </div>
      )}
      {canEdit && draft && (
        <form
          className="form-stack forum-editor"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!draft.content.trim() || count > 2500) return;
            const result = await action.run(
              () => api.put(`/submissions/${submissionId}/rebuttal/reviews/${reviewId}`, draft),
              'Response submitted.',
            );
            if (result) setDraft(null);
          }}
        >
          <h2>{saved ? 'Edit Rebuttal' : 'New Rebuttal'}</h2>
          <small>* denotes a required field</small>
          <strong>Rebuttal *</strong>
          <p>
            Address this reviewer’s questions and concerns. Clarify misunderstandings and correct
            factual inaccuracies where appropriate.
          </p>
          <Field label="Import Markdown (.md)">
            <input
              type="file"
              accept=".md,.markdown,text/markdown"
              disabled={action.pending}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  const content = (await file.text()).replace(/\r\n?/g, '\n');
                  setDraft((current) => current && { ...current, content });
                  setFileError('');
                } catch {
                  setFileError('Unable to read this file.');
                }
              }}
            />
          </Field>
          {fileError && <p role="alert">{fileError}</p>}
          <div className="write-preview" role="tablist" aria-label="Markdown editor">
            {['Write', 'Preview'].map((mode) => (
              <button
                type="button"
                role="tab"
                aria-selected={preview === (mode === 'Preview')}
                key={mode}
                onClick={() => setPreview(mode === 'Preview')}
              >
                {mode}
              </button>
            ))}
          </div>
          {preview ? (
            <div role="tabpanel" className="markdown-pane">
              <ForumMarkdown>{draft.content || '*Nothing to preview*'}</ForumMarkdown>
            </div>
          ) : (
            <div role="tabpanel">
              {' '}
              <Field label={`Markdown response to ${label}`}>
                <textarea
                  rows={8}
                  value={draft.content}
                  disabled={action.pending}
                  onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                />
              </Field>
            </div>
          )}
          <p aria-live="polite">
            {count.toLocaleString('en-US')} / 2,500 characters
            {count > 2500 ? ' — shorten this response before submitting.' : ''}
          </p>
          <dl className="reply-permissions">
            <dt>Readers *</dt>
            <dd>Authors · Course staff · {label}</dd>
            <dt>Signatures *</dt>
            <dd>{signature}</dd>
          </dl>
          <div className="button-row">
            <button
              type="submit"
              className="button"
              disabled={action.pending || !draft.content.trim() || count > 2500}
            >
              Submit rebuttal
            </button>
            <button
              type="button"
              className="text-button"
              disabled={action.pending}
              onClick={() => setDraft(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
