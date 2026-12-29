import { isFutureBill } from '../billDateTime';

const now = new Date(2026, 11, 28, 17, 33, 20);

test.each([
  ['2026-12-27', '23:59', false],
  ['2026-12-28', '9:05', false],
  ['2026-12-28', '17:33', false],
  ['2026-12-28', '17:34', true],
  ['2026-12-28', '', false],
  ['2026-12-29', '', true],
  ['2027-01-01', '0:00', true],
  ['', '23:59', false],
])('%s %s -> future: %s', (date, time, expected) => {
  expect(isFutureBill(date, time, now)).toBe(expected);
});
