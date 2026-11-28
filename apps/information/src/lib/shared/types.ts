import type { ApiError } from '@dashboard/sdk';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export type Loader<T> = (signal: AbortSignal) => Promise<T>;

export interface PageDef {
  id: string;
  title: string;
  index: number;
  icon: string;
  feature?: string;
}

export interface LoadView {
  status: LoadStatus;
  error: ApiError | null;
}
