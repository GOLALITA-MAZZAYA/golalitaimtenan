import { StyleSheet } from "react-native";
import { useState } from "react";
import { SCREEN_HEIGHT } from "../../../styles/mainStyles";
import MainLayout from "../../../components/MainLayout";
import Header from "../../../components/Header";
import { useTranslation } from "react-i18next";
import ListTab from "./ListTab";
import CategoriesSelect from "./ListTab/CategoriesSelect";
import HistoryTab from "./HistoryTab";
import Tabs from "../../../components/Tabs";
import useRewardPointsEnabled from "../../../hooks/useRewardPointsEnabled";
import VouchersSvg from '../../../assets/loyaltyPoints/vouchers/vouchers.svg';
import TimeSvg from '../../../assets/loyaltyPoints/products/time.svg';

const LoyaltyVouchersHistory = () => {
  const { t } = useTranslation();
  const [categoryId, setCategoryId] = useState(undefined);
  const [activeTab, setActiveTab] = useState('vouchers-list');
  // The category picker unmounts with its tab, so "only auto-open once" has to
  // live here or it would reopen on every switch back to the Products tab.
  const [autoOpenCategory, setAutoOpenCategory] = useState(true);
  const rewardPointsEnabled = useRewardPointsEnabled();

  return (
    <MainLayout
      outsideScroll={true}
      headerChildren={
        <Header
          label={t('LoyaltyVouchers.title')}
          btns={['back']}
          rightChildren={
            activeTab === 'vouchers-list' ? (
              <CategoriesSelect onSubmit={setCategoryId} autoOpen={autoOpenCategory} />
            ) : null
          }
        />
      }
      headerHeight={50}
      contentStyle={styles.contentStyle}
    >
      {rewardPointsEnabled ? (
        <Tabs defaultActiveTab="vouchers-list" style={styles.tabsWrapper} onTabChange={setActiveTab}>
          <Tabs.TabWithIcon
            name="vouchers-list"
            title={t('LoyaltyVouchers.products')}
            icon={<VouchersSvg />}
          />
          <Tabs.TabWithIcon
            name="vouchers-history"
            title={t('LoyaltyVouchers.history')}
            icon={<TimeSvg />}
          />

          <Tabs.Content name="vouchers-list">
            <ListTab
              categoryId={categoryId}
              onLeaveTab={() => setAutoOpenCategory(false)}
            />
          </Tabs.Content>

          <Tabs.Content name="vouchers-history">
            <HistoryTab />
          </Tabs.Content>
        </Tabs>
      ) : (
        <ListTab categoryId={categoryId} />
      )}
    </MainLayout>
  )
};

const styles = StyleSheet.create({
  contentStyle: {
    height: SCREEN_HEIGHT,
    flexGrow: 1,
    paddingHorizontal: 0,
    borderTopRightRadius: 0,
    borderTopLeftRadius: 0,
  },
  banners: {
    alignSelf: 'center'
  },
  tabsWrapper: {
    marginHorizontal: 20,
    marginTop: 30
  }
});

export default LoyaltyVouchersHistory;