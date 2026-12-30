import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  Minus,
  Search,
  CheckCircle2,
  Trash2,
  AlertOctagon,
  Car,
  Eye,
  MapPin,
  Calculator
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { useToast } from '../../context/ToastContext';

// Atomic Design Components
import { Button } from '../../components/atoms/Button';
import { Input } from '../../components/atoms/Input';
import { Select } from '../../components/atoms/Select';
import { Card } from '../../components/atoms/Card';
import { IconButton } from '../../components/atoms/IconButton';
import { StockStatusBadge } from '../../components/atoms/Badge';
import { FormField } from '../../components/molecules/FormField';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { ApiErrorState } from '../../components/molecules/ApiErrorState';
import { Modal } from '../../components/organisms/Modal';
import { TransactionDetailModal } from '../../components/organisms/TransactionDetailModal';
import { DataTable } from '../../components/organisms/DataTable';
import { PageHeader } from '../../components/templates/PageHeader';

export const OutgoingStock = () => {
  const {
    spareParts,
    locations,
    transactions,
    recordOutgoingStock,
    deleteTransaction,
    queries,
    isMutating,
  } = useStock();

  const { showSuccess, showError } = useToast();
  const routeLocation = useLocation();

  const initialPartId = routeLocation.state?.selectedPartId || (spareParts[0]?.id || '');

  const [formData, setFormData] = useState({
    sparePartId: initialPartId,
    customerVehicle: '',
    quantity: '1',
    unitPrice: '',
    referenceNo: `SRV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
    date: new Date().toISOString().split('T')[0],
    time: new Date().toTimeString().slice(0, 5),
    notes: 'Penggantian suku cadang servis berkala',
    handledBy: 'Mekanik Danu',
  });

  useEffect(() => {
    if (!formData.sparePartId && spareParts.length > 0) {
      const available = spareParts.find((p) => Number(p.stock) > 0) || spareParts[0];
      setFormData((prev) => ({
        ...prev,
        sparePartId: available.id,
      }));
    }
  }, [spareParts, formData.sparePartId]);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 5;
  const [businessError, setBusinessError] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [activeTrx, setActiveTrx] = useState(null);

  const selectedPart = spareParts.find((p) => p.id === formData.sparePartId) || spareParts[0];
  const selectedLocation = selectedPart
    ? locations.find((l) => l.id === selectedPart.locationId)
    : null;
  const qtyNum = Number(formData.quantity) || 0;
  const effectiveUnitPrice = Number(formData.unitPrice) || Number(selectedPart?.sellPrice) || 0;
  const projectedTotal = Math.max(0, qtyNum) * effectiveUnitPrice;
  const projectedRemaining = (Number(selectedPart?.stock) || 0) - qtyNum;
  const exceedsStock = Boolean(selectedPart && qtyNum > Number(selectedPart.stock));

  const handlePartChange = (partId) => {
    const part = spareParts.find((p) => p.id === partId);
    setFormData((prev) => ({
      ...prev,
      sparePartId: partId,
      unitPrice: part ? String(part.sellPrice) : '',
    }));
  };

  const outgoingTransactions = transactions.filter((t) => t.type === 'OUT');
  const filteredTransactions = outgoingTransactions.filter((t) => {
    return (
      t.sparePartName?.toLowerCase().includes(search.toLowerCase()) ||
      t.referenceNo?.toLowerCase().includes(search.toLowerCase()) ||
      t.customerVehicle?.toLowerCase().includes(search.toLowerCase()) ||
      t.id?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusinessError('');
    if (!formData.sparePartId) {
      const msg = 'Pilih spare part yang akan dikeluarkan.';
      setBusinessError(msg);
      showError('Gagal', msg);
      return;
    }
    const qty = Number(formData.quantity);
    if (isNaN(qty) || qty <= 0) {
      const msg = 'Jumlah barang keluar harus minimal 1 unit.';
      setBusinessError(msg);
      showError('Jumlah Tidak Valid', msg);
      return;
    }

    if (!selectedPart || Number(selectedPart.stock) < qty) {
      const msg = `Stok ${selectedPart?.name} saat ini hanya tersisa ${selectedPart?.stock} ${selectedPart?.unit}. Anda meminta ${qty} unit.`;
      setBusinessError(msg);
      showError('Pengeluaran Ditolak (Stok Tidak Cukup)', msg);
      return;
    }

    if (!formData.customerVehicle.trim()) {
      const msg = 'Plat nomor kendaraan atau keperluan servis wajib diisi.';
      setBusinessError(msg);
      showError('Validasi Gagal', msg);
      return;
    }

    try {
      const price = Number(formData.unitPrice) || selectedPart?.sellPrice || 0;
      await recordOutgoingStock({
        ...formData,
        quantity: qty,
        unitPrice: price,
      });

      showSuccess(
        'Barang Keluar Berhasil!',
        `${qty} ${selectedPart?.unit} ${selectedPart?.name} telah dikeluarkan dari gudang.`
      );

      setFormData((prev) => ({
        ...prev,
        quantity: '1',
        customerVehicle: '',
        referenceNo: `SRV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
        notes: 'Penggantian suku cadang servis berkala',
      }));
    } catch (err) {
      const msg = err.userMessage || err.message;
      setBusinessError(msg);
      showError('Pengeluaran Ditolak', msg);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeTrx) return;
    try {
      await deleteTransaction(activeTrx.id);
      showSuccess(
        'Transaksi Dibatalkan',
        `Catatan barang keluar ${activeTrx.id} dibatalkan dan stok dikembalikan ke rak.`
      );
      setIsDeleteModalOpen(false);
    } catch (err) {
      showError('Gagal Membatalkan', err.userMessage || err.message);
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedTransactions = filteredTransactions.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const historyColumns = [
    {
      header: 'No. Bukti',
      key: 'referenceNo',
      render: (trx) => (
        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
          {trx.referenceNo || trx.id}
        </span>
      ),
    },
    {
      header: 'Suku Cadang',
      key: 'sparePartName',
      render: (trx) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white leading-tight">
            {trx.sparePartName}
          </div>
          <div className="text-[11px] text-slate-400">{trx.category}</div>
        </div>
      ),
    },
    {
      header: 'Nopol / Pelanggan',
      key: 'customerVehicle',
      className: 'text-xs font-medium text-slate-700 dark:text-slate-300',
      render: (trx) => trx.customerVehicle || 'Servis Umum',
    },
    {
      header: 'Jumlah',
      key: 'quantity',
      align: 'center',
      render: (trx) => (
        <span className="font-black text-red-600 dark:text-red-400">
          -{trx.quantity}
        </span>
      ),
    },
    {
      header: 'Total Nilai',
      key: 'totalAmount',
      render: (trx) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          Rp {((trx.totalAmount) || (trx.quantity * trx.unitPrice)).toLocaleString('id-ID')}
        </span>
      ),
    },
    {
      header: 'Mekanik',
      key: 'handledBy',
      className: 'text-xs text-slate-500',
    },
    {
      header: 'Tanggal',
      key: 'date',
      render: (trx) => (
        <span className="text-xs text-slate-500">
          {trx.date} <span className="text-[10px] text-slate-400">{trx.time}</span>
        </span>
      ),
    },
    {
      header: 'Aksi',
      key: 'actions',
      align: 'right',
      render: (trx) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton
            icon={Eye}
            variant="blue"
            title="Lihat Detail Transaksi"
            onClick={() => {
              setActiveTrx(trx);
              setIsDetailModalOpen(true);
            }}
          />
          <IconButton
            icon={Trash2}
            variant="danger"
            title="Batalkan & Kembalikan ke Stok"
            onClick={() => {
              setActiveTrx(trx);
              setIsDeleteModalOpen(true);
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        icon={ArrowUpRight}
        title="Pengeluaran Barang Keluar (Outbound)"
        subtitle="Catat pemakaian suku cadang untuk servis motor pelanggan atau penjualan counter bengkel."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Pengeluaran - Spacious 5 Columns */}
        <Card padding="p-6 sm:p-7" className="xl:col-span-5">
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
            <div className="w-10 h-10 rounded-2xl bg-red-50 dark:bg-red-950/60 text-red-600 flex items-center justify-center font-bold">
              <Minus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Form Pengeluaran</h2>
              <p className="text-xs text-slate-400">Pengurangan stok suku cadang</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4.5">
            {businessError && (
              <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
                <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <div>
                  <strong className="block">Transaksi Ditolak (Aturan Bisnis):</strong>
                  <span>{businessError}</span>
                </div>
              </div>
            )}
            <FormField label="Pilih Suku Cadang" required>
              <Select
                value={formData.sparePartId}
                onChange={(e) => handlePartChange(e.target.value)}
              >
                {spareParts.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                    {p.name} {p.stock <= 0 ? '(HABIS)' : `(Stok: ${p.stock} ${p.unit})`}
                  </option>
                ))}
              </Select>
            </FormField>

            {selectedPart && (
              <div
                className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
                  selectedPart.stock <= 0 || exceedsStock
                    ? 'bg-red-50/70 border-red-200 dark:bg-red-500/10 dark:border-red-500/25'
                    : selectedPart.stock <= selectedPart.minStock
                    ? 'bg-amber-50/70 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/25'
                    : 'bg-slate-50 border-slate-200/80 dark:bg-[#0B0F17]/80 dark:border-slate-800'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Stok Tersedia:</span>
                  <div className="flex items-center gap-2">
                    <strong
                      className={`text-sm font-black ${
                        selectedPart.stock <= 0
                          ? 'text-red-600'
                          : selectedPart.stock <= selectedPart.minStock
                          ? 'text-amber-600'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {selectedPart.stock} {selectedPart.unit}
                    </strong>
                    <StockStatusBadge status={selectedPart.status} size="sm" />
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Lokasi Rak:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {selectedLocation?.name || 'Gudang'}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    <Calculator className="w-3.5 h-3.5 text-red-500" />
                    <span>Hitung Otomatis</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Estimasi Sisa Stok:</span>
                    <strong className={exceedsStock ? 'text-red-600' : 'text-slate-900 dark:text-white'}>
                      {exceedsStock
                        ? `${projectedRemaining} ${selectedPart.unit} (Melebihi Stok!)`
                        : `${projectedRemaining} ${selectedPart.unit}`}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Nilai Keluar:</span>
                    <strong className="text-slate-900 dark:text-white">
                      Rp {projectedTotal.toLocaleString('id-ID')}
                    </strong>
                  </div>
                </div>

                {selectedPart.stock <= 0 && (
                  <div className="flex items-center gap-1.5 text-xs text-red-600 font-bold pt-1">
                    <AlertOctagon className="w-4 h-4 flex-shrink-0" />
                    <span>Barang ini sedang habis! Tidak dapat dikeluarkan.</span>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Jumlah Keluar" required>
                <Input
                  type="number"
                  disabled={!selectedPart || selectedPart.stock <= 0}
                  value={formData.quantity}
                  onChange={(e) => {
                    setBusinessError('');
                    setFormData({ ...formData, quantity: e.target.value });
                  }}
                />
              </FormField>

              <FormField label="Harga Jual Satuan">
                <Input
                  type="number"
                  min="0"
                  value={formData.unitPrice || selectedPart?.sellPrice || ''}
                  onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                  placeholder={String(selectedPart?.sellPrice || 0)}
                />
              </FormField>
            </div>

            <FormField label="Nopol / Keperluan Servis" required>
              <Input
                required
                value={formData.customerVehicle}
                onChange={(e) => setFormData({ ...formData, customerVehicle: e.target.value })}
                placeholder="Contoh: B 1234 XYZ (Honda Vario 125)"
                icon={Car}
              />
            </FormField>

            <FormField label="Mekanik / Teknisi">
              <Select
                value={formData.handledBy}
                onChange={(e) => setFormData({ ...formData, handledBy: e.target.value })}
              >
                <option value="Mekanik Danu">Mekanik Danu (Servis Ringan / Matic)</option>
                <option value="Mekanik Gilang">Mekanik Gilang (Kelistrikan & Injeksi)</option>
                <option value="Mekanik Wahyu">Mekanik Wahyu (Turun Mesin & CVT)</option>
                <option value="Kasir Penjualan Langsung">Kasir Penjualan Langsung Counter</option>
              </Select>
            </FormField>

            <FormField label="No. Bukti Servis">
              <Input
                value={formData.referenceNo}
                onChange={(e) => setFormData({ ...formData, referenceNo: e.target.value })}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Tanggal">
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                />
              </FormField>

              <FormField label="Jam">
                <Input
                  type="time"
                  value={formData.time}
                  onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                />
              </FormField>
            </div>

            <FormField label="Catatan Servis">
              <textarea
                rows="2"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full p-3 text-xs sm:text-sm bg-slate-50 dark:bg-[#0B0F17]/90 border border-slate-200/90 dark:border-slate-800 rounded-2xl focus:outline-none focus:ring-2 focus:ring-red-500/20 dark:focus:ring-red-500/10 focus:border-red-500 dark:focus:border-red-500/80 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
              />
            </FormField>

            <Button
              type="submit"
              variant="danger"
              size="md"
              icon={CheckCircle2}
              disabled={!selectedPart || selectedPart.stock <= 0}
              className="w-full h-11 text-sm font-bold"
            >
              Keluarkan Barang & Kurangi Stok
            </Button>
          </form>
        </Card>

        {/* Right Column: Riwayat Barang Keluar DataTable Organism - Spacious 7 Columns */}
        <Card padding="p-6 sm:p-7" className="xl:col-span-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Riwayat Transaksi Barang Keluar</span>
                <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400">
                  {filteredTransactions.length}
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Log pemakaian suku cadang bengkel</p>
            </div>

            <div className="w-full sm:w-64">
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari part, nopol, bukti..."
                icon={Search}
              />
            </div>
          </div>

          {queries?.transactions?.isError ? (
            <ApiErrorState
              title="Gagal Memuat Riwayat Transaksi"
              message={queries.transactions.error?.userMessage || 'Server API tidak merespons.'}
              onRetry={() => queries.transactions.refetch()}
            />
          ) : (
            <DataTable
              columns={historyColumns}
              data={paginatedTransactions}
              isLoading={Boolean(queries?.transactions?.isLoading) || isMutating}
              pagination={{
                page: safePage,
                pageSize: PAGE_SIZE,
                totalItems: filteredTransactions.length,
                totalPages,
                onPageChange: setPage,
              }}
              emptyTitle="Belum ada transaksi barang keluar"
              emptyDescription="Gunakan formulir di sebelah kiri untuk mencatat penggunaan suku cadang kendaraan."
            />
          )}
        </Card>
      </div>

      {/* Modal Detail Transaksi Berelasi */}
      <TransactionDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        transaction={activeTrx}
      />

      {/* Modal Confirm Rollback */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Batalkan Transaksi Keluar?"
        maxWidth="max-w-md"
      >
        <ConfirmDialog
          message={`Membatalkan pengeluaran ${activeTrx?.referenceNo} akan otomatis menambah kembali stok ${activeTrx?.sparePartName} sebanyak +${activeTrx?.quantity} unit ke dalam gudang.`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setIsDeleteModalOpen(false)}
          confirmText="Batalkan & Kembalikan Stok"
        />
      </Modal>
    </div>
  );
};
