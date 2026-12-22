import { merchantApi } from './merchant-api';
import {
  setAdvert,
  setAdvertStatus,
  setFavoriteOffers,
  setMerchantDetails,
  setMerchantDetailsLoading,
  setMerchantOffers,
  setMerchants,
  setOffers,
  setParentCategories,
  setParentCategoriesLoading,
} from './merchant-actions';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getToken } from '../../utils/secureStorage';
import {
  setIsMerchantsLoading,
  setIsOffersLoading,
} from '../loaders/loaders-actions';
import { showMessage } from 'react-native-flash-message';
import i18next from 'i18next';
import { logout } from '../auth/auth-thunks';
import { getOffsetAndLimit } from '../../../utils';
import { navigate, push } from '../../Navigation/RootNavigation';
import { setClickedNotificationData } from '../notifications/notifications-actions';
import { getMerchantDisscountForOffers, trackMerchantOpensCount } from '../../api/merchants';
import { getFavouriteMerchantsList } from '../favouriteMerchants/favourite-merchants-thunks';
import { org } from '../../org/config';
import { isEventsTicketsCategory } from '../../config/globalTix';
import trackActivity from '../../api/activityTracker';
import { rewriteAssetUrl, withImageVersion } from '../../utils/rewriteAssetUrl';

const PARENT_CATEGORY_FIELDS =
  "['id','name','parent_id', 'x_name_arabic', 'x_image_url_2', 'image_url', 'x_image_url_3', 'x_image_url_4', 'x_gif_image', 'x_country_code', 'x_if_have_child_cat', 'write_date']";

const toParentCategoryList = result => {
  if (Array.isArray(result)) {
    return result;
  }
  if (Array.isArray(result?.data)) {
    return result.data;
  }
  if (result && typeof result === 'object' && !result.error) {
    const values = Object.values(result);
    if (
      values.length > 0 &&
      values.every(item => item && typeof item === 'object' && item.id != null)
    ) {
      return values;
    }
  }
  return [];
};

const isRootCategory = item => {
  const parent = item.parent_id;
  if (!parent || parent === false) {
    return true;
  }
  if (Array.isArray(parent)) {
    return !parent[0];
  }
  return false;
};

const CATEGORY_IMAGE_KEYS = [
  'x_image_url_2',
  'image_url',
  'x_image_url_3',
  'x_image_url_4',
  'x_gif_image',
  'image3',
];

// Image URLs are stable per category (/go/api/image/<id>/x_image3/...), and
// expo-image caches them on disk across app restarts, so a new icon uploaded
// in the backend never showed. The category's write_date changes whenever it
// is edited, so it is used as a cache-busting version. /parent/category/v2
// currently ignores `fields` and never returns it, so the fallback is a value
// fixed per app launch: each cold start downloads the icons once (picking up
// backend changes on reopen), while Local/Global switching within a session
// still reuses the cache. A per-day value was tried and kept a same-day
// backend change hidden until the next day.
const APP_LAUNCH_IMAGE_VERSION = Date.now().toString(36);
const categoryImageVersion = item =>
  (typeof item.write_date === 'string' && item.write_date.trim()) ||
  APP_LAUNCH_IMAGE_VERSION;

const withRewrittenCategoryImages = categories =>
  categories.map(item => {
    const next = { ...item };
    const version = categoryImageVersion(item);
    // Search/v2 often leave x_image_url_2 as Odoo's empty camera PNG.
    // x_image3 is the actual category icon on both gcptest and www.
    if (!next.x_image_url_3 && next.id != null) {
      next.x_image_url_3 = `https://${org.baseUrl}/go/api/image/${next.id}/x_image3/partner.category`;
    }
    CATEGORY_IMAGE_KEYS.forEach(key => {
      if (typeof next[key] === 'string' && next[key].trim()) {
        next[key] = withImageVersion(rewriteAssetUrl(next[key]), version);
      }
    });
    return next;
  });

// Each call starts a new generation; only the latest one may write the list or
// clear the loading flag. Without this, toggling Local/Global quickly lets an
// older response land last and show the Global list under the Local tab.
let parentCategoriesGeneration = 0;

// Last list fetched per tab ('local' / 'global'). Switching tabs shows the
// cached list at once and only goes to the network when it is missing or
// older than the TTL. Re-fetching on every toggle (plus every tile image)
// sent ~300 requests in 10s and got the device throttled by the server.
const PARENT_CATEGORIES_TTL_MS = 5 * 60 * 1000;
const parentCategoriesCache = {};

// The request already running per tab. A second call for the same tab while
// one is in flight (fast switching back before it returns, or app start
// asking from two places) waits for it instead of starting a duplicate.
const parentCategoriesInflight = {};

// v2 endpoint, then the older search endpoint as a fallback. Resolves to the
// display-ready list, possibly empty. Shared by all callers waiting on a tab.
const fetchParentCategoryList = async (token, type) => {
  const v2Res = await merchantApi.getParentCategories({
    params: {
      token,
      fields: PARENT_CATEGORY_FIELDS,
      type,
      org_id: org.id,
    },
  });
  let categories = toParentCategoryList(v2Res.data?.result);

  // TEMP [EventsTickets] debug — remove after diagnosing live.
  console.log(
    `[EventsTickets] fetch type=${type} org=${org.id} base=${org.baseUrl} v2Count=${categories.length}`,
    categories.length ? '' : JSON.stringify(v2Res.data)?.slice(0, 500),
  );

  // gcptest /parent/category/v2 currently returns { error: "Failed to fetch categories" }.
  // Last resort: older search endpoint.
  if (!categories.length) {
    const searchRes = await merchantApi.getCategories({
      params: {
        token,
        fields: PARENT_CATEGORY_FIELDS,
      },
    });
    const roots = toParentCategoryList(searchRes.data?.result).filter(
      isRootCategory,
    );
    if (roots.length) {
      categories = roots;
    }
  }

  // TEMP [EventsTickets] debug — remove after diagnosing live.
  console.log(
    `[EventsTickets] final type=${type} count=${categories.length} hasEventsTickets=${categories.some(isEventsTicketsCategory)}`,
  );
  console.log(
    '[EventsTickets] categories:',
    categories.map(c => `${c.id} | ${c.name} | ${c.x_name_arabic || ''} | cc=${c.x_country_code || ''}`),
  );

  return categories.length ? withRewrittenCategoryImages(categories) : [];
};

const loadParentCategoryList = (token, type) => {
  if (!parentCategoriesInflight[type]) {
    parentCategoriesInflight[type] = fetchParentCategoryList(token, type)
      .then(data => {
        // Filled even if the tab is no longer selected, so switching back
        // later is instant. An empty result is not cached: retry next time.
        if (data.length) {
          parentCategoriesCache[type] = { data, fetchedAt: Date.now() };
        }
        return data;
      })
      .finally(() => {
        // Cleared on success and failure alike, so a failed request is
        // retried by the next call instead of being reused.
        delete parentCategoriesInflight[type];
      });
  }
  return parentCategoriesInflight[type];
};

// Test-only: start each test with no cache, no in-flight requests.
export const __resetParentCategoriesState = () => {
  Object.keys(parentCategoriesCache).forEach(k => delete parentCategoriesCache[k]);
  Object.keys(parentCategoriesInflight).forEach(k => delete parentCategoriesInflight[k]);
  parentCategoriesGeneration = 0;
};

export const getParentCategories =
  (type, { force = false } = {}) =>
    async (dispatch, getState) => {
      parentCategoriesGeneration += 1;
      const generation = parentCategoriesGeneration;
      const isStale = () => generation !== parentCategoriesGeneration;

      const cached = parentCategoriesCache[type];
      // Always show the list that matches the selected tab right away: the
      // cached one, or nothing (loader) — never the other tab's list.
      dispatch(setParentCategories(cached ? cached.data : null));

      if (cached && !force && Date.now() - cached.fetchedAt < PARENT_CATEGORIES_TTL_MS) {
        dispatch(setParentCategoriesLoading(false));
        return;
      }

      try {
        const token = getState().authReducer.token || (await getToken());
        if (!token || isStale()) {
          return;
        }

        // A cached list stays on screen during a background refresh.
        dispatch(setParentCategoriesLoading(!cached));

        const data = await loadParentCategoryList(token, type);

        // Only the latest call may update the screen; an older call for a tab
        // that is no longer selected just leaves its result in the cache.
        if (data.length && !isStale()) {
          dispatch(setParentCategories(data));
        }
      } catch (err) {
        console.warn('[ParentCategories] fetch failed', type, err?.message);
      } finally {
        if (!isStale()) {
          dispatch(setParentCategoriesLoading(false));
        }
      }
    };

// Every fresh list load (anything but a "next" page) starts a new generation.
// A response from an older generation is dropped: without this, a next-page
// request still in flight when the filters change gets appended to the new
// list, mixing merchants from two different filter sets.
let merchantListGeneration = 0;

export const getMerchantList =
  // onError fires when a fresh (non-'next') load fails, so the screen can
  // offer a retry instead of presenting the failure as "No merchants found".
  ({ page, transform, filters = {}, onGetData, onError }) =>
    async (dispatch, getState) => {
      if (page !== 'next') {
        merchantListGeneration += 1;
      }
      const generation = merchantListGeneration;
      const isStale = () => generation !== merchantListGeneration;

      try {
        dispatch(setIsMerchantsLoading(true));

        if (page === 1) {
          dispatch(setMerchants({ data: [] }));
        }

        const token = await getToken();

        const { merchantsPage } = getState().merchantReducer;

        const pageVal = page === 'next' ? merchantsPage + 1 : page;

        const params = {
          token,
          ...filters,
          ...getOffsetAndLimit(pageVal),
          x_org_linked: org.code,
        };

        const merchantsRes = await merchantApi.getAllMerchant({
          params,
        });

        // An error payload ({ error: ... }) would otherwise look like an empty
        // list. console.warn survives the production console-stripping plugin.
        if (!Array.isArray(merchantsRes?.data?.result)) {
          console.warn(
            '[MerchantList] non-list response',
            JSON.stringify({
              filters,
              page: pageVal,
              hasToken: !!token,
              body: merchantsRes?.data,
            }).slice(0, 1000),
          );
        }

        const merchantsData = Array.isArray(merchantsRes?.data?.result)
          ? merchantsRes.data.result
          : [];

        if (isStale()) {
          return;
        }

        if (!Array.isArray(merchantsRes?.data?.result)) {
          onGetData?.(0, params.limit);
          if (page !== 'next') {
            onError?.(merchantsRes?.data?.result?.error || 'invalid response');
          }
          return;
        }

        const data = transform ? transform(merchantsData) : merchantsData;

        const concat = !page || pageVal === 1 ? false : true;

        const prevCount = concat ? getState().merchantReducer.merchants.length : 0;
        dispatch(setMerchants({ data, concat, page: pageVal }));
        // The reducer drops merchants already loaded from an earlier page, so
        // this can be lower than merchantsData.length.
        const addedCount = getState().merchantReducer.merchants.length - prevCount;

        // Stop pagination when the page is short/empty (same rule as QLM).
        onGetData?.(merchantsData.length, params.limit, addedCount);
      } catch (err) {
        console.error('[MerchantList] /user/category/merchant/lists ERROR:', err);
        // Avoid infinite onEndReached retries when the request fails.
        if (!isStale()) {
          onGetData?.(0, getOffsetAndLimit(1).limit);
          if (page !== 'next') {
            onError?.(err);
          }
        }
      } finally {
        // A newer load owns the loading flag once this one is stale.
        if (!isStale()) {
          dispatch(setIsMerchantsLoading(false));
        }
      }
    };

export const getMerchantDetailsWithoutNavigate = (merchant_id) => async (dispatch) => {
  try {
    dispatch(setMerchantDetailsLoading(true));

    const token = await getToken();

    const res = await merchantApi.getMerchantDetails({
      params: {
        token,
        merchant_id,
      },
    });



    const ribbon_text = await getMerchantDisscountForOffers(merchant_id);

    res.data.result.ribbon_text = ribbon_text;

    await trackMerchantOpensCount(merchant_id);
    trackActivity('merchant_details_visit', { merchant_id, page_name: 'merchant_detail' });

    dispatch(setMerchantDetails({ ...res.data.result, id: merchant_id }));
  } catch (err) {
  } finally {
    dispatch(setMerchantDetailsLoading(false));
  }
}

export const getMerchantDetails =
  (merchant_id, navigation, t, title, isOrganization, isOnlineStore, isB1G1, restaurantId) =>
    async (dispatch, getState) => {
      try {
        dispatch(setMerchantDetailsLoading(true));

        const token = await getToken();

        let res;

        if (isOrganization) {
          res = await merchantApi.getOrganizationDetails({
            params: {
              token,
              org_id: merchant_id,
            },
          });
        } else {
          res = await merchantApi.getMerchantDetails({
            params: {
              token,
              merchant_id,
            },
          });

          const ribbon_text = await getMerchantDisscountForOffers(merchant_id);

          res.data.result.ribbon_text = ribbon_text;
        }

        if (res.data.result.error) {
          const apiError = res.data.result.error;

          showMessage({
            message: typeof apiError === "string" && apiError ? apiError : i18next.t("General.error"),
            type: "danger",
          });
          return;
        }

        dispatch(
          setMerchantDetails({
            ...res.data.result,
            id: merchant_id,
            isOrganization,
            isB1G1,
            isOnlineStore,
          }),
        );

        const { clickedNotification } = getState().notificationsReducer;

        if (clickedNotification) {
          dispatch(setClickedNotificationData(null));
        }

        if (navigation?.navigate) {
          navigation.navigate('merchant', {
            screen: 'merchant-info',
            params: {
              title,
              isOrganization,
              isOnlineStore,
              isB1G1,
              restaurantId,
            },
          });
        } else {
          navigate('merchant', {
            screen: 'merchant-info',
            params: {
              title,
              isOrganization,
              isOnlineStore,
              isB1G1,
              restaurantId,
            },
          });
        }

        await trackMerchantOpensCount(merchant_id);
        trackActivity('merchant_details_visit', { merchant_id, page_name: 'merchant_detail' });
      } catch (err) {
      } finally {
        dispatch(setMerchantDetailsLoading(false));
      }
    };


export const getOffers =
  ({
    merchant_id = null,
    merchant_category_id,
    page,
    params: additionalRequestParams = {},
    onGetData,
  }) =>
    async (dispatch, getState) => {
      try {
        dispatch(setIsOffersLoading(true));

        if (page === 1) {
          dispatch(
            setOffers({
              data: [],
              page: 1,
              concat: false,
            }),
          );
        }



        const { token } = getState().authReducer;

        const reqParams = merchant_id
          ? { token, merchant_id, ...additionalRequestParams }
          : merchant_category_id
            ? { token, merchant_category_id, ...additionalRequestParams }
            : { token, ...additionalRequestParams };

        let pageVal;

        let offsetAndLimit = {};
        if (page) {
          const { offersPage } = getState().merchantReducer;

          if (page === 'next') {
            pageVal = offersPage + 1;
            offsetAndLimit = getOffsetAndLimit(pageVal);
          } else if (typeof page === 'number') {
            pageVal = page;
            offsetAndLimit = getOffsetAndLimit(page);
          }
        }

        const params = Object.assign(reqParams, offsetAndLimit);


        const res = await merchantApi.getNewOffers({
          params,
        });
        // With show_total_count the backend also returns total_count; the
        // offers list may then sit under result.data / result.offers.
        const result = res?.data?.result;
        const resultData = Array.isArray(result)
          ? result
          : Array.isArray(result?.data)
            ? result.data
            : Array.isArray(result?.offers)
              ? result.offers
              : [];
        const totalCount = result?.total_count ?? res?.data?.total_count;
        if (params.show_total_count) {
          console.log('[getOffers] total_count:', totalCount, 'result keys:',
            Array.isArray(result) ? 'array' : Object.keys(result || {}));
        }

        if (merchant_id)
          dispatch(setMerchantOffers(resultData));
        else {
          const concat = !page || pageVal === 1 ? false : true;

          onGetData?.(resultData.length, params.limit, totalCount);

          dispatch(
            setOffers({
              data: resultData,
              page: pageVal,
              concat,
            }),
          );
        }
      } catch (err) {
      } finally {
        dispatch(setIsOffersLoading(false));
      }
    };

export const getOfferById = product_id => async (dispatch, getState) => {
  try {
    const { token } = getState().authReducer;
    const res = await merchantApi.getProductById({
      params: { product_id, token },
    });

    const product = res.data.result?.[0];

    push('ProductPage', { product });
  } catch (err) {
  } finally {
    dispatch(setClickedNotificationData(null));
  }
};

export const getFavoriteOffers =
  (isHideLoading, selectedCategory, isVouchers) =>
    async (dispatch, getState) => {
      try {
        const { token } = getState().authReducer;
        let body = { token, merchant_category_id: selectedCategory };
        if (isVouchers) {
          body = { ...body, is_voucher: 'True' };
        } else {
          body = { ...body, is_save: 'True' };
        }
        if (!isHideLoading) dispatch(setIsOffersLoading(true));

        const res = await merchantApi.getFavoriteOffers({
          params: body,
        });

        dispatch(setFavoriteOffers(res.data.result));
      } catch (err) {
      } finally {
        if (!isHideLoading) dispatch(setIsOffersLoading(false));
      }
    };

export const deleteAccount = () => async (dispatch, getState) => {
  const { token } = getState().authReducer;
  try {
    const res = await merchantApi.deleteAccount({
      params: {
        token,
      },
    });

    dispatch(logout());
  } catch (e) {
    showMessage({
      message: i18next.t('General.error'),
      type: 'danger',
    });
  }
};

const filterAdvertSlot = items =>
  (items || [])
    .filter(
      item =>
        !item.is_sjc &&
        (Platform.OS === 'android' ? item.x_android : item.x_ios),
    )
    .sort((a, b) => a.sequence - b.sequence);

// Home screen banners are Qatar-only; Global country screens fetch their own
// via getCountryBanners below.
export const getAdvert = ({ retryIfFailed = false } = {}) => async (dispatch, getState) => {
  const { authReducer, merchantReducer } = getState();
  const { advertStatus } = merchantReducer;
  // Focus and foreground can arrive together. Retry only after failure;
  // a successful empty response needs no retry.
  if (retryIfFailed && advertStatus !== 'failed') {
    return;
  }

  const { token } = authReducer;
  dispatch(setAdvertStatus('loading'));
  try {
    const res = await merchantApi.getAdvert({
      params: { token, country: 'QA' },
    });

    dispatch(
      setAdvert({
        ad_1: filterAdvertSlot(res.data?.result?.ad_1),
        ad_2: filterAdvertSlot(res.data?.result?.ad_2),
        ad_3: filterAdvertSlot(res.data?.result?.ad_3),
      }),
    );
    dispatch(setAdvertStatus('succeeded'));
  } catch (e) {
    dispatch(setAdvert({ ad_1: [], ad_2: [], ad_3: [] }));
    dispatch(setAdvertStatus('failed'));
  }
};

// Top-slot banners for one Global country screen (e.g. K.S.A). Returned
// rather than stored so it doesn't overwrite the Home screen's banners.
export const getCountryBanners = countryCode => async (dispatch, getState) => {
  const { token } = getState().authReducer;
  try {
    const res = await merchantApi.getAdvert({
      params: { token, country: countryCode },
    });
    return filterAdvertSlot(res.data?.result?.ad_1);
  } catch (e) {
    return [];
  }
};

export const trackBanner = body => async (dispatch, getState) => {
  const { token } = getState().authReducer;
  try {
    const res = await merchantApi.trackBanner({
      params: {
        token,
        ...body,
      },
    });
  } catch (e) {
  }
};

export const saveOffer =
  (offer_id, t, isVoucher) => async (dispatch, getState) => {
    const { token } = getState().authReducer;
    const { favoriteOffers } = getState().merchantReducer;

    const is_save =
      favoriteOffers?.find?.(o => o?.id === offer_id) !== undefined;


    try {
      let body = { token, product_id: offer_id };

      if (isVoucher) {
        body = { ...body, is_voucher: true };
      } else {
        body = { ...body, is_save: !is_save };
      }

      const res = await merchantApi.saveOffer({
        params: body,
      });
      if (res.data.result?.success) {
        showMessage({
          message: t('Product.saved'),
          type: 'success',
        });
      } else {
        showMessage({
          message: res.data.result?.error,
          type: 'danger',
        });
      }
      dispatch(getFavoriteOffers(true));
    } catch (e) {
      showMessage({
        message: t('General.error'),
        type: 'danger',
      });
    }
  };

export const toggleFavourites = merchant_id => async (dispatch, getState) => {
  const { token } = getState().authReducer;
  const { favouriteMerchants } = getState().favouriteMerchantsReducer;

  const customer_id = await AsyncStorage.getItem('tracking_partner_id');
  const isFavouriteMerchant = !!favouriteMerchants.find(
    item => item.merchant_id === merchant_id,
  );

  try {
    let body = { token, merchant_id: merchant_id, customer_id: customer_id };

    const api = isFavouriteMerchant
      ? merchantApi.removeMerchant
      : merchantApi.saveMerchant;

    const res = await api({
      params: body,
    });

    if (!res?.data?.result?.success) {
      showMessage({
        message: res.data.result?.error,
        type: 'danger',
      });
    }

    dispatch(getFavouriteMerchantsList(true));
  } catch (e) {
    showMessage({
      message: i18next.t('General.error'),
      type: 'danger',
    });
  }
};

export const redeem = (body, t) => async (dispatch, getState) => {
  const { token, user } = getState().authReducer;
  const userId = await AsyncStorage.getItem('userId');

  try {
    const res = await merchantApi.redeem({
      params: {
        token,
        customer_name: user.name,
        customer_phone: user.phone,
        customer_email: user.email,
        track_type: 'b1g1',
        track_value: body.merchant_code,
        product_id: body.product_id,
        track_date_time: new Date(),
        customer_id: userId,
      },
    });

    if (res.data.result === true) {
      showMessage({
        message: t('MainScreen.success'),
        type: 'success',
      });

      dispatch(track('b1g1', body.product_id, false, body.merchant_code));

      navigate('AllOffers', {
        screen: 'offer-apply-code-confirmation',
        params: {
          product_id: body.product_id,
          merchant_id: body.merchant_id,
        },
      });
    } else {

      const errroMsg =
        typeof res.data.result.error === 'string'
          ? res.data.result.error
          : t('General.error');

      showMessage({
        message: errroMsg,
        type: 'danger',
      });
    }
  } catch (e) {
    showMessage({
      message: t('General.error'),
      type: 'danger',
    });
  }
};

export const track =
  (track_type, product_id, isSendEmail, value, onFinishCallBack) =>
    async (dispatch, getState) => {
      const { token, user } = getState().authReducer;
      const userId = await AsyncStorage.getItem('tracking_partner_id');

      try {
        let body = {
          params: {
            token,
            customer_id: userId,
            customer_name: user.name,
            customer_phone: user.phone,
            customer_email: user.email,
            track_type,
            product_id,
            track_value: value,
            track_date_time: new Date(),
          },
        };
        if (isSendEmail) {
          const res = await merchantApi.sendEmail(body);
          onFinishCallBack?.();
        } else {
          const res = await merchantApi.track(body);
          onFinishCallBack?.();
        }
      } catch (e) {
      }
    };

