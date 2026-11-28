import type { NOTICE_LEVELS } from '../constants';

export type NoticeLevel = (typeof NOTICE_LEVELS)[number];

export interface Feed {
  id: string;
  name: string;
  url: string;
  category: string;
  lastFetchedAt?: string;
  lastError?: string;
  items?: number;
}

export interface Item {
  id: string | number;
  feedId: string;
  feedName: string;
  category: string;
  title: string;
  link: string;
  summary?: string;
  author?: string;
  imageUrl?: string;
  publishedAt: string;
}

export interface Notice {
  id: string | number;
  title: string;
  body?: string;
  level: NoticeLevel;
  pinned?: boolean;
  startsAt?: string;
  endsAt?: string;
  createdAt?: string;
  active?: boolean;
}

export interface NoticeInput {
  title: string;
  body: string;
  level: NoticeLevel;
  pinned: boolean;
}

export interface ItemQuery {
  category: string;
  query: string;
  page: number;
}

export interface ItemPage {
  items: Item[];
  total: number;
}

export interface FeedsResponse {
  feeds?: Feed[];
}

export interface ItemsResponse {
  items?: Item[];
  total?: string | number;
}

export interface NoticesResponse {
  notices?: Notice[];
}

export interface RefreshResponse {
  feeds?: Feed[];
  newItems?: number;
}

export interface BulletinApi {
  feeds(signal?: AbortSignal): Promise<Feed[]>;
  items(query: ItemQuery, signal?: AbortSignal): Promise<ItemPage>;
  refresh(): Promise<number>;
  notices(signal?: AbortSignal): Promise<Notice[]>;
  createNotice(input: NoticeInput): Promise<void>;
  deleteNotice(id: string | number): Promise<void>;
}
