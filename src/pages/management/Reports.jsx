import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileBarChart2,
  Printer,
  Download,
  DollarSign,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Eye,
  Package,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useStock } from '../../context/StockContext';
import { useToast } from '../../context/ToastContext';

// Atomic Design Components
import { Button } from '../../components/atoms/Button';
import { Card } from '../../components/atoms/Card';
import { IconButton } from '../../components/atoms/IconButton';
import { ProgressBar } from '../../components/atoms/ProgressBar';
import { TransactionBadge } from '../../components/atoms/Badge';
import { ApiErrorState } from '../../components/molecules/ApiErrorState';
import { DataTable } from '../../components/organisms/DataTable';
import { TransactionDetailModal } from '../../components/organisms/TransactionDetailModal';
import { PageHeader } from '../../components/templates/PageHeader';
import { FilterToolbar } from '../../components/templates/FilterToolbar';

export const Reports = () => {
  const { stats, spareParts, categories, transactions, settings, queries } = useStock();
  const { showSuccess } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTrx, setActiveTrx] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const PAGE_SIZE = 6;

  // URL-Synced Dynamic Table & Report Parameters
  const search = searchParams.get('q') || '';
  const selectedCategory = searchParams.get('category') || 'Semua';
  const typeParam = searchParams.get('type');
  const selectedType = typeParam && ['IN', 'OUT'].includes(typeParam) ? typeParam : 'Semua';
  const sortField = searchParams.get('sort') || 'date';
  const sortOrder = searchParams.get('order') === 'asc' ? 'asc' : 'desc';
  const rawPage = parseInt(searchParams.get('page') || '1', 10);
  const currentPage = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;

  const updateReportParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (
        val === undefined ||
        val === null ||
        val === '' ||
        val === 'Semua' ||
        (key === 'page' && Number(val) <= 1)
      ) {
        next.delete(key);
      } else {
        next.set(key, String(val));
      }
    });
    if (resetPage && !('page' in updates)) {
      next.delete('page');
    }
    setSearchParams(next, { replace: true });
  };

  // Filtered & sorted transactions from API (shared scope for Summary, Chart, and Table)
  const filteredTransactions = useMemo(() => {
    const dir = sortOrder === 'desc' ? -1 : 1;
    const q = search.trim().toLowerCase();

    return transactions
      .filter((t) => {
        const matchesCategory =
          selectedCategory === 'Semua' || t.category === selectedCategory;
        const matchesType = selectedType === 'Semua' || t.type === selectedType;
        const matchesSearch =
          !q ||
          t.sparePartName?.toLowerCase().includes(q) ||
          t.referenceNo?.toLowerCase().includes(q) ||
          t.supplierName?.toLowerCase().includes(q) ||
          t.customerVehicle?.toLowerCase().includes(q) ||
          t.handledBy?.toLowerCase().includes(q) ||
          t.id?.toLowerCase().includes(q);

        return matchesCategory && matchesType && matchesSearch;
      })
      .sort((a, b) => {
        if (sortField === 'date') {
          const dateA = `${a.date || ''} ${a.time || ''}`;
          const dateB = `${b.date || ''} ${b.time || ''}`;
          return dateA.localeCompare(dateB) * dir;
        }
        if (sortField === 'sparePartName') {
          return (a.sparePartName || '').localeCompare(b.sparePartName || '') * dir;
        }
        if (sortField === 'quantity') {
          return (Number(a.quantity || 0) - Number(b.quantity || 0)) * dir;
        }
        if (sortField === 'totalAmount') {
          const totA = Number(a.totalAmount) || Number(a.quantity) * Number(a.unitPrice || 0);
          const totB = Number(b.totalAmount) || Number(b.quantity) * Number(b.unitPrice || 0);
          return (totA - totB) * dir;
        }
        return 0;
      });
  }, [transactions, search, selectedCategory, selectedType, sortField, sortOrder]);

  // Dynamic Summary Metrics matching the exact same API transaction scope
  const reportSummary = useMemo(() => {
    const inTrx = filteredTransactions.filter((t) => t.type === 'IN');
    const outTrx = filteredTransactions.filter((t) => t.type === 'OUT');

    const totalInQty = inTrx.reduce((s, t) => s + (Number(t.quantity) || 0), 0);
    const totalOutQty = outTrx.reduce((s, t) => s + (Number(t.quantity) || 0), 0);

    const totalInValue = inTrx.reduce(
      (s, t) => s + (Number(t.totalAmount) || Number(t.quantity) * Number(t.unitPrice || 0)),
      0
    );
    const totalOutValue = outTrx.reduce(
      (s, t) => s + (Number(t.totalAmount) || Number(t.quantity) * Number(t.unitPrice || 0)),
      0
    );

    return {
      totalCount: filteredTransactions.length,
      inCount: inTrx.length,
      outCount: outTrx.length,
      totalInQty,
      totalOutQty,
      totalInValue,
      totalOutValue,
    };
  }, [filteredTransactions]);

  // Chart Data aggregated directly from filteredTransactions by date (sorted ascending chronologically)
  const chartData = useMemo(() => {
    const grouped = {};
    filteredTransactions.forEach((trx) => {
      const key = trx.date || 'Lainnya';
      if (!grouped[key]) {
        grouped[key] = {
          date: key,
          masukUnit: 0,
          keluarUnit: 0,
          masukNilai: 0,
          keluarNilai: 0,
        };
      }
      const qty = Number(trx.quantity) || 0;
      const val = Number(trx.totalAmount) || qty * Number(trx.unitPrice || 0);
      if (trx.type === 'IN') {
        grouped[key].masukUnit += qty;
        grouped[key].masukNilai += val;
      } else {
        grouped[key].keluarUnit += qty;
        grouped[key].keluarNilai += val;
      }
    });

    return Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredTransactions]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, safePage]);

  const outgoingQuantitiesByPart = transactions
    .filter((t) => t.type === 'OUT')
    .reduce((acc, t) => {
      acc[t.sparePartId] = (acc[t.sparePartId] || 0) + Number(t.quantity);
      return acc;
    }, {});

  const fastMovingParts = [...spareParts]
    .map((p) => ({
      ...p,
      soldCount: outgoingQuantitiesByPart[p.id] || 0,
    }))
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 5);

  const estimatedProfit = Math.max(0, stats.totalPotentialValue - stats.totalAssetValue);
  const profitMarginPercent =
    stats.totalAssetValue > 0
      ? Math.round((estimatedProfit / stats.totalAssetValue) * 100)
      : 0;

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = 'ID Transaksi,Tipe,Suku Cadang,Kategori,Jumlah,Harga Satuan,Total,Tanggal,Referensi,Penanggung Jawab\n';
    const rows = filteredTransactions
      .map(
        (t) =>
          `"${t.id}","${t.type === 'IN' ? 'Barang Masuk' : 'Barang Keluar'}","${(t.sparePartName || '').replace(/"/g, '""')}","${t.category}",${t.quantity},${t.unitPrice},${t.totalAmount || t.quantity * t.unitPrice},"${t.date}","${t.referenceNo || ''}","${t.handledBy || ''}"`
      )
      .join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan_BengkelStock_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    showSuccess('Laporan Diunduh', 'Rekap mutasi transaksi berhasil diekspor ke file CSV.');
  };

  const mutationColumns = [
    {
      header: 'No. Transaksi',
      key: 'referenceNo',
      render: (trx) => (
        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
          {trx.referenceNo || trx.id}
        </span>
      ),
    },
    {
      header: 'Tipe',
      key: 'type',
      render: (trx) => <TransactionBadge type={trx.type} />,
    },
    {
      header: 'Suku Cadang',
      key: 'sparePartName',
      render: (trx) => (
        <div>
          <span className="font-semibold text-slate-900 dark:text-white block">
            {trx.sparePartName}
          </span>
          <span className="text-[11px] text-slate-400">{trx.category}</span>
        </div>
      ),
    },
    {
      header: 'Qty',
      key: 'quantity',
      align: 'center',
      render: (trx) => (
        <span
          className={`font-black ${
            trx.type === 'IN' ? 'text-emerald-600' : 'text-red-600'
          }`}
        >
          {trx.type === 'IN' ? `+${trx.quantity}` : `-${trx.quantity}`}
        </span>
      ),
    },
    {
      header: 'Total Nilai',
      key: 'totalAmount',
      render: (trx) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white">
          Rp {(trx.totalAmount || trx.quantity * trx.unitPrice).toLocaleString('id-ID')}
        </span>
      ),
    },
    {
      header: 'Pihak / Nopol',
      key: 'contact',
      render: (trx) => trx.supplierName || trx.customerVehicle || '-',
      className: 'text-xs text-slate-500 max-w-[180px] truncate',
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
      header: 'Detail',
      key: 'actions',
      align: 'right',
      render: (trx) => (
        <IconButton
          icon={Eye}
          variant="blue"
          title="Lihat Detail Transaksi & Relasi"
          onClick={() => {
            setActiveTrx(trx);
            setIsDetailModalOpen(true);
          }}
        />
      ),
    },
  ];

  const sortOptions = [
    { value: 'date', label: 'Urut: Tanggal' },
    { value: 'sparePartName', label: 'Urut: Suku Cadang' },
    { value: 'quantity', label: 'Urut: Jumlah (Unit)' },
    { value: 'totalAmount', label: 'Urut: Total Nilai (Rp)' },
  ];

  if (queries?.transactions?.isError) {
    return (
      <div className="pb-12">
        <ApiErrorState
          title="Gagal Memuat Data Laporan dari API"
          message={queries.transactions.error?.userMessage || 'Pastikan server API aktif.'}
          onRetry={() => queries.transactions.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 print:p-0 print:space-y-4">
      {/* PageHeader Template */}
      <PageHeader
        icon={FileBarChart2}
        title="Laporan Stok & Transaksi Gudang"
        subtitle="Rekapitulasi transaksi langsung dari API, visualisasi chart pergerakan, dan valuasi aset bengkel."
        actions={
          <div className="flex items-center gap-2.5 sm:gap-3 whitespace-nowrap flex-nowrap">
            <Button
              variant="secondary"
              size="sm"
              icon={Download}
              onClick={handleExportCSV}
              className="whitespace-nowrap"
            >
              Ekspor Rekap CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Printer}
              onClick={handlePrint}
              className="whitespace-nowrap"
            >
              Cetak / Print Laporan
            </Button>
          </div>
        }
      />

      {/* Official Print Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-2xl font-black text-slate-900">{settings.workshopName}</h1>
        <p className="text-xs text-slate-600">{settings.workshopAddress} | Telp: {settings.workshopPhone}</p>
        <div className="mt-2 text-sm font-bold text-slate-800">
          LAPORAN REKAPITULASI INVENTARIS & LOGISTIK GUDANG
        </div>
        <p className="text-xs text-slate-500">Dicetak pada: {new Date().toLocaleString('id-ID')}</p>
      </div>

      {/* 4 Live Transaction & Valuation Summary Cards (synced with API scope) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-5">
          <div className="flex items-center justify-between text-slate-400 mb-2 gap-2">
            <span className="text-xs font-bold uppercase tracking-wider truncate">
              Total Transaksi (Scope)
            </span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
            {reportSummary.totalCount} transaksi
          </div>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            {reportSummary.inCount} Masuk • {reportSummary.outCount} Keluar
          </p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between text-slate-400 mb-2 gap-2">
            <span className="text-xs font-bold uppercase tracking-wider truncate">
              Total Barang Masuk
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 leading-tight">
            +{reportSummary.totalInQty.toLocaleString('id-ID')} unit
          </div>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            Nilai Beli: Rp {reportSummary.totalInValue.toLocaleString('id-ID')}
          </p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between text-slate-400 mb-2 gap-2">
            <span className="text-xs font-bold uppercase tracking-wider truncate">
              Total Barang Keluar
            </span>
            <div className="w-8 h-8 rounded-xl bg-red-50 dark:bg-red-500/10 flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-red-600 dark:text-red-400 leading-tight">
            -{reportSummary.totalOutQty.toLocaleString('id-ID')} unit
          </div>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            Omset Keluar: Rp {reportSummary.totalOutValue.toLocaleString('id-ID')}
          </p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between text-slate-400 mb-2 gap-2">
            <span className="text-xs font-bold uppercase tracking-wider truncate">
              Valuasi Aset Gudang
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/10 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
            Rp {stats.totalAssetValue.toLocaleString('id-ID')}
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mt-1 truncate">
            Est. Laba: Rp {estimatedProfit.toLocaleString('id-ID')} (+{profitMarginPercent}%)
          </p>
        </Card>
      </div>

      {/* Report Chart derived directly from API transactions */}
      <Card padding="p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-red-600" />
              <span>Grafik Arus Transaksi Barang Masuk vs Keluar per Tanggal</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Satuan: Jumlah Unit per Tanggal Transaksi (dihitung langsung dari data transaksi API aktif)
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-auto">
            Cakupan: {filteredTransactions.length} Transaksi
          </span>
        </div>

        {chartData.length > 0 ? (
          <div className="h-72 sm:h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 5, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.6} />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
                  label={{
                    value: 'Tanggal Transaksi',
                    position: 'insideBottom',
                    offset: -12,
                    fill: '#94A3B8',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
                  label={{
                    value: 'Jumlah (Unit)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#94A3B8',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const row = payload[0]?.payload;
                      return (
                        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3.5 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 text-xs space-y-1.5">
                          <p className="font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1">
                            Tanggal: {label}
                          </p>
                          <div className="flex justify-between gap-6 text-emerald-600 dark:text-emerald-400">
                            <span>Barang Masuk:</span>
                            <strong>
                              +{row.masukUnit} unit (Rp {row.masukNilai.toLocaleString('id-ID')})
                            </strong>
                          </div>
                          <div className="flex justify-between gap-6 text-red-600 dark:text-red-400">
                            <span>Barang Keluar:</span>
                            <strong>
                              -{row.keluarUnit} unit (Rp {row.keluarNilai.toLocaleString('id-ID')})
                            </strong>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend
                  verticalAlign="top"
                  height={34}
                  formatter={(value) => (
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {value}
                    </span>
                  )}
                />
                <Bar
                  dataKey="masukUnit"
                  name="Barang Masuk (Unit)"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  dataKey="keluarUnit"
                  name="Barang Keluar (Unit)"
                  fill="#DC2626"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="py-12 text-center text-xs text-slate-400">
            Tidak ada data transaksi untuk ditampilkan pada grafik dengan filter saat ini.
          </div>
        )}
      </Card>

      {/* URL-Synced Dynamic Filter & Sorting Toolbar for Reports */}
      <div className="print:hidden">
        <FilterToolbar
          search={search}
          onSearchChange={(val) => updateReportParams({ q: val }, true)}
          searchPlaceholder="Cari suku cadang, no. bukti, supplier, atau nopol..."
          categories={categories}
          selectedCategory={selectedCategory}
          onCategoryChange={(val) => updateReportParams({ category: val }, true)}
          statuses={[
            { value: 'IN', label: 'Barang Masuk (IN)' },
            { value: 'OUT', label: 'Barang Keluar (OUT)' },
          ]}
          statusLabel="Semua Tipe"
          selectedStatus={selectedType}
          onStatusChange={(val) => updateReportParams({ type: val }, true)}
          sortOptions={sortOptions}
          selectedSort={sortField}
          onSortChange={(val) => updateReportParams({ sort: val }, true)}
          sortOrder={sortOrder}
          onSortOrderChange={(val) => updateReportParams({ order: val }, true)}
          totalResults={filteredTransactions.length}
          totalItems={transactions.length}
          onResetFilters={() => setSearchParams({}, { replace: true })}
        />
      </div>

      {/* Dynamic Paginated Transaction Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Tabel Riwayat Mutasi Transaksi
            </h2>
            <p className="text-xs text-slate-400">
              Pencarian, urutan ASC/DESC, filter, dan pagination tersinkronisasi dengan parameter URL
            </p>
          </div>
        </div>

        <DataTable
          columns={mutationColumns}
          data={paginatedTransactions}
          isLoading={Boolean(queries?.transactions?.isLoading)}
          pagination={{
            page: safePage,
            pageSize: PAGE_SIZE,
            totalItems: filteredTransactions.length,
            totalPages,
            onPageChange: (nextPage) => updateReportParams({ page: nextPage }, false),
          }}
          emptyTitle="Tidak ada transaksi ditemukan"
          emptyDescription="Ubah kata kunci pencarian atau reset filter untuk melihat seluruh mutasi transaksi."
        />
      </div>

      {/* Row Bottom: Fast-Moving Parts vs Category Valuation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Suku Cadang Terlaris (Fast-Moving)
              </h2>
              <p className="text-xs text-slate-400">
                Item dengan frekuensi pemakaian servis tertinggi
              </p>
            </div>
            <span className="text-xs font-bold text-red-600 bg-red-50 dark:bg-red-950/60 px-2.5 py-1 rounded-xl">
              Top 5
            </span>
          </div>

          <div className="space-y-3">
            {fastMovingParts.map((part, index) => (
              <div
                key={part.id}
                className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-7 h-7 rounded-xl bg-white dark:bg-slate-700 text-slate-700 dark:text-white font-extrabold text-xs flex items-center justify-center shadow-xs shrink-0">
                    #{index + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate" title={part.name}>
                      {part.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      Sisa Stok: <strong className="text-slate-600 dark:text-slate-300 font-semibold">{part.stock} {part.unit}</strong> • Harga: <span className="font-mono">Rp {part.sellPrice.toLocaleString('id-ID')}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 whitespace-nowrap">
                  <span className="px-2.5 py-1 text-xs font-black text-red-600 bg-red-100/60 dark:bg-red-950/60 rounded-xl">
                    {part.soldCount} keluar
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Sebaran Aset per Kategori
              </h2>
              <p className="text-xs text-slate-400">Valuasi stok berdasarkan kelompok komponen</p>
            </div>
          </div>

          <div className="space-y-3.5">
            {categories.map((cat) => {
              const catParts = spareParts.filter((p) => p.category === cat.name);
              const catAssetVal = catParts.reduce(
                (sum, p) => sum + (Number(p.stock) || 0) * (Number(p.purchasePrice) || 0),
                0
              );
              const percent =
                stats.totalAssetValue > 0
                  ? Math.round((catAssetVal / stats.totalAssetValue) * 100)
                  : 0;

              return (
                <div key={cat.id} className="flex items-center gap-3 sm:gap-4 text-xs py-1">
                  <div className="w-36 sm:w-44 shrink-0 min-w-0">
                    <span
                      className="font-semibold text-slate-800 dark:text-white truncate block text-xs"
                      title={`${cat.name} (${catParts.length} item)`}
                    >
                      {cat.name}{' '}
                      <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                        ({catParts.length})
                      </span>
                    </span>
                  </div>
                  <div className="flex-1 min-w-[60px]">
                    <ProgressBar value={percent} max={100} variant="red" size="md" />
                  </div>
                  <div className="shrink-0 text-right font-mono whitespace-nowrap">
                    <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                      {percent}%
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 ml-1.5 hidden sm:inline">
                      (Rp {catAssetVal.toLocaleString('id-ID')})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Modal Detail Transaksi Berelasi */}
      <TransactionDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        transaction={activeTrx}
      />
    </div>
  );
};
