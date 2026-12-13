import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { X, QrCode, Copy, Check, Download, Printer, ExternalLink, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import WhatsAppIcon from '../WhatsAppIcon';
import {
  generateQrMatrix,
  qrMatrixToSvgPath,
  buildQrSvgString,
  downloadPortfolioQrPng,
} from '../../utils/qrCode';

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function PortfolioShareQrModal({
  isOpen,
  onClose,
  publicUrl,
  slug,
  doctorName,
  clinicName,
  isPublished,
}) {
  const { t, i18n } = useTranslation('portfolio');
  const isArabic = i18n.language?.startsWith('ar');
  const [copied, setCopied] = useState(false);

  const qrData = useMemo(() => {
    if (!publicUrl) return null;
    const matrix = generateQrMatrix(publicUrl);
    return {
      size: matrix.size,
      path: qrMatrixToSvgPath(matrix.modules),
    };
  }, [publicUrl]);

  if (!isOpen || !publicUrl) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success(t('shareQr.copiedSuccess', 'Portfolio link copied'));
    } catch {
      toast.error(t('shareQr.copyError', 'Could not copy link'));
    }
  };

  const whatsappText = isArabic
    ? `تصفح الحالات السريرية ومعرض الأعمال لـ ${doctorName}:\n${publicUrl}`
    : `Explore clinical cases and verified portfolio of ${doctorName}:\n${publicUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const handleDownloadPng = async () => {
    try {
      await downloadPortfolioQrPng({
        url: publicUrl,
        doctorName,
        clinicName,
        slug,
      });
      toast.success(t('shareQr.pngDownloaded', 'QR reception card downloaded!'));
    } catch {
      toast.error(t('shareQr.pngFailed', 'Failed to generate QR PNG.'));
    }
  };

  const handlePrintCard = () => {
    const svgMarkup = buildQrSvgString(publicUrl, { margin: 4, fg: '#0F172A', bg: '#FFFFFF' });
    const printWin = window.open('', '_blank', 'width=720,height=900');
    if (!printWin) {
      toast.error(t('shareQr.popupBlocked', 'Please allow pop-ups to print the reception card.'));
      return;
    }

    const dir = isArabic ? 'rtl' : 'ltr';
    const scanPrompt = escapeHtml(
      t('shareQr.printScanPrompt', 'Scan with your phone camera to view verified clinical cases'),
    );
    const cardFooter = escapeHtml(t('shareQr.printFooter', 'Verified Clinical Portfolio · DentStory'));
    const displayUrl = escapeHtml(publicUrl.replace(/^https?:\/\//, ''));

    printWin.document.open();
    printWin.document.write(`<!doctype html>
<html dir="${dir}" lang="${isArabic ? 'ar' : 'en'}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(doctorName)} — QR</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      display: flex;
      min-height: 100vh;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      width: 440px;
      background: #ffffff;
      border: 2px solid #e2e8f0;
      border-top: 8px solid #2589f5;
      border-radius: 24px;
      padding: 36px 32px;
      text-align: center;
    }
    .doctor { font-size: 24px; font-weight: 800; margin-bottom: 6px; color: #0f172a; }
    .clinic { font-size: 14px; font-weight: 600; color: #64748b; margin-bottom: 24px; }
    .qr-wrap {
      width: 260px;
      height: 260px;
      margin: 0 auto 22px;
      padding: 12px;
      border: 1px solid #e2e8f0;
      border-radius: 18px;
      background: #ffffff;
    }
    .qr-wrap svg { width: 100%; height: 100%; display: block; }
    .prompt { font-size: 14px; font-weight: 700; color: #1e293b; margin-bottom: 8px; }
    .url { font-size: 12px; font-weight: 700; color: #2589f5; word-break: break-all; margin-bottom: 18px; direction: ltr; }
    .footer { font-size: 11px; font-weight: 700; color: #94a3b8; letter-spacing: 0.05em; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .card { border-color: #cbd5e1; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="card">
    <h1 class="doctor">${escapeHtml(doctorName)}</h1>
    ${clinicName ? `<p class="clinic">${escapeHtml(clinicName)}</p>` : ''}
    <div class="qr-wrap">${svgMarkup}</div>
    <p class="prompt">${scanPrompt}</p>
    <p class="url">${displayUrl}</p>
    <p class="footer">${cardFooter}</p>
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 180);
    });
  </script>
</body>
</html>`);
    printWin.document.close();
  };

  return (
    <div className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#0B1120]/70 backdrop-blur-sm cursor-pointer"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-qr-modal-title"
        className="relative z-10 w-full max-w-md bg-base-200 border border-neutral-light rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
      >
        <div className="px-5 py-4 border-b border-neutral-light bg-base-100/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <QrCode size={18} />
            </div>
            <div className="min-w-0">
              <h3 id="share-qr-modal-title" className="text-base font-bold text-base-content truncate">
                {t('shareQr.title', 'Share & Reception QR Code')}
              </h3>
              <p className="text-[11px] text-base-content/60 truncate">
                {t('shareQr.subtitle', 'Share your link or print for clinic reception')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-neutral-light hover:bg-base-100 text-base-content/70 hover:text-base-content transition-colors cursor-pointer"
            aria-label={t('public.close', 'Close')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {!isPublished && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-warning/10 border border-warning/30 text-xs text-base-content">
              <AlertTriangle size={16} className="text-warning shrink-0 mt-0.5" />
              <span>
                {t(
                  'shareQr.draftWarning',
                  'Your portfolio is currently a Private Draft. Click "Go Live Now" so patients scanning this QR code can view your cases.',
                )}
              </span>
            </div>
          )}

          {/* QR Code Display — Always crisp white quiet-zone for reliable scanning in Light & Dark themes */}
          {qrData && (
            <div className="flex flex-col items-center justify-center bg-base-100 border border-neutral-light rounded-2xl p-5 text-center space-y-3">
              <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-sm">
                <svg
                  viewBox={`0 0 ${qrData.size + 8} ${qrData.size + 8}`}
                  className="w-44 h-44 sm:w-48 sm:h-48 block"
                  shapeRendering="crispEdges"
                  role="img"
                  aria-label={t('shareQr.qrAriaLabel', { name: doctorName, defaultValue: `QR code for ${doctorName}` })}
                >
                  <rect width={qrData.size + 8} height={qrData.size + 8} fill="#FFFFFF" />
                  <path
                    d={qrData.path}
                    transform="translate(4,4)"
                    fill="#0F172A"
                  />
                </svg>
              </div>
              <div className="space-y-0.5 max-w-full">
                <p className="text-sm font-bold text-base-content truncate">{doctorName}</p>
                {clinicName && (
                  <p className="text-xs text-base-content/60 truncate">{clinicName}</p>
                )}
              </div>
            </div>
          )}

          {/* Direct URL Copy Box */}
          <div className="flex items-center gap-2 bg-base-100 border border-neutral-light rounded-xl p-2 ps-3">
            <span
              dir="ltr"
              className="flex-1 text-xs font-mono font-semibold text-base-content/80 truncate"
            >
              {publicUrl}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-content text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer shrink-0"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? t('editor.copied', 'Copied') : t('shareQr.copyLink', 'Copy')}</span>
            </button>
          </div>

          {/* Primary Share & Export Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-sm"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span>{t('shareQr.shareWhatsapp', 'Share on WhatsApp')}</span>
              <ExternalLink size={12} className="opacity-80 shrink-0" />
            </a>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-base-100 hover:bg-base-300 text-base-content border border-neutral-light text-xs font-bold transition-colors cursor-pointer"
            >
              <Download size={15} className="text-primary shrink-0" />
              <span>{t('shareQr.downloadPng', 'Download QR PNG')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrintCard}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/15 text-primary border border-primary/25 text-xs font-bold transition-colors cursor-pointer"
          >
            <Printer size={15} className="shrink-0" />
            <span>{t('shareQr.printCard', 'Print Clinic Reception Card')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
