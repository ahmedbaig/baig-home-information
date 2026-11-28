import type { ApiError } from '@dashboard/sdk';
import { attempt, Resource } from '../shared/resource.svelte';
import type { BulletinApi, Feed, Item, ItemPage, Notice, NoticeInput } from './types';

export function emptyNotice(): NoticeInput {
  return { title: '', body: '', level: 'info', pinned: false };
}

export class BulletinStore {
  readonly feeds: Resource<Feed[]>;
  readonly items: Resource<ItemPage>;
  readonly notices: Resource<Notice[]>;
  category = $state('');
  query = $state('');
  page = $state(0);
  busy = $state(false);
  error = $state<ApiError | null>(null);

  readonly #api: BulletinApi;

  constructor(api: BulletinApi) {
    this.#api = api;
    this.feeds = new Resource((signal) => api.feeds(signal));
    this.notices = new Resource((signal) => api.notices(signal));
    this.items = new Resource((signal) =>
      api.items({ category: this.category, query: this.query, page: this.page }, signal)
    );
  }

  get categories(): string[] {
    return [...new Set((this.feeds.data ?? []).map((feed) => feed.category).filter(Boolean))].sort();
  }

  get list(): Item[] {
    return this.items.data?.items ?? [];
  }

  async refresh(): Promise<void> {
    await Promise.all([this.feeds.refresh(), this.items.refresh(), this.notices.refresh()]);
  }

  async filter(category: string, query = this.query): Promise<void> {
    this.category = category;
    this.query = query;
    this.page = 0;
    this.items.data = null;
    await this.items.refresh();
  }

  async goToPage(page: number): Promise<void> {
    this.page = page;
    await this.items.refresh();
  }

  async fetchFeeds(): Promise<number | null> {
    return this.#run(async () => {
      const added = await this.#api.refresh();
      await Promise.all([this.feeds.refresh(), this.items.refresh()]);
      return added;
    });
  }

  async addNotice(input: NoticeInput): Promise<boolean> {
    const done = await this.#run(async () => {
      await this.#api.createNotice(input);
      await this.notices.refresh();
      return true;
    });
    return done ?? false;
  }

  async removeNotice(id: string | number): Promise<void> {
    await this.#run(async () => {
      await this.#api.deleteNotice(id);
      await this.notices.refresh();
    });
  }

  stop(): void {
    this.feeds.stop();
    this.items.stop();
    this.notices.stop();
  }

  async #run<T>(task: () => Promise<T>): Promise<T | null> {
    this.busy = true;
    this.error = null;
    const result = await attempt(task, (error) => (this.error = error));
    this.busy = false;
    return result;
  }
}
