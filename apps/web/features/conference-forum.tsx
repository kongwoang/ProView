'use client';

// ForumNote, FilterForm and ForumReply adapted from OpenReview Web (AGPL-3.0-or-later).
import { useEffect, useState } from 'react';
import type { Submission, ReviewRevision } from '@/lib/api/domain';
import { dateTime, QueryState, useResource } from './shared';
import { ReviewResponse, type ReplyWindow } from './review-response';
import { ForumMarkdown } from './forum-markdown';
import './conference-forum.css';

interface OfficialReview {
  id: string;
  reviewerLabel: string;
  releasedAt: string | null;
  supersededAt: string | null;
  reviewCycle: number;
  submittedRevision: ReviewRevision | null;
}

export function ConferenceForum({
  submission: s,
  openWorkspace,
}: {
  submission: Submission;
  openWorkspace: (tab: string) => void;
}) {
  const reviews = useResource<{ items: OfficialReview[] }>(
    'reviews',
    `/submissions/${s.id}/reviews`,
  );
  const replies = useResource<ReplyWindow | null>('rebuttal', `/submissions/${s.id}/rebuttal`);
  const [term, setTerm] = useState('');
  const [author, setAuthor] = useState('');
  const [type, setType] = useState('');
  const [sort, setSort] = useState('new');
  const [layout, setLayout] = useState('threaded');
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [copied, setCopied] = useState('');
  const paper = s.versions.find((v) => v.id === s.submittedVersionId);
  const authors =
    paper?.paperByline ||
    s.project.group.members
      .map((m) => m.user?.displayName)
      .filter(Boolean)
      .join(', ') ||
    s.project.group.name;
  async function copy(id: string) {
    const url = new URL(window.location.href);
    url.hash = id;
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(id);
    } catch {
      window.location.hash = id;
    }
  }
  useEffect(() => {
    if (reviews.data && window.location.hash)
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [reviews.data]);
  return (
    <div className="or-forum">
      <article className="forum-paper">
        <div className="paper-title">
          <h1>{s.project.title}</h1>
          {!!s.versions.length && (
            <button onClick={() => openWorkspace('Document')} aria-label="Open submission PDF">
              PDF
            </button>
          )}
        </div>
        <h3 className="authors">{authors}</h3>
        <div className="paper-meta">
          <span>{dateTime(s.submittedAt, s.offering.timezone)}</span>
          <span>
            {s.offering.semester} · {s.stage.name}
          </span>
          <button onClick={() => openWorkspace('Version history')}>Revisions</button>
        </div>
        {paper?.paperDetails ? (
          <ForumMarkdown>{paper.paperDetails}</ForumMarkdown>
        ) : (
          s.project.description && (
            <p>
              <strong>Abstract</strong>
              <br />
              {s.project.description}
            </p>
          )
        )}
        <p>
          <strong>Course</strong> {s.offering.course.code} · {s.offering.course.title}
        </p>
        <p>
          <strong>Rebuttal deadline</strong>{' '}
          {dateTime(replies.data?.deadline ?? s.stage.rebuttalDeadline, s.offering.timezone)}
        </p>
      </article>
      <div className="forum-nav">
        <a href="#discussion">Discussion</a>
        <button onClick={() => openWorkspace('Document')}>Submission workspace</button>
      </div>
      <section id="discussion" aria-label="Forum discussion">
        <QueryState query={reviews}>
          {({ items }) => {
            const all = items.filter(
              (r) => r.submittedRevision && r.reviewCycle === s.reviewCycle && !r.supersededAt,
            );
            const notes = all.map((r) => ({
              review: r,
              reply: replies.data?.responses.find((x) => x.reviewId === r.id),
            }));
            const matches = (value: string) =>
              value.toLocaleLowerCase().includes(term.trim().toLocaleLowerCase());
            const visible = notes
              .map(({ review: r, reply }) => {
                const rev = r.submittedRevision!;
                const showReview =
                  type !== 'rebuttal' &&
                  (!author || author === r.reviewerLabel) &&
                  matches(
                    [
                      r.reviewerLabel,
                      rev.overallComment,
                      rev.strengths,
                      rev.weaknesses,
                      ...rev.responses.map((x) =>
                        [x.criterionTitle ?? x.criterion?.title, x.score, x.comment].join(' '),
                      ),
                    ].join(' '),
                  );
                const showReply =
                  !!reply &&
                  type !== 'review' &&
                  (!author || author === 'Authors') &&
                  matches('Authors ' + reply.content);
                return { r, showReview, showReply };
              })
              .filter((x) => x.showReview || x.showReply)
              .sort(
                (a, b) =>
                  ((Date.parse(a.r.submittedRevision?.submittedAt ?? '') || 0) -
                    (Date.parse(b.r.submittedRevision?.submittedAt ?? '') || 0)) *
                  (sort === 'new' ? -1 : 1),
              );
            const total = notes.length + notes.filter((n) => n.reply).length;
            return (
              <>
                <div className="forum-controls">
                  <div className="filter-row">
                    <select
                      aria-label="Filter by reply type"
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                    >
                      <option value="">Filter by reply type…</option>
                      <option value="review">Official Review</option>
                      <option value="rebuttal">Rebuttal</option>
                    </select>
                    <select
                      aria-label="Filter by author"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                    >
                      <option value="">Filter by author…</option>
                      {Array.from(new Set(all.map((r) => r.reviewerLabel))).map((label) => (
                        <option key={label}>{label}</option>
                      ))}
                      {notes.some((n) => n.reply) && <option>Authors</option>}
                    </select>
                    <input
                      type="search"
                      aria-label="Search keywords"
                      placeholder="Search keywords…"
                      value={term}
                      onChange={(e) => setTerm(e.target.value)}
                    />
                    <select
                      aria-label="Sort replies"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="new">Sort: Newest First</option>
                      <option value="old">Sort: Oldest First</option>
                    </select>
                  </div>
                  <div className="forum-tools">
                    <div>
                      {['linear', 'threaded'].map((l) => (
                        <button key={l} aria-pressed={layout === l} onClick={() => setLayout(l)}>
                          {l === 'linear' ? 'Linear' : 'Threaded'}
                        </button>
                      ))}{' '}
                      <button onClick={() => setCollapsed(all.map((r) => r.id))}>− Collapse</button>
                      <button onClick={() => setCollapsed([])}>≡ Expand</button>{' '}
                      <button onClick={() => void copy('discussion')}>
                        {copied === 'discussion' ? 'Copied' : 'Copy link'}
                      </button>
                    </div>
                    <span>
                      {visible.reduce((n, x) => n + Number(x.showReply) + Number(x.showReview), 0)}{' '}
                      / {total} replies shown
                    </span>
                  </div>
                </div>
                {visible.length === 0 && <p>No matching replies.</p>}
                {visible.map(({ r, showReview, showReply }) => {
                  const rev = r.submittedRevision!;
                  const closed = collapsed.includes(r.id);
                  return (
                    <article id={'note-' + r.id} className={'forum-note ' + layout} key={r.id}>
                      <header>
                        <button
                          aria-label={closed ? 'Expand review' : 'Collapse review'}
                          aria-expanded={!closed}
                          onClick={() =>
                            setCollapsed((prev) =>
                              closed ? prev.filter((x) => x !== r.id) : [...prev, r.id],
                            )
                          }
                        >
                          {closed ? '+' : '−'}
                        </button>
                        <h3>Official Review by {r.reviewerLabel}</h3>
                        <button className="note-link" onClick={() => void copy('note-' + r.id)}>
                          {copied === 'note-' + r.id ? 'Copied' : 'Copy link'}
                        </button>
                      </header>
                      <div className="note-meta">
                        <b>Official Review</b> by <b>{r.reviewerLabel}</b> ·{' '}
                        {dateTime(rev.submittedAt ?? r.releasedAt, s.offering.timezone)}
                      </div>
                      {!closed && (
                        <>
                          {showReview && (
                            <div className="note-content">
                              {rev.overallComment && (
                                <>
                                  <strong>Summary</strong>
                                  <ForumMarkdown>{rev.overallComment}</ForumMarkdown>
                                </>
                              )}
                              <strong>Review</strong>
                              <ForumMarkdown>
                                {[rev.strengths, rev.weaknesses].filter(Boolean).join('\n\n')}
                              </ForumMarkdown>
                              {rev.responses.map((c) => (
                                <p key={c.criterionId}>
                                  <strong>
                                    {c.criterionTitle ?? c.criterion?.title ?? 'Rating'}
                                  </strong>{' '}
                                  {c.score} {c.comment}
                                </p>
                              ))}
                              {rev.recommendation && (
                                <p>
                                  <strong>Recommendation</strong> {rev.recommendation}
                                </p>
                              )}
                            </div>
                          )}
                          {r.reviewCycle === s.reviewCycle && r.releasedAt && !r.supersededAt && (
                            <ReviewResponse
                              submissionId={s.id}
                              reviewId={r.id}
                              label={r.reviewerLabel}
                              showSaved={showReply}
                              signature={s.project.group.name}
                            />
                          )}
                        </>
                      )}
                    </article>
                  );
                })}
              </>
            );
          }}
        </QueryState>
      </section>
    </div>
  );
}
