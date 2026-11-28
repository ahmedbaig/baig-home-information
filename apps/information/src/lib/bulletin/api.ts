import type { ApiClient } from '@dashboard/sdk';
import {
  BULLETIN_FEEDS_PATH,
  BULLETIN_ITEMS_PATH,
  BULLETIN_NOTICES_PATH,
  BULLETIN_PAGE_SIZE
} from '../constants';
import { toInt } from '../shared/format';
import type {
  BulletinApi,
  FeedsResponse,
  ItemsResponse,
  NoticesResponse,
  RefreshResponse
} from './types';

export function bulletinApi(client: ApiClient): BulletinApi {
  return {
    async feeds(signal) {
      const res = await client.get<FeedsResponse>(BULLETIN_FEEDS_PATH, { signal });
      return res.feeds ?? [];
    },
    async items({ category, query, page }, signal) {
      const res = await client.get<ItemsResponse>(BULLETIN_ITEMS_PATH, {
        query: { category, query, page, pageSize: BULLETIN_PAGE_SIZE },
        signal
      });
      return { items: res.items ?? [], total: toInt(res.total) };
    },
    async refresh() {
      const res = await client.post<RefreshResponse>(`${BULLETIN_FEEDS_PATH}/refresh`, {});
      return res.newItems ?? 0;
    },
    async notices(signal) {
      const res = await client.get<NoticesResponse>(BULLETIN_NOTICES_PATH, { signal });
      return res.notices ?? [];
    },
    async createNotice(notice) {
      await client.post(BULLETIN_NOTICES_PATH, { notice });
    },
    async deleteNotice(id) {
      await client.delete(`${BULLETIN_NOTICES_PATH}/${encodeURIComponent(String(id))}`);
    }
  };
}
