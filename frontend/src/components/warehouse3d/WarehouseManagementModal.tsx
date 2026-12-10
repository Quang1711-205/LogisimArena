import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Package,
  FileText,
  Truck,
  Search,
  RefreshCw,
  MapPin,
  Clock,
  CheckCircle2,
  Eye,
  BookOpen,
  Layers,
} from 'lucide-react';
import { api } from '../../services/api';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  teamId: string;
  userName: string;
  userRole?: string;
  initialTab?: number;
  cashBalance: number;
  onRefreshAll: () => void;
  onOpenDispatchModal?: () => void;
  onOpenInboundModal?: () => void;
}

const ORDER_STAGE_MAP: Record<string, { step: number; label: string; badge: string; detail: string }> = {
  NEW: { step: 1, label: 'Chờ lấy hàng', badge: 'bg-slate-100 text-slate-700', detail: 'Đơn mới tiếp nhận, chưa chọn lấy hàng trên kệ' },
  ALLOCATED: { step: 1, label: 'Chờ lấy hàng', badge: 'bg-slate-100 text-slate-700', detail: 'Đã tiếp nhận, chờ robot lấy hàng từ kệ' },
  PICKING: { step: 2, label: 'Đang lấy hàng', badge: 'bg-amber-50 text-amber-700', detail: 'Robot đang lấy hàng từ kệ đưa ra băng chuyền' },
  PICKED: { step: 3, label: 'Đã lấy xong · Chờ KCS', badge: 'bg-sky-50 text-sky-700', detail: 'Đã lấy đủ hàng trên kệ, đang kiểm tra & đóng gói' },
  PACKING: { step: 3, label: 'Đang đóng gói', badge: 'bg-indigo-50 text-indigo-700', detail: 'Đang kiểm tra băng chuyền và đóng gói thùng' },
  READY_TO_SHIP: { step: 4, label: 'Chờ xuất xe', badge: 'bg-teal-50 text-teal-700', detail: 'Hàng đã tập kết tại bãi xuất, chờ gán xe giao' },
  IN_DELIVERY: { step: 4, label: 'Đang giao hàng', badge: 'bg-blue-50 text-blue-700', detail: 'Xe đã rời bến và đang di chuyển tới khách hàng' },
  DELIVERED: { step: 5, label: 'Đã giao xong', badge: 'bg-emerald-50 text-emerald-700', detail: 'Hoàn tất giao hàng thành công tới điểm đích' },
};

const VEHICLE_STATUS_MAP: Record<string, { label: string; cls: string }> = {
  AVAILABLE: { label: 'Sẵn sàng gọi', cls: 'bg-emerald-50 text-emerald-700' },
  AT_DOCK: { label: 'Đã gọi vào Dock', cls: 'bg-amber-50 text-amber-700' },
  LOADING: { label: 'Đang bốc hàng tại Dock', cls: 'bg-amber-50 text-amber-700' },
  IN_TRANSIT: { label: 'Đang giao hàng', cls: 'bg-blue-50 text-blue-700' },
  DISPATCHED: { label: 'Đang giao hàng', cls: 'bg-blue-50 text-blue-700' },
  MAINTENANCE: { label: 'Đang sửa chữa / sự cố', cls: 'bg-rose-50 text-rose-700' },
  BROKEN: { label: 'Gặp sự cố giữa tuyến', cls: 'bg-rose-50 text-rose-700' },
};

const TRIP_STATUS_MAP: Record<string, { label: string; cls: string }> = {
  AT_DOCK: { label: 'Đậu tại Dock · Chờ xuất', cls: 'bg-amber-50 text-amber-700' },
  LOADING: { label: 'Đang bốc hàng', cls: 'bg-amber-50 text-amber-700' },
  DISPATCHED: { label: 'Đang trên tuyến giao', cls: 'bg-blue-50 text-blue-700' },
  COMPLETED: { label: 'Đã hoàn thành giao', cls: 'bg-emerald-50 text-emerald-700' },
  CANCELLED: { label: 'Đã thu hồi về bãi', cls: 'bg-slate-100 text-slate-500' },
};

const QC_STATUS_VI: Record<string, { label: string; cls: string }> = {
  PASSED_QC: { label: 'Đạt kiểm tra', cls: 'bg-emerald-50 text-emerald-700' },
  PENDING_QC: { label: 'Chờ kiểm tra', cls: 'bg-amber-50 text-amber-700' },
  FAILED_QC: { label: 'Hàng lỗi', cls: 'bg-rose-50 text-rose-700' },
};

const getVehicleCapacityText = (v: any) => {
  const parts: string[] = [];
  if (Number(v.maxCartons || 0) > 0) parts.push(`${v.maxCartons} thùng`);
  if (Number(v.maxWeightKg || 0) > 0) parts.push(`${Number(v.maxWeightKg).toLocaleString('vi-VN')} kg`);
  if (Number(v.maxVolumeLiters || 0) > 0) parts.push(`${Number(v.maxVolumeLiters).toLocaleString('vi-VN')} L`);
  return parts.length > 0 ? parts.join(' · ') : 'Tiêu chuẩn';
};

export const WarehouseManagementModal: React.FC<Props> = ({
  isOpen,
  onClose,
  teamId,
  initialTab = 1,
}) => {
  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(
    initialTab === 2 ? 2 : initialTab === 3 ? 3 : 1
  );
  const [loading, setLoading] = useState(false);
  const [warehouseData, setWarehouseData] = useState<{ locations: any[]; inventory: any[] }>({
    locations: [],
    inventory: [],
  });
  const [orders, setOrders] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);

  const [invSearch, setInvSearch] = useState('');
  const [selectedSkuCode, setSelectedSkuCode] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState<'ALL' | 'PENDING' | 'PICKING' | 'STAGE' | 'DELIVERING' | 'DELIVERED'>('ALL');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const fetchData = async () => {
    if (!teamId) return;
    setLoading(true);
    try {
      const [whRes, ordRes, vehRes, tripRes] = await Promise.all([
        api.get(`/teams/${teamId}/warehouse`),
        api.get(`/orders/team/${teamId}`),
        api.get(`/teams/${teamId}/transport/vehicles`),
        api.get(`/teams/${teamId}/transport/trips`).catch(() => ({ data: [] })),
      ]);
      setWarehouseData(whRes.data || { locations: [], inventory: [] });
      setOrders(Array.isArray(ordRes.data) ? ordRes.data : []);
      setVehicles(Array.isArray(vehRes.data) ? vehRes.data : []);
      setTrips(Array.isArray(tripRes.data) ? tripRes.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab === 2 ? 2 : initialTab === 3 ? 3 : 1);
      fetchData();
    }
  }, [isOpen, initialTab, teamId]);

  const locationMap = useMemo(() => {
    const map = new Map<string, any>();
    (warehouseData.locations || []).forEach((loc) => map.set(loc.id, loc));
    return map;
  }, [warehouseData.locations]);

  const groupedInventory = useMemo(() => {
    const groups = new Map<
      string,
      {
        skuCode: string;
        skuName: string;
        category: string;
        shelvedQty: number;
        inboundQty: number;
        totalQty: number;
        earliestDays: number;
        unitCost: number;
        unitPrice: number;
        slots: Array<{
          id: string;
          locationCode: string;
          tier: number;
          isInbound: boolean;
          qty: number;
          daysLeft: number;
          qcStatus: string;
        }>;
      }
    >();

    const nowMs = Date.now();
    (warehouseData.inventory || []).forEach((inv) => {
      const qty = Number(inv.actualQty || 0);
      if (qty <= 0) return;
      const sku = String(inv.skuCode || '');
      const loc = inv.locationId ? locationMap.get(inv.locationId) : null;
      const isInbound = !inv.locationId;
      const expMs = inv.expirationDate ? new Date(inv.expirationDate).getTime() : nowMs + 90 * 86400000;
      const daysLeft = Math.max(0, Math.round((expMs - nowMs) / 86400000));

      let g = groups.get(sku);
      if (!g) {
        g = {
          skuCode: sku,
          skuName: String(inv.skuName || sku),
          category: String(inv.category || 'B'),
          shelvedQty: 0,
          inboundQty: 0,
          totalQty: 0,
          earliestDays: daysLeft,
          unitCost: Number(inv.unitCost || 0),
          unitPrice: Number(inv.unitPrice || 0),
          slots: [],
        };
        groups.set(sku, g);
      }

      g.totalQty += qty;
      if (isInbound) g.inboundQty += qty;
      else g.shelvedQty += qty;
      if (daysLeft < g.earliestDays) g.earliestDays = daysLeft;

      g.slots.push({
        id: inv.id,
        locationCode: loc?.code || 'Bãi nhập',
        tier: Number(inv.tier || 1),
        isInbound,
        qty,
        daysLeft,
        qcStatus: String(inv.inboundQcStatus || (isInbound ? 'PENDING_QC' : 'PASSED_QC')),
      });
    });

    return Array.from(groups.values()).sort((a, b) => a.skuCode.localeCompare(b.skuCode));
  }, [warehouseData.inventory, locationMap]);

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    if (!q) return groupedInventory;
    return groupedInventory.filter(
      (g) =>
        g.skuCode.toLowerCase().includes(q) ||
        g.skuName.toLowerCase().includes(q) ||
        g.slots.some((s) => s.locationCode.toLowerCase().includes(q))
    );
  }, [groupedInventory, invSearch]);

  const selectedSkuDetail = useMemo(
    () => groupedInventory.find((g) => g.skuCode === selectedSkuCode) || null,
    [groupedInventory, selectedSkuCode]
  );

  const inventoryStats = useMemo(() => {
    const totalShelved = groupedInventory.reduce((s, g) => s + g.shelvedQty, 0);
    const totalInbound = groupedInventory.reduce((s, g) => s + g.inboundQty, 0);
    const usedLocationIds = new Set(
      (warehouseData.inventory || [])
        .filter((inv) => inv.locationId && Number(inv.actualQty || 0) > 0)
        .map((inv) => inv.locationId)
    );
    return {
      skuCount: groupedInventory.length,
      totalShelved,
      totalInbound,
      usedLocations: usedLocationIds.size,
      totalLocations: (warehouseData.locations || []).length,
    };
  }, [groupedInventory, warehouseData]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === 'ALL') return true;
      if (orderFilter === 'PENDING') return o.status === 'NEW' || o.status === 'ALLOCATED';
      if (orderFilter === 'PICKING') return o.status === 'PICKING';
      if (orderFilter === 'STAGE') return ['PICKED', 'PACKING', 'READY_TO_SHIP'].includes(o.status);
      if (orderFilter === 'DELIVERING') return o.status === 'IN_DELIVERY';
      if (orderFilter === 'DELIVERED') return o.status === 'DELIVERED';
      return true;
    });
  }, [orders, orderFilter]);

  const orderStats = useMemo(() => {
    const total = orders.length;
    const waitingOrPicking = orders.filter((o) => ['NEW', 'ALLOCATED', 'PICKING'].includes(o.status)).length;
    const packingOrReady = orders.filter((o) => ['PICKED', 'PACKING', 'READY_TO_SHIP'].includes(o.status)).length;
    const delivering = orders.filter((o) => o.status === 'IN_DELIVERY').length;
    const delivered = orders.filter((o) => o.status === 'DELIVERED').length;
    return { total, waitingOrPicking, packingOrReady, delivering, delivered };
  }, [orders]);

  const orderCodeById = useMemo(() => {
    const m = new Map<string, string>();
    orders.forEach((o) => m.set(o.id, o.code));
    return m;
  }, [orders]);

  const activeTripByVehicleId = useMemo(() => {
    const m = new Map<string, any>();
    trips.forEach((tr) => {
      if (tr.vehicleId && !['COMPLETED', 'CANCELLED'].includes(tr.status)) {
        m.set(tr.vehicleId, tr);
      }
    });
    return m;
  }, [trips]);

  const fleetStats = useMemo(() => {
    const total = vehicles.length;
    const available = vehicles.filter((v) => v.status === 'AVAILABLE' && !activeTripByVehicleId.has(v.id)).length;
    const atDock = vehicles.filter((v) => {
      const tr = activeTripByVehicleId.get(v.id);
      return ['AT_DOCK', 'LOADING'].includes(v.status) || (tr && ['AT_DOCK', 'LOADING'].includes(tr.status));
    }).length;
    const inTransit = vehicles.filter((v) => {
      const tr = activeTripByVehicleId.get(v.id);
      return ['IN_TRANSIT', 'DISPATCHED'].includes(v.status) || (tr && tr.status === 'DISPATCHED');
    }).length;
    return { total, available, atDock, inTransit };
  }, [vehicles, activeTripByVehicleId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden text-slate-800">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                  Sổ quản lý kho
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium shrink-0">
                  Theo dõi trực tiếp
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              title="Làm mới dữ liệu"
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/70 flex items-center gap-2 overflow-x-auto shrink-0">
          {[
            { id: 1 as const, label: 'Tồn kho & Vị trí', count: inventoryStats.skuCount, icon: Layers },
            { id: 2 as const, label: 'Đơn hàng & Tiến độ', count: orderStats.total, icon: FileText },
            { id: 3 as const, label: 'Đội xe & Chuyến giao', count: fleetStats.total, icon: Truck },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Tổng mã sản phẩm</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono mt-0.5">
                    {inventoryStats.skuCount}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Hàng trên kệ</div>
                  <div className="text-lg font-semibold text-emerald-700 font-mono mt-0.5">
                    {inventoryStats.totalShelved} thùng
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Bãi nhập chờ xếp</div>
                  <div className="text-lg font-semibold text-amber-700 font-mono mt-0.5">
                    {inventoryStats.totalInbound} thùng
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Ô kệ đang sử dụng</div>
                  <div className="text-lg font-semibold text-indigo-700 font-mono mt-0.5">
                    {inventoryStats.usedLocations}/{inventoryStats.totalLocations}
                  </div>
                </div>
              </div>

              <div className="relative max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Tìm mã SKU, tên sản phẩm, mã kệ..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3.5 font-semibold">Sản phẩm</th>
                        <th className="py-2.5 px-3.5 font-semibold">Vị trí lưu trữ</th>
                        <th className="py-2.5 px-3.5 font-semibold text-right">Trên kệ</th>
                        <th className="py-2.5 px-3.5 font-semibold text-right">Bãi nhập</th>
                        <th className="py-2.5 px-3.5 font-semibold text-right">Hạn sớm nhất</th>
                        <th className="py-2.5 px-3.5 font-semibold text-right">Chi tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredInventory.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            Không có hàng hóa nào khớp bộ lọc
                          </td>
                        </tr>
                      ) : (
                        filteredInventory.map((item) => {
                          const shelfSlots = item.slots.filter((s) => !s.isInbound);
                          const isSelected = selectedSkuCode === item.skuCode;
                          return (
                            <React.Fragment key={item.skuCode}>
                              <tr className={isSelected ? 'bg-indigo-50/40' : 'hover:bg-slate-50/70'}>
                                <td className="py-2.5 px-3.5">
                                  <div className="font-mono font-semibold text-slate-900">{item.skuCode}</div>
                                  <div className="text-[11px] text-slate-500 truncate max-w-[230px]">
                                    {item.skuName}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3.5">
                                  <div className="flex flex-wrap gap-1">
                                    {shelfSlots.slice(0, 4).map((sl) => (
                                      <span
                                        key={sl.id}
                                        className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px]"
                                      >
                                        {sl.locationCode}·T{sl.tier}
                                      </span>
                                    ))}
                                    {shelfSlots.length > 4 && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px]">
                                        +{shelfSlots.length - 4}
                                      </span>
                                    )}
                                    {shelfSlots.length === 0 && (
                                      <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[11px] font-medium">
                                        Đang ở bãi nhập
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-slate-900">
                                  {item.shelvedQty}
                                </td>
                                <td className="py-2.5 px-3.5 text-right font-mono text-amber-700 font-medium">
                                  {item.inboundQty}
                                </td>
                                <td className="py-2.5 px-3.5 text-right font-mono text-slate-700">
                                  {item.earliestDays} ngày
                                </td>
                                <td className="py-2.5 px-3.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedSkuCode(isSelected ? null : item.skuCode)
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                                      isSelected
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                                    }`}
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>{isSelected ? 'Ẩn' : 'Xem chi tiết'}</span>
                                  </button>
                                </td>
                              </tr>

                              {isSelected && selectedSkuDetail && (
                                <tr className="bg-slate-50/80">
                                  <td colSpan={6} className="p-3.5">
                                    <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-slate-100">
                                        <div className="flex items-center gap-2">
                                          <Package className="w-4 h-4 text-indigo-600" />
                                          <span className="font-semibold text-slate-900">
                                            {selectedSkuDetail.skuCode} · {selectedSkuDetail.skuName}
                                          </span>
                                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium">
                                            Nhóm {selectedSkuDetail.category}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-3 text-[11px] text-slate-500">
                                          <span>
                                            Giá nhập:{' '}
                                            <strong className="font-mono text-slate-800">
                                              {selectedSkuDetail.unitCost.toLocaleString('vi-VN')}đ
                                            </strong>
                                          </span>
                                          <span>
                                            Giá bán:{' '}
                                            <strong className="font-mono text-emerald-700">
                                              {selectedSkuDetail.unitPrice.toLocaleString('vi-VN')}đ
                                            </strong>
                                          </span>
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                        {selectedSkuDetail.slots.map((sl) => {
                                          const qc = QC_STATUS_VI[sl.qcStatus] || {
                                            label: sl.qcStatus,
                                            cls: 'bg-slate-100 text-slate-600',
                                          };
                                          return (
                                            <div
                                              key={sl.id}
                                              className="p-2.5 rounded-lg bg-slate-50 flex items-center justify-between gap-2 text-[11px]"
                                            >
                                              <div>
                                                <div className="font-mono font-semibold text-slate-900">
                                                  {sl.isInbound ? 'Bãi nhập kho' : `${sl.locationCode} · Tầng ${sl.tier}`}
                                                </div>
                                                <div className="text-slate-500 mt-0.5">
                                                  {sl.qty} thùng · HSD còn {sl.daysLeft} ngày
                                                </div>
                                              </div>
                                              <span className={`px-2 py-0.5 rounded-md font-semibold shrink-0 ${qc.cls}`}>
                                                {qc.label}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Tổng đơn đã phát sinh</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono mt-0.5">
                    {orderStats.total}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Chờ / Đang lấy hàng</div>
                  <div className="text-lg font-semibold text-amber-700 font-mono mt-0.5">
                    {orderStats.waitingOrPicking}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Đóng gói / Chờ xuất</div>
                  <div className="text-lg font-semibold text-indigo-700 font-mono mt-0.5">
                    {orderStats.packingOrReady}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Đang giao / Đã giao</div>
                  <div className="text-lg font-semibold text-emerald-700 font-mono mt-0.5">
                    {orderStats.delivering} / {orderStats.delivered}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { key: 'ALL' as const, label: 'Tất cả' },
                  { key: 'PENDING' as const, label: 'Chờ lấy' },
                  { key: 'PICKING' as const, label: 'Đang lấy' },
                  { key: 'STAGE' as const, label: 'KCS & Bãi xuất' },
                  { key: 'DELIVERING' as const, label: 'Đang giao' },
                  { key: 'DELIVERED' as const, label: 'Đã giao' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setOrderFilter(f.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      orderFilter === f.key
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {filteredOrders.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                    Không có đơn hàng nào ở trạng thái này
                  </div>
                ) : (
                  filteredOrders.map((ord) => {
                    const stage = ORDER_STAGE_MAP[ord.status] || {
                      step: 1,
                      label: ord.status,
                      badge: 'bg-slate-100 text-slate-700',
                      detail: '',
                    };
                    const totalQty = (ord.items || []).reduce(
                      (s: number, it: any) => s + Number(it.requiredQty || 0),
                      0
                    );
                    const pickedQty = (ord.items || []).reduce(
                      (s: number, it: any) => s + Number(it.pickedQty || 0),
                      0
                    );
                    const isExpanded = expandedOrderId === ord.id;
                    const assignedTrip = trips.find(
                      (tr) => Array.isArray(tr.orderIds) && tr.orderIds.includes(ord.id) && tr.status !== 'CANCELLED'
                    );
                    const assignedVeh = assignedTrip
                      ? vehicles.find((v) => v.id === assignedTrip.vehicleId)
                      : null;

                    return (
                      <div
                        key={ord.id}
                        className="border border-slate-200 rounded-xl bg-white overflow-hidden"
                      >
                        <div className="p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-semibold text-sm text-slate-900">
                                {ord.code}
                              </span>
                              {ord.priority === 'VIP' && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                                  VIP
                                </span>
                              )}
                              {ord.priority === 'URGENT' && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-semibold">
                                  Gấp
                                </span>
                              )}
                              <span className="text-xs text-slate-600 truncate">
                                {ord.customerName || 'Khách hàng'}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${stage.badge}`}>
                                {stage.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>{isExpanded ? 'Thu gọn' : 'Chi tiết'}</span>
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {ord.deliveryZone}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              Hạn giao: Phút {ord.deadlineSimulationMinute}
                            </span>
                            <span>
                              Tiến độ lấy: <strong className="text-slate-800 font-mono">{pickedQty}/{totalQty} thùng</strong>
                            </span>
                            {assignedVeh && (
                              <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                                <Truck className="w-3.5 h-3.5" />
                                Xe {assignedVeh.code}
                              </span>
                            )}
                            <span className="ml-auto font-mono font-semibold text-slate-900">
                              {Number(ord.totalValue || 0).toLocaleString('vi-VN')}đ
                            </span>
                          </div>

                          <div className="grid grid-cols-5 gap-1 pt-1">
                            {[
                              { step: 1, label: 'Nhận đơn' },
                              { step: 2, label: 'Lấy hàng' },
                              { step: 3, label: 'KCS & Đóng gói' },
                              { step: 4, label: 'Xuất xe' },
                              { step: 5, label: 'Đã giao' },
                            ].map((s) => {
                              const done = stage.step > s.step || (stage.step === 5 && s.step === 5);
                              const active = stage.step === s.step && stage.step < 5;
                              return (
                                <div
                                  key={s.step}
                                  className={`px-2 py-1 rounded-md text-center text-[10px] font-semibold truncate ${
                                    done
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : active
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-slate-50 text-slate-400'
                                  }`}
                                >
                                  {s.label}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="px-3.5 pb-3.5 pt-2 bg-slate-50 border-t border-slate-100 space-y-2">
                            <div className="text-[11px] text-slate-600 font-medium">
                              Trạng thái khâu hiện tại: <strong className="text-slate-900">{stage.detail}</strong>
                            </div>
                            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                              <table className="w-full text-left text-[11px]">
                                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                                  <tr>
                                    <th className="py-2 px-3 font-semibold">Mã SKU</th>
                                    <th className="py-2 px-3 font-semibold">Tên sản phẩm</th>
                                    <th className="py-2 px-3 font-semibold text-right">Đã lấy / Yêu cầu</th>
                                    <th className="py-2 px-3 font-semibold text-right">Đơn giá</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {(ord.items || []).map((it: any, idx: number) => {
                                    const req = Number(it.requiredQty || 0);
                                    const got = Number(it.pickedQty || 0);
                                    return (
                                      <tr key={it.id || idx}>
                                        <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                                          {it.skuCode}
                                        </td>
                                        <td className="py-2 px-3 text-slate-700">{it.skuName}</td>
                                        <td className="py-2 px-3 text-right font-mono font-semibold">
                                          <span className={got >= req ? 'text-emerald-700' : 'text-amber-700'}>
                                            {got}/{req} thùng
                                          </span>
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono text-slate-600">
                                          {Number(it.unitPrice || 0).toLocaleString('vi-VN')}đ
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === 3 && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Tổng xe được phép gọi</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono mt-0.5">
                    {fleetStats.total} xe
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Sẵn sàng tại bãi</div>
                  <div className="text-lg font-semibold text-emerald-700 font-mono mt-0.5">
                    {fleetStats.available} xe
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Đang tại Dock</div>
                  <div className="text-lg font-semibold text-amber-700 font-mono mt-0.5">
                    {fleetStats.atDock} xe
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[11px] text-slate-500">Đang giao hàng</div>
                  <div className="text-lg font-semibold text-blue-700 font-mono mt-0.5">
                    {fleetStats.inTransit} xe
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  Danh sách phương tiện của đội ({vehicles.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {vehicles.length === 0 ? (
                    <div className="col-span-full py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                      Chưa có phương tiện nào được cấu hình cho phòng thi
                    </div>
                  ) : (
                    vehicles.map((v) => {
                      const activeTrip = activeTripByVehicleId.get(v.id);
                      const effectiveStatus = activeTrip?.status || v.status || 'AVAILABLE';
                      const st = VEHICLE_STATUS_MAP[effectiveStatus] || {
                        label: effectiveStatus,
                        cls: 'bg-slate-100 text-slate-700',
                      };
                      const tripOrderCodes = Array.isArray(activeTrip?.orderIds)
                        ? activeTrip.orderIds.map((oid: string) => orderCodeById.get(oid) || oid)
                        : [];

                      return (
                        <div
                          key={v.id}
                          className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-semibold text-xs text-slate-900">
                                  {v.code}
                                </span>
                                <span className="text-xs font-medium text-slate-700 truncate">
                                  {v.name}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Sức chứa: {getVehicleCapacityText(v)} · {Number(v.costPerKm || 0).toLocaleString('vi-VN')}đ/km
                              </div>
                            </div>
                            <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${st.cls}`}>
                              {st.label}
                            </span>
                          </div>

                          {activeTrip && (
                            <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 text-[11px] flex items-center justify-between gap-2">
                              <span className="text-slate-600 truncate">
                                Chuyến hiện tại:{' '}
                                <strong className="text-slate-900">
                                  {tripOrderCodes.length > 0 ? tripOrderCodes.join(', ') : 'Chưa gán đơn'}
                                </strong>
                              </span>
                              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  Nhật ký chuyến xe ({trips.length})
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3.5 font-semibold">Phương tiện</th>
                          <th className="py-2.5 px-3.5 font-semibold">Đơn hàng trên xe</th>
                          <th className="py-2.5 px-3.5 font-semibold">Trạng thái</th>
                          <th className="py-2.5 px-3.5 font-semibold text-right">Chi phí</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {trips.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-slate-400">
                              Chưa có chuyến xe nào được gọi
                            </td>
                          </tr>
                        ) : (
                          trips.map((tr) => {
                            const veh = vehicles.find((v) => v.id === tr.vehicleId);
                            const st = TRIP_STATUS_MAP[tr.status] || {
                              label: tr.status,
                              cls: 'bg-slate-100 text-slate-700',
                            };
                            const codes = Array.isArray(tr.orderIds)
                              ? tr.orderIds.map((oid: string) => orderCodeById.get(oid) || oid)
                              : [];
                            return (
                              <tr key={tr.id}>
                                <td className="py-2.5 px-3.5 font-mono font-semibold text-slate-900">
                                  {veh ? `${veh.code} · ${veh.name}` : tr.vehicleId}
                                </td>
                                <td className="py-2.5 px-3.5 text-slate-700">
                                  {codes.length > 0 ? codes.join(', ') : '—'}
                                </td>
                                <td className="py-2.5 px-3.5">
                                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${st.cls}`}>
                                    {st.label}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3.5 text-right font-mono text-slate-800">
                                  {Number(tr.totalCost || 0).toLocaleString('vi-VN')}đ
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
