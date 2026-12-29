import {
  Dimensions,
  Linking,
  SafeAreaView,
  StyleSheet,
  View,
} from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { useTranslation } from "react-i18next";
import { getVoucherTotalValue } from "./helpers";
import { useTheme } from "../../../components/ThemeProvider";
import Header from "../../../components/Header";
import LoyaltyVoucherInfoTotal from "./LoyaltyVoucherInfoTotal";
import { colors } from "../../../components/colors";
import { showMessage } from "react-native-flash-message";
import { useState } from "react";
import { loyaltyPurchaseVoucher } from "../../../api/loyalty";
import Swiper from "./LoyaltyVoucherSwiper";
import DescriptionSvg from '../../../assets/loyaltyPoints/description.svg';
import FullScreenImageModal from "../../AllOffers/OfferInfo/components/FullScreenImageModal";
import InfoCard from "../common/InfoCard";
import { daysLeftUntil } from "../../../helpers";
import { isRTL } from "../../../../utils";
import InfoWithTitleBlock from "../../../components/InfoWithTitleBlock";
import Button from "../../../components/Button";
import RewardsPointsToggle from "../common/RewardPointsToggle";
import PointsTotal from "../common/PointsTotal";
import useUserLoyaltyPoints from "../../../hooks/useUserLoyaltyPoints";
import useRewardPointsEnabled from "../../../hooks/useRewardPointsEnabled";

const { width } = Dimensions.get("screen");

const cardWidth = width - 32;

const LoyaltyVoucherInfo = (props) => {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(false);
  const { voucher } = props.route.params;
  const totalValue = getVoucherTotalValue(voucher);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isPointsActivated, toggleRewardsPoints] = useState(false);
  const { points } = useUserLoyaltyPoints();
  const rewardPointsEnabled = useRewardPointsEnabled();
  // Without a points price the redeem request would be sent for 0 points.
  const canPayWithPoints = rewardPointsEnabled && voucher?.x_minimum_point > 0;
  const payWithPoints = canPayWithPoints && isPointsActivated;
  const language = i18n.language;

  if (!voucher) {
    return null;
  }

  const closeModal = () => {
    setSelectedImage(false);
  }


  const handleCallPress = () => {
    Linking.openURL(`tel:${voucher.x_phone}`);

  };

  const handleRedeemVoucher = async () => {

    props.navigation.navigate('loyaltyPoints-voucher-redeem', {
      title: '',
      subTitle: language === 'en' ? voucher.name : voucher.name_arabic,
      id: voucher.id,
      price: voucher.x_minimum_point || 0,
      code: voucher.code
    })

  };

  const handleOrderPress = async () => {
    try {
      setLoading(true);
      const result = await loyaltyPurchaseVoucher(voucher.code, totalValue);

      if (result?.error) {
        showMessage({
          message: result.error
        })

        return
      }

      console.log(result, 'result')



      props.navigation.navigate('loyaltyPoints-vouchers-skipcache', {
        url: result.skipcash_url,
        title: ''
      })

      console.log(result)

    } catch (err) {
      console.log(err, 'order voucher error')
      showMessage({
        message: t('General.error')
      })

    } finally {
      setLoading(false)
    }
  };

  const amount = voucher.voucher_amount;
  const terms =
    language === "ar"
      ? voucher?.terms_condition_ar?.replace(/\n/g, "")
      : voucher?.terms_condition;

  return (
    <View
      style={[
        {
          backgroundColor: isDark ? colors.darkBlue : colors.white,
        },
        styles.safeAreaWrapper,
      ]}
    >
      <SafeAreaView style={styles.safeAreaWrapper}>
        <Header
          label={t("Vouchers.vouchers")}
          btns={['back']}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 60 }}
          style={styles.scrollView}
        >
          <Swiper
            data={voucher}
            onImagePress={(selectedImage) => setSelectedImage(selectedImage)}
          />

          <View style={[styles.infoCards, { flexDirection: isRTL() ? 'row-reverse' : 'row' }]}>
            {canPayWithPoints && <InfoCard title={voucher.x_minimum_point} value={t('LoyaltyVouchers.points').toLocaleUpperCase()} />}
            {!!voucher.expiry_date && <InfoCard title={daysLeftUntil(voucher.expiry_date)} value={t('LoyaltyVouchers.daysLeft').toLocaleUpperCase()} />}
            {rewardPointsEnabled && !!voucher.x_points_earn && <InfoCard title={`+${voucher.x_points_earn}`} value={t('LoyaltyVouchers.earn').toLocaleUpperCase()} titleColor={'#53C361'} />}
          </View>

          <InfoWithTitleBlock
            style={styles.expiryBlock}
            title={t("Vouchers.terms")}
            description={terms}
            html
            icon={<DescriptionSvg color={colors.loyaltyPrimary} />}
          />

          {canPayWithPoints && (
            <RewardsPointsToggle
              style={styles.rewardsPoints}
              isChecked={isPointsActivated}
              onToggleSwitch={toggleRewardsPoints}
              priceInPoints={voucher.x_minimum_point}
            />
          )}

          {payWithPoints ? (
            <PointsTotal
              priceInPoints={voucher.x_minimum_point}
              availablePoints={points}
              style={styles.total}
            />
          ) : (
            <LoyaltyVoucherInfoTotal
              style={styles.total}
              discount={voucher.discount_value}
              total={totalValue}
              amount={amount || 0}
              deliveryCharge={+amount > 200 ? 0 : voucher.delivery_charge || 0}
              cash={voucher.cash}
              pointsEarn={voucher.x_points_earn}
              showRewards={rewardPointsEnabled}
            />
          )}

          {rewardPointsEnabled && (
            <Button
              onPress={payWithPoints ? handleRedeemVoucher : handleOrderPress}
              text={payWithPoints ? t("LoyaltyVouchers.redeem") : t("LoyaltyVouchers.order")}
              style={styles.callBtn}
              loading={loading}
            />
          )}

          {voucher.x_phone && !payWithPoints && (
            <Button
              disabled={loading}
              onPress={handleCallPress}
              text={t("Vouchers.call")}
              style={styles.callBtn}
            />
          )}

        </ScrollView>

        <FullScreenImageModal
          visible={!!selectedImage}
          url={selectedImage}
          onClose={closeModal}
        />
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  safeAreaWrapper: {
    flex: 1,
  },
  card: {
    marginTop: 16,
  },

  paymentBtn: {
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 16,
  },
  scrollView: {
    paddingHorizontal: 16,
  },
  validityTime: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  total: {
    marginTop: 20,
    marginBottom: 10
  },
  imageWrapper: {
    borderRadius: 8,
  },
  image: {
    width: cardWidth,
    height: cardWidth - 130,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: colors.lightGrey,
    alignSelf: "center",
  },
  callBtn: {
    marginTop: 10,
    alignSelf: 'stretch'
  },
  rewardsPoints: {
    marginTop: 20
  },
  total: {
    marginTop: 20
  },
  expiryBlock: {
    marginTop: 20
  },
  infoCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20
  }
});



export default LoyaltyVoucherInfo;
