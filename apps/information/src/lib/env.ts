import type { AuthMode } from '@dashboard/sdk';
import { DEFAULT_AUTH_MODE } from './constants.ts';

export const apiBase = import.meta.env.PUBLIC_API_BASE ?? '';
export const authMode: AuthMode =
  import.meta.env.PUBLIC_AUTH_MODE === 'password' || import.meta.env.PUBLIC_AUTH_MODE === 'dev'
    ? import.meta.env.PUBLIC_AUTH_MODE
    : DEFAULT_AUTH_MODE;
