import AppImage from '../../../../components/AppImage';
import TintedSvg from '../../../../components/TintedSvg';
import { colors } from '../../../../components/colors';
import { isSvgUrl, rewriteAssetUrl } from '../../../../utils/rewriteAssetUrl';

// Admin panel icons are single-colour; the app tints them for light/dark mode.
const RewardCategoryIcon = ({ iconUrl, size, isDark }) => {
  const uri = rewriteAssetUrl(iconUrl);
  const tint = isDark ? colors.mainDarkMode : colors.darkBlue;

  if (isSvgUrl(uri)) {
    return <TintedSvg uri={uri} width={size} height={size} color={tint} />;
  }

  return (
    <AppImage
      source={{ uri }}
      style={{ width: size, height: size }}
      contentFit="contain"
      tintColor={tint}
    />
  );
};

export default RewardCategoryIcon;
