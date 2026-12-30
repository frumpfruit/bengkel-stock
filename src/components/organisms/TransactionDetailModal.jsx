import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  MapPin,
  Truck,
  Car,
  User,
  Calendar,
  Calculator,
  ExternalLink,
} from 'lucide-react';
import { queryKeys } from '../../api/queryKeys';
import { fetchTransactionById } from '../../api/stockApi';
import { Modal } from './Modal';
import { TransactionBadge } from '../atoms/Badge';
import { Button } from '../atoms/Button';
import { Skeleton } from '../atoms/Skeleton';

export const TransactionDetailModal = ({ isOpen, onClose, transaction }) => {
  const navigate = useNavigate();
  const trxId = transaction?.id;

  const detailQuery = useQuery({
    queryKey: queryKeys.transactionDetail(trxId),
    queryFn: () => fetchTransactionById(trxId),
    enabled: Boolean(isOpen && trxId),
    initialData: transaction || undefined,
  });

  const trx = detailQuery.data || transaction;
  if (!isOpen || !trx) return null;

  const qty = Number(trx.quantity) || 0;
  const unitPrice = Number(trx.unitPrice) || 0;
  const computedTotal = Number(trx.totalAmount) || qty * unitPrice;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Detail Transaksi ${trx.referenceNo || trx.id}`}
      subtitle="Rincian transaksi beserta relasi data master dan hasil hitung otomatis"
      maxWidth="max-w-xl"
    >
      {detailQuery.isLoading && !trx ? (
        <div className="space-y-3">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {/* Header Banner */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                  trx.type === 'IN'
                    ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60'
                    : 'bg-red-100 text-red-600 dark:bg-red-950/60'
                }`}
              >
                {trx.type === 'IN' ? (
                  <ArrowDownLeft className="w-5 h-5" />
                ) : (
                  <ArrowUpRight className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                  {trx.referenceNo || trx.id}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {trx.date} {trx.time ? `• ${trx.time} WIB` : ''}
                  </span>
                </div>
              </div>
            </div>
            <TransactionBadge type={trx.type} />
          </div>

          {/* Relasi Data Master */}
          <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Relasi Data Master Suku Cadang
              </span>
              {trx.sparePartId && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/inventory/parts/${trx.sparePartId}`);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                >
                  <span>Lihat Spare Part</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-start gap-2.5">
                <Boxes className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <div>
                  <span className="text-slate-400 block">Suku Cadang</span>
                  <strong className="text-slate-900 dark:text-white text-xs">
                    {trx.sparePartName}
                  </strong>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    SKU: <span className="font-mono">{trx.sparePartCode || trx.sparePartId}</span> • {trx.category}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
                <div>
                  <span className="text-slate-400 block">Lokasi Rak & Stok Saat Ini</span>
                  <strong className="text-slate-900 dark:text-white text-xs">
                    {trx.locationName || 'Gudang Utama'}
                  </strong>
                  {trx.currentPartStock !== null && trx.currentPartStock !== undefined && (
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Stok terkini: <strong>{trx.currentPartStock} {trx.unit || 'Pcs'}</strong>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                {trx.type === 'IN' ? (
                  <Truck className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                ) : (
                  <Car className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                )}
                <div>
                  <span className="text-slate-400 block">
                    {trx.type === 'IN' ? 'Supplier / Pemasok' : 'Nopol / Kendaraan Pelanggan'}
                  </span>
                  <strong className="text-slate-900 dark:text-white text-xs">
                    {trx.type === 'IN'
                      ? trx.supplierName || trx.defaultSupplierName || 'Pemasok Umum'
                      : trx.customerVehicle || 'Servis Umum'}
                  </strong>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" />
                <div>
                  <span className="text-slate-400 block">Petugas / Mekanik</span>
                  <strong className="text-slate-900 dark:text-white text-xs">
                    {trx.handledBy || 'Admin Gudang'}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Hasil Hitung Otomatis */}
          <div className="p-4 rounded-2xl bg-red-50/60 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 space-y-2.5">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-bold text-[11px] uppercase tracking-wider">
              <Calculator className="w-4 h-4" />
              <span>Hasil Hitung Otomatis</span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center bg-white/80 dark:bg-slate-900/70 p-3 rounded-xl border border-red-100 dark:border-red-900/40">
              <div>
                <span className="text-[11px] text-slate-400 block">Jumlah ({trx.unit || 'Unit'})</span>
                <strong
                  className={`text-sm font-black ${
                    trx.type === 'IN' ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {trx.type === 'IN' ? `+${qty}` : `-${qty}`}
                </strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Harga Satuan</span>
                <strong className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Rp {unitPrice.toLocaleString('id-ID')}
                </strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Total Nilai</span>
                <strong className="text-sm font-black text-slate-900 dark:text-white">
                  Rp {computedTotal.toLocaleString('id-ID')}
                </strong>
              </div>
            </div>

            {trx.stockBefore !== undefined && trx.stockAfter !== undefined && (
              <div className="flex items-center justify-between text-xs pt-1 text-slate-600 dark:text-slate-300">
                <span>Perubahan Stok Gudang:</span>
                <span className="font-bold">
                  {trx.stockBefore} {trx.unit || 'unit'} →{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {trx.stockAfter} {trx.unit || 'unit'}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {trx.notes && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300">
              <span className="text-[11px] text-slate-400 block mb-0.5">Catatan:</span>
              {trx.notes}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
