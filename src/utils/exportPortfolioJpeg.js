import JSZip from 'jszip';
import { renderPortfolioLookbookPages } from './exportPortfolioPdf.js';
import { deliverBlobDownload } from './portfolioExportHelpers.js';

const HIGH_DPI_JPEG_W = 1240;
const HIGH_DPI_JPEG_H = 1754;
const HIGH_DPI_JPEG_QUALITY = 0.92;

/**
 * Renders every lookbook page (cover + case pages) at high-DPI JPEG (0.92 quality)
 * and bundles them into `DentStory-Portfolio-JPEG.zip`.
 */
export async function exportPortfolioJpeg({
  portfolio = {},
  cases = [],
  totalCasesCount,
  slug,
  isArabic = false,
  onProgress,
}) {
  const { pages, exportedCases, totalPages } = await renderPortfolioLookbookPages({
    portfolio,
    cases,
    totalCasesCount,
    slug,
    isArabic,
    widthPx: HIGH_DPI_JPEG_W,
    heightPx: HIGH_DPI_JPEG_H,
    jpegQuality: HIGH_DPI_JPEG_QUALITY,
    onProgress,
  });

  const zip = new JSZip();
  pages.forEach((page, index) => {
    const pageNum = String(index + 1).padStart(2, '0');
    const name = index === 0 ? `${pageNum}-Cover.jpg` : `${pageNum}-Clinical-Cases.jpg`;
    zip.file(name, page.jpegBytes, { binary: true });
  });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const fileName = 'DentStory-Portfolio-JPEG.zip';
  deliverBlobDownload(zipBlob, fileName);

  return { fileName, pageCount: totalPages, exportedCasesCount: exportedCases.length };
}
