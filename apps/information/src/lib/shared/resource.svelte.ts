import { ApiError } from '@dashboard/sdk';
import type { LoadStatus, Loader } from './types';

export class Resource<T> {
  data = $state<T | null>(null);
  status = $state<LoadStatus>('idle');
  error = $state<ApiError | null>(null);

  #load: Loader<T>;
  #controller: AbortController | null = null;

  constructor(load: Loader<T>) {
    this.#load = load;
  }

  setLoader(load: Loader<T>): void {
    this.#load = load;
  }

  async refresh(): Promise<void> {
    this.#controller?.abort();
    const controller = new AbortController();
    this.#controller = controller;
    if (!this.data) this.status = 'loading';
    try {
      this.data = await this.#load(controller.signal);
      this.error = null;
      this.status = 'ready';
    } catch (error) {
      if (controller.signal.aborted) return;
      if (!(error instanceof ApiError)) throw error;
      this.error = error;
      if (!this.data) this.status = 'error';
    }
  }

  stop(): void {
    this.#controller?.abort();
  }
}

export async function attempt<T>(
  run: () => Promise<T>,
  onError: (error: ApiError) => void
): Promise<T | null> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ApiError) {
      onError(error);
      return null;
    }
    throw error;
  }
}
