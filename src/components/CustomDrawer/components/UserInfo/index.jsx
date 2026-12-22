import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useSelector } from "react-redux";
import { TypographyText } from "../../../Typography";
import { colors } from "../../../colors";
import { LUSAIL_REGULAR } from "../../../../redux/types";
import { isRTL } from "../../../../../utils";
import { useTheme } from "../../../ThemeProvider";
import { useTranslation } from "react-i18next";
import ArrowSvg from "../../../../assets/arrow_right.svg";
import { navigate } from "../../../../Navigation/RootNavigation";
import { useQuery } from "react-query";
import { getSavingsDashboard } from "../../../../api/savings";
import { IS_PRODUCTION } from "../../../../constants";

// Hidden for now. Set to true to bring back the "Total Saving" row, which is
// the only way into the My Savings screen (SavingsReport).
const SHOW_DRAWER_SAVING = false;

// Returns null when there's no usable number, so the row can be hidden.
const parseSaving = (value) => {
  if (value === null || value === undefined || value === "" || value === false) {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const formatAmount = (n) => {
  const [int, dec] = Math.abs(n).toFixed(2).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${n < 0 ? "-" : ""}${grouped}${dec === "00" ? "" : `.${dec}`}`;
};

const UserInfo = () => {
  const user = useSelector((state) => state.authReducer.user);
  const token = useSelector((state) => state.authReducer.token);
  const { isDark } = useTheme();
  const { t } = useTranslation();

  const fullName = `${user?.name || ""} ${user?.x_moi_last_name || ""}`.trim() || "User";
  const initial = (user?.name?.[0] || "U").toUpperCase();

  // Same source as the My Savings screen (summary.total_saved, all time), so
  // the drawer and the report always agree. limit: 1 keeps the payload small.
  const { data: savings } = useQuery(
    ["customer-savings-total", token],
    () => getSavingsDashboard({ period: "all", limit: 1 }),
    { enabled: SHOW_DRAWER_SAVING && !!token, staleTime: 5 * 60 * 1000, retry: 1 }
  );

  const saving = parseSaving(savings?.summary?.total_saved);
  // Debug builds and any build on the test server always show the row (sample
  // data or "—") so the flow can be reviewed. Production release builds show
  // it only for real savings, never sample totals.
  const showSaving =
    SHOW_DRAWER_SAVING &&
    (__DEV__ || !IS_PRODUCTION || (saving !== null && savings?.is_sample_data !== true));
  const rtl = isRTL();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark ? "#1C1C1E" : "#F5F5F7",
          borderColor: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.05)",
        },
      ]}
    >
      <View style={[styles.profileRow, { flexDirection: rtl ? "row-reverse" : "row" }]}>
        <View
          style={[
            styles.avatar,
            {
              backgroundColor: isDark ? "rgba(221, 189, 107, 0.15)" : "rgba(162, 148, 117, 0.15)",
              borderColor: isDark ? colors.mainDarkMode : colors.darkBlue,
            },
          ]}
        >
          <TypographyText
            title={initial}
            textColor={isDark ? colors.mainDarkMode : colors.darkBlue}
            size={18}
            font={LUSAIL_REGULAR}
            style={styles.avatarText}
          />
        </View>

        <View
          style={[
            styles.details,
            {
              alignItems: rtl ? "flex-end" : "flex-start",
              marginRight: rtl ? 14 : 0,
              marginLeft: rtl ? 0 : 14,
            },
          ]}
        >
          <TypographyText
            title={fullName}
            textColor={isDark ? colors.white : "#1C1C1E"}
            size={17}
            font={LUSAIL_REGULAR}
            style={styles.name}
            numberOfLines={1}
          />

          {!!user?.barcode && (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.04)",
                },
              ]}
            >
              <TypographyText
                title={user?.barcode}
                textColor={isDark ? "#8E8E93" : "#6B7280"}
                size={12}
                font={LUSAIL_REGULAR}
                style={styles.barcode}
              />
            </View>
          )}
        </View>
      </View>

      {showSaving && (
        <TouchableOpacity
          activeOpacity={0.7}
          // navigate() also closes the drawer (see DrawerItemsList).
          onPress={() => navigate("SavingsReport")}
          accessibilityRole="button"
          style={[
            styles.savingRow,
            {
              flexDirection: rtl ? "row-reverse" : "row",
              borderTopColor: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)",
            },
          ]}
        >
          <TypographyText
            title={t("MainScreen.totalSaving")}
            textColor={isDark ? "#8E8E93" : "#6B7280"}
            size={13}
            font={LUSAIL_REGULAR}
          />
          <TypographyText
            title={saving === null ? "—" : `${formatAmount(saving)} ${t("General.qar")}`}
            textColor={isDark ? colors.mainDarkMode : colors.darkBlue}
            size={15}
            font={LUSAIL_REGULAR}
            style={styles.savingValue}
            numberOfLines={1}
          />
          <ArrowSvg
            color={isDark ? "#71717A" : "#9CA3AF"}
            height={16}
            width={16}
            style={{ transform: [{ rotate: rtl ? "180deg" : "0deg" }] }}
          />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 8,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  profileRow: {
    alignItems: "center",
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontWeight: "700",
  },
  details: {
    flex: 1,
    justifyContent: "center",
  },
  name: {
    fontWeight: "700",
  },
  badge: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  barcode: {
    fontWeight: "500",
  },
  savingRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    justifyContent: "space-between",
    alignItems: "center",
  },
  savingValue: {
    flex: 1,
    fontWeight: "700",
    marginHorizontal: 6,
  },
});

export default UserInfo;
