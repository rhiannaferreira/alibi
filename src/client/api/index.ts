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
  today: () => impl().then((a) => a.today()),
  start: (d) => impl().then((a) => a.start(d)),
  hint: (d) => impl().then((a) => a.hint(d)),
  accuse: (d, id) => impl().then((a) => a.accuse(d, id)),
  share: (d) => impl().then((a) => a.share(d)),
};
