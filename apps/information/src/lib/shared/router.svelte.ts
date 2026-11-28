import type { PageDef } from './types';

type NavigationLike = EventTarget & { currentEntry?: { url?: string | null } | null };

export function pageFromPath(pathname: string, base: string, pages: PageDef[]): string {
  const rest = pathname.slice(base.length).replace(/^\/+/, '');
  const id = rest.split('/')[0] ?? '';
  return pages.some((page) => page.id === id) ? id : (pages[0]?.id ?? '');
}

export class PageRouter {
  current = $state('');

  readonly base: string;
  readonly pages: PageDef[];
  readonly #navigate: (path: string) => void;

  constructor(moduleId: string, pages: PageDef[], navigate: (path: string) => void) {
    this.pages = pages;
    this.#navigate = navigate;
    const prefix = `/${moduleId}`;
    const path = typeof location === 'undefined' ? '/' : location.pathname;
    this.base = path === prefix || path.startsWith(`${prefix}/`) ? prefix : '';
    this.current = pageFromPath(path, this.base, pages);
  }

  get page(): PageDef | undefined {
    return this.pages.find((page) => page.id === this.current);
  }

  href(id: string): string {
    return `${this.base}/${id}`;
  }

  go(id: string): void {
    if (id === this.current) return;
    this.current = id;
    this.#navigate(this.href(id));
  }

  start(): () => void {
    const sync = () => {
      this.current = pageFromPath(location.pathname, this.base, this.pages);
    };
    const nav = (globalThis as { navigation?: NavigationLike }).navigation;
    window.addEventListener('popstate', sync);
    nav?.addEventListener('currententrychange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      nav?.removeEventListener('currententrychange', sync);
    };
  }
}
