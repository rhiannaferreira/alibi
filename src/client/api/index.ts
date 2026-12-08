import { httpApi, type Api } from './http';

export { ApiError } from './http';

/**
 * Mock switch. The mock dev server (vite.mock.config.ts) uses mocks; real
 * builds never do unless VITE_USE_MOCKS=true. The mock module is a dynamic
 * import inside a branch that is dead in production, so the case answers it
 * bundles never ship to players.
 */
export const USE_MOCKS: boolean =
  import.meta.env.VITE_USE_MOCKS === 'true' ||
  (import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS !== 'false');

let implPromise: Promise<Api> | null = null;

function impl(): Promise<Api> {
  if (!implPromise) {
    implPromise =
      import.meta.env.DEV || import.meta.env.VITE_USE_MOCKS === 'true'
        ? USE_MOCKS
          ? import('./mock').then((m) => m.mockApi)
          : Promise.resolve(httpApi)
        : Promise.resolve(httpApi);
  }
  return implPromise;
}

export const api: Api = {
  today: (m) => impl().then((a) => a.today(m)),
  start: (d, m) => impl().then((a) => a.start(d, m)),
  hint: (d, m) => impl().then((a) => a.hint(d, m)),
  accuse: (d, m, id) => impl().then((a) => a.accuse(d, m, id)),
  share: (d, m) => impl().then((a) => a.share(d, m)),
};
