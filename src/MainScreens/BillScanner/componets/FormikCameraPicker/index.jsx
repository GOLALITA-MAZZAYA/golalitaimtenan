import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
  Dimensions,
} from 'react-native';
import Image from "../../../../components/AppImage";
import { colors } from '../../../../components/colors';
import { useTheme } from '../../../../components/ThemeProvider';
import Portal from '../../../../components/Portal';
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { TypographyText } from '../../../../components/Typography';
import { Field } from 'formik';
import { BALOO_2 } from '../../../../redux/types';
import ScanSvg from '../../../../assets/loyaltyPoints/home/scan.svg';
import RightArrowSvg from '../../../../assets/loyaltyPoints/arrowRightBig.svg';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { useTranslation } from 'react-i18next';
import { isRTL } from '../../../../../utils';
import CloseSvg from '../../../../assets/close_white.svg';
import CameraSvg from '../../../../assets/loyaltyPoints/camera.svg';
import GallerySvg from '../../../../assets/loyaltyPoints/gallery.svg';
import {requestCameraPermission} from '../../../../helpers';



// Full-size photos are slow to load and upload; this keeps a bill readable.
const IMAGE_OPTIONS = {
  mediaType: 'photo',
  includeBase64: true,
  maxWidth: 2000,
  maxHeight: 2000,
  quality: 0.8,
};

const pickImage = async source => {
  try {
    if (source === 'camera') {
      const granted = await requestCameraPermission();
      if (!granted) return undefined;
    }

    const result =
      source === 'camera'
        ? await launchCamera({ ...IMAGE_OPTIONS, saveToPhotos: true })
        : await launchImageLibrary({ ...IMAGE_OPTIONS, selectionLimit: 1 });

    return result?.assets?.[0]?.base64;
  } catch (err) {
    console.log(err, 'pick receipt image error');
    return undefined;
  }
};

const SNAP_POINTS = [700];

const FormikCameraPicker = () => {
  const { isDark } = useTheme();
  const bottomSheetModalRef = useRef(null);
  const [selectedImage, setSelectedImage] = useState('');
  const [picking, setPicking] = useState(false);
  const { t } = useTranslation();

  const pendingSourceRef = useRef(null);

  // Must stay the same function: the sheet re-snaps open when onDismiss changes.
  const dismissHandlerRef = useRef(null);
  const handleSheetDismiss = useCallback(() => dismissHandlerRef.current?.(), []);

  const showModal = () => {
    bottomSheetModalRef.current?.present();
  };

  // The camera/gallery opens from onDismiss, once the sheet is fully closed.
  // Closing it on the way back instead can leave it stuck open.
  const closeSheetThenOpen = source => {
    pendingSourceRef.current = source;
    bottomSheetModalRef.current?.dismiss();
  };


  const name = 'bill_image';
  const isRtl = isRTL();

  return (
    <View style={styles.wrapper}>
      <Field name={name}>
        {({ field: { value }, form: { setFieldValue, errors, submitCount } }) => {
          dismissHandlerRef.current = async () => {
            const source = pendingSourceRef.current;
            pendingSourceRef.current = null;
            if (!source) return;

            setPicking(true);
            const base64Image = await pickImage(source);
            setPicking(false);
            if (!base64Image) return;

            setSelectedImage(base64Image);
            setFieldValue(name, base64Image);
          };

          return (
            //@ts-ignore
            <>
              <TouchableOpacity
                onPress={showModal}
                disabled={picking}
                style={[
                  styles.select,
                  {backgroundColor: colors.loyaltyCardBackground, flexDirection: isRtl ? 'row-reverse': 'row', borderColor: colors.loyaltyMainBorder},
                ]}
              >

                <View style={[styles.scanIconBlock,{backgroundColor: colors.loyaltyPrimaryIconBackground}]} >
                {picking && <ActivityIndicator color={colors.loyaltyPrimary} />}

                {!picking && !selectedImage && <ScanSvg color={colors.loyaltyPrimary} height={24} width={24}/>}

                {!picking && !!selectedImage && (
                  <View
                  >
                    <Image
                      source={{ uri: `data:image/png;base64,${selectedImage}` }}
                      style={[
                        styles.selectedImage,
                        {
                          borderColor: isDark
                            ? colors.darkGrey
                            : colors.lightGrey,
                        },
                      ]}
                      contentFit="contain"
                    />

                    <TouchableOpacity
                      onPress={() => {
                        setSelectedImage('');
                        setFieldValue(name, '');
                      }}
                      style={styles.removeButton}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={t('BillScanner.remove')}
                    >
                      <CloseSvg width={10} height={10} />
                    </TouchableOpacity>
                  </View>
                )}
                </View>

                <View style={styles.textBlock}>
                  <TypographyText
                    textColor={colors.loyaltyTextMain}
                    size={20}
                    font={BALOO_2}
                    title={t('BillScanner.scanReceipt')}
                  />
                  <TypographyText
                    textColor={colors.loyaltyTextSecondary}
                    size={12}
                    font={BALOO_2}
                    title={t('BillScanner.extract')}
                  />
                </View>

                 <View style={[
                   styles.rightIconBlock,
                   { transform: [
                        { rotate: isRtl ? "180deg": '0deg' }]}
                  ]}>   
                   <RightArrowSvg color={colors.loyaltyPrimary}/>
                </View>

    
              </TouchableOpacity>
              <Portal name="camera-type-select">
                <BottomSheetModalProvider key="camera-type-select">
                  <View style={styles.container}>
                    <BottomSheetModal
                      key="camera-type-select"
                      ref={bottomSheetModalRef}
                      snapPoints={SNAP_POINTS}
                      onDismiss={handleSheetDismiss}
                      backgroundStyle={{
                        backgroundColor: colors.loyaltyCameraModalBackground,
                        borderRadius: 52,
                      }}
                      enableHandlePanningGesture={true}
                      enableContentPanningGesture={true}
                    >
                      <BottomSheetView style={[styles.buttonWrapper,{backgroundColor: colors.loyaltyCameraModalBackground}]}>
                        <View
                          style={[
                            styles.cameraButtonWrapper,
                            {
                              backgroundColor: colors.loyaltyCameraModalBackground,
                              borderRadius: 52
                            },
                          ]}
                        >
                          <TypographyText
                                title={t('BillScanner.uploadReceipt')}
                                style={styles.title}
                                font={BALOO_2}
                                textColor={colors.loyaltyTextMainTitle}
                                size={23}
                          />
                          <View style={styles.rowContainer}>
                            <TouchableOpacity
                              onPress={() => closeSheetThenOpen('camera')}
                              style={styles.btnWrapper}
                            >
                              <View style={[styles.button,{backgroundColor: colors.loyaltyCameraIconBackground}]}>
                                <CameraSvg color={colors.loyaltyPrimary} />
                              </View>

                              <TypographyText
                                title={t('BillScanner.camera')}
                                style={styles.btnText}
                                font={BALOO_2}
                                textColor={colors.loyaltyTextMainTitle}
                              />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => closeSheetThenOpen('gallery')}
                              style={styles.btnWrapper}
                            >
                              <View style={[styles.button,{backgroundColor: colors.loyaltyCameraIconBackground}]}>
                                <GallerySvg color={colors.loyaltyPrimary}/>
                              </View>

                              <TypographyText
                                title={t('BillScanner.gallery')}
                                style={styles.btnText}
                                font={BALOO_2}
                                textColor={colors.loyaltyTextMainTitle}
                              />
                            </TouchableOpacity>
                          </View>

                        </View>
                      </BottomSheetView>
                    </BottomSheetModal>
                  </View>
                </BottomSheetModalProvider>
              </Portal>
              {submitCount > 0 && errors?.['bill_image'] && (
                <TypographyText
                  title={errors?.['bill_image']}
                  textColor={'#FF406E'}
                  size={14}
                  style={{ fontWeight: '700', marginTop: 3 }}
                />
              )}
            </>
          );
        }}
      </Field>
    </View>
  );
};

const styles = StyleSheet.create({
  title: { 
    fontWeight: '700',
    marginTop: 33
  },
  scanIconBlock: {
     height: 56,
     width: 56,
     borderRadius: 13,
     justifyContent: 'center',
     alignItems: 'center'
  },
  textBlock: {
    flex: 1,
    paddingHorizontal: 15
  },
  select: {
    height: 100,
    borderRadius: 39,
    paddingVertical: 22,
    paddingHorizontal: 27,
    borderWidth: 1,
    alignItems: 'center'
  },
  wrapper: {
    marginBottom: 15,
    marginTop: 20
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 80,
    width: 80,
    borderRadius: 23
  },
  icon: {
    width: '100%',
    height: '100%',
    tintColor: colors.white,
  },
  cameraButtonWrapper: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 33,
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopRightRadius: 52,
    borderTopLeftRadius: 52,
  },
  buttonWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    borderTopRightRadius: 52,
    borderTopLeftRadius: 52,
  },
  backContainer: {
    position: 'absolute',
    right: 15,
    top: 15,
    borderWidth: 1,
    borderRadius: 20,
    padding: 4,
  },
  closeIcon: {
    tintColor: colors.white,
    height: 20,
    width: 20,
  },
  rowContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 36
  },
  btnWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnText: {
    marginTop: 10,
    fontWeight: '500'
  },
  slectedImageWrapper: {
    flexDirection: 'row',
    alignItems: 'center',

    marginTop: 16,
  },
  selectedImage: {
    width: 56,
    height: 56,
    borderRadius: 8,
    borderWidth: 1,
  },
  removeButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FF406E',
    justifyContent: 'center',
    alignItems: 'center'
  }
});

export default FormikCameraPicker;
