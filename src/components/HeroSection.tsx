import type { EnsembleStats } from '../utils/castLogic';

interface HeroSectionProps {
  isEditMode: boolean;
  stats: EnsembleStats;
  onOpenBatchModal: () => void;
  onExportCast: () => void;
}

export function HeroSection({
  isEditMode,
  stats,
  onOpenBatchModal,
  onExportCast,
}: HeroSectionProps) {
  return (
    <section className="mx-auto max-w-[1040px] px-6 pt-2 pb-4">
      <h1 className="sr-only">The Great Gatsby</h1>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4 text-xs text-slate-200">
        <p className="tracking-wider text-amber-300/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">
          1925 · Tragedy Novel
        </p>

        {isEditMode ? (
          <div className="flex flex-wrap items-center gap-4">
            <span
              data-testid="hero-upload-progress"
              className="font-semibold text-[#FBBF24] tabular-nums"
            >
              {stats.uploadedCount} of {stats.total} Portraits Uploaded
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <button
              type="button"
              onClick={onOpenBatchModal}
              className="text-slate-100 underline underline-offset-4 hover:text-[#FBBF24]"
            >
              Quick Batch Upload All 9
            </button>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <button
              type="button"
              onClick={onExportCast}
              className="text-amber-200 underline underline-offset-4 hover:text-[#FBBF24]"
            >
              Export Cast JSON
            </button>
          </div>
        ) : (
          <p className="text-stone-200/90">
            F. Scott Fitzgerald · Nine-Member Ensemble Study
          </p>
        )}
      </div>
    </section>
  );
}

