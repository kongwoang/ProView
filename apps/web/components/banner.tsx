'use client';

/**
 * Gray breadcrumb banner below the navigation bar, adapted from OpenReview components/Banner.js,
 * app/CustomBanner.js and lib/banner-links.js (AGPL-3.0-or-later). Pages register a back link
 * with `useBanner`; without one the banner shows the ProView slogan, like OpenReview's default.
 */
import Link from 'next/link';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export interface BannerLink {
  href: string;
  /** Bold part of the link text, e.g. a course name or console name. */
  name: string;
  /** `homepage` renders "Go to X homepage"; `back` renders "Back to X". */
  kind?: 'homepage' | 'back';
}

const BannerContext = createContext<(link: BannerLink | null) => void>(() => undefined);

export function useBanner(link: BannerLink | null) {
  const set = useContext(BannerContext);
  const href = link?.href;
  const name = link?.name;
  const kind = link?.kind;
  useEffect(() => {
    if (!href || !name) return;
    set({ href, name, kind });
    return () => set(null);
  }, [href, name, kind, set]);
}

export function BannerProvider({ children }: { children: (link: BannerLink | null) => ReactNode }) {
  const [link, setLink] = useState<BannerLink | null>(null);
  return <BannerContext.Provider value={setLink}>{children(link)}</BannerContext.Provider>;
}

function BackArrow() {
  return (
    <svg className="banner-arrow" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M10.5 2.5 5 8l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

export function Banner({ link }: { link: BannerLink | null }) {
  return (
    <div id="or-banner" className={`banner ${link ? '' : 'banner-default'}`}>
      <div className="banner-inner">
        {link ? (
          <Link
            prefetch={false}
            href={link.href}
            title={link.kind === 'back' ? 'Back' : 'Course homepage'}
          >
            <BackArrow />
            {link.kind === 'back' ? (
              <>
                Back to <strong>{link.name}</strong>
              </>
            ) : (
              <>
                Go to <strong>{link.name}</strong> homepage
              </>
            )}
          </Link>
        ) : (
          <span>
            Course Projects. Peer Review. Author Responses.{' '}
            <span className="hidden-xs">Evaluation. Academic History.</span>
          </span>
        )}
      </div>
    </div>
  );
}
