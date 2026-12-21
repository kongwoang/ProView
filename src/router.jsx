import { useSession } from './session';
import { useSyncExternalStore } from 'react';
import { demoRoles } from '@/lib/demo';

function listen(update) {
  window.addEventListener('popstate', update);
  return () => window.removeEventListener('popstate', update);
}
const search = () => window.location.search;

export function useRoute() {
  const params = new URLSearchParams(useSyncExternalStore(listen, search));
  const role = demoRoles.find((r) => r.username === 'demo.' + params.get('role'));
  const path = params.get('view') || (role ? '/dashboard' : '/');
  return { path, role, params };
}
export const usePathname = () => useRoute().path;
export const useSearchParams = () => useRoute().params;

// Keep every deep link on the same static document and reserve hashes for forum notes.
function urlFor(href, who) {
  const dest = new URL(href, location.origin);
  const url = new URL(location.pathname, location.origin);
  const role = who ?? new URLSearchParams(search()).get('role');
  if (!['/', '/demo', '/login'].includes(dest.pathname)) {
    if (role) url.searchParams.set('role', role);
    url.searchParams.set('view', dest.pathname);
    for (const [k, v] of dest.searchParams) url.searchParams.set(k, v);
  }
  url.hash = dest.hash;
  return url.href;
}
export function navigate(href, who, replace = false) {
  history[replace ? 'replaceState' : 'pushState']({}, '', urlFor(href, who));
  window.dispatchEvent(new Event('popstate'));
  window.scrollTo(0, 0);
  if (location.hash)
    requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
}
const router = {
  push: (href) => navigate(href),
  replace: (href) => navigate(href, undefined, true),
  back: () => history.back(),
};
export const useRouter = () => router;

export default function Link({ href, prefetch, replace, onClick, ...props }) {
  const session = useSession();
  // Historical listings and other teams can display titles outside this role's workspace.
  if (session && !session.api.hasPage(href)) return <span>{props.children}</span>;
  return (
    <a
      {...props}
      href={urlFor(href)}
      onClick={(e) => {
        onClick?.(e);
        if (
          e.defaultPrevented ||
          e.button ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          props.target
        )
          return;
        e.preventDefault();
        navigate(href, undefined, replace);
      }}
    />
  );
}
