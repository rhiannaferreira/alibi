import type { Mode } from '../../shared/case';
import type {
  AccuseResponse,
  ApiErrorBody,
  ErrorCode,
  ShareResponse,
  StateResponse,
  TodayResponse,
} from '../../shared/api';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: ErrorCode | 'NETWORK',
    readonly httpStatus: number
  ) {
    super(message);
  }
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError('Network error. Check your connection.', 'NETWORK', 0);
  }
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // fall through
  }
  const err = json as Partial<ApiErrorBody> | null;
  if (!res.ok || err?.status === 'error') {
    throw new ApiError(
      err?.message ?? `Request failed (${res.status})`,
      err?.code ?? 'INTERNAL',
      res.status
    );
  }
  return json as T;
}

export interface Api {
  today(mode: Mode): Promise<TodayResponse>;
  start(date: string, mode: Mode): Promise<StateResponse>;
  hint(date: string, mode: Mode): Promise<StateResponse>;
  accuse(date: string, mode: Mode, suspectId: string): Promise<AccuseResponse>;
  share(date: string, mode: Mode): Promise<ShareResponse>;
}

export const httpApi: Api = {
  today: () => request('/api/case/today'),
  start: (date) => request('/api/case/start', { date }),
  hint: (date) => request('/api/case/hint', { date }),
  accuse: (date, suspectId) => request('/api/case/accuse', { date, suspectId }),
  share: (date) => request('/api/case/share', { date }),
};
