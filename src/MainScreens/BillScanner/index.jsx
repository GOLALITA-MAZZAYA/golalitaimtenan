import { useTranslation } from "react-i18next";
import MainLayout from "../../components/MainLayout";
import {
  Linking,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { ScrollView } from "react-native";
import Input from "../../components/Input/Input";
import { Formik } from "formik";
import Header from "../../components/Header";
import { SCREEN_HEIGHT } from "../../styles/mainStyles";
import * as Yup from "yup";
import CommonButton from "../../components/CommonButton/CommonButton";
import { useSelector } from "react-redux";
import { userSelector } from "../../redux/auth/auth-selectors";
import { saveBill } from "../../api/merchants";
import AsyncFormikMerchantSelect from "./componets/AsyncFormikMerchantSelect";
import FormikCameraPicker from "./componets/FormikCameraPicker";
import FormikDatePickers from "./componets/FormikDatePickers";
import FormikTextInput from "../../components/Formik/FormikTextInput";
import { showMessage } from "react-native-flash-message";
import { useRef, useState } from "react";
import {
  getCurrentLocation,
  requestLocationPermission,
  toEnglishNumber,
} from "../../helpers";
import {TypographyText} from "../../components/Typography";
import {BALOO_2} from "../../redux/types";
import {colors} from "../../components/colors";
import CustomCalendar from "../../components/CustomDateCalendar";
import FormikDiscountAndAmount from "./componets/FormikDiscountAndAmount";
import CustomInput from "../../components/Form/CustomInput";
import { isFutureBill } from "./billDateTime";
import FlagModal from "../../components/FlagModal/FlagModal";
import CustomPhoneInput from "../../components/Form/CustomPhoneInput";

const digitValidate = (value, context) => {
  var reg = new RegExp("^[\u0660-\u0669 0-9]+$");

  return reg.test(value);
};

const BillScanner = ({ navigation }) => {
  const { t } = useTranslation();
  const user = useSelector(userSelector);
  const [loading, setLoading] = useState(false);
  const savingRef = useRef(false);

  const handleSubmit = async (values) => {
    // A ref, so a quick second tap can't send the bill twice.
    if (savingRef.current) return;
    savingRef.current = true;
    // Start before getting the location, which can take up to 15 seconds.
    setLoading(true);

    try {
      const status = await requestLocationPermission();

      if (status !== "granted") {
        showMessage({
          type: "danger",
          message: t("General.error"),
        });

        setTimeout(() => {
          if (Platform.OS === "ios") {
            Linking.openURL("app-settings:");
            return;
          }
          Linking.openSettings();
        }, 3000);
        return;
      }

      const location = await getCurrentLocation();

      if (!location) {
        throw "You need to allow location permission";
      }

      const geo_latitude = location?.coords?.latitude;
      const geo_longitude = location?.coords?.longitude;

      if (!geo_latitude || !geo_longitude) {
        throw "You need to allow location permission";
      }

      const params = {
        customer_name: user.name,
        customer_id: user.partner_id,
        customer_phone: user.phone,
        customer_email: user.email,
        total_bill_amount: toEnglishNumber(values.total_bill_amount),
        merchant_name: values.merchant_name,
        date: values.date,
        time: values.time,
        discount: toEnglishNumber(values.discount),
        bill_image: values.bill_image,
        geo_latitude: geo_latitude,
        geo_longitude: geo_longitude,
      };

      const res = await saveBill(params);

      if (!res || res?.status === "error") {
        throw res?.message;
      }

      showMessage({
        type: "success",
        message: t("BillScanner.saveSuccess"),
      });

      // The message stays on screen. Skip if the user has already left.
      if (navigation.isFocused()) {
        navigation.goBack();
      }
    } catch (err) {
      console.log(err, "err");
      showMessage({
        type: "danger",
        message: typeof err === "string" ? err : t("General.error"),
      });
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };


  return (
    <>
      <MainLayout
        outsideScroll={true}
        headerHeight={0}
        headerChildren={<Header label={t("Drawer.scanBill")} btns={["back"]} />}
        contentStyle={{ height: SCREEN_HEIGHT - 120, padding: 20 }}
      >
        <Formik
          initialValues={{
            name: user?.name,
            phone: user?.phone,
            email: user?.email,
            discount: undefined,
            total_bill_amount: undefined,
            merchant_name: "",
            bill_image: "",
            date: "",
            time: "",
          }}
          validationSchema={Yup.object({
            bill_image: Yup.string().required(t("Login.required")),
            merchant_name: Yup.string().required(t("Login.required")),
            discount: Yup.string()
              .test(
                "check for arabic and english digits",
                t("BillScanner.wrongNumberValidation"),
                digitValidate
              )
              .required(t("Login.required"))
              .notOneOf([0], t("Login.required")),
            total_bill_amount: Yup.string()
              .test(
                "check for arabic and english digits",
                t("BillScanner.wrongNumberValidation"),
                digitValidate
              )
              .required(t("Login.required"))
              .notOneOf([0], t("Login.required")),
            date: Yup.string()
              .required(t("Login.required"))
              .test(
                "bill date not in the future",
                t("BillScanner.futureDateTime"),
                (value) => !isFutureBill(value)
              ),
            time: Yup.string()
              .required(t("Login.required"))
              .test(
                "bill time not in the future",
                t("BillScanner.futureDateTime"),
                (value, context) => !isFutureBill(context.parent.date, value)
              ),
          })}
          onSubmit={handleSubmit}
        >
          {({ values, handleSubmit, errors, submitCount }) => {
            errors = submitCount > 0 ? errors : {};

            console.log(values,'values')

            return (
              <>
                <ScrollView
                  style={{ marginBottom: 10 }}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.contentContainerStyle}
                >
       
                    <View style={{ marginHorizontal: 4 }}>

                      <TypographyText 
                        title={t("BillScanner.title")}
                        font={BALOO_2}
                        size={14}
                        textColor={colors.loyaltyTextSecondary}
                      />

                      <FormikCameraPicker />

                      <AsyncFormikMerchantSelect />

                      <FormikDatePickers /> 
                      
                      <FormikDiscountAndAmount 
                         discountError={errors?.["discount"]}
                         amountError={errors?.["total_bill_amount"]}
                      />

                      <TypographyText 
                        title={t("BillScanner.userInformation")}
                        font={BALOO_2}
                        size={16}
                        textColor={colors.loyaltyTextPrimary}
                        style={{marginTop: 40, marginHorizontal: 9}}
                      />

                      {values.name && <CustomInput 
                        label={t("BillScanner.userNameLabel")}
                        value={values.name}
                        style={{marginTop: 10}}
                        disabled
                      />}
                      

                      {values.phone && (
                        <CustomPhoneInput 
                           label={t("BillScanner.userPhone")}
                           value={values.phone}
                           style={{marginTop: 20}}
                           disabled
                        />
                      )}


                      {values.email && <CustomInput 
                        label={t("BillScanner.userEmailLabel")}
                        value={values.email}
                        style={{marginTop: 20}}
                        disabled
                      />}


                    </View>
      

                  <CommonButton
                    onPress={handleSubmit}
                    label={t("BillScanner.save")}
                    loading={loading}
                    style={styles.save}
                  />
                </ScrollView>
              </>
            );
          }}
        </Formik>
      </MainLayout>
    </>
  );
};

const styles = StyleSheet.create({
  contentContainerStyle: {
    paddingBottom: 80
  },
  save: {
    marginTop: 30
  }
});

export default BillScanner;
