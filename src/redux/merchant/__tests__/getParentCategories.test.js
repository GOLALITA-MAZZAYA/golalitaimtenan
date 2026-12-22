// getParentCategories: per-tab cache + shared in-flight request.
// Each API call returns a promise the test resolves by hand, so the exact
// interleavings of fast Local/Global switching can be reproduced.

jest.mock('../merchant-api', () => ({
  merchantApi: {
    getParentCategories: jest.fn(),
    getCategories: jest.fn(),
  },
}));
jest.mock('../../../utils/secureStorage', () => ({ getToken: jest.fn() }));
jest.mock('../../../org/config', () => ({
  org: { id: 1651, code: 'golalita', baseUrl: 'www.golalita.com' },
}));
// Heavy app modules merchant-thunks imports but these tests never touch.
jest.mock('../../auth/auth-thunks', () => ({ logout: jest.fn() }));
jest.mock('../../../Navigation/RootNavigation', () => ({
  navigate: jest.fn(),
  push: jest.fn(),
}));
jest.mock('../../../api/merchants', () => ({
  getMerchantDisscountForOffers: jest.fn(),
  trackMerchantOpensCount: jest.fn(),
}));
jest.mock('../../favouriteMerchants/favourite-merchants-thunks', () => ({
  getFavouriteMerchantsList: jest.fn(),
}));
jest.mock('../../../api/activityTracker', () => jest.fn());
jest.mock('../../notifications/notifications-actions', () => ({
  setClickedNotificationData: jest.fn(),
}));
jest.mock('react-native-flash-message', () => ({ showMessage: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));
jest.mock('../../../../utils', () => ({ getOffsetAndLimit: jest.fn() }));

import { merchantApi } from '../merchant-api';
import {
  getParentCategories,
  __resetParentCategoriesState,
} from '../merchant-thunks';
import {
  SET_PARENT_CATEGORIES,
  SET_PARENT_CATEGORIES_LOADING,
} from '../merchant-types';

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

// Let pending promise chains (await, .then, .finally) run.
const flush = () => new Promise(r => setTimeout(r, 0));

const LOCAL = [{ id: 1, name: 'Restaurants', parent_id: false }];
const GLOBAL = [{ id: 192, name: 'Hotel Groups', parent_id: false }];
const ok = list => ({ data: { result: list } });

// Minimal store: records actions and derives what the screen would show.
const makeStore = () => {
  const actions = [];
  const state = { list: undefined, loading: false };
  const dispatch = action => {
    actions.push(action);
    if (action.type === SET_PARENT_CATEGORIES) state.list = action.parentCategories;
    if (action.type === SET_PARENT_CATEGORIES_LOADING) state.loading = action.loading;
    return action;
  };
  const getState = () => ({ authReducer: { token: 'test-token' } });
  const run = type => getParentCategories(type)(dispatch, getState);
  return { actions, state, run };
};

const shownIds = state => (state.list || []).map(c => c.id);

beforeAll(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
afterAll(() => console.warn.mockRestore());

beforeEach(() => {
  __resetParentCategoriesState();
  merchantApi.getParentCategories.mockReset();
  merchantApi.getCategories.mockReset();
});

describe('getParentCategories in-flight sharing', () => {
  test('concurrent calls for the same tab make one request', async () => {
    const req = deferred();
    merchantApi.getParentCategories.mockReturnValue(req.promise);
    const store = makeStore();

    const a = store.run('global');
    const b = store.run('global');
    await flush();

    expect(merchantApi.getParentCategories).toHaveBeenCalledTimes(1);

    req.resolve(ok(GLOBAL));
    await Promise.all([a, b]);

    expect(shownIds(store.state)).toEqual([192]);
    expect(store.state.loading).toBe(false);
  });

  test('the shared request covers the v2 + fallback sequence', async () => {
    const v2 = deferred();
    const search = deferred();
    merchantApi.getParentCategories.mockReturnValue(v2.promise);
    merchantApi.getCategories.mockReturnValue(search.promise);
    const store = makeStore();

    const a = store.run('local');
    const b = store.run('local');
    await flush();

    v2.resolve(ok([])); // v2 empty -> fallback search
    await flush();
    search.resolve(ok(LOCAL));
    await Promise.all([a, b]);

    expect(merchantApi.getParentCategories).toHaveBeenCalledTimes(1);
    expect(merchantApi.getCategories).toHaveBeenCalledTimes(1);
    expect(shownIds(store.state)).toEqual([1]);
  });

  test('a failed request is cleared and the next call retries', async () => {
    merchantApi.getParentCategories
      .mockRejectedValueOnce(new Error('timeout of 15000ms exceeded'))
      .mockResolvedValueOnce(ok(GLOBAL));
    const store = makeStore();

    await store.run('global');
    expect(store.state.list).toBeNull();
    expect(store.state.loading).toBe(false);

    await store.run('global');
    expect(merchantApi.getParentCategories).toHaveBeenCalledTimes(2);
    expect(shownIds(store.state)).toEqual([192]);
    expect(store.state.loading).toBe(false);
  });

  test('callers waiting on a failed request all see the failure', async () => {
    const req = deferred();
    merchantApi.getParentCategories.mockReturnValue(req.promise);
    const store = makeStore();

    const a = store.run('global');
    const b = store.run('global');
    await flush();
    req.reject(new Error('network'));
    await Promise.all([a, b]);

    expect(merchantApi.getParentCategories).toHaveBeenCalledTimes(1);
    expect(store.state.list).toBeNull();
    expect(store.state.loading).toBe(false);
  });
});

describe('getParentCategories rapid switching', () => {
  test('Global -> Local -> Global before Global returns: one Global request, Global shown', async () => {
    merchantApi.getParentCategories.mockImplementation(({ params }) =>
      params.type === 'local' ? Promise.resolve(ok(LOCAL)) : globalReq.promise,
    );
    const globalReq = deferred();
    const store = makeStore();

    await store.run('local'); // Local loaded and cached first
    merchantApi.getParentCategories.mockClear();

    const g1 = store.run('global'); // starts the Global request
    await flush();
    expect(store.state.list).toBeNull(); // loader, never Local's list
    expect(store.state.loading).toBe(true);

    await store.run('local'); // cached -> instant
    expect(shownIds(store.state)).toEqual([1]);
    expect(store.state.loading).toBe(false);

    const g2 = store.run('global'); // joins the running request
    await flush();
    expect(store.state.loading).toBe(true);

    globalReq.resolve(ok(GLOBAL));
    await Promise.all([g1, g2]);

    const globalCalls = merchantApi.getParentCategories.mock.calls.filter(
      ([{ params }]) => params.type === 'global',
    );
    expect(globalCalls).toHaveLength(1);
    expect(shownIds(store.state)).toEqual([192]);
    expect(store.state.loading).toBe(false);
  });

  test('Global -> Local before Global returns: Local stays shown, Global is cached', async () => {
    const globalReq = deferred();
    merchantApi.getParentCategories.mockImplementation(({ params }) =>
      params.type === 'local' ? Promise.resolve(ok(LOCAL)) : globalReq.promise,
    );
    const store = makeStore();

    await store.run('local');
    const g = store.run('global');
    await flush();
    await store.run('local'); // user ends on Local

    globalReq.resolve(ok(GLOBAL));
    await g;

    expect(shownIds(store.state)).toEqual([1]); // late Global did not replace it
    expect(store.state.loading).toBe(false);

    merchantApi.getParentCategories.mockClear();
    await store.run('global'); // switching back now is instant, from cache
    expect(merchantApi.getParentCategories).not.toHaveBeenCalled();
    expect(shownIds(store.state)).toEqual([192]);
  });
});
