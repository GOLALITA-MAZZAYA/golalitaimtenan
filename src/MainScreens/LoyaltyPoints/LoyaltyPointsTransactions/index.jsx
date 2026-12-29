import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useInfiniteQuery } from "react-query";
import { FlatList, StyleSheet } from "react-native";
import HistoryCard from "../common/HistoryCard";
import { formatDate } from "../helpers";
import NoData from "../../Transactions/components/NoData";
import FullScreenLoader from "../../../components/Loaders/FullScreenLoader";
import { getLoyaltyTransactionHistory } from "../../../api/loyalty";
import MainLayout from "../../../components/MainLayout";
import Header from "../../../components/Header";
import { SCREEN_HEIGHT } from "../../../styles/mainStyles";

const LoyaltyPointsTransactions = () => {
  const { i18n, t } = useTranslation();
  const lang = i18n.language;

  const {
    data,
    isLoading,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage
  } = useInfiniteQuery(
    ["loyalty-points-history1"],
    getLoyaltyTransactionHistory,
    {
      getNextPageParam: (lastPage) => lastPage.nextPage,
    }
  );

  // The list looks the same when empty and when the request failed.
  if (__DEV__ && isError) {
    console.warn('loyalty transactions failed:', error?.message);
  }

  const transactions = data?.pages.flatMap(page => page.data) || [];

  const renderItem = useCallback(({ item, index }) => {
    const title = item.note;
    const value = item.points;

    return (
      <HistoryCard
        title={title}
        description={formatDate(item.date, lang)}
        value={item.direction === 'incoming' ? `+${value}` : `-${value}`}
        index={index}
      />
    );
  }, [lang]);

  return (
    <MainLayout
      outsideScroll={true}
      headerChildren={
        <Header label={t('LoyaltyMain.transactions')} btns={['back']} />
      }
      headerHeight={50}
      contentStyle={styles.contentStyle}
    >
      <FlatList
        data={!isLoading ? transactions : []}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={10}
        removeClippedSubviews={true}
        renderItem={renderItem}
        keyExtractor={(item, index) => index.toString()}
        style={styles.list}
        contentContainerStyle={styles.contentContainerStyle}

        // Pagination - load more when end reached
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.3}

        ListFooterComponent={
          isFetchingNextPage ? <FullScreenLoader /> : null
        }

        ListEmptyComponent={
          !isLoading ? <NoData /> : <FullScreenLoader />
        }
      />
    </MainLayout>
  );
};

const styles = StyleSheet.create({
  list: {
    marginTop: 20
  },
  contentContainerStyle: {
    paddingHorizontal: 20,
    flexGrow: 1,
    paddingBottom: 160
  },
  contentStyle: {
    height: SCREEN_HEIGHT
  }
});

export default LoyaltyPointsTransactions;
