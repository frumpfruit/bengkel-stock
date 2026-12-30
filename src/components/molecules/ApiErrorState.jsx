import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { Button } from '../atoms/Button';

export const ApiErrorState = ({
  title = 'Gagal Memuat Data dari API',
  message = 'Terjadi kendala saat mengambil data dari server.',
  onRetry,
  className = '',
}) => {
  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-3xl border border-red-200/80 dark:border-red-900/50 shadow-sm p-8 sm:p-10 text-center ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center mb-4">
        <WifiOff className="w-7 h-7" />
      </div>
      <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <div className="mt-5 flex justify-center">
          <Button variant="primary" size="sm" icon={RefreshCw} onClick={onRetry}>
            Coba Lagi
          </Button>
        </div>
      )}
    </div>
  );
};
