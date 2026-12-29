import { useMemo } from 'react';
import { useQuery } from 'react-query';
import { useTranslation } from 'react-i18next';
import { getLoyaltyCategories } from '../api/loyalty';
import { useTheme } from '../components/ThemeProvider';
import { mergeCategories } from '../MainScreens/LoyaltyPoints/LoyaltyPointsRedeemCategories/config';

// Reward categories enabled for this org in the admin panel, with the panel's
// text, order and icons. If the request fails, all built-in categories are
// returned and none is featured.
const useLoyaltyCategories = () => {
  const { isDark } = useTheme();
  const { i18n } = useTranslation();
  const { data, isLoading } = useQuery(
    ['loyalty-categories'],
    getLoyaltyCategories,
    { retry: 1 },
  );

  const categories = useMemo(
    () => (isLoading ? [] : mergeCategories(data, isDark, i18n.language)),
    [data, isLoading, isDark, i18n.language],
  );

  return { loading: isLoading, categories };
};

export default useLoyaltyCategories;
