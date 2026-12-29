import React from 'react';
import { act, create } from 'react-test-renderer';
import { getUserPoints } from '../../api/loyalty';
import useUserLoyaltyPoints from '../useUserLoyaltyPoints';

jest.mock('../../api/loyalty', () => ({ getUserPoints: jest.fn() }));

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

const run = async response => {
  getUserPoints.mockImplementation(response);
  let value;
  const Probe = () => {
    value = useUserLoyaltyPoints();
    return null;
  };
  let tree;
  await act(async () => {
    tree = create(<Probe />);
  });
  act(() => tree.unmount());
  return value;
};

test('returns the balance', async () => {
  expect(await run(async () => 500)).toEqual({ points: 500, loading: false, error: false });
});

test('a zero balance is not an error', async () => {
  expect(await run(async () => 0)).toEqual({ points: 0, loading: false, error: false });
});

test('reports an error when the request fails or has no balance', async () => {
  expect((await run(async () => { throw new Error('down'); })).error).toBeTruthy();
  expect((await run(async () => undefined)).error).toBeTruthy();
});
