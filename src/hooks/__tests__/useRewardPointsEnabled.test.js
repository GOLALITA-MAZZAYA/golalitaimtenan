import React from 'react';
import { act, create } from 'react-test-renderer';
import { QueryClient, QueryClientProvider, setLogger } from 'react-query';
import { getAppMenuCategories } from '../../api/appMenu';
import useIsGuest from '../useIsGuest';
import useRewardPointsEnabled from '../useRewardPointsEnabled';

jest.mock('../../api/appMenu', () => ({ getAppMenuCategories: jest.fn() }));
jest.mock('../useIsGuest', () => ({ __esModule: true, default: jest.fn() }));

setLogger({ log: () => {}, warn: () => {}, error: () => {} });

const run = async ({ guest = false, response }) => {
  useIsGuest.mockReturnValue(guest);
  getAppMenuCategories.mockReset().mockImplementation(response);
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } });
  let value;
  const Probe = () => {
    value = useRewardPointsEnabled();
    return null;
  };
  let tree;
  await act(async () => {
    tree = create(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
  });
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 50));
  });
  act(() => tree.unmount());
  client.clear();
  return value;
};

test('on when the backend lists loyaltyPoints', async () => {
  expect(await run({ response: async () => ['allOffers', 'LoyaltyPoints '] })).toBe(true);
});

test('off when it is not listed, or the list is empty', async () => {
  expect(await run({ response: async () => ['allOffers', 'giftCards'] })).toBe(false);
  expect(await run({ response: async () => [] })).toBe(false);
});

test('off when the request fails', async () => {
  expect(await run({ response: async () => { throw new Error('down'); } })).toBe(false);
});

test('off for guests, without calling the backend', async () => {
  expect(await run({ guest: true, response: async () => ['loyaltyPoints'] })).toBe(false);
  expect(getAppMenuCategories).not.toHaveBeenCalled();
});
