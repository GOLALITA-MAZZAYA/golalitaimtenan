import { getCategories, mergeCategories } from '../LoyaltyPointsRedeemCategories/config';

jest.mock('../../../Navigation/RootNavigation', () => ({ navigate: jest.fn() }));
jest.mock('i18next', () => ({ __esModule: true, default: { t: key => key } }));

const item = (key, extra) => ({
  key, title_en: key, title_ar: '', description_en: '', description_ar: '',
  icon_url: '', sequence: 1, is_featured: false, ...extra,
});

test('shows only listed categories, in the panel order, and skips unknown keys', () => {
  const result = mergeCategories(
    [item('Shop', { sequence: 2 }), item('Spa', { sequence: 3 }), item(' clinics', { sequence: 1 })], false, 'en');
  expect(result.map(c => c.categoryKey)).toEqual(['Clinics', 'Shop']);
});

test('uses the panel text for the language, and built-in text when blank', () => {
  const api = [item('Shop', { title_en: 'Store', description_en: 'Buy', is_featured: true, icon_url: 'https://x/a.svg' })];
  expect(mergeCategories(api, false, 'en')[0]).toMatchObject({
    title: 'Store', description: 'Buy', isFeatured: true, iconUrl: 'https://x/a.svg',
  });
  expect(mergeCategories(api, false, 'ar')[0]).toMatchObject({ title: 'LoyaltyMain.shop', description: '' });
});

test('empty list shows nothing; a failed request shows the built-in list, none featured', () => {
  expect(mergeCategories([], false, 'en')).toEqual([]);
  const fallback = mergeCategories(undefined, false, 'en');
  expect(fallback).toHaveLength(getCategories(false).length);
  expect(fallback.some(c => c.isFeatured)).toBe(false);
});
