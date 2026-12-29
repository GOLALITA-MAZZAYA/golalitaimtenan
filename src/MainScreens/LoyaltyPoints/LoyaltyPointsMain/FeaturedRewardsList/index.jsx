import React from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import RightArrowSvg from '../../../../assets/loyaltyPoints/rightArrowPrimary.svg';
import RightArrowLightSvg from '../../../../assets/loyaltyPoints/right-arrow-light.svg';
import FeaturedRewardslistItem from "./FeaturedRewardsListItem";
import BagSvg from '../../../../assets/loyaltyPoints/home/bag.svg';
import { TypographyText } from "../../../../components/Typography";
import { useTranslation } from "react-i18next";
import { colors } from "../../../../components/colors";
import i18next from "i18next";
import { isRTL } from "../../../../../utils";
import { useTheme } from "../../../../components/ThemeProvider";
import { navigate } from "../../../../Navigation/RootNavigation";
import { BALOO_BOLD, BALOO_MEDIUM } from "../../../../redux/types";
import useLoyaltyCategories from "../../../../hooks/useLoyaltyCategories";
import RewardCategoryIcon from "../../common/RewardCategoryIcon";

// Artwork and copy that differ from the shared category config.
const getCardOverrides = (isDark) => ({
  Travel: {
    btnText: i18next.t('LoyaltyTravel.select'),
    source: isDark
      ? require('../../../../assets/loyaltyPoints/categories/travelx2.png')
      : require('../../../../assets/loyaltyPoints/categories/travel_lightx2.png'),
    imageStyle: null,
  },
  Shop: {
    description: i18next.t('LoyaltyMain.exploreTheStore'),
    // The bag artwork is brown; light mode uses the theme-coloured category icon.
    ...(isDark && { image: <BagSvg />, source: null }),
  },
});

// Categories marked is_featured in the admin panel.
const getFeaturedRewardsList = (categories, isDark) => {
  const overrides = getCardOverrides(isDark);

  return categories
    .filter(({ isFeatured }) => isFeatured)
    .map(({ categoryKey, title, description, icon, iconUrl, onPress }) => {
      const card = {
        categoryKey,
        title,
        onPress,
        description: i18next.t('LoyaltyMain.useYourPoints'),
        btnText: i18next.t('LoyaltyMain.explore'),
        source: icon,
        imageStyle: styles.categoryIcon,
        ...overrides[categoryKey],
      };

      if (description) {
        card.description = description;
      }

      if (iconUrl) {
        card.image = <RewardCategoryIcon iconUrl={iconUrl} size={64} isDark={isDark} />;
        card.source = null;
      }

      return card;
    });
};

const FeaturedRewardsList = () => {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const { categories } = useLoyaltyCategories();

  const handleSeeAllPress = () => {
    navigate('loyaltyPoints-categories');
  };

  const data = getFeaturedRewardsList(categories, isDark);

  if (!data.length) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      <View style={[styles.headerWrapper, { flexDirection: isRTL() ? 'row-reverse' : 'row' }]}>
        <TypographyText
          title={t('LoyaltyMain.featuredRewards')}
          textColor={isDark ? '#FFFFFF' : '#111827'}
          size={18}
          font={BALOO_BOLD}
          style={styles.title}
        />

        <TouchableOpacity
          activeOpacity={0.7}
          style={[styles.seeAllWrapper, { flexDirection: isRTL() ? 'row-reverse' : 'row' }]}
          onPress={handleSeeAllPress}
        >
          <TypographyText
            title={t('LoyaltyMain.seeAll')}
            textColor={isDark ? colors.mainDarkMode : colors.darkBlue}
            size={14}
            font={BALOO_MEDIUM}
            style={styles.actionText}
          />
          <View
            style={{
              transform: [{ rotate: isRTL() ? '180deg' : '0deg' }],
            }}
          >
            {isDark ? (
              <RightArrowSvg color={colors.mainDarkMode} />
            ) : (
              <RightArrowLightSvg color={colors.darkBlue} />
            )}
          </View>
        </TouchableOpacity>
      </View>

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.contentContainer}
        data={data}
        keyExtractor={(item) => item.categoryKey}
        horizontal
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => <FeaturedRewardslistItem {...item} />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 20,
    marginBottom: 20,
  },
  title: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  headerWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  seeAllWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionText: {
    marginRight: 6,
    marginLeft: 6,
    fontWeight: '600',
  },
  list: {
    marginTop: 4,
  },
  contentContainer: {
    paddingHorizontal: 20,
  },
  categoryIcon: {
    width: 64,
    height: 64,
  },
});

export default FeaturedRewardsList;