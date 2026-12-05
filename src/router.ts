import { useCallback, useEffect, useState } from 'react';

/**
 * Tiny hash router (GitHub Pages serves a single index.html, so routes live
 * after the #). Format: #/<page>?key=value&issue=PROJ-12
 */
export type Page = 'dashboard' | 'board' | 'backlog' | 'issues' | 'releases' | 'settings';
const PAGES: Page[] = ['dashboard', 'board', 'backlog', 'issues', 'releases', 'settings'];

export interface Route {
  page: Page;
  params: URLSearchParams;
}

function parse(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const page = (PAGES as string[]).includes(path) ? (path as Page) : 'board';
  return { page, params: new URLSearchParams(query) };
}

function build(page: Page, params: URLSearchParams) {
  const q = params.toString();
  return `#/${page}${q ? `?${q}` : ''}`;
}

export function useRoute() {
  const [route, setRoute] = useState<Route>(parse);

  useEffect(() => {
    const onHash = () => setRoute(parse());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  /** Go to a page, keeping the project filter unless told otherwise. */
  const navigate = useCallback((page: Page, params?: Record<string, string | null>) => {
    const current = parse();
    const next = new URLSearchParams();
    const project = current.params.get('project');
    if (project) next.set('project', project);
    for (const [k, v] of Object.entries(params ?? {})) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    window.location.hash = build(page, next);
  }, []);

  /** Change query params on the current page (replace, no new history entry when `replace`). */
  const setParams = useCallback((params: Record<string, string | null>, replace = false) => {
    const current = parse();
    const next = new URLSearchParams(current.params);
    for (const [k, v] of Object.entries(params)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    const url = build(current.page, next);
    if (replace) {
      window.history.replaceState(null, '', url);
      setRoute(parse());
    } else {
      window.location.hash = url;
    }
  }, []);

  return { ...route, navigate, setParams };
}
