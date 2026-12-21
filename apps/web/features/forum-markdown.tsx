import type React from 'react';
import Markdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export function ForumMarkdown({ children }: { children: string }) {
  return (
    <Markdown
      skipHtml
      disallowedElements={['img']}
      remarkPlugins={[remarkMath]}
      rehypePlugins={[rehypeKatex]}
    >
      {children}
    </Markdown>
  );
}

/** One labelled note field, adapted from OpenReview components/NoteContent.js
 * (AGPL-3.0-or-later): a bold field name followed by Markdown-rendered content. */
export function NoteField({
  label,
  value,
  children,
}: {
  label: string;
  value?: string | null;
  children?: React.ReactNode;
}) {
  if (!children && !value) return null;
  return (
    <div className="note-content-field">
      <strong className="note-content-field-name">{label}:</strong>{' '}
      {children ?? (
        <div className="note-content-value markdown-rendered">
          <ForumMarkdown>{value!}</ForumMarkdown>
        </div>
      )}
    </div>
  );
}
