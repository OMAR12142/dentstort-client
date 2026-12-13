import { useEffect, useState, useCallback, useRef } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function ImageLightboxModal({
  isOpen,
  onClose,
  images = [],
  initialIndex = 0,
}) {
  return (
    <AnimatePresence>
      {isOpen && images.length > 0 && (
        <ImageLightboxContent
          key={`${initialIndex}-${images.length}`}
          onClose={onClose}
          images={images}
          initialIndex={initialIndex}
        />
      )}
    </AnimatePresence>
  );
}

function ImageLightboxContent({ onClose, images, initialIndex }) {
  const { t, i18n } = useTranslation('common');
  const isRtl = i18n.language?.startsWith('ar');
  const safeInitial = Math.min(Math.max(0, initialIndex || 0), images.length - 1);

  const [currentIndex, setCurrentIndex] = useState(safeInitial);
  const [direction, setDirection] = useState(0);
  const [scale, setScale] = useState(1);
  const containerRef = useRef(null);

  // Body scroll lock
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  const resetZoom = () => setScale(1);

  const handleNext = useCallback(() => {
    if (currentIndex < images.length - 1) {
      resetZoom();
      setDirection(1);
      setCurrentIndex((prev) => prev + 1);
    }
  }, [currentIndex, images.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      resetZoom();
      setDirection(-1);
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  const zoomIn = () => setScale((prev) => Math.min(prev + 0.5, 4));
  const zoomOut = () => setScale((prev) => Math.max(prev - 0.5, 1));

  // Keyboard navigation adapted for RTL/LTR
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        if (isRtl) handlePrev();
        else handleNext();
      }
      if (e.key === 'ArrowLeft') {
        if (isRtl) handleNext();
        else handlePrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev, onClose, isRtl]);

  // Animation variants adjusted for RTL reading direction
  const dirSign = isRtl ? -1 : 1;
  const variants = {
    enter: (dir) => ({
      x: dir * dirSign > 0 ? 300 : -300,
      opacity: 0,
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
    },
    exit: (dir) => ({
      zIndex: 0,
      x: dir * dirSign < 0 ? 300 : -300,
      opacity: 0,
    }),
  };

  // Drag logic for swipe
  const swipeConfidenceThreshold = 10000;
  const swipePower = (offset, velocity) => Math.abs(offset) * velocity;

  return (
    <Motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 bg-black/90 text-white backdrop-blur-md group"
    >
      {/* Backdrop click to close */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Controls Overlay */}
      <div className="absolute top-4 sm:top-6 end-4 sm:end-6 flex items-center gap-2 z-[210]">
        {/* Zoom Controls */}
        <div className="flex items-center gap-1 bg-white/10 backdrop-blur-md rounded-full p-1 border border-white/15">
          <button
            type="button"
            onClick={zoomOut}
            disabled={scale <= 1}
            className="p-2 rounded-full text-white/75 hover:text-white hover:bg-white/15 transition-colors disabled:opacity-30"
            title={t('lightbox.zoomOut')}
          >
            <ZoomOut size={20} />
          </button>
          <span dir="ltr" className="text-xs font-bold text-white/85 w-10 text-center tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            disabled={scale >= 4}
            className="p-2 rounded-full text-white/75 hover:text-white hover:bg-white/15 transition-colors disabled:opacity-30"
            title={t('lightbox.zoomIn')}
          >
            <ZoomIn size={20} />
          </button>
          <div className="w-[1px] h-4 bg-white/20 mx-1" />
          <button
            type="button"
            onClick={resetZoom}
            disabled={scale === 1}
            className="p-2 rounded-full text-white/75 hover:text-white hover:bg-white/15 transition-colors disabled:opacity-30"
            title={t('lightbox.resetZoom')}
          >
            <Maximize size={20} />
          </button>
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 backdrop-blur-md text-white/80 hover:text-white hover:bg-white/20 transition-colors border border-white/15 focus:outline-none"
          aria-label={t('lightbox.close')}
        >
          <X size={24} />
        </button>
      </div>

      {/* Counter */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-sm text-white/80 z-[210] font-medium tracking-wide pointer-events-none tabular-nums bg-black/40 px-3 py-1 rounded-full border border-white/10">
        {t('lightbox.imageCounter', { current: currentIndex + 1, total: images.length })}
      </div>

      {/* Previous Arrow */}
      {currentIndex > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          className="absolute start-4 sm:start-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white z-[210] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-white/50"
          aria-label={t('lightbox.prevImage')}
        >
          <ChevronLeft size={28} strokeWidth={2.5} className="rtl:rotate-180" />
        </button>
      )}

      {/* Next Arrow */}
      {currentIndex < images.length - 1 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          className="absolute end-4 sm:end-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white z-[210] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-white/50"
          aria-label={t('lightbox.nextImage')}
        >
          <ChevronRight size={28} strokeWidth={2.5} className="rtl:rotate-180" />
        </button>
      )}

      {/* Image Display Area */}
      <div
        ref={containerRef}
        className="relative w-full h-full flex items-center justify-center overflow-hidden z-[205] pointer-events-none"
      >
        <AnimatePresence initial={false} custom={direction}>
          <Motion.img
            key={currentIndex}
            src={images[currentIndex]}
            custom={direction}
            variants={variants}
            initial="enter"
            animate={{
              ...variants.center,
              scale: scale,
            }}
            exit="exit"
            transition={{
              x: { type: 'spring', stiffness: 300, damping: 30 },
              scale: { type: 'spring', stiffness: 200, damping: 25 },
              opacity: { duration: 0.2 },
            }}
            className={`absolute max-w-[90vw] max-h-[85vh] object-contain rounded-lg pointer-events-auto select-none ${
              scale > 1 ? 'cursor-move' : 'cursor-grab active:cursor-grabbing'
            }`}
            drag={scale > 1 ? true : 'x'}
            dragConstraints={scale > 1 ? undefined : { left: 0, right: 0 }}
            dragElastic={0.1}
            onDragEnd={(_, { offset, velocity }) => {
              if (scale > 1) return;
              const swipe = swipePower(offset.x, velocity.x);
              const forwardSwipe = isRtl ? swipe > swipeConfidenceThreshold : swipe < -swipeConfidenceThreshold;
              const backSwipe = isRtl ? swipe < -swipeConfidenceThreshold : swipe > swipeConfidenceThreshold;
              if (forwardSwipe) {
                handleNext();
              } else if (backSwipe) {
                handlePrev();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            draggable={false}
            alt={t('lightbox.imageAlt', { index: currentIndex + 1 })}
          />
        </AnimatePresence>
      </div>
    </Motion.div>
  );
}
