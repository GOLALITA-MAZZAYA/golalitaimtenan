import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useInfiniteQuery, useQueryClient } from "react-query";
import MainLayout from "../../components/MainLayout";
import Header from "../../components/Header";
import { TypographyText } from "../../components/Typography";
import { colors } from "../../components/colors";
import { useTheme } from "../../components/ThemeProvider";
import FullScreenLoader from "../../components/Loaders/FullScreenLoader";
import { LUSAIL_REGULAR } from "../../redux/types";
import { isRTL } from "../../../utils";
import { formatDate } from "../LoyaltyPoints/helpers";
import {
  SAVINGS_PERIODS,
  getSavingsDashboard,
  getSavingsTransactions,
} from "../../api/savings";

// API period key -> app translation key (Savings.periods.*), so the chips
// and captions are localised instead of using the API's English labels.
const PERIOD_I18N = { "30d": "month", "3m": "quarter", "1y": "year", all: "all" };

const formatAmount = (value) => {
  const n = Number(value) || 0;
  const [int, dec] = Math.abs(n).toFixed(2).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${n < 0 ? "-" : ""}${grouped}${dec === "00" ? "" : `.${dec}`}`;
};

// Odoo sends `false` for empty fields.
const asUrl = (v) => (typeof v === "string" && v.length > 0 ? v : null);

const fetchSavingsPage = (period) => ({ pageParam = 0 }) =>
  pageParam === 0
    ? getSavingsDashboard({ period })
    : getSavingsTransactions({ period, offset: pageParam });

const getNextOffset = (lastPage) => {
  const p = lastPage?.pagination;
  if (!p?.has_more) return undefined;
  return (Number(p.offset) || 0) + (Number(p.limit) || lastPage.transactions?.length || 0);
};

const SavingsReport = () => {
  const { t, i18n } = useTranslation();
  const { isDark } = useTheme();
  const lang = i18n.language;
  const rtl = isRTL();
  const row = rtl ? "row-reverse" : "row";
  const textAlign = rtl ? "right" : "left";

  const queryClient = useQueryClient();
  const [period, setPeriod] = useState("all");
  const [expandedId, setExpandedId] = useState(null);

  const accent = isDark ? colors.mainDarkMode : colors.darkBlue;
  const onAccent = isDark ? "#1C1C1E" : colors.white;
  const cardBg = isDark ? "#1C1C1E" : "#F5F5F7";
  const border = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.05)";
  const primaryText = isDark ? colors.white : "#1C1C1E";
  const secondaryText = isDark ? "#8E8E93" : "#6B7280";
  const savedGreen = isDark ? "#4ADE80" : "#15803D";

  const {
    data,
    isLoading,
    isError,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery(["customer-savings", period], fetchSavingsPage(period), {
    getNextPageParam: getNextOffset,
  });

  const dashboard = data?.pages?.[0];
  // Period chips follow the API's available_periods; the static list is only
  // used before the first response arrives.
  const periodKeys = dashboard?.available_periods?.length
    ? dashboard.available_periods.map((p) => p.key)
    : SAVINGS_PERIODS;

  const onRefresh = () => {
    refetch();
    queryClient.invalidateQueries("customer-savings-total");
  };
  const currency = dashboard?.currency || dashboard?.summary?.currency || "QAR";
  const money = (v) => `${formatAmount(v)} ${currency === "QAR" ? t("General.qar") : currency}`;

  const transactions = useMemo(() => {
    const seen = new Set();
    return (data?.pages || [])
      .flatMap((p) => p?.transactions || [])
      .filter((tx) => {
        const key = tx.id ?? tx.reference;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [data]);

  const categoryLabel = (name) =>
    name ? t(`Savings.categories.${String(name).toLowerCase()}`, { defaultValue: name }) : "";

  const onEndReached = () => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  };

  const renderAvatar = (initial, logoUrl, size) => (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: isDark ? "rgba(221, 189, 107, 0.15)" : "rgba(162, 148, 117, 0.15)",
        },
      ]}
    >
      {logoUrl ? (
        <Image source={{ uri: logoUrl }} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <TypographyText title={initial || "•"} textColor={accent} size={size * 0.4} font={LUSAIL_REGULAR} style={styles.bold} />
      )}
    </View>
  );

  const renderDetailLine = (label, value, valueColor) => (
    <View key={label} style={[styles.detailLine, { flexDirection: row }]}>
      <TypographyText title={label} textColor={secondaryText} size={12} font={LUSAIL_REGULAR} />
      <TypographyText
        title={value}
        textColor={valueColor || primaryText}
        size={12}
        font={LUSAIL_REGULAR}
        style={[styles.semibold, styles.detailValue, { textAlign: rtl ? "left" : "right" }]}
      />
    </View>
  );

  const renderSectionTitle = (title) => (
    <TypographyText
      title={title}
      textColor={primaryText}
      size={16}
      font={LUSAIL_REGULAR}
      style={[styles.sectionTitle, { textAlign }]}
    />
  );

  const renderStat = (value, label) => (
    <View style={styles.stat}>
      <TypographyText title={value} textColor={primaryText} size={17} font={LUSAIL_REGULAR} style={styles.bold} />
      <TypographyText title={label} textColor={secondaryText} size={11} font={LUSAIL_REGULAR} style={styles.center} />
    </View>
  );

  const renderTransaction = useCallback(
    ({ item: tx }) => {
      const key = tx.id ?? tx.reference;
      const expanded = expandedId === key;
      const date = tx.transaction_date ? formatDate(tx.transaction_date, lang, { withYear: true }) : tx.date_label;
      return (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setExpandedId(expanded ? null : key)}
          style={[styles.txCard, { backgroundColor: cardBg, borderColor: border }]}
        >
          <View style={[styles.txTop, { flexDirection: row }]}>
            {renderAvatar(tx.merchant_initial || tx.merchant_name?.[0], asUrl(tx.merchant_logo_url), 40)}
            <View style={styles.txMain}>
              <TypographyText
                title={tx.merchant_name}
                textColor={primaryText}
                size={14}
                font={LUSAIL_REGULAR}
                style={[styles.semibold, { textAlign }]}
                numberOfLines={1}
              />
              <TypographyText
                title={[categoryLabel(tx.category_name), date].filter(Boolean).join(" · ")}
                textColor={secondaryText}
                size={11}
                font={LUSAIL_REGULAR}
                style={{ textAlign, marginTop: 2 }}
                numberOfLines={1}
              />
            </View>
            <View style={{ alignItems: rtl ? "flex-start" : "flex-end" }}>
              <TypographyText title={money(tx.amount_saved)} textColor={savedGreen} size={14} font={LUSAIL_REGULAR} style={styles.bold} />
            </View>
          </View>

          {expanded && (
            <View style={[styles.txDetails, { borderTopColor: border }]}>
              {renderDetailLine(t("Savings.billAmount"), money(tx.original_bill))}
              {renderDetailLine(t("Savings.paidAmount"), money(tx.amount_paid))}
              {!!tx.family_member_name && renderDetailLine(t("Savings.usedBy"), tx.family_member_name)}
              {!!tx.reference && renderDetailLine(t("Savings.reference"), tx.reference)}
            </View>
          )}
        </TouchableOpacity>
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expandedId, isDark, lang, currency]
  );

  const renderPeriodChips = () => (
    <View style={[styles.chips, { flexDirection: row }]}>
      {periodKeys.map((key) => {
        const active = key === period;
        const apiLabel = dashboard?.available_periods?.find((p) => p.key === key)?.label;
        return (
          <TouchableOpacity
            key={key}
            onPress={() => {
              setExpandedId(null);
              setPeriod(key);
            }}
            style={[styles.chip, { backgroundColor: active ? accent : cardBg, borderColor: active ? accent : border }]}
          >
            <TypographyText
              title={t(`Savings.periods.${PERIOD_I18N[key]}`, { defaultValue: apiLabel || key })}
              textColor={active ? onAccent : secondaryText}
              size={12}
              font={LUSAIL_REGULAR}
              style={styles.semibold}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderHeader = () => {
    const summary = dashboard?.summary || {};
    const categories = dashboard?.savings_by_category || [];
    const topMerchants = dashboard?.top_merchants || [];
    const banner =
      lang === "en" && dashboard?.preview_message ? dashboard.preview_message : t("Savings.previewBanner");

    return (
      <View>
        {dashboard?.is_sample_data === true && (
          <View style={[styles.previewBanner, { borderColor: accent }]}>
            <TypographyText title={banner} textColor={accent} size={12} font={LUSAIL_REGULAR} style={{ textAlign }} />
          </View>
        )}

        <View style={[styles.hero, { backgroundColor: accent }]}>
          <TypographyText title={t("Savings.youSaved")} textColor={onAccent} size={13} font={LUSAIL_REGULAR} style={{ textAlign, opacity: 0.85 }} />
          <View style={[styles.heroAmountRow, { flexDirection: row }]}>
            <TypographyText title={formatAmount(summary.total_saved)} textColor={onAccent} size={34} font={LUSAIL_REGULAR} style={styles.bold} />
            <TypographyText
              title={` ${currency === "QAR" ? t("General.qar") : currency}`}
              textColor={onAccent}
              size={16}
              font={LUSAIL_REGULAR}
              style={[styles.semibold, { marginBottom: 5 }]}
            />
          </View>
          <TypographyText
            title={t(`Savings.periods.${PERIOD_I18N[period]}Caption`, { defaultValue: summary.subtitle || "" })}
            textColor={onAccent}
            size={12}
            font={LUSAIL_REGULAR}
            style={{ textAlign, opacity: 0.85 }}
          />
        </View>

        {renderPeriodChips()}

        <View style={[styles.card, { backgroundColor: cardBg, borderColor: border, flexDirection: row }]}>
          {renderStat(String(summary.transaction_count ?? 0), t("Savings.transactions"))}
          <View style={[styles.divider, { backgroundColor: border }]} />
          {renderStat(`${Math.round(Number(summary.avg_discount_percent) || 0)}%`, t("Savings.avgDiscount"))}
          <View style={[styles.divider, { backgroundColor: border }]} />
          {renderStat(String(summary.merchant_count ?? 0), t("Savings.merchants"))}
        </View>

        {categories.length > 0 && (
          <>
            {renderSectionTitle(t("Savings.byCategory"))}
            <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
              {categories.map((c) => (
                <View key={c.category_name} style={styles.catRow}>
                  <View style={[styles.catLabels, { flexDirection: row }]}>
                    <TypographyText title={categoryLabel(c.category_name)} textColor={primaryText} size={13} font={LUSAIL_REGULAR} />
                    <TypographyText title={money(c.amount_saved)} textColor={primaryText} size={13} font={LUSAIL_REGULAR} style={styles.semibold} />
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: border, alignItems: rtl ? "flex-end" : "flex-start" }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          backgroundColor: accent,
                          width: `${Math.max(4, Math.min(100, (Number(c.bar_ratio) || 0) * 100))}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        {topMerchants.length > 0 && (
          <>
            {renderSectionTitle(t("Savings.topMerchants"))}
            <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
              {topMerchants.map((m, i) => (
                <View
                  key={m.merchant_id ?? m.merchant_name}
                  style={[
                    styles.merchantRow,
                    { flexDirection: row },
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: border },
                  ]}
                >
                  {renderAvatar(m.initial || m.merchant_name?.[0], asUrl(m.logo_url), 32)}
                  <View style={styles.txMain}>
                    <TypographyText title={m.merchant_name} textColor={primaryText} size={13} font={LUSAIL_REGULAR} style={[styles.semibold, { textAlign }]} numberOfLines={1} />
                    <TypographyText title={t("Savings.visits", { count: m.visits ?? 0 })} textColor={secondaryText} size={11} font={LUSAIL_REGULAR} style={{ textAlign }} />
                  </View>
                  <TypographyText title={money(m.amount_saved)} textColor={savedGreen} size={13} font={LUSAIL_REGULAR} style={styles.bold} />
                </View>
              ))}
            </View>
          </>
        )}

        {transactions.length > 0 && (
          <>
            {renderSectionTitle(t("Savings.history"))}
            <TypographyText
              title={t("Savings.tapForDetails")}
              textColor={secondaryText}
              size={11}
              font={LUSAIL_REGULAR}
              style={{ textAlign, marginTop: -6, marginBottom: 10 }}
            />
          </>
        )}
      </View>
    );
  };

  const renderFooter = () => (
    <View>
      {isFetchingNextPage && <ActivityIndicator color={accent} style={{ marginVertical: 16 }} />}
      <TypographyText
        title={
          <>
            <Text style={styles.bold}>{t("Savings.disclaimerTitle")}</Text> {t("Savings.disclaimer")}
          </>
        }
        textColor={secondaryText}
        size={11}
        font={LUSAIL_REGULAR}
        style={[styles.disclaimer, { textAlign }]}
      />
    </View>
  );

  const renderBody = () => {
    if (isLoading) return <FullScreenLoader />;

    if (isError && !dashboard) {
      return (
        <View style={styles.centerBox}>
          <TypographyText title={t("General.error")} textColor={secondaryText} size={14} font={LUSAIL_REGULAR} style={styles.center} />
          <TouchableOpacity onPress={() => refetch()} style={[styles.retryBtn, { borderColor: accent }]}>
            <TypographyText title={t("Savings.retry")} textColor={accent} size={13} font={LUSAIL_REGULAR} style={styles.semibold} />
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <FlatList
        data={transactions}
        keyExtractor={(tx, index) => String(tx.id ?? tx.reference ?? index)}
        renderItem={renderTransaction}
        extraData={expandedId}
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={
          <TypographyText title={t("Savings.empty")} textColor={secondaryText} size={14} font={LUSAIL_REGULAR} style={[styles.center, { marginTop: 40 }]} />
        }
        ListFooterComponent={renderFooter()}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={isRefetching && !isFetchingNextPage} onRefresh={onRefresh} tintColor={accent} />}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      />
    );
  };

  return (
    <MainLayout headerChildren={<Header label={t("Savings.title")} btns={["back"]} />} headerHeight={50}>
      {renderBody()}
    </MainLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 140,
    flexGrow: 1,
  },
  previewBanner: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  hero: {
    borderRadius: 20,
    padding: 20,
  },
  heroAmountRow: {
    alignItems: "flex-end",
    marginVertical: 6,
  },
  chips: {
    marginTop: 16,
    marginBottom: 14,
    justifyContent: "space-between",
  },
  chip: {
    flex: 1,
    marginHorizontal: 3,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  stat: {
    flex: 1,
    alignItems: "center",
  },
  divider: {
    width: 1,
    alignSelf: "stretch",
  },
  sectionTitle: {
    fontWeight: "700",
    marginTop: 22,
    marginBottom: 10,
  },
  catRow: {
    marginVertical: 6,
  },
  catLabels: {
    justifyContent: "space-between",
    marginBottom: 6,
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    height: 8,
    borderRadius: 4,
  },
  merchantRow: {
    alignItems: "center",
    paddingVertical: 10,
  },
  avatar: {
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  txCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  txTop: {
    alignItems: "center",
  },
  txMain: {
    flex: 1,
    marginHorizontal: 12,
  },
  txDetails: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  detailLine: {
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  detailValue: {
    flexShrink: 1,
    marginHorizontal: 8,
  },
  disclaimer: {
    marginTop: 16,
    lineHeight: 16,
  },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
  },
  retryBtn: {
    marginTop: 14,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  bold: {
    fontWeight: "700",
  },
  semibold: {
    fontWeight: "600",
  },
  center: {
    textAlign: "center",
  },
});

export default SavingsReport;
