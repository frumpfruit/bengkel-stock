import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { defaultSettings } from '../data/initialData';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../api/client';
import { queryKeys } from '../api/queryKeys';
import {
  loginApi,
  fetchSpareParts,
  createSparePartApi,
  updateSparePartApi,
  adjustSparePartStockApi,
  deleteSparePartApi,
  fetchCategories,
  createCategoryApi,
  updateCategoryApi,
  deleteCategoryApi,
  fetchLocations,
  createLocationApi,
  updateLocationApi,
  deleteLocationApi,
  fetchSuppliers,
  createSupplierApi,
  updateSupplierApi,
  deleteSupplierApi,
  fetchTransactions,
  createIncomingTransactionApi,
  createOutgoingTransactionApi,
  deleteTransactionApi,
  fetchSettings,
  updateSettingsApi,
  fetchMovementChart,
  resetSystemDataApi,
  exportSystemDataApi,
  importSystemDataApi,
} from '../api/stockApi';

const StockContext = createContext(null);
const DARK_MODE_KEY = 'bengkel_stock_dark_mode';

export const computePartStatus = (stock, minStock) => {
  const s = Number(stock) || 0;
  const m = Number(minStock) || 0;
  if (s <= 0) return 'Habis';
  if (s <= m) return 'Menipis';
  return 'Aman';
};

export const StockProvider = ({ children }) => {
  const queryClient = useQueryClient();

  // Authentication State (default unauthenticated if no saved token & user)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem(USER_STORAGE_KEY);
      const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (savedUser && savedToken) {
        const parsed = JSON.parse(savedUser);
        if (parsed?.isAuthenticated) return parsed;
      }
    } catch (e) {
      console.error('Failed to parse user session:', e);
    }
    return null;
  });

  const isAuthenticated = Boolean(currentUser?.isAuthenticated);

  const isAdmin = useMemo(() => {
    if (!isAuthenticated) return false;
    const r = (currentUser?.role || '').toLowerCase();
    return r === 'admin' || r.includes('kepala') || r.includes('admin');
  }, [currentUser, isAuthenticated]);

  const isViewer = useMemo(() => {
    return isAuthenticated && !isAdmin;
  }, [isAuthenticated, isAdmin]);

  // Local UI Dark Mode state (persisted independently so Viewer can also toggle theme)
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem(DARK_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem(DARK_MODE_KEY, String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // ================= AUTH ACTIONS =================
  const login = async (email, password, role = 'admin', customName = null) => {
    const res = await loginApi({ email, password, role, name: customName });
    const { user, token } = res;
    setCurrentUser(user);
    try {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch (e) {
      console.error('Failed to persist user session:', e);
    }
    await queryClient.invalidateQueries();
    return user;
  };

  const logout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch (e) {
      console.error('Failed to clear session:', e);
    }
    queryClient.clear();
  };

  // ================= TANSTACK QUERIES =================
  const sparePartsQuery = useQuery({
    queryKey: queryKeys.spareParts,
    queryFn: () => fetchSpareParts(),
    enabled: isAuthenticated,
  });

  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: fetchCategories,
    enabled: isAuthenticated,
  });

  const locationsQuery = useQuery({
    queryKey: queryKeys.locations,
    queryFn: fetchLocations,
    enabled: isAuthenticated,
  });

  const suppliersQuery = useQuery({
    queryKey: queryKeys.suppliers,
    queryFn: fetchSuppliers,
    enabled: isAuthenticated,
  });

  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => fetchTransactions(),
    enabled: isAuthenticated,
  });

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings,
    queryFn: fetchSettings,
    enabled: isAuthenticated,
  });

  const movementChartQuery = useQuery({
    queryKey: queryKeys.movementChart,
    queryFn: fetchMovementChart,
    enabled: isAuthenticated,
  });

  const spareParts = useMemo(() => {
    const raw = sparePartsQuery.data || [];
    return raw.map((part) => ({
      ...part,
      status: part.status || computePartStatus(part.stock, part.minStock),
    }));
  }, [sparePartsQuery.data]);

  const categories = categoriesQuery.data || [];
  const locations = locationsQuery.data || [];
  const suppliers = suppliersQuery.data || [];
  const transactions = transactionsQuery.data || [];
  const movementChartData = movementChartQuery.data || [];
  const settings = useMemo(
    () => ({
      ...defaultSettings,
      ...(settingsQuery.data || {}),
      darkMode,
    }),
    [settingsQuery.data, darkMode]
  );

  // Computed KPIs
  const stats = useMemo(() => {
    const parts = spareParts;
    const totalParts = parts.length;
    const totalStock = parts.reduce((acc, p) => acc + (Number(p.stock) || 0), 0);
    const lowStockParts = parts.filter((p) => p.status === 'Menipis');
    const outOfStockParts = parts.filter((p) => p.status === 'Habis');
    const safeStockParts = parts.filter((p) => p.status === 'Aman');

    const totalSuppliers = suppliers.length;
    const totalAssetValue = parts.reduce(
      (acc, p) => acc + (Number(p.stock) || 0) * (Number(p.purchasePrice) || 0),
      0
    );
    const totalPotentialValue = parts.reduce(
      (acc, p) => acc + (Number(p.stock) || 0) * (Number(p.sellPrice) || 0),
      0
    );

    const totalMasukThisMonth = transactions
      .filter((t) => t.type === 'IN')
      .reduce((sum, t) => sum + (Number(t.quantity) || 0), 0);

    const totalKeluarThisMonth = transactions
      .filter((t) => t.type === 'OUT')
      .reduce((sum, t) => sum + (Number(t.quantity) || 0), 0);

    const totalRestockCount = transactions.filter((t) => t.type === 'IN').length;

    const safePercent = totalParts > 0 ? Math.round((safeStockParts.length / totalParts) * 100) : 0;
    const lowPercent = totalParts > 0 ? Math.round((lowStockParts.length / totalParts) * 100) : 0;
    const outPercent = totalParts > 0 ? Math.round((outOfStockParts.length / totalParts) * 100) : 0;

    return {
      totalParts,
      totalStock,
      lowStockCount: lowStockParts.length,
      outOfStockCount: outOfStockParts.length,
      safeStockCount: safeStockParts.length,
      safePercent,
      lowPercent,
      outPercent,
      totalSuppliers,
      totalAssetValue,
      totalPotentialValue,
      totalMasukThisMonth,
      totalKeluarThisMonth,
      totalRestockCount,
    };
  }, [spareParts, suppliers, transactions]);

  // ================= TANSTACK MUTATIONS =================
  const addSparePartMutation = useMutation({
    mutationFn: createSparePartApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.spareParts });
    },
  });

  const updateSparePartMutation = useMutation({
    mutationFn: updateSparePartApi,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.spareParts });
      queryClient.invalidateQueries({ queryKey: queryKeys.sparePartDetail(variables.id) });
    },
  });

  const deleteSparePartMutation = useMutation({
    mutationFn: deleteSparePartApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.spareParts });
    },
  });

  const adjustStockMutation = useMutation({
    mutationFn: adjustSparePartStockApi,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.spareParts });
      queryClient.invalidateQueries({ queryKey: queryKeys.sparePartDetail(variables.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
    },
  });

  const incomingTrxMutation = useMutation({
    mutationFn: createIncomingTransactionApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      queryClient.invalidateQueries({ queryKey: queryKeys.spareParts });
    },
  });

  const outgoingTrxMutation = useMutation({
    mutationFn: createOutgoingTransactionApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      queryClient.invalidateQueries({ queryKey: queryKeys.spareParts });
    },
  });

  const deleteTrxMutation = useMutation({
    mutationFn: deleteTransactionApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      queryClient.invalidateQueries({ queryKey: queryKeys.spareParts });
    },
  });

  const addCategoryMutation = useMutation({
    mutationFn: createCategoryApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
  });

  const updateCategoryMutation = useMutation({
    mutationFn: updateCategoryApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: deleteCategoryApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
  });

  const addLocationMutation = useMutation({
    mutationFn: createLocationApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.locations }),
  });

  const updateLocationMutation = useMutation({
    mutationFn: updateLocationApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.locations }),
  });

  const deleteLocationMutation = useMutation({
    mutationFn: deleteLocationApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.locations }),
  });

  const addSupplierMutation = useMutation({
    mutationFn: createSupplierApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.suppliers }),
  });

  const updateSupplierMutation = useMutation({
    mutationFn: updateSupplierApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.suppliers }),
  });

  const deleteSupplierMutation = useMutation({
    mutationFn: deleteSupplierApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.suppliers }),
  });

  const updateSettingsMutation = useMutation({
    mutationFn: updateSettingsApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.settings }),
  });

  const resetDemoMutation = useMutation({
    mutationFn: resetSystemDataApi,
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const importDataMutation = useMutation({
    mutationFn: importSystemDataApi,
    onSuccess: () => queryClient.invalidateQueries(),
  });

  // Action wrappers returning Promises
  const addSparePart = (partData) => addSparePartMutation.mutateAsync(partData);
  const updateSparePart = (id, updatedFields) =>
    updateSparePartMutation.mutateAsync({ id, ...updatedFields });
  const deleteSparePart = (id) => deleteSparePartMutation.mutateAsync(id);
  const quickAdjustStock = (id, newStock, reason = 'Penyesuaian Manual') =>
    adjustStockMutation.mutateAsync({ id, newStock, reason });

  const recordIncomingStock = (trx) => incomingTrxMutation.mutateAsync(trx);
  const recordOutgoingStock = (trx) => outgoingTrxMutation.mutateAsync(trx);
  const deleteTransaction = (trxId) => deleteTrxMutation.mutateAsync(trxId);

  const addCategory = (category) => addCategoryMutation.mutateAsync(category);
  const updateCategory = (id, fields) => updateCategoryMutation.mutateAsync({ id, ...fields });
  const deleteCategory = (id) => deleteCategoryMutation.mutateAsync(id);

  const addLocation = (loc) => addLocationMutation.mutateAsync(loc);
  const updateLocation = (id, fields) => updateLocationMutation.mutateAsync({ id, ...fields });
  const deleteLocation = (id) => deleteLocationMutation.mutateAsync(id);

  const addSupplier = (sup) => addSupplierMutation.mutateAsync(sup);
  const updateSupplier = (id, fields) => updateSupplierMutation.mutateAsync({ id, ...fields });
  const deleteSupplier = (id) => deleteSupplierMutation.mutateAsync(id);

  const updateSettings = (newSettings) => updateSettingsMutation.mutateAsync(newSettings);

  const toggleDarkMode = () => {
    setDarkMode((prev) => !prev);
  };

  const resetDemoData = () => resetDemoMutation.mutateAsync();

  const exportDataJSON = async () => {
    const exported = await exportSystemDataApi();
    const jsonStr = JSON.stringify(exported, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BengkelStock_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importDataJSON = async (jsonString) => {
    const parsed = JSON.parse(jsonString);
    if (!parsed.spareParts || !Array.isArray(parsed.spareParts)) {
      throw new Error('Format file JSON tidak valid untuk data BengkelStock.');
    }
    return importDataMutation.mutateAsync(parsed);
  };

  const refetchAll = () => {
    queryClient.invalidateQueries();
  };

  const isLoading =
    sparePartsQuery.isLoading ||
    categoriesQuery.isLoading ||
    locationsQuery.isLoading ||
    suppliersQuery.isLoading ||
    transactionsQuery.isLoading;

  const isError =
    sparePartsQuery.isError ||
    categoriesQuery.isError ||
    locationsQuery.isError ||
    suppliersQuery.isError ||
    transactionsQuery.isError;

  const error =
    sparePartsQuery.error ||
    categoriesQuery.error ||
    locationsQuery.error ||
    suppliersQuery.error ||
    transactionsQuery.error ||
    null;

  return (
    <StockContext.Provider
      value={{
        spareParts,
        categories,
        locations,
        suppliers,
        transactions,
        settings,
        movementChartData,
        stats,
        // Query & Mutation status
        isLoading,
        isError,
        error,
        refetchAll,
        queries: {
          spareParts: sparePartsQuery,
          categories: categoriesQuery,
          locations: locationsQuery,
          suppliers: suppliersQuery,
          transactions: transactionsQuery,
          settings: settingsQuery,
        },
        isMutating:
          addSparePartMutation.isPending ||
          updateSparePartMutation.isPending ||
          deleteSparePartMutation.isPending ||
          adjustStockMutation.isPending ||
          incomingTrxMutation.isPending ||
          outgoingTrxMutation.isPending ||
          deleteTrxMutation.isPending ||
          addCategoryMutation.isPending ||
          updateCategoryMutation.isPending ||
          deleteCategoryMutation.isPending ||
          addLocationMutation.isPending ||
          updateLocationMutation.isPending ||
          deleteLocationMutation.isPending ||
          addSupplierMutation.isPending ||
          updateSupplierMutation.isPending ||
          deleteSupplierMutation.isPending ||
          updateSettingsMutation.isPending ||
          resetDemoMutation.isPending ||
          importDataMutation.isPending,
        // Auth
        currentUser,
        isAuthenticated,
        isAdmin,
        isViewer,
        login,
        logout,
        // Actions
        addSparePart,
        updateSparePart,
        deleteSparePart,
        quickAdjustStock,
        recordIncomingStock,
        recordOutgoingStock,
        deleteTransaction,
        addCategory,
        updateCategory,
        deleteCategory,
        addLocation,
        updateLocation,
        deleteLocation,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        updateSettings,
        toggleDarkMode,
        resetDemoData,
        exportDataJSON,
        importDataJSON,
      }}
    >
      {children}
    </StockContext.Provider>
  );
};

export const useStock = () => {
  const context = useContext(StockContext);
  if (!context) {
    throw new Error('useStock must be used within a StockProvider');
  }
  return context;
};
