import { ScrollView, StyleSheet, View } from "react-native";
import Header from "../../components/Header";
import MainLayout from "../../components/MainLayout";
import { useTheme } from "../../components/ThemeProvider";
import { TypographyText } from "../../components/Typography";
import { useTranslation } from "react-i18next";
import { colors } from "../../components/colors";
import CommonButton from "../../components/CommonButton/CommonButton";
import { BALOO_BOLD, BALOO_REGULAR } from "../../redux/types";
import { isRTL } from "../../../utils";

const BillScannerHowToUse = ({ navigation }) => {
  const { isDark } = useTheme();
  const { t } = useTranslation();

  const steps = t("BillScannerInfo.steps", { returnObjects: true });

  const handleStartPress = () => {
    navigation.navigate("BillScanner");
  };

  const textColor = isDark ? colors.white : colors.mainDarkModeText;
  const accentColor = isDark ? colors.mainDarkMode : colors.darkBlue;
  const onAccentColor = isDark ? colors.mainDarkModeText : colors.white;

  return (
    <MainLayout
      outsideScroll={true}
      headerChildren={<Header label={t("Drawer.scanBill")} btns={["back"]} />}
      headerHeight={50}
      contentStyle={styles.contentStyle}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.contentContainerStyle}
      >
        <TypographyText
          title={t("BillScannerInfo.title")}
          textColor={textColor}
          size={24}
          font={BALOO_BOLD}
        />
        <TypographyText
          title={t("BillScannerInfo.description")}
          textColor={textColor}
          size={16}
          font={BALOO_REGULAR}
          style={styles.description}
        />

        {steps.map((step, index) => (
          <View
            key={step}
            style={[
              styles.step,
              { flexDirection: isRTL() ? "row-reverse" : "row" },
            ]}
          >
            <View style={[styles.stepNumber, { backgroundColor: accentColor }]}>
              <TypographyText
                title={index + 1}
                textColor={onAccentColor}
                size={14}
                font={BALOO_BOLD}
              />
            </View>
            <TypographyText
              title={step}
              textColor={textColor}
              size={16}
              font={BALOO_REGULAR}
              style={styles.stepText}
            />
          </View>
        ))}

        <CommonButton
          onPress={handleStartPress}
          label={t("ar.start")}
          style={styles.startBtn}
          textColor={onAccentColor}
        />
      </ScrollView>
    </MainLayout>
  );
};

const styles = StyleSheet.create({
  contentStyle: {
    flex: 1,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    paddingHorizontal: 20,
  },
  contentContainerStyle: {
    paddingTop: 16,
    paddingBottom: 190,
  },
  description: {
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 24,
  },
  step: {
    alignItems: "flex-start",
    marginBottom: 18,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: {
    flex: 1,
    marginHorizontal: 12,
    lineHeight: 24,
  },
  startBtn: {
    width: 200,
    borderRadius: 12,
    alignSelf: "center",
    marginTop: 20,
  },
});

export default BillScannerHowToUse;
