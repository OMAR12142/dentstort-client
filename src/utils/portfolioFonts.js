/**
 * Portfolio typography presets supporting balanced EN + AR webfont pairings.
 */

export const PORTFOLIO_FONT_STYLES = [
  {
    id: 'modern',
    fontFamilyEn: "'Inter', sans-serif",
    fontFamilyAr: "'Cairo', 'Inter', sans-serif",
    headingFontEn: "'Outfit', 'Inter', sans-serif",
    headingFontAr: "'Cairo', sans-serif",
  },
  {
    id: 'editorial',
    fontFamilyEn: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontFamilyAr: "'Cairo', sans-serif",
    headingFontEn: "'Playfair Display', Georgia, serif",
    headingFontAr: "'Amiri', 'Cairo', serif",
  },
  {
    id: 'classic',
    fontFamilyEn: "'Plus Jakarta Sans', 'Inter', sans-serif",
    fontFamilyAr: "'Tajawal', 'Cairo', sans-serif",
    headingFontEn: "'Plus Jakarta Sans', 'Inter', sans-serif",
    headingFontAr: "'Tajawal', sans-serif",
  },
];

export function getPortfolioFontConfig(fontStyle = 'modern', isArabic = false) {
  const preset =
    PORTFOLIO_FONT_STYLES.find((f) => f.id === fontStyle) || PORTFOLIO_FONT_STYLES[0];
  return {
    id: preset.id,
    bodyFont: isArabic ? preset.fontFamilyAr : preset.fontFamilyEn,
    headingFont: isArabic ? preset.headingFontAr : preset.headingFontEn,
  };
}
