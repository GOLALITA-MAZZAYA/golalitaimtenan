import { useQuery } from 'react-query';
import { getAppMenuCategories } from '../api/appMenu';
import { DRAWER_SCREEN_NAMES } from '../components/CustomDrawer/drawerConfig';
import useIsGuest from './useIsGuest';

// True when the backend lists "loyaltyPoints" for this org in
// /public/app/menu_categories. Controls "Explore My Rewards" in the drawer and
// paying with / earning points on vouchers and gift cards. Unlike the other
// drawer items, this stays off while loading, on error and for guests (they
// share one account, so they must not spend its points).
const useRewardPointsEnabled = () => {
  const isGuest = useIsGuest();
  const { data } = useQuery(['app-menu-categories'], getAppMenuCategories, {
    enabled: !isGuest,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  return (
    !isGuest &&
    Array.isArray(data) &&
    data.some(
      category =>
        String(category).trim().toLowerCase() ===
        DRAWER_SCREEN_NAMES.LOYALTY_POINTS.toLowerCase(),
    )
  );
};

export default useRewardPointsEnabled;
