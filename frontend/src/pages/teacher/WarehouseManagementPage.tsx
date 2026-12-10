import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  ClipboardCheck,
  Calculator,
  Package,
  Layers,
  Ruler,
  Users,
  BarChart3,
  Warehouse,
  RefreshCw,
  Filter,
  Download,
  Lightbulb,
  Settings2,
  ChevronRight,
  TrendingUp,
  ShieldCheck,
  Eye,
  ArrowLeft,
  Lock,
  Building2,
  Box,
  Table2,
  Cpu,
} from 'lucide-react';
import {
  WmsWarehouseRackSim,
  WmsBinLocation,
  WmsRackConfig,
  makeBinCode,
} from '../../components/wms/WmsWarehouseRackSim';
import {
  WmsVoucherAutomationSimModal,
  AutomationSimVoucher,
  computeDefaultCartonCount,
  isWholeCartonUnit,
} from '../../components/wms/WmsVoucherAutomationSimModal';
import { api } from '../../services/api';

export type WmsTopTabId =
  | 'PROCESS'
  | 'OVERVIEW'
  | 'INBOUND'
  | 'OUTBOUND'
  | 'TRANSFER_AUDIT'
  | 'PRODUCTS_SERVICES'
  | 'RACKS'
  | 'CATEGORIES'
  | 'UNITS'
  | 'WORKFORCE'
  | 'PARTNERS'
  | 'REPORTS';

export interface WmsUnit {
  id: string;
  code: string;
  name: string;
  conversionNote: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface WmsCategory {
  id: string;
  code: string;
  name: string;
  storageCondition: string;
  description: string;
}

export interface WmsWarehouseInfo {
  id: string;
  code: string;
  name: string;
  address: string;
  managerName: string;
  capacityUnits: number;
}

export interface WmsProductService {
  id: string;
  code: string;
  name: string;
  itemType: 'GOODS' | 'SERVICE' | 'MATERIAL';
  categoryId: string;
  unitId: string;
  warehouseId: string;
  costPrice: number;
  sellingPrice: number;
  openingQty: number;
  currentQty: number;
  minStockQty: number;
}

export interface WmsVoucherLine {
  productId: string;
  productCode: string;
  productName: string;
  unitName: string;
  quantity: number;
  cartonCount?: number;
  unitPrice: number;
}

export interface WmsInboundVoucher {
  id: string;
  voucherNo: string;
  date: string;
  partnerCode?: string;
  supplierName: string;
  deliveryPerson?: string;
  address?: string;
  warehouseId: string;
  receiverName: string;
  createdBy?: string;
  note: string;
  status: 'COMPLETED' | 'DRAFT';
  lines: WmsVoucherLine[];
  totalAmount: number;
}

export interface WmsOutboundVoucher {
  id: string;
  voucherNo: string;
  date: string;
  partnerCode?: string;
  customerOrDept: string;
  deliveryPerson?: string;
  address?: string;
  reasonType: 'SALE' | 'INTERNAL_USE' | 'RETURN_VENDOR';
  warehouseId: string;
  issuerName: string;
  createdBy?: string;
  note: string;
  status: 'COMPLETED' | 'DRAFT';
  lines: WmsVoucherLine[];
  totalAmount: number;
}

export interface WmsPartner {
  code: string;
  name: string;
  address: string;
  contactPerson: string;
  phone?: string;
  taxCode?: string;
  note?: string;
  type: 'SUPPLIER' | 'CUSTOMER';
}

const INITIAL_PARTNERS: WmsPartner[] = [
  {
    code: 'NCC-2026-01',
    name: 'Công ty TNHH Phân Phối Công Nghệ Á Châu',
    address: 'Số 18 Hoàng Quốc Việt, Cầu Giấy, Hà Nội',
    contactPerson: 'Trần Minh Đức',
    type: 'SUPPLIER',
  },
  {
    code: 'NCC-2026-02',
    name: 'Nhà máy Bao Bì Công Nghiệp Thăng Long',
    address: 'KCN Bắc Thăng Long, Đông Anh, Hà Nội',
    contactPerson: 'Nguyễn Hữu Tùng',
    type: 'SUPPLIER',
  },
  {
    code: 'NCC-2026-03',
    name: 'Công ty Cổ phần Thiết bị & Vật tư Minh Phát',
    address: 'KCN Tân Bình, Q. Tân Phú, TP.HCM',
    contactPerson: 'Phạm Văn Sơn',
    type: 'SUPPLIER',
  },
  {
    code: 'KH-2026-01',
    name: 'Hệ thống Siêu thị Điện máy Hoàng Gia',
    address: '240 Phố Huế, Hai Bà Trưng, Hà Nội',
    contactPerson: 'Lê Thị Thu Hà',
    type: 'CUSTOMER',
  },
  {
    code: 'KH-2026-02',
    name: 'Trung tâm Thương mại Vincom Mega',
    address: '458 Minh Khai, Hai Bà Trưng, Hà Nội',
    contactPerson: 'Nguyễn Quang Vinh',
    type: 'CUSTOMER',
  },
  {
    code: 'KH-2026-03',
    name: 'Đại lý Phân phối Miền Bắc - Gia Dụng Xanh',
    address: 'KCN VSIP, Từ Sơn, Bắc Ninh',
    contactPerson: 'Hoàng Anh Tuấn',
    type: 'CUSTOMER',
  },
];

function numberToVietnameseWords(num: number): string {
  const n = Math.round(Math.max(0, Number(num) || 0));
  if (n === 0) return 'Không đồng chẵn.';
  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const readThree = (block: number, full: boolean): string => {
    const h = Math.floor(block / 100);
    const t = Math.floor((block % 100) / 10);
    const u = block % 10;
    const parts: string[] = [];
    if (h > 0 || full) {
      parts.push(`${digits[h]} trăm`);
    }
    if (t > 1) {
      parts.push(`${digits[t]} mươi`);
      if (u === 1) parts.push('mốt');
      else if (u === 5) parts.push('lăm');
      else if (u > 0) parts.push(digits[u]);
    } else if (t === 1) {
      parts.push('mười');
      if (u === 5) parts.push('lăm');
      else if (u > 0) parts.push(digits[u]);
    } else if (t === 0 && u > 0) {
      if (h > 0 || full) parts.push('lẻ');
      parts.push(digits[u]);
    }
    return parts.join(' ');
  };

  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];
  const blocks: number[] = [];
  let temp = n;
  while (temp > 0) {
    blocks.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }
  const textParts: string[] = [];
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    if (b === 0) continue;
    const full = i < blocks.length - 1;
    textParts.push(`${readThree(b, full)}${units[i] ? ` ${units[i]}` : ''}`);
  }
  const joined = textParts.join(' ').replace(/\s+/g, ' ').trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} đồng chẵn.`;
}

export interface WmsTransferAuditRecord {
  id: string;
  code: string;
  recordType: 'TRANSFER' | 'AUDIT';
  date: string;
  warehouseName: string;
  targetWarehouseName?: string;
  productCode: string;
  productName: string;
  systemQty: number;
  actualOrTransferQty: number;
  diffQty: number;
  picName: string;
  note: string;
}

export interface WmsStaff {
  id: string;
  staffCode: string;
  fullName: string;
  position: 'Thủ kho' | 'Nhân viên KCS' | 'Điều phối nhập xuất' | 'Nhân viên kiểm kê' | 'Nhân viên bốc xếp';
  assignedWarehouse: string;
  shift: 'Ca sáng (07:00 - 15:00)' | 'Ca chiều (15:00 - 23:00)' | 'Hành chính (08:00 - 17:30)';
  phone: string;
  status: 'ACTIVE' | 'ON_LEAVE';
}

export type WmsReportKey =
  | 'DETAIL_LEDGER'
  | 'STOCK_SUMMARY'
  | 'COST_RECONCILIATION'
  | 'GL_RECONCILIATION'
  | 'FIFO_BATCH_AGING';

const STORAGE_KEY = 'logisim_standalone_wms_data_v1';

const INITIAL_WAREHOUSES: WmsWarehouseInfo[] = [
  {
    id: 'wh-1',
    code: 'KHO-TT01',
    name: 'Kho Tổng Trung Tâm Miền Bắc',
    address: 'KCN Bắc Thăng Long, Hà Nội',
    managerName: 'Nguyễn Văn Hải',
    capacityUnits: 5000,
  },
  {
    id: 'wh-2',
    code: 'KHO-LK02',
    name: 'Kho Thiết Bị & Linh Kiện Điện Tử',
    address: 'Khu Công Nghệ Cao Hòa Lạc',
    managerName: 'Trần Thị Thu Hương',
    capacityUnits: 3000,
  },
  {
    id: 'wh-3',
    code: 'KHO-TP03',
    name: 'Kho Hàng Tiêu Dùng & Phân Phối',
    address: 'KCN Tân Bình, TP.HCM',
    managerName: 'Lê Minh Tuấn',
    capacityUnits: 4500,
  },
];

const INITIAL_UNITS: WmsUnit[] = [
  { id: 'u-1', code: 'DVT-THUNG', name: 'Thùng', conversionNote: '1 Thùng = 12 Hộp tiêu chuẩn', status: 'ACTIVE' },
  { id: 'u-2', code: 'DVT-CHIEC', name: 'Chiếc', conversionNote: 'Đơn vị tính lẻ từng sản phẩm', status: 'ACTIVE' },
  { id: 'u-3', code: 'DVT-BO', name: 'Bộ', conversionNote: '1 Bộ gồm thiết bị chính + phụ kiện', status: 'ACTIVE' },
  { id: 'u-4', code: 'DVT-HOP', name: 'Hộp', conversionNote: 'Đơn vị đóng gói bán lẻ', status: 'ACTIVE' },
  { id: 'u-5', code: 'DVT-KG', name: 'Kg', conversionNote: 'Đơn vị khối lượng vật tư', status: 'ACTIVE' },
  { id: 'u-6', code: 'DVT-GOI', name: 'Gói dịch vụ', conversionNote: 'Áp dụng cho dịch vụ kho bãi & bốc xếp', status: 'ACTIVE' },
];

const INITIAL_CATEGORIES: WmsCategory[] = [
  {
    id: 'cat-1',
    code: 'NHOM-DIENTU',
    name: 'Thiết bị điện tử & Công nghệ',
    storageCondition: 'Khô ráo, nhiệt độ 18°C - 26°C, chống tĩnh điện',
    description: 'Điện thoại, máy tính bảng, thiết bị mạng, phụ kiện thông minh',
  },
  {
    id: 'cat-2',
    code: 'NHOM-GIADUNG',
    name: 'Điện gia dụng & Đời sống',
    storageCondition: 'Kệ tải trọng trung bình, tránh ẩm ướt',
    description: 'Máy lọc không khí, robot hút bụi, thiết bị nhà bếp',
  },
  {
    id: 'cat-3',
    code: 'NHOM-VATTU',
    name: 'Vật tư đóng gói & Phụ trợ kho',
    storageCondition: 'Khu vực khô thoáng, phòng cháy chữa cháy',
    description: 'Thùng carton, màng PE, băng keo, tem nhãn mã vạch RFID',
  },
  {
    id: 'cat-4',
    code: 'NHOM-DICHVU',
    name: 'Dịch vụ kho bãi & Giá trị gia tăng',
    storageCondition: 'Không lưu kho vật lý (Hạch toán dịch vụ)',
    description: 'Dịch vụ bốc xếp, đóng gói gia cố, lưu kho theo ngày, kiểm định KCS',
  },
];

const INITIAL_PRODUCTS: WmsProductService[] = [
  {
    id: 'prd-1',
    code: 'VT-DT001',
    name: 'Điện thoại thông minh ProMax 256GB',
    itemType: 'GOODS',
    categoryId: 'cat-1',
    unitId: 'u-2',
    warehouseId: 'wh-2',
    costPrice: 18500000,
    sellingPrice: 22900000,
    openingQty: 40,
    currentQty: 55,
    minStockQty: 15,
  },
  {
    id: 'prd-2',
    code: 'VT-SAC002',
    name: 'Bộ sạc nhanh GaN 65W Đa Cổng',
    itemType: 'GOODS',
    categoryId: 'cat-1',
    unitId: 'u-4',
    warehouseId: 'wh-2',
    costPrice: 320000,
    sellingPrice: 480000,
    openingQty: 120,
    currentQty: 150,
    minStockQty: 40,
  },
  {
    id: 'prd-3',
    code: 'VT-MLK003',
    name: 'Máy lọc không khí HEPA SmartAir',
    itemType: 'GOODS',
    categoryId: 'cat-2',
    unitId: 'u-3',
    warehouseId: 'wh-1',
    costPrice: 2400000,
    sellingPrice: 3350000,
    openingQty: 25,
    currentQty: 18,
    minStockQty: 20,
  },
  {
    id: 'prd-4',
    code: 'VT-CARTON04',
    name: 'Thùng Carton 5 lớp tiêu chuẩn xuất khẩu',
    itemType: 'MATERIAL',
    categoryId: 'cat-3',
    unitId: 'u-1',
    warehouseId: 'wh-1',
    costPrice: 180000,
    sellingPrice: 240000,
    openingQty: 200,
    currentQty: 230,
    minStockQty: 80,
  },
  {
    id: 'prd-5',
    code: 'DV-KHO005',
    name: 'Dịch vụ đóng gói chống sốc & Dán tem GS1-128',
    itemType: 'SERVICE',
    categoryId: 'cat-4',
    unitId: 'u-6',
    warehouseId: 'wh-1',
    costPrice: 15000,
    sellingPrice: 35000,
    openingQty: 0,
    currentQty: 0,
    minStockQty: 0,
  },
];

const INITIAL_INBOUND_VOUCHERS: WmsInboundVoucher[] = [
  {
    id: 'in-1',
    voucherNo: 'NK-2026-001',
    date: '2026-11-25',
    supplierName: 'Công ty TNHH Phân Phối Công Nghệ Á Châu',
    warehouseId: 'wh-2',
    receiverName: 'Nguyễn Văn Hải',
    note: 'Nhập lô điện thoại & sạc nhanh đợt 1 tháng 11',
    status: 'COMPLETED',
    lines: [
      {
        productId: 'prd-1',
        productCode: 'VT-DT001',
        productName: 'Điện thoại thông minh ProMax 256GB',
        unitName: 'Chiếc',
        quantity: 20,
        unitPrice: 18500000,
      },
      {
        productId: 'prd-2',
        productCode: 'VT-SAC002',
        productName: 'Bộ sạc nhanh GaN 65W Đa Cổng',
        unitName: 'Hộp',
        quantity: 50,
        unitPrice: 320000,
      },
    ],
    totalAmount: 20 * 18500000 + 50 * 320000,
  },
  {
    id: 'in-2',
    voucherNo: 'NK-2026-002',
    date: '2026-11-28',
    supplierName: 'Nhà máy Bao Bì Công Nghiệp Thăng Long',
    warehouseId: 'wh-1',
    receiverName: 'Trần Thị Thu Hương',
    note: 'Nhập bổ sung thùng carton 5 lớp phục vụ đóng gói',
    status: 'COMPLETED',
    lines: [
      {
        productId: 'prd-4',
        productCode: 'VT-CARTON04',
        productName: 'Thùng Carton 5 lớp tiêu chuẩn xuất khẩu',
        unitName: 'Thùng',
        quantity: 40,
        unitPrice: 180000,
      },
    ],
    totalAmount: 40 * 180000,
  },
];

const INITIAL_OUTBOUND_VOUCHERS: WmsOutboundVoucher[] = [
  {
    id: 'out-1',
    voucherNo: 'XK-2026-001',
    date: '2026-11-26',
    customerOrDept: 'Hệ thống Siêu thị Điện máy Hoàng Gia',
    reasonType: 'SALE',
    warehouseId: 'wh-2',
    issuerName: 'Nguyễn Văn Hải',
    note: 'Xuất giao đơn hàng đại lý cấp 1',
    status: 'COMPLETED',
    lines: [
      {
        productId: 'prd-1',
        productCode: 'VT-DT001',
        productName: 'Điện thoại thông minh ProMax 256GB',
        unitName: 'Chiếc',
        quantity: 5,
        unitPrice: 22900000,
      },
      {
        productId: 'prd-2',
        productCode: 'VT-SAC002',
        productName: 'Bộ sạc nhanh GaN 65W Đa Cổng',
        unitName: 'Hộp',
        quantity: 20,
        unitPrice: 480000,
      },
    ],
    totalAmount: 5 * 22900000 + 20 * 480000,
  },
  {
    id: 'out-2',
    voucherNo: 'XK-2026-002',
    date: '2026-11-29',
    customerOrDept: 'Trung tâm Thương mại Vincom Mega',
    reasonType: 'SALE',
    warehouseId: 'wh-1',
    issuerName: 'Lê Minh Tuấn',
    note: 'Xuất bán máy lọc không khí & vật tư đóng gói',
    status: 'COMPLETED',
    lines: [
      {
        productId: 'prd-3',
        productCode: 'VT-MLK003',
        productName: 'Máy lọc không khí HEPA SmartAir',
        unitName: 'Bộ',
        quantity: 7,
        unitPrice: 3350000,
      },
      {
        productId: 'prd-4',
        productCode: 'VT-CARTON04',
        productName: 'Thùng Carton 5 lớp tiêu chuẩn xuất khẩu',
        unitName: 'Thùng',
        quantity: 10,
        unitPrice: 240000,
      },
    ],
    totalAmount: 7 * 3350000 + 10 * 240000,
  },
];

const INITIAL_TRANSFER_AUDITS: WmsTransferAuditRecord[] = [
  {
    id: 'ta-1',
    code: 'CK-2026-001',
    recordType: 'TRANSFER',
    date: '2026-11-27',
    warehouseName: 'Kho Thiết Bị & Linh Kiện Điện Tử',
    targetWarehouseName: 'Kho Hàng Tiêu Dùng & Phân Phối',
    productCode: 'VT-SAC002',
    productName: 'Bộ sạc nhanh GaN 65W Đa Cổng',
    systemQty: 150,
    actualOrTransferQty: 25,
    diffQty: 0,
    picName: 'Nguyễn Văn Hải',
    note: 'Điều chuyển nội bộ 25 hộp sạc nhanh vào kho phân phối phía Nam',
  },
  {
    id: 'ta-2',
    code: 'KK-2026-001',
    recordType: 'AUDIT',
    date: '2026-11-29',
    warehouseName: 'Kho Tổng Trung Tâm Miền Bắc',
    productCode: 'VT-MLK003',
    productName: 'Máy lọc không khí HEPA SmartAir',
    systemQty: 18,
    actualOrTransferQty: 18,
    diffQty: 0,
    picName: 'Phạm Quốc Khánh',
    note: 'Kiểm kê định kỳ cuối tháng 11 — Khớp 100% giữa sổ sách và thực tế',
  },
];

const INITIAL_STAFF: WmsStaff[] = [
  {
    id: 'st-1',
    staffCode: 'NVK-001',
    fullName: 'Nguyễn Văn Hải',
    position: 'Thủ kho',
    assignedWarehouse: 'Kho Tổng Trung Tâm Miền Bắc',
    shift: 'Hành chính (08:00 - 17:30)',
    phone: '0904 128 456',
    status: 'ACTIVE',
  },
  {
    id: 'st-2',
    staffCode: 'NVK-002',
    fullName: 'Trần Thị Thu Hương',
    position: 'Nhân viên KCS',
    assignedWarehouse: 'Kho Thiết Bị & Linh Kiện Điện Tử',
    shift: 'Ca sáng (07:00 - 15:00)',
    phone: '0988 342 910',
    status: 'ACTIVE',
  },
  {
    id: 'st-3',
    staffCode: 'NVK-003',
    fullName: 'Lê Minh Tuấn',
    position: 'Điều phối nhập xuất',
    assignedWarehouse: 'Kho Hàng Tiêu Dùng & Phân Phối',
    shift: 'Ca sáng (07:00 - 15:00)',
    phone: '0912 765 204',
    status: 'ACTIVE',
  },
  {
    id: 'st-4',
    staffCode: 'NVK-004',
    fullName: 'Phạm Quốc Khánh',
    position: 'Nhân viên kiểm kê',
    assignedWarehouse: 'Kho Tổng Trung Tâm Miền Bắc',
    shift: 'Ca chiều (15:00 - 23:00)',
    phone: '0977 518 632',
    status: 'ACTIVE',
  },
  {
    id: 'st-5',
    staffCode: 'NVK-005',
    fullName: 'Đỗ Hoàng Nam',
    position: 'Nhân viên bốc xếp',
    assignedWarehouse: 'Kho Thiết Bị & Linh Kiện Điện Tử',
    shift: 'Ca sáng (07:00 - 15:00)',
    phone: '0936 809 115',
    status: 'ACTIVE',
  },
];

const SvgOutboundWarehouseIcon: React.FC = () => (
  <svg viewBox="0 0 72 64" className="w-16 h-14 mx-auto">
    <path d="M8 24 L36 8 L64 24 L64 56 L8 56 Z" fill="#e8f5e9" stroke="#2ca01c" strokeWidth="2.2" />
    <path d="M5 24 L36 6 L67 24 L62 24 L36 10 L10 24 Z" fill="#2ca01c" />
    <rect x="28" y="15" width="16" height="4" rx="1" fill="#ffffff" />
    <rect x="14" y="39" width="12" height="12" rx="1.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
    <rect x="27" y="39" width="12" height="12" rx="1.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
    <rect x="20" y="26" width="12" height="12" rx="1.5" fill="#fbbf24" stroke="#ffffff" strokeWidth="1" />
    <path d="M42 35 L54 35 L54 29 L63 38 L54 47 L54 41 L42 41 Z" fill="#ea580c" />
  </svg>
);

const SvgTransferWarehouseIcon: React.FC = () => (
  <svg viewBox="0 0 72 64" className="w-16 h-14 mx-auto">
    <path d="M8 24 L36 8 L64 24 L64 56 L8 56 Z" fill="#e8f5e9" stroke="#2ca01c" strokeWidth="2.2" />
    <path d="M5 24 L36 6 L67 24 L62 24 L36 10 L10 24 Z" fill="#2ca01c" />
    <path d="M16 30 L32 30 L32 26 L38 32 L32 38 L32 34 L16 34 Z" fill="#2ca01c" />
    <rect x="22" y="40" width="18" height="11" rx="1.5" fill="#f59e0b" />
    <path d="M40 43 L48 43 L51 47 L51 51 L40 51 Z" fill="#2ca01c" />
    <circle cx="27" cy="52" r="3" fill="#1e293b" />
    <circle cx="45" cy="52" r="3" fill="#1e293b" />
  </svg>
);

const SvgInboundWarehouseIcon: React.FC = () => (
  <svg viewBox="0 0 72 64" className="w-16 h-14 mx-auto">
    <path d="M8 24 L36 8 L64 24 L64 56 L8 56 Z" fill="#e8f5e9" stroke="#2ca01c" strokeWidth="2.2" />
    <path d="M5 24 L36 6 L67 24 L62 24 L36 10 L10 24 Z" fill="#2ca01c" />
    <rect x="28" y="15" width="16" height="4" rx="1" fill="#ffffff" />
    <path d="M12 34 L23 34 L23 28 L32 37 L23 46 L23 40 L12 40 Z" fill="#2ca01c" />
    <rect x="35" y="39" width="11" height="12" rx="1.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
    <rect x="47" y="39" width="11" height="12" rx="1.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
    <rect x="41" y="26" width="11" height="12" rx="1.5" fill="#fbbf24" stroke="#ffffff" strokeWidth="1" />
  </svg>
);

const SvgCostCalculationIcon: React.FC = () => (
  <svg viewBox="0 0 72 64" className="w-16 h-14 mx-auto">
    <rect x="12" y="10" width="34" height="44" rx="4" fill="#2ca01c" />
    <rect x="17" y="15" width="24" height="9" rx="1.5" fill="#dcfce7" />
    {[29, 36, 43].map((ry) =>
      [19, 27, 35].map((rx) => (
        <rect key={`${rx}-${ry}`} x={rx} y={ry} width="4.5" height="4" rx="1" fill="#ffffff" />
      ))
    )}
    <rect x="40" y="40" width="11" height="12" rx="1.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
    <rect x="52" y="40" width="11" height="12" rx="1.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
    <rect x="46" y="28" width="11" height="12" rx="1.5" fill="#fbbf24" stroke="#ffffff" strokeWidth="1" />
  </svg>
);

const SvgInventoryAuditIcon: React.FC = () => (
  <svg viewBox="0 0 72 64" className="w-16 h-14 mx-auto">
    <rect x="14" y="10" width="34" height="44" rx="4" fill="#2ca01c" />
    <path d="M20 23 L23 26 L28 20" stroke="#ffffff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    <line x1="32" y1="23" x2="42" y2="23" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M20 33 L23 36 L28 30" stroke="#ffffff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    <line x1="32" y1="33" x2="42" y2="33" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M20 43 L23 46 L28 40" stroke="#ffffff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    <line x1="32" y1="43" x2="40" y2="43" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="42" y="36" width="16" height="16" rx="2" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
    <line x1="46" y1="41" x2="54" y2="41" stroke="#ffffff" strokeWidth="1.5" />
  </svg>
);

const INITIAL_RACKS: WmsRackConfig[] = [
  {
    id: 'rack-wh1-a',
    warehouseId: 'wh-1',
    code: 'A',
    name: 'Dãy Kệ A - Hàng Tiêu Dùng & Gia Dụng',
    columns: 4,
    tiers: 3,
    slotsPerBay: 1,
    widthCm: 240,
    depthCm: 120,
    tierHeightCm: 160,
    maxLoadKg: 500,
    rackType: 'PALLET',
    note: 'Kệ pallet tiêu chuẩn khu vực chính',
  },
  {
    id: 'rack-wh1-b',
    warehouseId: 'wh-1',
    code: 'B',
    name: 'Dãy Kệ B - Vật Tư Đóng Gói & Bao Bì',
    columns: 4,
    tiers: 3,
    slotsPerBay: 1,
    widthCm: 240,
    depthCm: 120,
    tierHeightCm: 160,
    maxLoadKg: 450,
    rackType: 'MEDIUM_DUTY',
    note: 'Gần khu đóng gói & bàn giao',
  },
  {
    id: 'rack-wh1-c',
    warehouseId: 'wh-1',
    code: 'C',
    name: 'Dãy Kệ C - Hàng Dự Trữ & Chờ Xuất',
    columns: 4,
    tiers: 3,
    slotsPerBay: 1,
    widthCm: 240,
    depthCm: 120,
    tierHeightCm: 160,
    maxLoadKg: 500,
    rackType: 'SELECTIVE',
    note: 'Truy xuất nhanh theo FIFO',
  },
  {
    id: 'rack-wh2-a',
    warehouseId: 'wh-2',
    code: 'A',
    name: 'Dãy Kệ A - Thiết Bị Điện Tử Cao Cấp',
    columns: 4,
    tiers: 3,
    slotsPerBay: 1,
    widthCm: 220,
    depthCm: 110,
    tierHeightCm: 150,
    maxLoadKg: 350,
    rackType: 'SELECTIVE',
    note: 'Khu vực kiểm soát ẩm & an ninh',
  },
  {
    id: 'rack-wh2-b',
    warehouseId: 'wh-2',
    code: 'B',
    name: 'Dãy Kệ B - Linh Kiện & Phụ Kiện Sạc',
    columns: 4,
    tiers: 3,
    slotsPerBay: 1,
    widthCm: 220,
    depthCm: 110,
    tierHeightCm: 150,
    maxLoadKg: 400,
    rackType: 'MEDIUM_DUTY',
    note: 'Kệ trung tải 3 tầng',
  },
  {
    id: 'rack-wh3-a',
    warehouseId: 'wh-3',
    code: 'A',
    name: 'Dãy Kệ A - Hàng Phân Phối Nhanh',
    columns: 4,
    tiers: 3,
    slotsPerBay: 1,
    widthCm: 240,
    depthCm: 120,
    tierHeightCm: 160,
    maxLoadKg: 500,
    rackType: 'PALLET',
  },
];

const INITIAL_BIN_LOCATIONS: WmsBinLocation[] = [
  {
    id: 'wh-1::A-01-T1',
    warehouseId: 'wh-1',
    binCode: 'A-01-T1',
    row: 'A',
    col: 1,
    tier: 1,
    productId: 'prd-3',
    qty: 18,
    note: 'Lô nhập NK-2026-001',
    updatedAt: '2026-11-28',
  },
  {
    id: 'wh-1::B-01-T1',
    warehouseId: 'wh-1',
    binCode: 'B-01-T1',
    row: 'B',
    col: 1,
    tier: 1,
    productId: 'prd-4',
    qty: 120,
    note: 'Thùng Carton khu đóng gói',
    updatedAt: '2026-11-28',
  },
  {
    id: 'wh-1::B-02-T1',
    warehouseId: 'wh-1',
    binCode: 'B-02-T1',
    row: 'B',
    col: 2,
    tier: 1,
    productId: 'prd-4',
    qty: 110,
    note: 'Thùng Carton dự phòng',
    updatedAt: '2026-11-28',
  },
  {
    id: 'wh-2::A-01-T1',
    warehouseId: 'wh-2',
    binCode: 'A-01-T1',
    row: 'A',
    col: 1,
    tier: 1,
    productId: 'prd-1',
    qty: 30,
    note: 'Khu điện tử bảo mật',
    updatedAt: '2026-11-28',
  },
  {
    id: 'wh-2::A-02-T2',
    warehouseId: 'wh-2',
    binCode: 'A-02-T2',
    row: 'A',
    col: 2,
    tier: 2,
    productId: 'prd-1',
    qty: 25,
    note: 'Lô dự trữ tầng 2',
    updatedAt: '2026-11-28',
  },
  {
    id: 'wh-2::B-01-T1',
    warehouseId: 'wh-2',
    binCode: 'B-01-T1',
    row: 'B',
    col: 1,
    tier: 1,
    productId: 'prd-2',
    qty: 150,
    note: 'Sạc nhanh GaN 65W',
    updatedAt: '2026-11-28',
  },
];

export const WarehouseManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WmsTopTabId>('PROCESS');
  const [dbLoading, setDbLoading] = useState<boolean>(true);

  const [warehouses, setWarehouses] = useState<WmsWarehouseInfo[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [categories, setCategories] = useState<WmsCategory[]>([]);
  const [products, setProducts] = useState<WmsProductService[]>([]);
  const [inboundVouchers, setInboundVouchers] = useState<WmsInboundVoucher[]>([]);
  const [outboundVouchers, setOutboundVouchers] = useState<WmsOutboundVoucher[]>([]);
  const [transferAudits, setTransferAudits] = useState<WmsTransferAuditRecord[]>([]);
  const [staffList, setStaffList] = useState<WmsStaff[]>([]);
  const [binLocations, setBinLocations] = useState<WmsBinLocation[]>([]);
  const [racks, setRacks] = useState<WmsRackConfig[]>([]);
  const [productViewMode, setProductViewMode] = useState<'TABLE' | 'SIMULATION'>('TABLE');
  const [simulatingVoucher, setSimulatingVoucher] = useState<AutomationSimVoucher | null>(null);

  const [selectedReport, setSelectedReport] = useState<WmsReportKey>('STOCK_SUMMARY');
  const [costingMethod, setCostingMethod] = useState<'WEIGHTED_AVERAGE' | 'FIFO' | 'SPECIFIC'>('WEIGHTED_AVERAGE');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('ALL');
  const [productWarehouseFilter, setProductWarehouseFilter] = useState<string>('ALL');
  const [voucherSearch, setVoucherSearch] = useState('');
  const [outboundSearch, setOutboundSearch] = useState('');
  const [inboundStatusFilter, setInboundStatusFilter] = useState<'ALL' | 'DRAFT' | 'COMPLETED'>('ALL');
  const [outboundStatusFilter, setOutboundStatusFilter] = useState<'ALL' | 'DRAFT' | 'COMPLETED'>('ALL');
  const [selectedInboundIds, setSelectedInboundIds] = useState<string[]>([]);
  const [selectedOutboundIds, setSelectedOutboundIds] = useState<string[]>([]);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [isMinStockModalOpen, setIsMinStockModalOpen] = useState<boolean>(false);
  const [minStockModalSearch, setMinStockModalSearch] = useState<string>('');
  const [minStockModalFilter, setMinStockModalFilter] = useState<'ALL' | 'LOW'>('ALL');

  const [partners, setPartners] = useState<WmsPartner[]>([]);
  const [voucherFormView, setVoucherFormView] = useState<{
    kind: 'INBOUND' | 'OUTBOUND';
    mode: 'CREATE' | 'VIEW' | 'EDIT';
    voucherId?: string;
  } | null>(null);
  const [vfVoucherNo, setVfVoucherNo] = useState('');
  const [vfDate, setVfDate] = useState(new Date().toISOString().slice(0, 10));
  const [vfPartnerCode, setVfPartnerCode] = useState('');
  const [vfPartnerName, setVfPartnerName] = useState('');
  const [vfDeliveryPerson, setVfDeliveryPerson] = useState('');
  const [vfAddress, setVfAddress] = useState('');
  const [vfWarehouseId, setVfWarehouseId] = useState(warehouses[0]?.id || 'wh-1');
  const [vfCreatedBy, setVfCreatedBy] = useState('Admin Management');
  const [vfReasonType, setVfReasonType] = useState<'SALE' | 'INTERNAL_USE' | 'RETURN_VENDOR'>('SALE');
  const [vfStatus, setVfStatus] = useState<'COMPLETED' | 'DRAFT'>('COMPLETED');
  const [vfNote, setVfNote] = useState('');
  const [vfLines, setVfLines] = useState<WmsVoucherLine[]>([]);
  const [isPartnerPickerOpen, setIsPartnerPickerOpen] = useState(false);
  const [partnerPickerSearch, setPartnerPickerSearch] = useState('');
  const [partnerPickerType, setPartnerPickerType] = useState<'ALL' | 'SUPPLIER' | 'CUSTOMER'>('ALL');

  const [isTransferAuditModalOpen, setIsTransferAuditModalOpen] = useState(false);
  const [isCostingModalOpen, setIsCostingModalOpen] = useState(false);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<WmsProductService | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isWarehouseModalOpen, setIsWarehouseModalOpen] = useState(false);
  const [isUnitModalOpen, setIsUnitModalOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);

  const [partnerSearch, setPartnerSearch] = useState('');
  const [partnerTypeFilter, setPartnerTypeFilter] = useState<'ALL' | 'SUPPLIER' | 'CUSTOMER'>('ALL');
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<WmsPartner | null>(null);
  const [ptCode, setPtCode] = useState('');
  const [ptName, setPtName] = useState('');
  const [ptType, setPtType] = useState<'SUPPLIER' | 'CUSTOMER'>('SUPPLIER');
  const [ptContact, setPtContact] = useState('');
  const [ptPhone, setPtPhone] = useState('');
  const [ptTaxCode, setPtTaxCode] = useState('');
  const [ptAddress, setPtAddress] = useState('');
  const [ptNote, setPtNote] = useState('');

  const [rackSearch, setRackSearch] = useState('');
  const [rackWarehouseFilter, setRackWarehouseFilter] = useState<string>('ALL');
  const [isRackModalOpen, setIsRackModalOpen] = useState(false);
  const [editingRack, setEditingRack] = useState<WmsRackConfig | null>(null);
  const [rkWarehouseId, setRkWarehouseId] = useState('wh-1');
  const [rkCode, setRkCode] = useState('');
  const [rkName, setRkName] = useState('');
  const [rkColumns, setRkColumns] = useState(4);
  const [rkTiers, setRkTiers] = useState(3);
  const [rkSlotsPerBay, setRkSlotsPerBay] = useState(1);
  const [rkWidthCm, setRkWidthCm] = useState(240);
  const [rkDepthCm, setRkDepthCm] = useState(120);
  const [rkTierHeightCm, setRkTierHeightCm] = useState(160);
  const [rkMaxLoadKg, setRkMaxLoadKg] = useState(500);
  const [rkType, setRkType] = useState<WmsRackConfig['rackType']>('PALLET');
  const [rkNote, setRkNote] = useState('');

  const refreshFromDb = async () => {
    try {
      const res = await api.get('/wms/bootstrap');
      const d = res.data || {};
      const whList: WmsWarehouseInfo[] = (d.warehouses || []).map((w: any) => ({
        id: w.id,
        code: w.code,
        name: w.name,
        address: w.address || '',
        managerName: w.managerName || '',
        capacityUnits: Number(w.maxCapacity ?? w.capacityUnits ?? 5000),
      }));
      setWarehouses(whList);
      setUnits(
        (d.units || []).map((u: any) => ({
          id: u.id,
          code: u.code,
          name: u.name,
          conversionNote: u.conversionNote || '',
          status: 'ACTIVE' as const,
        }))
      );
      setCategories(
        (d.categories || []).map((c: any) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          storageCondition: c.storageCondition || 'Tiêu chuẩn kho thông thường',
          description: c.description || '',
        }))
      );
      setProducts(
        (d.products || []).map((p: any) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          itemType: p.itemType || 'GOODS',
          categoryId: p.categoryId || '',
          unitId: p.unitId || '',
          warehouseId: p.warehouseId || whList[0]?.id || '',
          costPrice: Number(p.costPrice || 0),
          sellingPrice: Number(p.sellingPrice || 0),
          openingQty: Number(p.currentQty || 0),
          currentQty: Number(p.currentQty || 0),
          minStockQty: Number(p.minStockQty || 0),
        }))
      );
      setInboundVouchers(d.inboundVouchers || []);
      setOutboundVouchers(d.outboundVouchers || []);
      setTransferAudits(
        (d.transferAudits || []).map((t: any) => ({
          id: t.id,
          code: t.voucherNo || t.code,
          recordType: t.type || t.recordType || 'TRANSFER',
          date: t.date,
          warehouseName:
            whList.find((w) => w.id === t.warehouseId)?.name || t.warehouseId || '',
          targetWarehouseName: t.targetWarehouseId
            ? whList.find((w) => w.id === t.targetWarehouseId)?.name || t.targetWarehouseId
            : undefined,
          productCode: t.productId,
          productName: t.productName || '',
          systemQty: Number(t.bookQty || 0),
          actualOrTransferQty: Number(t.actualOrTransferQty || 0),
          diffQty: Number(t.variance || 0),
          picName: t.picName || 'Thủ kho',
          note: t.note || '',
        }))
      );
      setStaffList(
        (d.staffList || []).map((s: any) => ({
          id: s.id,
          staffCode: s.code || s.staffCode,
          fullName: s.fullName,
          position: s.position,
          assignedWarehouse: s.warehouseName || s.assignedWarehouse || '',
          shift: s.shift || 'Hành chính (08:00 - 17:30)',
          phone: s.phone || '',
          status: s.status || 'ACTIVE',
        }))
      );
      setPartners(d.partners || []);
      setRacks(d.racks || []);
      setBinLocations(d.binLocations || []);
    } catch (err: any) {
      console.error('Lỗi tải dữ liệu Kho từ DB:', err);
      showToast(err?.response?.data?.message || 'Không thể kết nối database để tải dữ liệu Kho');
    } finally {
      setDbLoading(false);
    }
  };

  useEffect(() => {
    refreshFromDb();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name || 'Chưa phân nhóm';
  const getUnitName = (unitId: string) =>
    units.find((u) => u.id === unitId)?.name || 'Cái';
  const getWarehouseName = (whId: string) =>
    warehouses.find((w) => w.id === whId)?.name || 'Kho Tổng Trung Tâm';

  const getWarehouseProductStock = useMemo(() => {
    const map = new Map<string, number>();
    inboundVouchers.forEach((v) => {
      if (v.status !== 'COMPLETED' || !v.warehouseId) return;
      (v.lines || []).forEach((l) => {
        const key = `${v.warehouseId}::${l.productId}`;
        map.set(key, (map.get(key) || 0) + Number(l.quantity || 0));
      });
    });
    outboundVouchers.forEach((v) => {
      if (v.status !== 'COMPLETED' || !v.warehouseId) return;
      (v.lines || []).forEach((l) => {
        const key = `${v.warehouseId}::${l.productId}`;
        map.set(key, (map.get(key) || 0) - Number(l.quantity || 0));
      });
    });
    return (whId: string, prdId: string) => Math.max(0, map.get(`${whId}::${prdId}`) || 0);
  }, [inboundVouchers, outboundVouchers]);

  const kpiSummary = useMemo(() => {
    const physicalProducts = products.filter((p) => p.itemType !== 'SERVICE');
    const totalStockUnits = physicalProducts.reduce((s, p) => s + Number(p.currentQty || 0), 0);
    const totalStockValue = physicalProducts.reduce(
      (s, p) => s + Number(p.currentQty || 0) * Number(p.costPrice || 0),
      0
    );
    const lowStockItems = physicalProducts.filter((p) => p.currentQty <= p.minStockQty);
    const totalInboundValue = inboundVouchers
      .filter((v) => v.status === 'COMPLETED')
      .reduce((s, v) => s + Number(v.totalAmount || 0), 0);
    const totalOutboundValue = outboundVouchers
      .filter((v) => v.status === 'COMPLETED')
      .reduce((s, v) => s + Number(v.totalAmount || 0), 0);
    return {
      totalStockUnits,
      totalStockValue,
      lowStockCount: lowStockItems.length,
      lowStockItems,
      totalInboundValue,
      totalOutboundValue,
    };
  }, [products, inboundVouchers, outboundVouchers]);

  const [inSupplier, setInSupplier] = useState('Công ty Cổ phần Thiết bị & Vật tư Minh Phát');
  const [inWarehouseId, setInWarehouseId] = useState(warehouses[0]?.id || 'wh-1');
  const [inReceiver, setInReceiver] = useState('Nguyễn Văn Hải');
  const [inNote, setInNote] = useState('Nhập kho vật tư hàng hóa theo đơn mua');
  const [inProductId, setInProductId] = useState(products[0]?.id || 'prd-1');
  const [inQty, setInQty] = useState(10);
  const [inPrice, setInPrice] = useState(products[0]?.costPrice || 320000);

  const [outCustomer, setOutCustomer] = useState('Khách hàng Doanh nghiệp / Đại lý Phân phối');
  const [outReason, setOutReason] = useState<'SALE' | 'INTERNAL_USE' | 'RETURN_VENDOR'>('SALE');
  const [outWarehouseId, setOutWarehouseId] = useState(warehouses[0]?.id || 'wh-1');
  const [outIssuer, setOutIssuer] = useState('Lê Minh Tuấn');
  const [outNote, setOutNote] = useState('Xuất kho giao hàng theo phiếu yêu cầu');
  const [outProductId, setOutProductId] = useState(products[0]?.id || 'prd-1');
  const [outQty, setOutQty] = useState(5);

  const [taType, setTaType] = useState<'TRANSFER' | 'AUDIT'>('AUDIT');
  const [taWarehouseId, setTaWarehouseId] = useState(warehouses[0]?.id || 'wh-1');
  const [taTargetWarehouseId, setTaTargetWarehouseId] = useState(warehouses[1]?.id || 'wh-2');
  const [taProductId, setTaProductId] = useState(products[0]?.id || 'prd-1');
  const [taActualQty, setTaActualQty] = useState(15);
  const [taPicName, setTaPicName] = useState('Phạm Quốc Khánh');
  const [taNote, setTaNote] = useState('Kiểm kê đối chiếu tồn kho thực tế tại kệ');

  const [prdCode, setPrdCode] = useState('');
  const [prdName, setPrdName] = useState('');
  const [prdType, setPrdType] = useState<'GOODS' | 'MATERIAL' | 'SERVICE'>('GOODS');
  const [prdCategoryId, setPrdCategoryId] = useState(categories[0]?.id || 'cat-1');
  const [prdUnitId, setPrdUnitId] = useState(units[0]?.id || 'u-1');
  const [prdWarehouseId, setPrdWarehouseId] = useState(warehouses[0]?.id || 'wh-1');
  const [prdCostPrice, setPrdCostPrice] = useState(250000);
  const [prdSellingPrice, setPrdSellingPrice] = useState(360000);
  const [prdCurrentQty, setPrdCurrentQty] = useState(50);
  const [prdMinStockQty, setPrdMinStockQty] = useState(15);

  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catCondition, setCatCondition] = useState('Bảo quản nơi khô ráo, thoáng mát');
  const [catDesc, setCatDesc] = useState('');

  const [whCode, setWhCode] = useState('');
  const [whName, setWhName] = useState('');
  const [whAddress, setWhAddress] = useState('');
  const [whManager, setWhManager] = useState('Nguyễn Văn Hải');
  const [whCapacity, setWhCapacity] = useState(3500);

  const [unitCode, setUnitCode] = useState('');
  const [unitName, setUnitName] = useState('');
  const [unitNote, setUnitNote] = useState('Đơn vị tính tiêu chuẩn trong kho');

  const [stCode, setStCode] = useState('');
  const [stName, setStName] = useState('');
  const [stPosition, setStPosition] = useState<WmsStaff['position']>('Thủ kho');
  const [stWarehouse, setStWarehouse] = useState(warehouses[0]?.name || 'Kho Tổng Trung Tâm Miền Bắc');
  const [stShift, setStShift] = useState<WmsStaff['shift']>('Hành chính (08:00 - 17:30)');
  const [stPhone, setStPhone] = useState('0903 555 888');

  const openInboundVoucherForm = (
    mode: 'CREATE' | 'VIEW' | 'EDIT',
    voucher?: WmsInboundVoucher,
    preselectedProduct?: WmsProductService
  ) => {
    const firstPrd = preselectedProduct || products.find((p) => p.itemType !== 'SERVICE') || products[0];
    const supplierList = partners.filter((p) => p.type === 'SUPPLIER');
    if (mode === 'CREATE' || !voucher) {
      const nextNo = `NK-2026-${String(inboundVouchers.length + 1).padStart(3, '0')}`;
      const defPartner = supplierList[0];
      setVfVoucherNo(nextNo);
      setVfDate(new Date().toISOString().slice(0, 10));
      setVfPartnerCode(defPartner?.code || '');
      setVfPartnerName(defPartner?.name || 'Công ty Cổ phần Thiết bị & Vật tư Minh Phát');
      setVfDeliveryPerson(defPartner?.contactPerson || '');
      setVfAddress(defPartner?.address || 'Hà Nội, Việt Nam');
      setVfWarehouseId(preselectedProduct?.warehouseId || warehouses[0]?.id || 'wh-1');
      setVfCreatedBy('Nguyễn Văn Hải');
      setVfStatus('COMPLETED');
      setVfNote('');
      const initInQty = preselectedProduct
        ? Math.max(10, preselectedProduct.minStockQty * 2 - preselectedProduct.currentQty)
        : 10;
      const initInUnit = firstPrd ? getUnitName(firstPrd.unitId) : 'Cái';
      setVfLines(
        firstPrd
          ? [
              {
                productId: firstPrd.id,
                productCode: firstPrd.code,
                productName: firstPrd.name,
                unitName: initInUnit,
                quantity: initInQty,
                cartonCount: computeDefaultCartonCount(initInUnit, initInQty),
                unitPrice: firstPrd.costPrice,
              },
            ]
          : []
      );
      setVoucherFormView({ kind: 'INBOUND', mode: 'CREATE' });
    } else {
      setVfVoucherNo(voucher.voucherNo);
      setVfDate(voucher.date);
      setVfPartnerCode(voucher.partnerCode || supplierList.find((p) => p.name === voucher.supplierName)?.code || '');
      setVfPartnerName(voucher.supplierName);
      setVfDeliveryPerson(voucher.deliveryPerson || '');
      setVfAddress(voucher.address || 'Hà Nội, Việt Nam');
      setVfWarehouseId(voucher.warehouseId);
      setVfCreatedBy(voucher.createdBy || voucher.receiverName || 'Nguyễn Văn Hải');
      setVfStatus(voucher.status);
      setVfNote(voucher.note);
      setVfLines(
        voucher.lines.map((l) => ({
          ...l,
          cartonCount:
            l.cartonCount && Number(l.cartonCount) >= 1
              ? Math.round(Number(l.cartonCount))
              : computeDefaultCartonCount(l.unitName, l.quantity),
        }))
      );
      setVoucherFormView({ kind: 'INBOUND', mode, voucherId: voucher.id });
    }
    setActiveTab('INBOUND');
  };

  const openOutboundVoucherForm = (
    mode: 'CREATE' | 'VIEW' | 'EDIT',
    voucher?: WmsOutboundVoucher
  ) => {
    const firstPrd = products.find((p) => p.itemType !== 'SERVICE') || products[0];
    const customerList = partners.filter((p) => p.type === 'CUSTOMER');
    if (mode === 'CREATE' || !voucher) {
      const nextNo = `XK-2026-${String(outboundVouchers.length + 1).padStart(3, '0')}`;
      const defPartner = customerList[0];
      setVfVoucherNo(nextNo);
      setVfDate(new Date().toISOString().slice(0, 10));
      setVfPartnerCode(defPartner?.code || '');
      setVfPartnerName(defPartner?.name || 'Hệ thống Siêu thị Điện máy Hoàng Gia');
      setVfDeliveryPerson(defPartner?.contactPerson || '');
      setVfAddress(defPartner?.address || 'Hà Nội, Việt Nam');
      setVfWarehouseId(warehouses[0]?.id || 'wh-1');
      setVfCreatedBy('Lê Minh Tuấn');
      setVfReasonType('SALE');
      setVfStatus('COMPLETED');
      setVfNote('');
      const initOutUnit = firstPrd ? getUnitName(firstPrd.unitId) : 'Cái';
      setVfLines(
        firstPrd
          ? [
              {
                productId: firstPrd.id,
                productCode: firstPrd.code,
                productName: firstPrd.name,
                unitName: initOutUnit,
                quantity: 5,
                cartonCount: computeDefaultCartonCount(initOutUnit, 5),
                unitPrice: firstPrd.sellingPrice,
              },
            ]
          : []
      );
      setVoucherFormView({ kind: 'OUTBOUND', mode: 'CREATE' });
    } else {
      setVfVoucherNo(voucher.voucherNo);
      setVfDate(voucher.date);
      setVfPartnerCode(voucher.partnerCode || customerList.find((p) => p.name === voucher.customerOrDept)?.code || '');
      setVfPartnerName(voucher.customerOrDept);
      setVfDeliveryPerson(voucher.deliveryPerson || '');
      setVfAddress(voucher.address || 'Hà Nội, Việt Nam');
      setVfWarehouseId(voucher.warehouseId);
      setVfCreatedBy(voucher.createdBy || voucher.issuerName || 'Lê Minh Tuấn');
      setVfReasonType(voucher.reasonType);
      setVfStatus(voucher.status);
      setVfNote(voucher.note);
      setVfLines(
        voucher.lines.map((l) => ({
          ...l,
          cartonCount:
            l.cartonCount && Number(l.cartonCount) >= 1
              ? Math.round(Number(l.cartonCount))
              : computeDefaultCartonCount(l.unitName, l.quantity),
        }))
      );
      setVoucherFormView({ kind: 'OUTBOUND', mode, voucherId: voucher.id });
    }
    setActiveTab('OUTBOUND');
  };

  const handlePartnerSelect = (code: string) => {
    setVfPartnerCode(code);
    const found = partners.find((p) => p.code === code);
    if (found) {
      setVfPartnerName(found.name);
      setVfAddress(found.address);
      setVfDeliveryPerson(found.contactPerson);
    }
  };

  const handleAddVoucherLine = () => {
    const physical = products.filter((p) => p.itemType !== 'SERVICE');
    const usedIds = new Set(vfLines.map((l) => l.productId));
    const nextPrd = physical.find((p) => !usedIds.has(p.id)) || physical[0] || products[0];
    if (!nextPrd) return;
    const isIn = voucherFormView?.kind === 'INBOUND';
    const nextUnit = getUnitName(nextPrd.unitId);
    setVfLines((prev) => [
      ...prev,
      {
        productId: nextPrd.id,
        productCode: nextPrd.code,
        productName: nextPrd.name,
        unitName: nextUnit,
        quantity: 1,
        cartonCount: computeDefaultCartonCount(nextUnit, 1),
        unitPrice: isIn ? nextPrd.costPrice : nextPrd.sellingPrice,
      },
    ]);
  };

  const handleSaveVoucherForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherFormView || voucherFormView.mode === 'VIEW') return;
    if (!vfVoucherNo.trim() || !vfPartnerName.trim()) {
      alert('Vui lòng nhập đầy đủ Mã chứng từ và Tên đối tượng.');
      return;
    }
    if (vfLines.length === 0) {
      alert('Phiếu phải có ít nhất 1 dòng hàng hóa.');
      return;
    }

    try {
      const payload = {
        kind: voucherFormView.kind,
        voucherNo: vfVoucherNo.trim().toUpperCase(),
        date: vfDate,
        partnerCode: vfPartnerCode,
        partnerName: vfPartnerName.trim(),
        deliveryPerson: vfDeliveryPerson.trim(),
        address: vfAddress.trim(),
        reasonType: vfReasonType,
        warehouseId: vfWarehouseId,
        picName: vfCreatedBy.trim() || 'Thủ kho',
        createdBy: vfCreatedBy.trim() || 'Admin Management',
        note: vfNote.trim(),
        status: vfStatus,
        lines: vfLines.map((l) => ({
          ...l,
          cartonCount: computeDefaultCartonCount(l.unitName, l.quantity),
        })),
      };
      if (voucherFormView.mode === 'EDIT' && voucherFormView.voucherId) {
        await api.put(`/wms/vouchers/${voucherFormView.voucherId}`, payload);
        showToast(`Đã cập nhật chứng từ ${payload.voucherNo}`);
      } else {
        await api.post('/wms/vouchers', payload);
        showToast(`Đã tạo chứng từ ${payload.voucherNo}`);
      }
      setVoucherFormView(null);
      await refreshFromDb();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi lưu chứng từ vào database');
    }
  };

  const handleToggleVoucherStatus = async (kind: 'INBOUND' | 'OUTBOUND', voucherId: string) => {
    try {
      const res = await api.post(`/wms/vouchers/${voucherId}/toggle-status`);
      await refreshFromDb();
      const updated = res.data;
      showToast(
        updated?.status === 'COMPLETED'
          ? `Đã duyệt phiếu ${kind === 'INBOUND' ? 'nhập' : 'xuất'} ${updated?.voucherNo || ''} & cập nhật tồn kho`
          : `Đã chuyển phiếu ${updated?.voucherNo || ''} về trạng thái Chờ duyệt`
      );
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Không thể cập nhật trạng thái phiếu');
    }
  };

  const handleDeleteVouchers = async (kind: 'INBOUND' | 'OUTBOUND', ids: string[]) => {
    if (ids.length === 0) return;
    try {
      await api.post('/wms/vouchers/bulk-delete', { ids });
      if (kind === 'INBOUND') {
        setSelectedInboundIds((prev) => prev.filter((id) => !ids.includes(id)));
      } else {
        setSelectedOutboundIds((prev) => prev.filter((id) => !ids.includes(id)));
      }
      await refreshFromDb();
      showToast(`Đã xóa ${ids.length} phiếu ${kind === 'INBOUND' ? 'nhập' : 'xuất'} kho`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi xóa chứng từ');
    }
  };

  const handleCreateTransferOrAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPrd = products.find((p) => p.id === taProductId);
    if (!targetPrd) return;
    const prefix = taType === 'TRANSFER' ? 'CK' : 'KK';
    const nextCode = `${prefix}-2026-${String(transferAudits.length + 1).padStart(3, '0')}`;
    try {
      await api.post('/wms/transfer-audits', {
        voucherNo: nextCode,
        date: new Date().toISOString().slice(0, 10),
        type: taType,
        warehouseId: taWarehouseId,
        targetWarehouseId: taType === 'TRANSFER' ? taTargetWarehouseId : undefined,
        productId: targetPrd.id,
        productName: targetPrd.name,
        bookQty: Number(targetPrd.currentQty || 0),
        actualOrTransferQty: Math.max(0, Number(taActualQty) || 0),
        picName: taPicName.trim() || 'Nhân viên kiểm kê',
        note:
          taNote.trim() ||
          (taType === 'AUDIT'
            ? 'Cân bằng tồn kho theo biên bản kiểm kê thực tế'
            : 'Điều chuyển hàng hóa nội bộ giữa các kho'),
      });
      setIsTransferAuditModalOpen(false);
      await refreshFromDb();
      showToast(`Đã lưu chứng từ ${nextCode} vào database`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi lưu biên bản chuyển kho / kiểm kê');
    }
  };

  const openAddProductModal = () => {
    setEditingProduct(null);
    setPrdCode(`VT-${String(products.length + 1).padStart(3, '0')}`);
    setPrdName('');
    setPrdType('GOODS');
    setPrdCategoryId(categories[0]?.id || 'cat-1');
    setPrdUnitId(units[0]?.id || 'u-1');
    setPrdWarehouseId(warehouses[0]?.id || 'wh-1');
    setPrdCostPrice(250000);
    setPrdSellingPrice(360000);
    setPrdCurrentQty(50);
    setPrdMinStockQty(15);
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (prd: WmsProductService) => {
    setEditingProduct(prd);
    setPrdCode(prd.code);
    setPrdName(prd.name);
    setPrdType(prd.itemType);
    setPrdCategoryId(prd.categoryId);
    setPrdUnitId(prd.unitId);
    setPrdWarehouseId(prd.warehouseId);
    setPrdCostPrice(prd.costPrice);
    setPrdSellingPrice(prd.sellingPrice);
    setPrdCurrentQty(prd.currentQty);
    setPrdMinStockQty(prd.minStockQty);
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prdCode.trim() || !prdName.trim()) return;
    try {
      const payload = {
        code: prdCode.trim().toUpperCase(),
        name: prdName.trim(),
        itemType: prdType,
        categoryId: prdCategoryId || null,
        unitId: prdUnitId || null,
        warehouseId: prdWarehouseId || null,
        costPrice: Math.max(0, Number(prdCostPrice) || 0),
        sellingPrice: Math.max(0, Number(prdSellingPrice) || 0),
        currentQty: prdType === 'SERVICE' ? 0 : Math.max(0, Number(prdCurrentQty) || 0),
        minStockQty: prdType === 'SERVICE' ? 0 : Math.max(0, Number(prdMinStockQty) || 0),
      };
      if (editingProduct) {
        await api.put(`/wms/products/${editingProduct.id}`, payload);
        showToast(`Đã cập nhật thông tin "${payload.name}"`);
      } else {
        await api.post('/wms/products', payload);
        showToast(`Đã thêm mới "${payload.name}" vào database`);
      }
      setEditingProduct(null);
      setIsProductModalOpen(false);
      await refreshFromDb();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi lưu sản phẩm vào database');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catCode.trim() || !catName.trim()) return;
    try {
      await api.post('/wms/categories', {
        code: catCode.trim().toUpperCase(),
        name: catName.trim(),
        description: catDesc.trim() || 'Nhóm vật tư hàng hóa trong kho',
      });
      setCatCode('');
      setCatName('');
      setCatDesc('');
      setIsCategoryModalOpen(false);
      await refreshFromDb();
      showToast(`Đã thêm danh mục hàng hóa "${catName.trim()}"`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi thêm danh mục');
    }
  };

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whCode.trim() || !whName.trim()) return;
    try {
      await api.post('/wms/warehouses', {
        code: whCode.trim().toUpperCase(),
        name: whName.trim(),
        address: whAddress.trim() || 'Khu công nghiệp tập trung',
        managerName: whManager.trim() || 'Nguyễn Văn Hải',
        maxCapacity: Math.max(100, Number(whCapacity) || 2000),
      });
      setWhCode('');
      setWhName('');
      setWhAddress('');
      setIsWarehouseModalOpen(false);
      await refreshFromDb();
      showToast(`Đã thêm kho lưu trữ "${whName.trim()}"`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi thêm kho');
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitCode.trim() || !unitName.trim()) return;
    try {
      await api.post('/wms/units', {
        code: unitCode.trim().toUpperCase(),
        name: unitName.trim(),
        conversionNote: unitNote.trim() || 'Đơn vị tính chuẩn',
      });
      setUnitCode('');
      setUnitName('');
      setIsUnitModalOpen(false);
      await refreshFromDb();
      showToast(`Đã thêm đơn vị tính "${unitName.trim()}"`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi thêm đơn vị tính');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stCode.trim() || !stName.trim()) return;
    try {
      await api.post('/wms/staff', {
        code: stCode.trim().toUpperCase(),
        fullName: stName.trim(),
        position: stPosition,
        warehouseName: stWarehouse,
        shift: stShift,
        phone: stPhone.trim() || '0900 000 000',
        status: 'ACTIVE',
      });
      setStCode('');
      setStName('');
      setIsStaffModalOpen(false);
      await refreshFromDb();
      showToast(`Đã thêm nhân sự kho "${stName.trim()}" (${stPosition})`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi thêm nhân sự');
    }
  };

  const openPartnerModal = (partner?: WmsPartner) => {
    if (partner) {
      setEditingPartner(partner);
      setPtCode(partner.code);
      setPtName(partner.name);
      setPtType(partner.type);
      setPtContact(partner.contactPerson);
      setPtPhone(partner.phone || '');
      setPtTaxCode(partner.taxCode || '');
      setPtAddress(partner.address);
      setPtNote(partner.note || '');
    } else {
      setEditingPartner(null);
      const nextIdx = partners.length + 1;
      setPtCode(`NCC-2026-${String(nextIdx).padStart(2, '0')}`);
      setPtName('');
      setPtType('SUPPLIER');
      setPtContact('');
      setPtPhone('');
      setPtTaxCode('');
      setPtAddress('');
      setPtNote('');
    }
    setIsPartnerModalOpen(true);
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = ptCode.trim().toUpperCase();
    const cleanName = ptName.trim();
    if (!cleanCode || !cleanName) return;

    try {
      const payload = {
        code: cleanCode,
        name: cleanName,
        type: ptType,
        contactPerson: ptContact.trim() || 'Chưa cập nhật',
        phone: ptPhone.trim() || undefined,
        taxCode: ptTaxCode.trim() || undefined,
        address: ptAddress.trim() || 'Chưa cập nhật',
        note: ptNote.trim() || undefined,
      };
      if (editingPartner) {
        await api.put(`/wms/partners/${encodeURIComponent(editingPartner.code)}`, payload);
        showToast(`Đã cập nhật đối tác "${payload.name}" (${payload.code})`);
      } else {
        await api.post('/wms/partners', payload);
        showToast(`Đã thêm đối tác mới "${payload.name}" (${payload.code})`);
      }
      setIsPartnerModalOpen(false);
      await refreshFromDb();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi lưu đối tác');
    }
  };

  const handleAssignBin = async (payload: {
    warehouseId: string;
    row: string;
    col: number;
    tier: number;
    productId: string;
    qty: number;
    note?: string;
  }) => {
    try {
      const res = await api.put('/wms/bins', payload);
      const binCode = res.data?.binCode || makeBinCode(payload.row, payload.col, payload.tier);
      const prd = products.find((p) => p.id === payload.productId);
      await refreshFromDb();
      showToast(`Đã xếp ${payload.qty} ${prd?.code || 'SP'} vào ô kệ ${binCode}`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi xếp hàng lên ô kệ');
    }
  };

  const handleRemoveBin = async (warehouseId: string, binCode: string) => {
    try {
      await api.delete(`/wms/bins/${encodeURIComponent(warehouseId)}/${encodeURIComponent(binCode)}`);
      await refreshFromDb();
      showToast(`Đã dỡ hàng khỏi ô kệ ${binCode}`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi dỡ hàng khỏi ô kệ');
    }
  };

  const handleMoveBin = async (warehouseId: string, fromBinCode: string, toBinCode: string) => {
    try {
      await api.post('/wms/bins/move', { warehouseId, fromBinCode, toBinCode });
      await refreshFromDb();
      showToast(`Đã điều chuyển hàng từ ${fromBinCode} sang ${toBinCode}`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi điều chuyển ô kệ');
    }
  };

  const openRackModal = (rack?: WmsRackConfig) => {
    if (rack) {
      setEditingRack(rack);
      setRkWarehouseId(rack.warehouseId);
      setRkCode(rack.code);
      setRkName(rack.name);
      setRkColumns(rack.columns);
      setRkTiers(rack.tiers);
      setRkSlotsPerBay(rack.slotsPerBay || 1);
      setRkWidthCm(rack.widthCm);
      setRkDepthCm(rack.depthCm);
      setRkTierHeightCm(rack.tierHeightCm);
      setRkMaxLoadKg(rack.maxLoadKg);
      setRkType(rack.rackType);
      setRkNote(rack.note || '');
    } else {
      setEditingRack(null);
      const targetWh = rackWarehouseFilter !== 'ALL' ? rackWarehouseFilter : warehouses[0]?.id || 'wh-1';
      const existingInWh = racks.filter((r) => r.warehouseId === targetWh);
      const nextLetter = String.fromCharCode(65 + existingInWh.length);
      setRkWarehouseId(targetWh);
      setRkCode(nextLetter);
      setRkName(`Dãy Kệ ${nextLetter}`);
      setRkColumns(4);
      setRkTiers(3);
      setRkSlotsPerBay(1);
      setRkWidthCm(240);
      setRkDepthCm(120);
      setRkTierHeightCm(160);
      setRkMaxLoadKg(500);
      setRkType('PALLET');
      setRkNote('');
    }
    setIsRackModalOpen(true);
  };

  const handleSaveRack = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = rkCode.trim().toUpperCase();
    const cleanName = rkName.trim();
    if (!cleanCode || !cleanName) return;

    try {
      const payload = {
        warehouseId: rkWarehouseId,
        code: cleanCode,
        name: cleanName,
        columns: Math.max(1, Math.min(10, Number(rkColumns) || 4)),
        tiers: Math.max(1, Math.min(6, Number(rkTiers) || 3)),
        slotsPerBay: Math.max(1, Math.min(4, Number(rkSlotsPerBay) || 1)),
        widthCm: Math.max(60, Number(rkWidthCm) || 240),
        depthCm: Math.max(40, Number(rkDepthCm) || 120),
        tierHeightCm: Math.max(40, Number(rkTierHeightCm) || 160),
        maxLoadKg: Math.max(50, Number(rkMaxLoadKg) || 500),
        rackType: rkType,
        note: rkNote.trim() || undefined,
      };
      if (editingRack) {
        await api.put(`/wms/racks/${editingRack.id}`, payload);
        showToast(`Đã cập nhật cấu hình kệ ${payload.code}`);
      } else {
        await api.post('/wms/racks', payload);
        showToast(`Đã thêm kệ mới ${payload.code} vào database`);
      }
      setIsRackModalOpen(false);
      await refreshFromDb();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi lưu cấu hình kệ');
    }
  };

  const handleDeleteRack = async (rack: WmsRackConfig) => {
    try {
      await api.delete(`/wms/racks/${rack.id}`);
      await refreshFromDb();
      showToast(`Đã xóa kệ ${rack.code} (${rack.name})`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Lỗi khi xóa kệ');
    }
  };

  const TOP_NAV_TABS: { id: WmsTopTabId; label: string }[] = [
    { id: 'PROCESS', label: 'Quy trình' },
    { id: 'OVERVIEW', label: 'Tổng quan' },
    { id: 'INBOUND', label: 'Nhập kho' },
    { id: 'OUTBOUND', label: 'Xuất kho' },
    { id: 'TRANSFER_AUDIT', label: 'Chuyển kho & Kiểm kê' },
    { id: 'PRODUCTS_SERVICES', label: 'Sản phẩm' },
    { id: 'RACKS', label: 'Kệ' },
    { id: 'CATEGORIES', label: 'Danh mục hàng hóa' },
    { id: 'UNITS', label: 'Đơn vị tính' },
    { id: 'WORKFORCE', label: 'Quản lý nhân lực' },
    { id: 'PARTNERS', label: 'Đối tác' },
    { id: 'REPORTS', label: 'Báo cáo' },
  ];

  const REPORT_LIST: { key: WmsReportKey; title: string; subtitle: string }[] = [
    {
      key: 'DETAIL_LEDGER',
      title: 'Sổ chi tiết vật tư hàng hóa',
      subtitle: 'Theo dõi chi tiết từng chứng từ Nhập - Xuất - Tồn theo mặt hàng và kho',
    },
    {
      key: 'STOCK_SUMMARY',
      title: 'Tổng hợp tồn kho',
      subtitle: 'Bảng cân đối Số lượng & Giá trị Đầu kỳ - Nhập - Xuất - Cuối kỳ toàn kho',
    },
    {
      key: 'COST_RECONCILIATION',
      title: 'Báo cáo đối chiếu giá thành và giá trị nhập kho',
      subtitle: 'Đối chiếu đơn giá mua, chi phí bốc xếp và giá vốn nhập kho thực tế',
    },
    {
      key: 'GL_RECONCILIATION',
      title: 'Báo cáo đối chiếu kho và sổ cái',
      subtitle: 'Kiểm tra chênh lệch giữa Sổ kho vật tư (TK 152, 156) và Sổ cái kế toán',
    },
    {
      key: 'FIFO_BATCH_AGING',
      title: 'Báo cáo hàng tồn kho theo chứng từ nhập (PP nhập trước xuất trước)',
      subtitle: 'Phân tích tuổi tồn kho và thứ tự ưu tiên xuất theo lô chứng từ nhập (FIFO)',
    },
  ];

  const getProductStockInWarehouse = (whId: string, prdId: string) => {
    const prd = products.find((p) => p.id === prdId);
    if (prd && prd.warehouseId === whId) {
      return Math.max(0, Number(prd.currentQty || 0));
    }
    const binsInWh = binLocations.filter((b) => b.warehouseId === whId && b.productId === prdId);
    if (binsInWh.length > 0) {
      return binsInWh.reduce((s, b) => s + Number(b.qty || 0), 0);
    }
    return getWarehouseProductStock(whId, prdId);
  };

  const filteredProducts = products.filter((p) => {
    if (productCategoryFilter !== 'ALL' && p.categoryId !== productCategoryFilter) return false;
    if (productWarehouseFilter !== 'ALL') {
      const stockInWh = getProductStockInWarehouse(productWarehouseFilter, p.id);
      if (stockInWh <= 0 && p.warehouseId !== productWarehouseFilter) return false;
    }
    if (productSearch.trim()) {
      const q = productSearch.trim().toLowerCase();
      if (!p.code.toLowerCase().includes(q) && !p.name.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="min-h-[calc(100vh-5rem)] -m-4 sm:-m-6 bg-[#d9ebe5]/70 text-slate-800 flex flex-col">
      <div className="bg-[#d2e7e0] border-b border-slate-300/90 px-4 sm:px-6 flex items-center sticky top-16 z-10 shadow-xs">
        <div className="flex items-center gap-0.5 overflow-x-auto w-full">
          {TOP_NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setVoucherFormView(null);
                  setActiveTab(tab.id);
                }}
                className={`relative px-3 py-3 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'text-slate-950 font-extrabold'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-white/30'
                }`}
              >
                <span>{tab.label}</span>
                {isActive && (
                  <span className="absolute left-0 right-0 bottom-0 h-[3px] flex">
                    <span className="w-1/2 bg-amber-400" />
                    <span className="w-1/2 bg-[#2ca01c]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {toastMessage && (
        <div className="mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold shadow-lg flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-white/80 hover:text-white font-bold ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
        {activeTab === 'PROCESS' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch pt-2">
            <div className="lg:col-span-8 flex flex-col gap-3">
              <div className="bg-white rounded-sm border border-slate-200/90 shadow-xs flex-1 flex flex-col">
                <div className="py-3.5 px-6 border-b border-slate-100 text-center">
                  <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
                    NGHIỆP VỤ KHO
                  </h2>
                </div>

                <div className="flex-1 px-6 py-8 flex flex-col justify-center">
                  <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto w-full">
                    <button
                      type="button"
                      onClick={() => setActiveTab('INBOUND')}
                      className="group p-3 rounded-xl hover:bg-emerald-50/70 transition flex flex-col items-center cursor-pointer"
                    >
                      <div className="transform group-hover:-translate-y-1 transition">
                        <SvgInboundWarehouseIcon />
                      </div>
                      <span className="mt-2 text-xs font-bold text-slate-700 group-hover:text-[#2ca01c]">
                        Nhập kho
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('OUTBOUND')}
                      className="group p-3 rounded-xl hover:bg-emerald-50/70 transition flex flex-col items-center cursor-pointer"
                    >
                      <div className="transform group-hover:-translate-y-1 transition">
                        <SvgOutboundWarehouseIcon />
                      </div>
                      <span className="mt-2 text-xs font-bold text-slate-700 group-hover:text-[#2ca01c]">
                        Xuất kho
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setTaType('TRANSFER');
                        setActiveTab('TRANSFER_AUDIT');
                      }}
                      className="group p-3 rounded-xl hover:bg-emerald-50/70 transition flex flex-col items-center cursor-pointer"
                    >
                      <div className="transform group-hover:-translate-y-1 transition">
                        <SvgTransferWarehouseIcon />
                      </div>
                      <span className="mt-2 text-xs font-bold text-slate-700 group-hover:text-[#2ca01c]">
                        Chuyển kho
                      </span>
                    </button>
                  </div>

                  <div className="max-w-2xl mx-auto w-full my-1 relative py-5">
                    <div className="absolute top-0 left-[16.66%] w-[1.5px] h-5 bg-[#a3b899]" />
                    <div className="absolute top-0 left-[50%] w-[1.5px] h-5 bg-[#a3b899]" />
                    <div className="absolute top-0 left-[83.33%] w-[1.5px] h-5 bg-[#a3b899]" />

                    <div className="relative flex items-center">
                      <div className="w-full h-[1.5px] bg-[#a3b899]" />
                      <div className="w-2.5 h-2.5 border-t-[1.5px] border-r-[1.5px] border-[#a3b899] rotate-45 -ml-2.5" />
                    </div>

                    <div className="absolute bottom-0 left-[33.33%] w-[1.5px] h-5 bg-[#a3b899]" />
                    <div className="absolute bottom-0 left-[66.66%] w-[1.5px] h-5 bg-[#a3b899]" />
                  </div>

                  <div className="grid grid-cols-2 gap-6 max-w-lg mx-auto w-full">
                    <button
                      type="button"
                      onClick={() => setIsCostingModalOpen(true)}
                      className="group p-3 rounded-xl hover:bg-emerald-50/70 transition flex flex-col items-center cursor-pointer"
                    >
                      <div className="transform group-hover:-translate-y-1 transition">
                        <SvgCostCalculationIcon />
                      </div>
                      <span className="mt-2 text-xs font-bold text-slate-700 group-hover:text-[#2ca01c]">
                        Tính giá xuất kho
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setTaType('AUDIT');
                        setActiveTab('TRANSFER_AUDIT');
                      }}
                      className="group p-3 rounded-xl hover:bg-emerald-50/70 transition flex flex-col items-center cursor-pointer"
                    >
                      <div className="transform group-hover:-translate-y-1 transition">
                        <SvgInventoryAuditIcon />
                      </div>
                      <span className="mt-2 text-xs font-bold text-slate-700 group-hover:text-[#2ca01c]">
                        Kiểm kê
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-sm border border-slate-200/90 shadow-xs grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('CATEGORIES')}
                  className="py-4 px-3 hover:bg-emerald-50/60 transition flex flex-col items-center justify-center gap-1.5 cursor-pointer group"
                >
                  <Warehouse className="w-6 h-6 text-[#2ca01c] group-hover:scale-110 transition" />
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-slate-950">
                    Kho & Danh mục
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('PRODUCTS_SERVICES')}
                  className="py-4 px-3 hover:bg-emerald-50/60 transition flex flex-col items-center justify-center gap-1.5 cursor-pointer group"
                >
                  <Package className="w-6 h-6 text-[#2ca01c] group-hover:scale-110 transition" />
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-slate-950">
                    Vật tư hàng hóa
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('UNITS')}
                  className="py-4 px-3 hover:bg-emerald-50/60 transition flex flex-col items-center justify-center gap-1.5 cursor-pointer group"
                >
                  <Ruler className="w-6 h-6 text-[#2ca01c] group-hover:scale-110 transition" />
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-slate-950">
                    Đơn vị tính
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('WORKFORCE')}
                  className="py-4 px-3 hover:bg-emerald-50/60 transition flex flex-col items-center justify-center gap-1.5 cursor-pointer group"
                >
                  <Users className="w-6 h-6 text-[#2ca01c] group-hover:scale-110 transition" />
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-slate-950">
                    Quản lý nhân lực
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('OVERVIEW')}
                  className="py-4 px-3 hover:bg-emerald-50/60 transition flex flex-col items-center justify-center gap-1.5 cursor-pointer group col-span-2 sm:col-span-1"
                >
                  <BarChart3 className="w-6 h-6 text-[#2ca01c] group-hover:scale-110 transition" />
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-slate-950">
                    Tổng quan kho
                  </span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white rounded-sm border border-slate-200/90 shadow-xs flex flex-col justify-between">
              <div>
                <div className="py-3.5 px-5 border-b border-slate-100 text-center">
                  <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
                    BÁO CÁO
                  </h2>
                </div>

                <div className="divide-y divide-slate-100 px-5">
                  {REPORT_LIST.map((rep) => (
                    <button
                      key={rep.key}
                      type="button"
                      onClick={() => {
                        setSelectedReport(rep.key);
                        setActiveTab('REPORTS');
                      }}
                      className="w-full py-4 text-left flex items-start gap-2.5 hover:text-[#2ca01c] transition cursor-pointer group"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-500 group-hover:bg-[#2ca01c] mt-1.5 shrink-0" />
                      <span className="text-xs font-medium text-slate-700 group-hover:text-[#2ca01c] leading-relaxed">
                        {rep.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="py-3.5 px-5 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('REPORTS')}
                  className="text-xs font-semibold text-sky-600 hover:text-sky-700 hover:underline cursor-pointer"
                >
                  Tất cả báo cáo
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'OVERVIEW' && (() => {
          const physicalItems = products.filter((p) => p.itemType !== 'SERVICE');

          const curInM = Math.round(kpiSummary.totalInboundValue / 1_000_000);
          const curOutM = Math.round(kpiSummary.totalOutboundValue / 1_000_000);
          const curStockM = Math.round(kpiSummary.totalStockValue / 1_000_000);

          const productCostById = new Map<string, number>(
            physicalItems.map((p) => [p.id, Number(p.costPrice || 0)])
          );
          const chartMonths = [
            { ym: '2026-06', label: 'Tháng 06' },
            { ym: '2026-07', label: 'Tháng 07' },
            { ym: '2026-08', label: 'Tháng 08' },
            { ym: '2026-09', label: 'Tháng 09' },
            { ym: '2026-10', label: 'Tháng 10' },
            { ym: '2026-11', label: 'Tháng 11' },
            { ym: '2026-12', label: 'Tháng 12' },
          ];
          const completedInAll = inboundVouchers.filter((v) => v.status === 'COMPLETED');
          const completedOutAll = outboundVouchers.filter((v) => v.status === 'COMPLETED');

          const runningQtyMap = new Map<string, number>();
          completedInAll
            .filter((v) => (v.date || '') < '2026-06')
            .forEach((v) =>
              (v.lines || []).forEach((l) =>
                runningQtyMap.set(l.productId, (runningQtyMap.get(l.productId) || 0) + Number(l.quantity || 0))
              )
            );
          completedOutAll
            .filter((v) => (v.date || '') < '2026-06')
            .forEach((v) =>
              (v.lines || []).forEach((l) =>
                runningQtyMap.set(
                  l.productId,
                  Math.max(0, (runningQtyMap.get(l.productId) || 0) - Number(l.quantity || 0))
                )
              )
            );

          const monthlySeries = chartMonths.map((cm) => {
            const mIn = completedInAll.filter((v) => (v.date || '').startsWith(cm.ym));
            const mOut = completedOutAll.filter((v) => (v.date || '').startsWith(cm.ym));

            let inboundVal = 0;
            mIn.forEach((v) => {
              inboundVal += Number(v.totalAmount || 0);
              (v.lines || []).forEach((l) => {
                runningQtyMap.set(
                  l.productId,
                  (runningQtyMap.get(l.productId) || 0) + Number(l.quantity || 0)
                );
              });
            });

            let outboundVal = 0;
            mOut.forEach((v) => {
              outboundVal += Number(v.totalAmount || 0);
              (v.lines || []).forEach((l) => {
                runningQtyMap.set(
                  l.productId,
                  Math.max(0, (runningQtyMap.get(l.productId) || 0) - Number(l.quantity || 0))
                );
              });
            });

            let stockVal = 0;
            runningQtyMap.forEach((q, pid) => {
              stockVal += q * (productCostById.get(pid) || 0);
            });

            return {
              ym: cm.ym,
              label: cm.label,
              inboundM: Math.round(inboundVal / 1_000_000),
              outboundM: Math.round(outboundVal / 1_000_000),
              stockM: Math.round(stockVal / 1_000_000),
              inCount: mIn.length,
              outCount: mOut.length,
            };
          });
          const maxBarM = Math.max(
            500,
            Math.ceil(
              Math.max(
                500,
                ...monthlySeries.map((m) => Math.max(m.inboundM, m.outboundM, m.stockM))
              ) / 500
            ) * 500
          );

          const palette = ['#2ca01c', '#0284c7', '#f59e0b', '#7c3aed', '#e11d48'];
          const categoryBreakdown = categories
            .map((cat, idx) => {
              const catProducts = physicalItems.filter((p) => p.categoryId === cat.id);
              const val = catProducts.reduce(
                (s, p) => s + Number(p.currentQty || 0) * Number(p.costPrice || 0),
                0
              );
              const qty = catProducts.reduce((s, p) => s + Number(p.currentQty || 0), 0);
              return {
                id: cat.id,
                name: cat.name,
                code: cat.code,
                value: val,
                qty,
                color: palette[idx % palette.length],
              };
            })
            .filter((c) => c.value > 0 || c.qty > 0);

          const totalCatVal = Math.max(
            1,
            categoryBreakdown.reduce((s, c) => s + c.value, 0)
          );
          const donutRadius = 56;
          const donutCircumference = 2 * Math.PI * donutRadius;
          let accumulatedPct = 0;
          const donutSegments = categoryBreakdown.map((c) => {
            const pct = (c.value / totalCatVal) * 100;
            const strokeLen = (pct / 100) * donutCircumference;
            const offset = -(accumulatedPct / 100) * donutCircumference;
            accumulatedPct += pct;
            return { ...c, pct, strokeLen, offset };
          });

          const maxProductQty = Math.max(
            50,
            ...physicalItems.map((p) => Math.max(p.currentQty, p.minStockQty * 1.5))
          );

          const warehouseChartData = warehouses.map((wh, idx) => {
            const whItems = physicalItems.filter((p) => p.warehouseId === wh.id);
            const usedQty = whItems.reduce((s, p) => s + Number(p.currentQty || 0), 0);
            const whVal = whItems.reduce(
              (s, p) => s + Number(p.currentQty || 0) * Number(p.costPrice || 0),
              0
            );
            const fillPct = Math.min(100, Math.round((usedQty / Math.max(1, wh.capacityUnits)) * 100));
            return {
              ...wh,
              usedQty,
              whVal,
              whValM: Math.round(whVal / 1_000_000),
              fillPct,
              skuCount: whItems.length,
              color: palette[idx % palette.length],
            };
          });
          const maxWhValM = Math.max(100, ...warehouseChartData.map((w) => w.whValM));

          return (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-slate-400">
                      Tổng giá trị tồn kho
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                      +12.4% so với đầu kỳ
                    </span>
                  </div>
                  <div className="text-xl font-black text-emerald-700 mt-1 font-mono">
                    {kpiSummary.totalStockValue.toLocaleString('vi-VN')} đ
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Đang lưu trữ: <strong>{kpiSummary.totalStockUnits.toLocaleString('vi-VN')}</strong> đơn vị hàng ({physicalItems.length} SKU)
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-slate-400">
                      Tổng giá trị Nhập trong kỳ
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-bold text-[10px]">
                      {completedInAll.length} phiếu duyệt
                    </span>
                  </div>
                  <div className="text-xl font-black text-sky-700 mt-1 font-mono">
                    {kpiSummary.totalInboundValue.toLocaleString('vi-VN')} đ
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Tỷ lệ hoàn tất kiểm nhận: <strong className="text-emerald-700">100% đạt KCS</strong>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-slate-400">
                      Tổng giá trị Xuất trong kỳ
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold text-[10px]">
                      {completedOutAll.length} phiếu duyệt
                    </span>
                  </div>
                  <div className="text-xl font-black text-indigo-700 mt-1 font-mono">
                    {kpiSummary.totalOutboundValue.toLocaleString('vi-VN')} đ
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Vòng quay luân chuyển hàng: <strong>Tốt (Đúng tiến độ)</strong>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-slate-400">
                      Cảnh báo dưới tồn tối thiểu
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        kpiSummary.lowStockCount > 0
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {kpiSummary.lowStockCount > 0 ? 'Cần nhập bù' : 'An toàn'}
                    </span>
                  </div>
                  <div
                    className={`text-xl font-black mt-1 font-mono ${
                      kpiSummary.lowStockCount > 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {kpiSummary.lowStockCount} mặt hàng
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Nhân sự vận hành: <strong>{staffList.length} nhân viên ({warehouses.length} kho)</strong>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#2ca01c]" />
                        <span>Biểu Đồ Biến Động Giá Trị Nhập Kho – Xuất Kho – Tồn Kho (ĐVT: Triệu VNĐ)</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        So sánh tương quan lưu lượng hàng nhập vào, xuất ra và đường xu hướng lũy kế tồn kho từ Tháng 06 – Tháng 12/2026 (dữ liệu thực tế từ chứng từ đã duyệt).
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <span className="w-3 h-3 rounded-xs bg-[#2ca01c] inline-block" />
                        Giá trị Nhập
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <span className="w-3 h-3 rounded-xs bg-[#f59e0b] inline-block" />
                        Giá trị Xuất
                      </span>
                      <span className="flex items-center gap-1.5 text-sky-700">
                        <span className="w-3 h-0.5 bg-[#0284c7] inline-block relative">
                          <span className="w-2 h-2 rounded-full bg-[#0284c7] absolute -top-[3px] left-0.5" />
                        </span>
                        Đường Tồn kho
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 relative">
                    <svg viewBox="0 0 700 245" className="w-full h-64 overflow-visible select-none">
                      <text x="58" y="20" textAnchor="start" className="fill-slate-500 text-[10px] font-bold">
                        Triệu VNĐ
                      </text>

                      <line x1="58" y1="30" x2="58" y2="198" stroke="#94a3b8" strokeWidth="1.5" />

                      {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                        const y = 198 - ratio * 158;
                        const valLabel = Math.round(ratio * maxBarM).toLocaleString('vi-VN');
                        return (
                          <g key={idx}>
                            <line
                              x1="54"
                              y1={y}
                              x2="58"
                              y2={y}
                              stroke="#94a3b8"
                              strokeWidth="1.5"
                            />
                            <line
                              x1="58"
                              y1={y}
                              x2="686"
                              y2={y}
                              stroke={idx === 0 ? '#94a3b8' : '#e2e8f0'}
                              strokeWidth={idx === 0 ? '1.5' : '1'}
                              strokeDasharray={idx === 0 ? undefined : '4 3'}
                            />
                            <text
                              x="50"
                              y={y + 3.5}
                              textAnchor="end"
                              className="fill-slate-500 text-[10px] font-mono font-semibold"
                            >
                              {valLabel}tr
                            </text>
                          </g>
                        );
                      })}

                      {monthlySeries.map((m, idx) => {
                        const stepW = 88;
                        const groupX = 72 + idx * stepW;
                        const inH = m.inboundM > 0 ? Math.max(4, (m.inboundM / maxBarM) * 158) : 0;
                        const outH = m.outboundM > 0 ? Math.max(4, (m.outboundM / maxBarM) * 158) : 0;
                        const inY = 198 - inH;
                        const outY = 198 - outH;
                        const isHovered = hoveredMonthIdx === idx;
                        return (
                          <g
                            key={m.label}
                            onMouseEnter={() => setHoveredMonthIdx(idx)}
                            onMouseLeave={() => setHoveredMonthIdx(null)}
                            className="cursor-pointer"
                          >
                            <rect
                              x={groupX - 8}
                              y={30}
                              width={72}
                              height={168}
                              rx="6"
                              fill={isHovered ? '#ecfdf5' : 'transparent'}
                              opacity={isHovered ? 0.85 : 0}
                            />

                            {inH > 0 && (
                              <rect
                                x={groupX}
                                y={inY}
                                width="26"
                                height={inH}
                                rx="4"
                                fill={isHovered ? '#238616' : '#2ca01c'}
                              />
                            )}
                            <text
                              x={groupX + 13}
                              y={inY - 5}
                              textAnchor="middle"
                              className="fill-emerald-700 text-[9px] font-mono font-bold"
                            >
                              {m.inboundM.toLocaleString('vi-VN')}
                            </text>

                            {outH > 0 && (
                              <rect
                                x={groupX + 30}
                                y={outY}
                                width="26"
                                height={outH}
                                rx="4"
                                fill={isHovered ? '#d97706' : '#f59e0b'}
                              />
                            )}
                            <text
                              x={groupX + 43}
                              y={outY - 5}
                              textAnchor="middle"
                              className="fill-amber-700 text-[9px] font-mono font-bold"
                            >
                              {m.outboundM.toLocaleString('vi-VN')}
                            </text>

                            <text
                              x={groupX + 28}
                              y="219"
                              textAnchor="middle"
                              className={`text-[10px] ${
                                isHovered || idx === monthlySeries.length - 1
                                  ? 'fill-slate-950 font-extrabold'
                                  : 'fill-slate-500 font-semibold'
                              }`}
                            >
                              {m.label}
                            </text>
                          </g>
                        );
                      })}

                      <polyline
                        fill="none"
                        stroke="#0284c7"
                        strokeWidth="2.8"
                        className="pointer-events-none"
                        points={monthlySeries
                          .map((m, idx) => {
                            const cx = 72 + idx * 88 + 28;
                            const cy = 198 - (m.stockM / maxBarM) * 158;
                            return `${cx},${cy}`;
                          })
                          .join(' ')}
                      />

                      {monthlySeries.map((m, idx) => {
                        const cx = 72 + idx * 88 + 28;
                        const cy = 198 - (m.stockM / maxBarM) * 158;
                        const isHovered = hoveredMonthIdx === idx;
                        return (
                          <g key={`node-${idx}`} className="pointer-events-none">
                            <circle
                              cx={cx}
                              cy={cy}
                              r={isHovered ? '6' : '4.5'}
                              fill="#ffffff"
                              stroke="#0284c7"
                              strokeWidth="2.8"
                            />
                            <rect
                              x={cx - 24}
                              y={cy - 22}
                              width="48"
                              height="15"
                              rx="4"
                              fill={isHovered ? '#0284c7' : '#e0f2fe'}
                              stroke="#7dd3fc"
                              strokeWidth="1"
                            />
                            <text
                              x={cx}
                              y={cy - 11.5}
                              textAnchor="middle"
                              className={`text-[8.5px] font-mono font-extrabold ${
                                isHovered ? 'fill-white' : 'fill-sky-800'
                              }`}
                            >
                              {m.stockM.toLocaleString('vi-VN')}tr
                            </text>
                          </g>
                        );
                      })}
                    </svg>

                    {hoveredMonthIdx !== null && monthlySeries[hoveredMonthIdx] && (() => {
                      const hm = monthlySeries[hoveredMonthIdx];
                      const netFlow = hm.outboundM - hm.inboundM;
                      const leftPct = Math.min(70, Math.max(8, 10 + hoveredMonthIdx * 12.5));
                      return (
                        <div
                          className="absolute top-3 z-20 w-60 bg-slate-900/95 text-white rounded-xl p-3 shadow-xl border border-slate-700 text-[11px] pointer-events-none transition-all duration-150"
                          style={{ left: `${leftPct}%` }}
                        >
                          <div className="font-black text-emerald-300 border-b border-slate-700 pb-1 mb-1.5 flex items-center justify-between">
                            <span>📅 {hm.label}/2026</span>
                            <span className="text-[10px] text-slate-400 font-normal">
                              {hm.inCount}N / {hm.outCount}X duyệt
                            </span>
                          </div>
                          <div className="space-y-1 font-mono">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-300 font-sans">● Nhập kho:</span>
                              <span className="font-bold text-emerald-400">{hm.inboundM.toLocaleString('vi-VN')} tr</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-300 font-sans">● Xuất kho:</span>
                              <span className="font-bold text-amber-400">{hm.outboundM.toLocaleString('vi-VN')} tr</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-300 font-sans">● Tồn cuối kỳ:</span>
                              <span className="font-bold text-sky-400">{hm.stockM.toLocaleString('vi-VN')} tr</span>
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-slate-700/80">
                              <span className="text-slate-400 font-sans">Thặng dư Xuất - Nhập:</span>
                              <span className={`font-bold ${netFlow >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                                {netFlow >= 0 ? `+${netFlow.toLocaleString('vi-VN')}` : netFlow.toLocaleString('vi-VN')} tr
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span>
                      💡 <strong>Nhận định vận hành (T06–T12):</strong> Tổng giá trị xuất kho đạt{' '}
                      <strong className="text-amber-700">{curOutM.toLocaleString('vi-VN')} triệu đ</strong>{' '}
                      {curOutM >= curInM ? 'vượt' : 'so với'} tổng nhập kho{' '}
                      <strong className="text-[#2ca01c]">{curInM.toLocaleString('vi-VN')} triệu đ</strong> — Tồn kho cuối kỳ cân đối ở mức{' '}
                      <strong className="text-sky-700">{curStockM.toLocaleString('vi-VN')} triệu đ</strong>.
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('REPORTS')}
                      className="text-xs font-bold text-[#2ca01c] hover:underline cursor-pointer"
                    >
                      Xem sổ chi tiết →
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between">
                  <div className="pb-3 border-b border-slate-100">
                    <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#2ca01c]" />
                      <span>Cơ Cấu Giá Trị Tồn Theo Nhóm Hàng</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Tỷ trọng vốn tồn kho phân bổ theo từng danh mục vật tư hàng hóa.
                    </p>
                  </div>

                  <div className="my-3 flex items-center justify-center">
                    <div className="relative w-44 h-44 flex items-center justify-center">
                      <svg viewBox="0 0 140 140" className="w-44 h-44 -rotate-90">
                        <circle
                          cx="70"
                          cy="70"
                          r={donutRadius}
                          fill="transparent"
                          stroke="#f1f5f9"
                          strokeWidth="18"
                        />
                        {donutSegments.map((seg) => (
                          <circle
                            key={seg.id}
                            cx="70"
                            cy="70"
                            r={donutRadius}
                            fill="transparent"
                            stroke={seg.color}
                            strokeWidth="18"
                            strokeDasharray={`${seg.strokeLen} ${donutCircumference}`}
                            strokeDashoffset={seg.offset}
                            className="transition-all duration-300"
                          />
                        ))}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          Tổng vốn tồn
                        </span>
                        <span className="text-sm font-black text-slate-900 font-mono mt-0.5">
                          {Math.round(kpiSummary.totalStockValue / 1_000_000).toLocaleString('vi-VN')} Tr
                        </span>
                        <span className="text-[10px] font-semibold text-emerald-700">
                          {kpiSummary.totalStockUnits} đvt
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    {donutSegments.map((seg) => (
                      <div
                        key={seg.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-xs shrink-0"
                            style={{ backgroundColor: seg.color }}
                          />
                          <span className="font-semibold text-slate-700 truncate">
                            {seg.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 font-mono">
                          <span className="text-[11px] text-slate-500">
                            {Math.round(seg.value / 1_000_000).toLocaleString('vi-VN')}tr
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 font-bold text-[10px] text-slate-800 w-12 text-right">
                            {seg.pct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {(() => {
                const MAX_MIN_STOCK_PREVIEW = 6;
                const sortedMinStockItems = [...physicalItems].sort((a, b) => {
                  const ratioA = a.currentQty / Math.max(1, a.minStockQty);
                  const ratioB = b.currentQty / Math.max(1, b.minStockQty);
                  return ratioA - ratioB;
                });
                const previewMinStockItems = sortedMinStockItems.slice(0, MAX_MIN_STOCK_PREVIEW);
                const hasMoreMinStock = sortedMinStockItems.length > MAX_MIN_STOCK_PREVIEW;

                return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="min-w-0">
                        <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-[#2ca01c] shrink-0" />
                          <span>Biểu Đồ Tồn Kho Thực Tế So Với Định Mức Tồn Tối Thiểu (Min Stock)</span>
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Ưu tiên hiển thị {previewMinStockItems.length}/{sortedMinStockItems.length} mặt hàng có tỷ lệ tồn thấp nhất. Vạch đỏ thể hiện ngưỡng tối thiểu.
                        </p>
                      </div>
                      {hasMoreMinStock && (
                        <button
                          type="button"
                          onClick={() => {
                            setMinStockModalSearch('');
                            setMinStockModalFilter('ALL');
                            setIsMinStockModalOpen(true);
                          }}
                          className="text-xs font-bold text-[#2ca01c] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Xem thêm ({sortedMinStockItems.length}) →
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold">
                      <span className="flex items-center gap-1 text-emerald-700">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#2ca01c] inline-block" /> Tồn an toàn
                      </span>
                      <span className="flex items-center gap-1 text-rose-600">
                        <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" /> Dưới định mức
                      </span>
                      <span className="flex items-center gap-1 text-slate-600">
                        <span className="w-0.5 h-3 bg-rose-600 inline-block" /> Ngưỡng tối thiểu
                      </span>
                    </div>

                    <div className="space-y-3">
                      {previewMinStockItems.map((item) => {
                        const isLow = item.currentQty <= item.minStockQty;
                        const barPct = Math.min(100, Math.round((item.currentQty / maxProductQty) * 100));
                        const minMarkerPct = Math.min(96, Math.round((item.minStockQty / maxProductQty) * 100));
                        const uName = getUnitName(item.unitId);
                        return (
                          <div key={item.id} className="space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono font-bold text-indigo-700 shrink-0">{item.code}</span>
                                <span className="font-bold text-slate-800 truncate max-w-[230px]" title={item.name}>
                                  {item.name}
                                </span>
                                {isLow && (
                                  <span className="px-1.5 py-0.2 rounded bg-rose-100 border border-rose-300 text-rose-700 font-bold text-[10px] shrink-0">
                                    ⚠️ Thiếu hàng
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] text-slate-500">
                                  Tối thiểu: <strong>{item.minStockQty}</strong>
                                </span>
                                <span
                                  className={`font-mono font-black text-xs ${
                                    isLow ? 'text-rose-600' : 'text-emerald-700'
                                  }`}
                                >
                                  Tồn: {item.currentQty} {uName}
                                </span>
                                {isLow && (
                                  <button
                                    type="button"
                                    onClick={() => openInboundVoucherForm('CREATE', undefined, item)}
                                    className="px-2 py-0.5 rounded-md bg-[#2ca01c] hover:bg-[#238616] text-white font-bold text-[10px] cursor-pointer"
                                  >
                                    + Nhập bù
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="relative w-full h-3.5 rounded-lg bg-slate-100 border border-slate-200/80 overflow-hidden">
                              <div
                                className={`h-full rounded-lg transition-all duration-300 ${
                                  isLow ? 'bg-rose-500' : 'bg-[#2ca01c]'
                                }`}
                                style={{ width: `${Math.max(3, barPct)}%` }}
                              />
                              <div
                                className="absolute top-0 bottom-0 w-[2px] bg-rose-600 z-10"
                                style={{ left: `${minMarkerPct}%` }}
                                title={`Định mức tồn tối thiểu: ${item.minStockQty} ${uName}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {hasMoreMinStock && (
                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        Đang hiển thị <strong>{previewMinStockItems.length}</strong> /{' '}
                        <strong>{sortedMinStockItems.length}</strong> mặt hàng (còn{' '}
                        {sortedMinStockItems.length - previewMinStockItems.length} mặt hàng khác)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setMinStockModalSearch('');
                          setMinStockModalFilter('ALL');
                          setIsMinStockModalOpen(true);
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-[11px] cursor-pointer transition"
                      >
                        Xem tất cả ({sortedMinStockItems.length}) →
                      </button>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                        <Warehouse className="w-4 h-4 text-[#2ca01c]" />
                        <span>Biểu Đồ Phân Bổ Giá Trị & Sức Chứa Theo Kho</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Đối chiếu quy mô vốn hàng lưu trữ và tỷ lệ lấp đầy diện tích giữa các kho.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('CATEGORIES')}
                      className="text-xs font-bold text-[#2ca01c] hover:underline cursor-pointer shrink-0"
                    >
                      Chi tiết →
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-3 items-end pt-4 pb-2 px-2 bg-slate-50/70 rounded-xl border border-slate-200/80 min-h-[160px]">
                    {warehouseChartData.map((wh) => {
                      const colHeightPx = Math.max(18, Math.round((wh.whValM / maxWhValM) * 105));
                      return (
                        <div key={wh.id} className="flex flex-col items-center text-center">
                          <span className="font-mono font-black text-[11px] text-slate-800 mb-1">
                            {wh.whValM.toLocaleString('vi-VN')} Tr
                          </span>
                          <div className="w-12 bg-slate-200/70 rounded-t-lg flex items-end justify-center overflow-hidden">
                            <div
                              className="w-full rounded-t-lg transition-all duration-300"
                              style={{
                                height: `${colHeightPx}px`,
                                backgroundColor: wh.color,
                              }}
                            />
                          </div>
                          <span className="mt-1.5 font-mono font-bold text-[10px] text-slate-900">
                            {wh.code}
                          </span>
                          <span className="text-[10px] text-slate-500 truncate max-w-[115px]">
                            {wh.usedQty}/{wh.capacityUnits} đvt ({wh.fillPct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    {warehouseChartData.map((wh) => (
                      <div
                        key={`card-${wh.id}`}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            {wh.code} — {wh.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            Thủ kho: <strong>{wh.managerName}</strong> • {wh.skuCount} mặt hàng
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold text-[11px] shrink-0">
                          Lấp đầy {wh.fillPct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
                );
              })()}

              {isMinStockModalOpen &&
                createPortal(
                  (() => {
                    const lowCount = physicalItems.filter(
                      (item) => item.currentQty <= item.minStockQty
                    ).length;
                    const q = minStockModalSearch.trim().toLowerCase();
                    const modalItems = [...physicalItems]
                      .sort((a, b) => {
                        const rA = a.currentQty / Math.max(1, a.minStockQty);
                        const rB = b.currentQty / Math.max(1, b.minStockQty);
                        return rA - rB;
                      })
                      .filter((item) => {
                        if (minStockModalFilter === 'LOW' && item.currentQty > item.minStockQty) {
                          return false;
                        }
                        if (q && !item.code.toLowerCase().includes(q) && !item.name.toLowerCase().includes(q)) {
                          return false;
                        }
                        return true;
                      });

                    return (
                      <div className="fixed inset-0 z-[105] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
                          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                            <div>
                              <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                                <TrendingUp className="w-4 h-4 text-[#2ca01c]" />
                                <span>
                                  Chi Tiết Tồn Kho Thực Tế vs Định Mức Tồn Tối Thiểu ({physicalItems.length} mặt hàng)
                                </span>
                              </h3>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Sắp xếp ưu tiên các mặt hàng sát hoặc dưới ngưỡng tồn tối thiểu lên đầu danh sách.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsMinStockModalOpen(false)}
                              className="px-2 py-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 font-bold text-sm cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>

                          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2.5">
                            <div className="relative flex-1 min-w-[200px]">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={minStockModalSearch}
                                onChange={(e) => setMinStockModalSearch(e.target.value)}
                                placeholder="Tìm theo mã hàng, tên sản phẩm..."
                                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#2ca01c]"
                              />
                            </div>
                            <div className="flex items-center gap-1.5 text-xs">
                              <button
                                type="button"
                                onClick={() => setMinStockModalFilter('ALL')}
                                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition ${
                                  minStockModalFilter === 'ALL'
                                    ? 'bg-[#2ca01c] text-white'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                Tất cả ({physicalItems.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => setMinStockModalFilter('LOW')}
                                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition ${
                                  minStockModalFilter === 'LOW'
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-white border border-slate-200 text-rose-600 hover:bg-rose-50'
                                }`}
                              >
                                Dưới định mức ({lowCount})
                              </button>
                            </div>
                          </div>

                          <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
                            {modalItems.length === 0 ? (
                              <div className="py-10 text-center text-xs text-slate-400">
                                Không có mặt hàng phù hợp với bộ lọc.
                              </div>
                            ) : (
                              modalItems.map((item) => {
                                const isLow = item.currentQty <= item.minStockQty;
                                const barPct = Math.min(100, Math.round((item.currentQty / maxProductQty) * 100));
                                const minMarkerPct = Math.min(
                                  96,
                                  Math.round((item.minStockQty / maxProductQty) * 100)
                                );
                                const uName = getUnitName(item.unitId);
                                return (
                                  <div key={`modal-${item.id}`} className="space-y-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-mono font-bold text-indigo-700 shrink-0">
                                          {item.code}
                                        </span>
                                        <span className="font-bold text-slate-800 truncate">
                                          {item.name}
                                        </span>
                                        {isLow && (
                                          <span className="px-1.5 py-0.2 rounded bg-rose-100 border border-rose-300 text-rose-700 font-bold text-[10px] shrink-0">
                                            ⚠️ Thiếu hàng
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0">
                                        <span className="text-[11px] text-slate-500">
                                          Tối thiểu: <strong>{item.minStockQty}</strong>
                                        </span>
                                        <span
                                          className={`font-mono font-black text-xs ${
                                            isLow ? 'text-rose-600' : 'text-emerald-700'
                                          }`}
                                        >
                                          Tồn: {item.currentQty} {uName}
                                        </span>
                                        {isLow && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setIsMinStockModalOpen(false);
                                              openInboundVoucherForm('CREATE', undefined, item);
                                            }}
                                            className="px-2 py-0.5 rounded-md bg-[#2ca01c] hover:bg-[#238616] text-white font-bold text-[10px] cursor-pointer"
                                          >
                                            + Nhập bù
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                    <div className="relative w-full h-3.5 rounded-lg bg-slate-100 border border-slate-200/80 overflow-hidden">
                                      <div
                                        className={`h-full rounded-lg transition-all duration-300 ${
                                          isLow ? 'bg-rose-500' : 'bg-[#2ca01c]'
                                        }`}
                                        style={{ width: `${Math.max(3, barPct)}%` }}
                                      />
                                      <div
                                        className="absolute top-0 bottom-0 w-[2px] bg-rose-600 z-10"
                                        style={{ left: `${minMarkerPct}%` }}
                                        title={`Định mức tồn tối thiểu: ${item.minStockQty} ${uName}`}
                                      />
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>

                          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => setIsMinStockModalOpen(false)}
                              className="px-4 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
                            >
                              Đóng
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })(),
                  document.body
                )}
            </div>
          );
        })()}

        {voucherFormView && createPortal((() => {
          const isInbound = voucherFormView.kind === 'INBOUND';
          const isReadOnly = voucherFormView.mode === 'VIEW';
          const grandTotal = vfLines.reduce(
            (s, l) => s + Number(l.quantity || 0) * Number(l.unitPrice || 0),
            0
          );
          const totalQty = vfLines.reduce((s, l) => s + Number(l.quantity || 0), 0);
          const totalCartons = vfLines.reduce(
            (s, l) => s + computeDefaultCartonCount(l.unitName, l.quantity),
            0
          );

          return (
            <div className="fixed inset-0 z-[100] bg-[#f4f7f9] overflow-y-auto">
              <form onSubmit={handleSaveVoucherForm} className="min-h-screen flex flex-col">
                <div className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-xs px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => setVoucherFormView(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-950 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Quay lại danh sách</span>
                  </button>
                  <div className="h-6 w-px bg-slate-200 hidden sm:block" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      KHO • {isInbound ? 'NHẬP KHO' : 'XUẤT KHO'} •{' '}
                      {voucherFormView.mode === 'CREATE'
                        ? isInbound
                          ? 'TẠO PHIẾU NHẬP MỚI'
                          : 'TẠO PHIẾU XUẤT MỚI'
                        : voucherFormView.mode === 'EDIT'
                          ? 'CHỈNH SỬA CHỨNG TỪ'
                          : 'XEM CHI TIẾT CHỨNG TỪ'}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap mt-0.5">
                      <h2 className="ui-section-title text-slate-900">
                        {isInbound ? 'Phiếu Nhập Kho Hàng Hóa' : 'Phiếu Xuất Kho Hàng Hóa'}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono font-bold text-xs">
                        {vfVoucherNo}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] border ${
                          vfStatus === 'COMPLETED'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        {vfStatus === 'COMPLETED' ? 'Đã ghi sổ' : 'Chờ duyệt'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVoucherFormView(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    {isReadOnly ? 'Đóng' : 'Hủy bỏ'}
                  </button>
                  {isReadOnly ? (
                    <button
                      type="button"
                      onClick={() =>
                        setVoucherFormView((prev) => (prev ? { ...prev, mode: 'EDIT' } : null))
                      }
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Chuyển sang Sửa phiếu</span>
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {voucherFormView.mode === 'EDIT'
                          ? 'Lưu Thay Đổi'
                          : isInbound
                            ? 'Tạo Phiếu Nhập'
                            : 'Tạo Phiếu Xuất'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

                <div className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto space-y-5">

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-indigo-600" />
                      <span>Thông Tin Đối Tượng & Giao Nhận</span>
                    </h3>
                    <span className="text-[11px] text-slate-400">Chọn mã để tự động điền</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Mã đối tượng <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => {
                          setPartnerPickerSearch('');
                          setPartnerPickerType(isInbound ? 'SUPPLIER' : 'CUSTOMER');
                          setIsPartnerPickerOpen(true);
                        }}
                        className={`w-full px-3 py-2 rounded-xl border text-left font-semibold flex items-center justify-between gap-2 transition ${
                          isReadOnly
                            ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                            : 'bg-slate-50 hover:bg-indigo-50/50 border-slate-200 hover:border-indigo-300 text-slate-800 cursor-pointer'
                        }`}
                      >
                        <span className={vfPartnerCode ? 'font-mono font-bold text-slate-900' : 'text-slate-400'}>
                          {vfPartnerCode || '-- Chọn mã đối tượng --'}
                        </span>
                        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Tên đối tượng <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        readOnly
                        disabled
                        value={vfPartnerName}
                        placeholder={isInbound ? 'Tự động điền từ đối tác' : 'Tự động điền từ đối tác'}
                        className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 font-semibold text-slate-700 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        {isInbound ? 'Người giao hàng' : 'Người nhận hàng'}
                      </label>
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={vfDeliveryPerson}
                        onChange={(e) => setVfDeliveryPerson(e.target.value)}
                        placeholder={isInbound ? 'Họ tên người giao hàng' : 'Họ tên người nhận hàng'}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 disabled:opacity-80"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Địa chỉ</label>
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={vfAddress}
                        onChange={(e) => setVfAddress(e.target.value)}
                        placeholder="Địa chỉ giao nhận"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 disabled:opacity-80"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      {isInbound ? 'Diễn giải / Ghi chú nhập kho' : 'Diễn giải / Ghi chú xuất kho'}
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={vfNote}
                      onChange={(e) => setVfNote(e.target.value)}
                      placeholder={
                        isInbound
                          ? 'Ví dụ: Nhập hàng đợt 1 theo hợp đồng số PO-20261022'
                          : 'Ví dụ: Xuất bán hàng đại lý theo đơn đặt hàng ĐH-2026'
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 disabled:opacity-80"
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-indigo-600" />
                      <span>Thông Tin Chứng Từ</span>
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px]">
                      Tự sinh / Tùy chỉnh
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        {isInbound ? 'Mã phiếu nhập (Mã chứng từ)' : 'Mã phiếu xuất (Mã chứng từ)'}{' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        disabled={isReadOnly}
                        value={vfVoucherNo}
                        onChange={(e) => setVfVoucherNo(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-indigo-700 disabled:opacity-80"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        {isInbound ? 'Ngày nhập (Ngày hạch toán)' : 'Ngày xuất (Ngày hạch toán)'}{' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        disabled={isReadOnly}
                        value={vfDate}
                        onChange={(e) => setVfDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-medium disabled:opacity-80"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        {isInbound ? 'Kho nhận hàng' : 'Kho xuất hàng'}{' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <select
                        disabled={isReadOnly}
                        value={vfWarehouseId}
                        onChange={(e) => setVfWarehouseId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold disabled:opacity-80"
                      >
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Người lập chứng từ</label>
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={vfCreatedBy}
                        onChange={(e) => setVfCreatedBy(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-100/80 border border-slate-200 font-semibold disabled:opacity-80"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {!isInbound && (
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Loại nghiệp vụ xuất kho</label>
                        <select
                          disabled={isReadOnly}
                          value={vfReasonType}
                          onChange={(e) => setVfReasonType(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold disabled:opacity-80"
                        >
                          <option value="SALE">Xuất bán hàng</option>
                          <option value="INTERNAL_USE">Xuất sử dụng nội bộ</option>
                          <option value="RETURN_VENDOR">Xuất trả nhà cung cấp</option>
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Trạng thái chứng từ</label>
                      <select
                        disabled={isReadOnly}
                        value={vfStatus}
                        onChange={(e) => setVfStatus(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold disabled:opacity-80"
                      >
                        <option value="COMPLETED">Đã duyệt & Ghi sổ kho</option>
                        <option value="DRAFT">Chờ duyệt (Nháp)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                      <Package className="w-4 h-4 text-[#2ca01c]" />
                      <span>
                        {isInbound
                          ? 'Chi Tiết Hàng Hóa & Vật Tư Nhập Kho'
                          : 'Chi Tiết Hàng Hóa & Vật Tư Xuất Kho'}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Chỉ cho phép chỉnh sửa Mã hàng & Số lượng. ĐVT, Số thùng tương ứng (chuẩn 10 đvt lẻ/thùng; phần dư đóng riêng 1 thùng lẻ) và Đơn giá tự động đồng bộ & khóa chỉnh sửa.
                    </p>
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={handleAddVoucherLine}
                      className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm Dòng Sản Phẩm</span>
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-2.5 w-10 text-center">#</th>
                        <th className="py-3 px-2.5 min-w-[185px]">MÃ HÀNG (SKU)</th>
                        <th className="py-3 px-2.5 min-w-[180px]">TÊN HÀNG HÓA, DỊCH VỤ</th>
                        <th className="py-3 px-2.5 text-center w-20">ĐVT</th>
                        <th className="py-3 px-2.5 text-center w-28">SỐ LƯỢNG</th>
                        <th className="py-3 px-2.5 text-center min-w-[185px]">SỐ THÙNG TƯƠNG ỨNG</th>
                        <th className="py-3 px-2.5 text-right w-40">
                          {isInbound ? 'ĐƠN GIÁ NHẬP (VNĐ)' : 'ĐƠN GIÁ XUẤT (VNĐ)'}
                        </th>
                        <th className="py-3 px-2.5 text-right w-36">THÀNH TIỀN (VNĐ)</th>
                        {!isReadOnly && <th className="py-3 px-2.5 text-center w-14">XÓA</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {vfLines.map((line, idx) => {
                        const qty = Math.max(1, Number(line.quantity || 1));
                        const lineTotal = qty * Number(line.unitPrice || 0);
                        const isWholeUnit = isWholeCartonUnit(line.unitName);
                        const unitsPerCarton = isWholeUnit ? 1 : 10;
                        const currentCartons = computeDefaultCartonCount(line.unitName, qty);
                        const fullCartons = Math.floor(qty / unitsPerCarton);
                        const remainder = qty % unitsPerCarton;
                        const cartonDetailText = isWholeUnit
                          ? 'Chuẩn 1:1 nguyên kiện'
                          : remainder === 0
                            ? `${fullCartons} thùng đủ × ${unitsPerCarton} ${line.unitName}`
                            : fullCartons === 0
                              ? `1 thùng lẻ (${remainder}/${unitsPerCarton} ${line.unitName})`
                              : `${fullCartons} thùng đủ (${fullCartons * unitsPerCarton}) + 1 thùng lẻ (${remainder})`;
                        return (
                          <tr key={`${line.productId}-${idx}`} className="hover:bg-slate-50/70">
                            <td className="py-3 px-2.5 text-center align-middle font-bold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-2.5 align-middle">
                              <select
                                disabled={isReadOnly}
                                value={line.productId}
                                onChange={(e) => {
                                  const pid = e.target.value;
                                  const prd = products.find((p) => p.id === pid);
                                  if (!prd) return;
                                  const newUnit = getUnitName(prd.unitId);
                                  setVfLines((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx
                                        ? {
                                            ...row,
                                            productId: prd.id,
                                            productCode: prd.code,
                                            productName: prd.name,
                                            unitName: newUnit,
                                            cartonCount: computeDefaultCartonCount(newUnit, row.quantity),
                                            unitPrice: isInbound ? prd.costPrice : prd.sellingPrice,
                                          }
                                        : row
                                    )
                                  );
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-800 disabled:bg-slate-50"
                              >
                                {products
                                  .filter((p) => p.itemType !== 'SERVICE')
                                  .map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.code} - {p.name}
                                    </option>
                                  ))}
                              </select>
                            </td>
                            <td className="py-3 px-2.5 align-middle font-semibold text-slate-800">
                              {line.productName}
                            </td>
                            <td className="py-3 px-2.5 text-center align-middle">
                              <span className="inline-block px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px] whitespace-nowrap">
                                {line.unitName}
                              </span>
                            </td>
                            <td className="py-3 px-2.5 text-center align-middle">
                              <input
                                type="number"
                                min={1}
                                disabled={isReadOnly}
                                value={line.quantity}
                                onChange={(e) => {
                                  const q = Math.max(1, Number(e.target.value) || 1);
                                  setVfLines((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx
                                        ? {
                                            ...row,
                                            quantity: q,
                                            cartonCount: computeDefaultCartonCount(row.unitName, q),
                                          }
                                        : row
                                    )
                                  );
                                }}
                                className="w-24 text-center px-2 py-1.5 rounded-lg bg-white border border-slate-300 font-mono font-black text-slate-900 disabled:bg-slate-50"
                              />
                            </td>
                            <td className="py-3 px-2.5 text-center align-middle">
                              <div className="inline-flex flex-col items-center justify-center gap-1">
                                <div
                                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 font-mono font-black text-xs select-none cursor-not-allowed whitespace-nowrap"
                                  title="Tự động quy đổi theo quy cách chuẩn (khóa chỉnh sửa)"
                                >
                                  <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="text-indigo-700">{currentCartons}</span>
                                  <span className="font-sans font-bold text-[11px] text-slate-500">thùng</span>
                                </div>
                                <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">
                                  {cartonDetailText}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-2.5 text-right align-middle">
                              <div
                                className="inline-flex items-center justify-end gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 font-mono font-bold text-slate-700 select-none cursor-not-allowed whitespace-nowrap"
                                title="Đơn giá tự động đồng bộ từ danh mục sản phẩm (khóa chỉnh sửa)"
                              >
                                <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{Number(line.unitPrice || 0).toLocaleString('vi-VN')} đ</span>
                              </div>
                            </td>
                            <td className="py-3 px-2.5 text-right align-middle font-mono font-black text-emerald-700 whitespace-nowrap">
                              {lineTotal.toLocaleString('vi-VN')} đ
                            </td>
                            {!isReadOnly && (
                              <td className="py-3 px-2.5 text-center align-middle">
                                <button
                                  type="button"
                                  disabled={vfLines.length <= 1}
                                  onClick={() =>
                                    setVfLines((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                                  }
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                                  title="Xóa dòng"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <div className="text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        Tổng số mặt hàng: <strong className="text-slate-900">{vfLines.length} dòng</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Tổng số lượng: <strong className="text-slate-900">{totalQty.toLocaleString('vi-VN')} sản phẩm</strong>
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold">
                        Tổng số thùng tương ứng: {totalCartons.toLocaleString('vi-VN')} thùng
                      </span>
                    </div>
                    <div className="text-slate-600">
                      Số tiền viết bằng chữ:{' '}
                      <strong className="italic text-slate-900">{numberToVietnameseWords(grandTotal)}</strong>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      TỔNG TIỀN THANH TOÁN (VNĐ)
                    </div>
                    <div className="text-xl font-black text-emerald-700 font-mono mt-0.5">
                      {grandTotal.toLocaleString('vi-VN')} đ
                    </div>
                  </div>
                </div>
              </div>
                </div>
              </form>

              {isPartnerPickerOpen && (() => {
                const supCount = partners.filter((p) => p.type === 'SUPPLIER').length;
                const cusCount = partners.filter((p) => p.type === 'CUSTOMER').length;
                const q = partnerPickerSearch.trim().toLowerCase();
                const matchedPartners = partners.filter((p) => {
                  const matchType = partnerPickerType === 'ALL' || p.type === partnerPickerType;
                  const matchQuery =
                    !q ||
                    p.code.toLowerCase().includes(q) ||
                    p.name.toLowerCase().includes(q) ||
                    (p.taxCode && p.taxCode.toLowerCase().includes(q)) ||
                    p.address.toLowerCase().includes(q) ||
                    (p.phone && p.phone.toLowerCase().includes(q));
                  return matchType && matchQuery;
                });

                return (
                  <div className="fixed inset-0 z-100 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[85vh]">
                      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h3 className="ui-card-title text-slate-900 flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-indigo-600" />
                          <span>Tra Cứu Đối Tượng (Nhà Cung Cấp / Khách Hàng)</span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => setIsPartnerPickerOpen(false)}
                          className="text-slate-400 hover:text-slate-700 font-bold text-sm cursor-pointer px-1.5 py-0.5 rounded-lg hover:bg-slate-100"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
                        <div className="relative flex-1 min-w-[220px]">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            autoFocus
                            value={partnerPickerSearch}
                            onChange={(e) => setPartnerPickerSearch(e.target.value)}
                            placeholder="Tìm theo mã, tên, mã số thuế, địa chỉ..."
                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 text-xs">
                          {[
                            { id: 'ALL', label: `Tất cả (${partners.length})` },
                            { id: 'SUPPLIER', label: `Nhà cung cấp (${supCount})` },
                            { id: 'CUSTOMER', label: `Khách hàng (${cusCount})` },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setPartnerPickerType(opt.id as 'ALL' | 'SUPPLIER' | 'CUSTOMER')}
                              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                                partnerPickerType === opt.id
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex-1 overflow-y-auto px-5 py-2">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                              <th className="py-2.5 px-3">Mã đối tượng</th>
                              <th className="py-2.5 px-3">Tên đối tượng</th>
                              <th className="py-2.5 px-3">Mã số thuế</th>
                              <th className="py-2.5 px-3">Địa chỉ</th>
                              <th className="py-2.5 px-3">Điện thoại</th>
                              <th className="py-2.5 px-3 text-center">Loại đối tượng</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {matchedPartners.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-10 text-center text-slate-400">
                                  Không tìm thấy đối tượng phù hợp trong danh mục Đối tác.
                                </td>
                              </tr>
                            ) : (
                              matchedPartners.map((pt) => {
                                const isSelected = pt.code === vfPartnerCode;
                                return (
                                  <tr
                                    key={pt.code}
                                    onClick={() => {
                                      handlePartnerSelect(pt.code);
                                      setIsPartnerPickerOpen(false);
                                    }}
                                    className={`cursor-pointer transition ${
                                      isSelected
                                        ? 'bg-indigo-50/80 hover:bg-indigo-100/70'
                                        : 'hover:bg-slate-50'
                                    }`}
                                  >
                                    <td className="py-3 px-3 font-mono font-bold text-indigo-600 whitespace-nowrap">
                                      {pt.code}
                                    </td>
                                    <td className="py-3 px-3 font-bold text-slate-900">{pt.name}</td>
                                    <td className="py-3 px-3 font-mono text-slate-500 whitespace-nowrap">
                                      {pt.taxCode || '—'}
                                    </td>
                                    <td className="py-3 px-3 text-slate-600">{pt.address}</td>
                                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                                      {pt.phone || '—'}
                                    </td>
                                    <td className="py-3 px-3 text-center whitespace-nowrap">
                                      {pt.type === 'SUPPLIER' ? (
                                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-[10px]">
                                          Nhà cung cấp
                                        </span>
                                      ) : (
                                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold text-[10px]">
                                          Khách hàng
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          Nhấp vào 1 dòng để chọn và tự động điền thông tin đối tượng
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsPartnerPickerOpen(false)}
                          className="px-4 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold cursor-pointer"
                        >
                          Đóng
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          );
        })(), document.body)}

        {activeTab === 'INBOUND' && (() => {
          const draftCount = inboundVouchers.filter((v) => v.status === 'DRAFT').length;
          const completedCount = inboundVouchers.filter((v) => v.status === 'COMPLETED').length;
          const filteredInbound = inboundVouchers.filter((v) => {
            const matchStatus = inboundStatusFilter === 'ALL' || v.status === inboundStatusFilter;
            const q = voucherSearch.trim().toLowerCase();
            const matchQuery =
              !q ||
              v.voucherNo.toLowerCase().includes(q) ||
              v.supplierName.toLowerCase().includes(q);
            return matchStatus && matchQuery;
          });
          const allFilteredSelected =
            filteredInbound.length > 0 &&
            filteredInbound.every((v) => selectedInboundIds.includes(v.id));

          return (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                    <ArrowDownToLine className="w-5 h-5 text-[#2ca01c]" />
                    <span>Quản Lý Phiếu Nhập Kho ({inboundVouchers.length} chứng từ)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Lập phiếu nhập kho, duyệt chứng từ (Chờ duyệt / Đã duyệt) và tự động cộng tồn kho vật tư hàng hóa.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedInboundIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteVouchers('INBOUND', selectedInboundIds)}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa đã chọn ({selectedInboundIds.length})</span>
                    </button>
                  )}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={voucherSearch}
                      onChange={(e) => setVoucherSearch(e.target.value)}
                      placeholder="Tìm số phiếu, đối tác..."
                      className="pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#2ca01c]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => openInboundVoucherForm('CREATE')}
                    className="px-4 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Lập phiếu nhập kho</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
                  {[
                    { id: 'ALL', label: `Tất cả (${inboundVouchers.length})` },
                    { id: 'DRAFT', label: `Chờ duyệt (${draftCount})` },
                    { id: 'COMPLETED', label: `Đã duyệt (${completedCount})` },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setInboundStatusFilter(opt.id as 'ALL' | 'DRAFT' | 'COMPLETED')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                        inboundStatusFilter === opt.id
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {selectedInboundIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedInboundIds([])}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Bỏ chọn ({selectedInboundIds.length})
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-3 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedInboundIds((prev) =>
                                Array.from(new Set([...prev, ...filteredInbound.map((v) => v.id)]))
                              );
                            } else {
                              const visibleSet = new Set(filteredInbound.map((v) => v.id));
                              setSelectedInboundIds((prev) => prev.filter((id) => !visibleSet.has(id)));
                            }
                          }}
                          className="w-4 h-4 rounded accent-[#2ca01c] cursor-pointer"
                          title="Chọn tất cả"
                        />
                      </th>
                      <th className="py-3 px-2.5">Số chứng từ</th>
                      <th className="py-3 px-2.5">Ngày nhập</th>
                      <th className="py-3 px-2.5">Đối tác</th>
                      <th className="py-3 px-2.5">Kho nhập</th>
                      <th className="py-3 px-2.5 text-right">Tổng tiền</th>
                      <th className="py-3 px-2.5 text-center">Trạng thái</th>
                      <th className="py-3 px-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInbound.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-400">
                          Không có phiếu nhập kho phù hợp.
                        </td>
                      </tr>
                    ) : (
                      filteredInbound.map((v) => {
                        const checked = selectedInboundIds.includes(v.id);
                        return (
                          <tr
                            key={v.id}
                            className={`transition ${checked ? 'bg-emerald-50/40' : 'hover:bg-slate-50/80'}`}
                          >
                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedInboundIds((prev) => [...prev, v.id]);
                                  } else {
                                    setSelectedInboundIds((prev) => prev.filter((id) => id !== v.id));
                                  }
                                }}
                                className="w-4 h-4 rounded accent-[#2ca01c] cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-2.5 font-mono font-bold text-[#2ca01c] whitespace-nowrap">
                              {v.voucherNo}
                            </td>
                            <td className="py-2.5 px-2.5 text-slate-600 whitespace-nowrap">{v.date}</td>
                            <td
                              className="py-2.5 px-2.5 font-semibold text-slate-800 max-w-[175px] truncate"
                              title={v.supplierName}
                            >
                              {v.supplierName}
                            </td>
                            <td
                              className="py-2.5 px-2.5 text-slate-600 max-w-[155px] truncate"
                              title={getWarehouseName(v.warehouseId)}
                            >
                              {getWarehouseName(v.warehouseId)}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                              {v.totalAmount.toLocaleString('vi-VN')} đ
                            </td>
                            <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                              {v.status === 'COMPLETED' ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px]">
                                  Đã duyệt
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold text-[10px]">
                                  Chờ duyệt
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                {v.status === 'DRAFT' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSimulatingVoucher({
                                        id: v.id,
                                        kind: 'INBOUND',
                                        voucherNo: v.voucherNo,
                                        date: v.date,
                                        partnerName: v.supplierName,
                                        warehouseId: v.warehouseId,
                                        status: v.status,
                                        lines: v.lines,
                                        totalAmount: v.totalAmount,
                                      })
                                    }
                                    className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                                    title="Mô phỏng tự động sức chứa, vị trí kệ, AMR & NPC trước khi duyệt"
                                  >
                                    <Cpu className="w-3.5 h-3.5" />
                                    <span>Mô phỏng</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleToggleVoucherStatus('INBOUND', v.id)}
                                  className={`px-2 py-1 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition ${
                                    v.status === 'DRAFT'
                                      ? 'bg-[#2ca01c] hover:bg-[#238616] text-white'
                                      : 'bg-slate-100 hover:bg-amber-50 text-slate-600 hover:text-amber-700'
                                  }`}
                                  title={
                                    v.status === 'DRAFT'
                                      ? 'Duyệt phiếu & cộng tồn kho'
                                      : 'Chuyển về trạng thái Chờ duyệt'
                                  }
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{v.status === 'DRAFT' ? 'Duyệt' : 'Chờ'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openInboundVoucherForm('VIEW', v)}
                                  className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title="Xem chi tiết phiếu nhập"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Xem</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openInboundVoucherForm('EDIT', v)}
                                  className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title="Chỉnh sửa phiếu nhập"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Sửa</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVouchers('INBOUND', [v.id])}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Xóa chứng từ"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {activeTab === 'OUTBOUND' && (() => {
          const draftCount = outboundVouchers.filter((v) => v.status === 'DRAFT').length;
          const completedCount = outboundVouchers.filter((v) => v.status === 'COMPLETED').length;
          const filteredOutbound = outboundVouchers.filter((v) => {
            const matchStatus = outboundStatusFilter === 'ALL' || v.status === outboundStatusFilter;
            const q = outboundSearch.trim().toLowerCase();
            const matchQuery =
              !q ||
              v.voucherNo.toLowerCase().includes(q) ||
              v.customerOrDept.toLowerCase().includes(q);
            return matchStatus && matchQuery;
          });
          const allFilteredSelected =
            filteredOutbound.length > 0 &&
            filteredOutbound.every((v) => selectedOutboundIds.includes(v.id));

          return (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                    <ArrowUpFromLine className="w-5 h-5 text-amber-600" />
                    <span>Quản Lý Phiếu Xuất Kho ({outboundVouchers.length} chứng từ)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Lập phiếu xuất kho, duyệt chứng từ (Chờ duyệt / Đã duyệt) có kiểm soát tồn khả dụng.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedOutboundIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteVouchers('OUTBOUND', selectedOutboundIds)}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa đã chọn ({selectedOutboundIds.length})</span>
                    </button>
                  )}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={outboundSearch}
                      onChange={(e) => setOutboundSearch(e.target.value)}
                      placeholder="Tìm số phiếu, đối tác..."
                      className="pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => openOutboundVoucherForm('CREATE')}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Lập phiếu xuất kho</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
                  {[
                    { id: 'ALL', label: `Tất cả (${outboundVouchers.length})` },
                    { id: 'DRAFT', label: `Chờ duyệt (${draftCount})` },
                    { id: 'COMPLETED', label: `Đã duyệt (${completedCount})` },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOutboundStatusFilter(opt.id as 'ALL' | 'DRAFT' | 'COMPLETED')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                        outboundStatusFilter === opt.id
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {selectedOutboundIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedOutboundIds([])}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Bỏ chọn ({selectedOutboundIds.length})
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-3 px-2 w-9 text-center">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedOutboundIds((prev) =>
                                Array.from(new Set([...prev, ...filteredOutbound.map((v) => v.id)]))
                              );
                            } else {
                              const visibleSet = new Set(filteredOutbound.map((v) => v.id));
                              setSelectedOutboundIds((prev) => prev.filter((id) => !visibleSet.has(id)));
                            }
                          }}
                          className="w-4 h-4 rounded accent-amber-500 cursor-pointer"
                          title="Chọn tất cả"
                        />
                      </th>
                      <th className="py-3 px-2.5">Số chứng từ</th>
                      <th className="py-3 px-2.5">Ngày xuất</th>
                      <th className="py-3 px-2.5">Đối tác / Khách hàng</th>
                      <th className="py-3 px-2.5">Kho xuất</th>
                      <th className="py-3 px-2.5 text-right">Thành tiền</th>
                      <th className="py-3 px-2.5 text-center">Trạng thái</th>
                      <th className="py-3 px-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOutbound.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-400">
                          Không có phiếu xuất kho phù hợp.
                        </td>
                      </tr>
                    ) : (
                      filteredOutbound.map((v) => {
                        const checked = selectedOutboundIds.includes(v.id);
                        return (
                          <tr
                            key={v.id}
                            className={`transition ${checked ? 'bg-amber-50/40' : 'hover:bg-slate-50/80'}`}
                          >
                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedOutboundIds((prev) => [...prev, v.id]);
                                  } else {
                                    setSelectedOutboundIds((prev) => prev.filter((id) => id !== v.id));
                                  }
                                }}
                                className="w-4 h-4 rounded accent-amber-500 cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-2.5 whitespace-nowrap">
                              <div className="font-mono font-bold text-amber-700 leading-tight">
                                {v.voucherNo}
                              </div>
                              <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200/80 text-amber-800 font-semibold text-[9px]">
                                {v.reasonType === 'SALE'
                                  ? 'Xuất bán hàng'
                                  : v.reasonType === 'INTERNAL_USE'
                                    ? 'Xuất nội bộ'
                                    : 'Xuất trả NCC'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2.5 text-slate-600 whitespace-nowrap">{v.date}</td>
                            <td
                              className="py-2.5 px-2.5 font-semibold text-slate-800 max-w-[175px] truncate"
                              title={v.customerOrDept}
                            >
                              {v.customerOrDept}
                            </td>
                            <td
                              className="py-2.5 px-2.5 text-slate-600 max-w-[155px] truncate"
                              title={getWarehouseName(v.warehouseId)}
                            >
                              {getWarehouseName(v.warehouseId)}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                              {v.totalAmount.toLocaleString('vi-VN')} đ
                            </td>
                            <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                              {v.status === 'COMPLETED' ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px]">
                                  Đã duyệt
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold text-[10px]">
                                  Chờ duyệt
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                {v.status === 'DRAFT' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSimulatingVoucher({
                                        id: v.id,
                                        kind: 'OUTBOUND',
                                        voucherNo: v.voucherNo,
                                        date: v.date,
                                        partnerName: v.customerOrDept,
                                        warehouseId: v.warehouseId,
                                        status: v.status,
                                        lines: v.lines,
                                        totalAmount: v.totalAmount,
                                      })
                                    }
                                    className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                                    title="Mô phỏng tự động tồn kho, vị trí lấy hàng, AMR & NPC trước khi duyệt"
                                  >
                                    <Cpu className="w-3.5 h-3.5" />
                                    <span>Mô phỏng</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleToggleVoucherStatus('OUTBOUND', v.id)}
                                  className={`px-2 py-1 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition ${
                                    v.status === 'DRAFT'
                                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                      : 'bg-slate-100 hover:bg-amber-50 text-slate-600 hover:text-amber-700'
                                  }`}
                                  title={
                                    v.status === 'DRAFT'
                                      ? 'Duyệt phiếu & trừ tồn kho'
                                      : 'Chuyển về trạng thái Chờ duyệt'
                                  }
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{v.status === 'DRAFT' ? 'Duyệt' : 'Chờ'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOutboundVoucherForm('VIEW', v)}
                                  className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title="Xem chi tiết phiếu xuất"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Xem</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOutboundVoucherForm('EDIT', v)}
                                  className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title="Chỉnh sửa phiếu xuất"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Sửa</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVouchers('OUTBOUND', [v.id])}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Xóa chứng từ"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {activeTab === 'TRANSFER_AUDIT' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                  <ClipboardCheck className="w-5 h-5 text-[#2ca01c]" />
                  <span>Chuyển Kho Nội Bộ & Biên Bản Kiểm Kê Kho</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Quản lý điều chuyển vật tư giữa các kho và đối chiếu chênh lệch tồn kho sổ sách vs thực tế.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCostingModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Calculator className="w-4 h-4 text-[#2ca01c]" />
                  <span>Tính giá xuất kho</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTaType('TRANSFER');
                    setIsTransferAuditModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>+ Phiếu chuyển kho</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTaType('AUDIT');
                    setIsTransferAuditModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>+ Biên bản kiểm kê</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-3 px-3">Mã phiếu</th>
                    <th className="py-3 px-3">Loại nghiệp vụ</th>
                    <th className="py-3 px-3">Ngày lập</th>
                    <th className="py-3 px-3">Kho thực hiện</th>
                    <th className="py-3 px-3">Mặt hàng</th>
                    <th className="py-3 px-3 text-center">Tồn sổ sách</th>
                    <th className="py-3 px-3 text-center">SL Thực tế / Chuyển</th>
                    <th className="py-3 px-3">Phụ trách & Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transferAudits.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3 font-mono font-bold text-slate-900">{rec.code}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            rec.recordType === 'AUDIT'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-sky-50 border-sky-200 text-sky-800'
                          }`}
                        >
                          {rec.recordType === 'AUDIT' ? 'Kiểm kê kho' : 'Chuyển kho'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{rec.date}</td>
                      <td className="py-3 px-3 text-slate-700">
                        {rec.warehouseName}
                        {rec.targetWarehouseName ? ` → ${rec.targetWarehouseName}` : ''}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {rec.productCode} — {rec.productName}
                      </td>
                      <td className="py-3 px-3 text-center font-mono">{rec.systemQty}</td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-[#2ca01c]">
                        {rec.actualOrTransferQty}
                        {rec.recordType === 'AUDIT' && rec.diffQty !== 0 && (
                          <span className="ml-1 text-rose-600">
                            ({rec.diffQty > 0 ? `+${rec.diffQty}` : rec.diffQty})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <strong>{rec.picName}:</strong> {rec.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'PRODUCTS_SERVICES' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-[#2ca01c]" />
                  <span>Quản Lý Sản Phẩm, Vật Tư Hàng Hóa & Dịch Vụ ({products.length})</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Danh mục hàng hóa, nguyên vật tư và dịch vụ kho độc lập (tách biệt hoàn toàn với phòng thi mô phỏng).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs">
                  <button
                    type="button"
                    onClick={() => setProductViewMode('TABLE')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition ${
                      productViewMode === 'TABLE'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    <span>Danh sách (Bảng)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductViewMode('SIMULATION')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition ${
                      productViewMode === 'SIMULATION'
                        ? 'bg-white text-[#2ca01c] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>Mô phỏng Kho &amp; Kệ</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={openAddProductModal}
                  className="px-4 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm sản phẩm / dịch vụ</span>
                </button>
              </div>
            </div>

            {productViewMode === 'SIMULATION' ? (
              <WmsWarehouseRackSim
                warehouses={warehouses}
                racks={racks}
                products={products}
                binLocations={binLocations}
                inboundVouchers={inboundVouchers}
                outboundVouchers={outboundVouchers}
                onAssignBin={handleAssignBin}
                onRemoveBin={handleRemoveBin}
                onMoveBin={handleMoveBin}
                getUnitName={getUnitName}
                getCategoryName={getCategoryName}
              />
            ) : (
            <>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Tìm theo mã hàng, tên sản phẩm, dịch vụ..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#2ca01c]"
                />
              </div>
              <select
                value={productWarehouseFilter}
                onChange={(e) => setProductWarehouseFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">Tất cả khu vực kho</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <select
                value={productCategoryFilter}
                onChange={(e) => setProductCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">Tất cả danh mục nhóm hàng</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-3 px-3">Mã hàng</th>
                    <th className="py-3 px-3">Tên sản phẩm</th>
                    <th className="py-3 px-3">Danh mục</th>
                    <th className="py-3 px-3 text-center">ĐVT</th>
                    <th className="py-3 px-3 text-right">Đơn giá mua</th>
                    <th className="py-3 px-3 text-right">Đơn giá bán</th>
                    <th className="py-3 px-3 text-center">
                      {productWarehouseFilter === 'ALL' ? 'Tồn kho' : 'Tồn tại kho'}
                    </th>
                    <th className="py-3 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400">
                        Chưa có sản phẩm phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const displayQty =
                        productWarehouseFilter === 'ALL'
                          ? p.currentQty
                          : getProductStockInWarehouse(productWarehouseFilter, p.id);
                      const isLow = p.itemType !== 'SERVICE' && displayQty <= p.minStockQty;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3 font-mono font-bold text-indigo-700 whitespace-nowrap">
                            {p.code}
                          </td>
                          <td
                            className="py-3 px-3 font-bold text-slate-900 max-w-[260px] truncate"
                            title={p.name}
                          >
                            {p.name}
                          </td>
                          <td
                            className="py-3 px-3 text-slate-600 max-w-[200px] truncate"
                            title={getCategoryName(p.categoryId)}
                          >
                            {getCategoryName(p.categoryId)}
                          </td>
                          <td className="py-3 px-3 text-center font-semibold text-slate-700 whitespace-nowrap">
                            {getUnitName(p.unitId)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                            {p.costPrice.toLocaleString('vi-VN')} đ
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {p.sellingPrice.toLocaleString('vi-VN')} đ
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {p.itemType === 'SERVICE' ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded font-mono font-bold ${
                                  isLow
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {displayQty}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditProductModal(p)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              title="Chỉnh sửa"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.delete(`/wms/products/${p.id}`);
                                  await refreshFromDb();
                                  showToast(`Đã xóa "${p.name}" khỏi database`);
                                } catch (err: any) {
                                  alert(err?.response?.data?.message || 'Lỗi khi xóa sản phẩm');
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Xóa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            </>
            )}
          </div>
        )}

        {activeTab === 'CATEGORIES' && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                    <Layers className="w-5 h-5 text-[#2ca01c]" />
                    <span>Quản Lý Danh Mục Nhóm Vật Tư Hàng Hóa ({categories.length})</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Phân nhóm hàng hóa, quy định điều kiện bảo quản và định khoản kho.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCatCode(`NHOM-${String(categories.length + 1).padStart(2, '0')}`);
                    setIsCategoryModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm danh mục hàng hóa</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {categories.map((cat) => {
                  const itemCount = products.filter((p) => p.categoryId === cat.id).length;
                  return (
                    <div
                      key={cat.id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-[11px]">
                            {cat.code}
                          </span>
                          <span className="font-bold text-sm text-slate-900">{cat.name}</span>
                        </div>
                        <p className="text-xs text-slate-600">{cat.description}</p>
                        <div className="text-[11px] text-slate-500 pt-1">
                          🌡️ Điều kiện lưu kho: <strong>{cat.storageCondition}</strong> • Số mặt hàng:{' '}
                          <strong className="text-[#2ca01c]">{itemCount} SKU</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.delete(`/wms/categories/${cat.id}`);
                            await refreshFromDb();
                            showToast(`Đã xóa danh mục ${cat.name}`);
                          } catch (err: any) {
                            alert(err?.response?.data?.message || 'Lỗi khi xóa danh mục');
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                    <Warehouse className="w-5 h-5 text-sky-600" />
                    <span>Danh Mục Kho Lưu Trữ ({warehouses.length} kho)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Quản lý hệ thống kho vật lý, địa điểm, thủ kho phụ trách và định mức sức chứa.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWhCode(`KHO-0${warehouses.length + 1}`);
                    setIsWarehouseModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm kho mới</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-3 px-3">Mã kho</th>
                      <th className="py-3 px-3">Tên kho lưu trữ</th>
                      <th className="py-3 px-3">Địa chỉ</th>
                      <th className="py-3 px-3">Thủ kho phụ trách</th>
                      <th className="py-3 px-3 text-center">Sức chứa tối đa</th>
                      <th className="py-3 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {warehouses.map((w) => (
                      <tr key={w.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 font-mono font-bold text-sky-700">{w.code}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{w.name}</td>
                        <td className="py-3 px-3 text-slate-600">{w.address}</td>
                        <td className="py-3 px-3 font-semibold text-slate-800">{w.managerName}</td>
                        <td className="py-3 px-3 text-center font-mono">
                          {w.capacityUnits.toLocaleString('vi-VN')} đvt
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.delete(`/wms/warehouses/${w.id}`);
                                await refreshFromDb();
                                showToast(`Đã xóa kho ${w.name}`);
                              } catch (err: any) {
                                alert(err?.response?.data?.message || 'Lỗi khi xóa kho');
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'UNITS' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                  <Ruler className="w-5 h-5 text-[#2ca01c]" />
                  <span>Quản Lý Đơn Vị Tính ({units.length} đơn vị)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thiết lập các đơn vị đo lường, đóng gói và quy tắc quy đổi vật tư hàng hóa trong kho.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUnitCode(`DVT-0${units.length + 1}`);
                  setIsUnitModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm đơn vị tính</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-3 px-4">Mã ĐVT</th>
                    <th className="py-3 px-4">Tên đơn vị tính</th>
                    <th className="py-3 px-4">Diễn giải / Quy cách quy đổi</th>
                    <th className="py-3 px-4 text-center">Số SP sử dụng</th>
                    <th className="py-3 px-4 text-center">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {units.map((u) => {
                    const count = products.filter((p) => p.unitId === u.id).length;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-mono font-bold text-[#2ca01c]">{u.code}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{u.name}</td>
                        <td className="py-3 px-4 text-slate-600">{u.conversionNote}</td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-slate-800">
                          {count} mặt hàng
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px]">
                            Đang sử dụng
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.delete(`/wms/units/${u.id}`);
                                await refreshFromDb();
                                showToast(`Đã xóa đơn vị tính "${u.name}"`);
                              } catch (err: any) {
                                alert(err?.response?.data?.message || 'Lỗi khi xóa đơn vị tính');
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'WORKFORCE' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#2ca01c]" />
                  <span>Quản Lý Nhân Lực & Phân Ca Vận Hành Kho ({staffList.length} nhân sự)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Quản lý danh sách Thủ kho, Nhân viên KCS, Điều phối nhập xuất, Kiểm kê viên và Nhân viên bốc xếp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStCode(`NVK-00${staffList.length + 1}`);
                  setIsStaffModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm nhân sự kho</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-3 px-4">Mã NV</th>
                    <th className="py-3 px-4">Họ và tên</th>
                    <th className="py-3 px-4">Chức vụ / Vai trò</th>
                    <th className="py-3 px-4">Kho phụ trách</th>
                    <th className="py-3 px-4">Ca làm việc</th>
                    <th className="py-3 px-4">Điện thoại</th>
                    <th className="py-3 px-4 text-center">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staffList.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono font-bold text-indigo-700">{st.staffCode}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{st.fullName}</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 font-bold text-[11px]">
                          {st.position}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{st.assignedWarehouse}</td>
                      <td className="py-3 px-4 text-slate-600">{st.shift}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{st.phone}</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setStaffList((prev) =>
                              prev.map((x) =>
                                x.id === st.id
                                  ? { ...x, status: x.status === 'ACTIVE' ? 'ON_LEAVE' : 'ACTIVE' }
                                  : x
                              )
                            )
                          }
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] border cursor-pointer ${
                            st.status === 'ACTIVE'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-amber-50 border-amber-200 text-amber-700'
                          }`}
                        >
                          {st.status === 'ACTIVE' ? 'Đang trực' : 'Tạm nghỉ'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.delete(`/wms/staff/${st.id}`);
                              await refreshFromDb();
                              showToast(`Đã xóa nhân sự "${st.fullName}"`);
                            } catch (err: any) {
                              alert(err?.response?.data?.message || 'Lỗi khi xóa nhân sự');
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'REPORTS' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-2">
              <div className="text-xs font-black uppercase tracking-wider text-slate-500 px-2 pb-2 border-b border-slate-100">
                Danh mục Báo cáo kho
              </div>
              {REPORT_LIST.map((rep) => {
                const active = selectedReport === rep.key;
                return (
                  <button
                    key={rep.key}
                    type="button"
                    onClick={() => setSelectedReport(rep.key)}
                    className={`w-full p-3 rounded-xl text-left transition cursor-pointer flex items-start gap-2.5 ${
                      active
                        ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 shadow-2xs'
                        : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                    }`}
                  >
                    <FileText
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        active ? 'text-[#2ca01c]' : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-bold leading-snug">{rep.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{rep.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="ui-section-title text-slate-900">
                    {REPORT_LIST.find((r) => r.key === selectedReport)?.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Phương pháp tính giá xuất kho đang áp dụng:{' '}
                    <strong className="text-[#2ca01c]">
                      {costingMethod === 'WEIGHTED_AVERAGE'
                        ? 'Bình quân gia quyền cuối kỳ'
                        : costingMethod === 'FIFO'
                          ? 'Nhập trước xuất trước (FIFO)'
                          : 'Thực tế đích danh'}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    showToast('Đã kết xuất dữ liệu báo cáo kho thành công!')
                  }
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Xuất báo cáo</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-3 px-3">Mã hàng</th>
                      <th className="py-3 px-3">Tên vật tư hàng hóa</th>
                      <th className="py-3 px-3 text-center">ĐVT</th>
                      <th className="py-3 px-3 text-center">Tồn đầu kỳ</th>
                      <th className="py-3 px-3 text-center text-emerald-700">Nhập trong kỳ</th>
                      <th className="py-3 px-3 text-center text-amber-700">Xuất trong kỳ</th>
                      <th className="py-3 px-3 text-center">Tồn cuối kỳ</th>
                      <th className="py-3 px-3 text-right">Giá trị tồn kho</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {products
                      .filter((p) => p.itemType !== 'SERVICE')
                      .map((p) => {
                        const inQtySum = inboundVouchers.reduce(
                          (s, v) =>
                            s +
                            v.lines
                              .filter((l) => l.productId === p.id || l.productCode === p.code)
                              .reduce((ls, l) => ls + l.quantity, 0),
                          0
                        );
                        const outQtySum = outboundVouchers.reduce(
                          (s, v) =>
                            s +
                            v.lines
                              .filter((l) => l.productId === p.id || l.productCode === p.code)
                              .reduce((ls, l) => ls + l.quantity, 0),
                          0
                        );
                        const stockVal = Number(p.currentQty || 0) * Number(p.costPrice || 0);
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/80">
                            <td className="py-3 px-3 font-mono font-bold text-indigo-700">
                              {p.code}
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-900">{p.name}</td>
                            <td className="py-3 px-3 text-center">{getUnitName(p.unitId)}</td>
                            <td className="py-3 px-3 text-center font-mono">{p.openingQty}</td>
                            <td className="py-3 px-3 text-center font-mono font-bold text-emerald-700">
                              +{inQtySum}
                            </td>
                            <td className="py-3 px-3 text-center font-mono font-bold text-amber-700">
                              -{outQtySum}
                            </td>
                            <td className="py-3 px-3 text-center font-mono font-black text-slate-900">
                              {p.currentQty}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                              {stockVal.toLocaleString('vi-VN')} đ
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'PARTNERS' && (() => {
          const supplierCount = partners.filter((p) => p.type === 'SUPPLIER').length;
          const customerCount = partners.filter((p) => p.type === 'CUSTOMER').length;
          const filteredPartners = partners.filter((p) => {
            const matchType = partnerTypeFilter === 'ALL' || p.type === partnerTypeFilter;
            const q = partnerSearch.trim().toLowerCase();
            const matchSearch =
              !q ||
              p.code.toLowerCase().includes(q) ||
              p.name.toLowerCase().includes(q) ||
              p.contactPerson.toLowerCase().includes(q) ||
              (p.phone && p.phone.toLowerCase().includes(q)) ||
              (p.taxCode && p.taxCode.toLowerCase().includes(q)) ||
              p.address.toLowerCase().includes(q);
            return matchType && matchSearch;
          });

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Tổng số đối tác
                    </div>
                    <div className="text-2xl font-black text-slate-900 mt-1">{partners.length}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Đồng bộ trực tiếp với Phiếu Nhập & Phiếu Xuất kho
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#2ca01c]">
                    <Building2 className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Nhà cung cấp (NCC)
                    </div>
                    <div className="text-2xl font-black text-sky-700 mt-1">{supplierCount}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Đối tác cung ứng hàng hóa, vật tư đầu vào
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 font-black text-xs">
                    NCC
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Khách hàng / Đại lý (KH)
                    </div>
                    <div className="text-2xl font-black text-amber-700 mt-1">{customerCount}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Đối tác nhận hàng xuất kho, phân phối bán lẻ
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 font-black text-xs">
                    KH
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-[#2ca01c]" />
                      <span>Danh Sách Đối Tác Giao Dịch ({filteredPartners.length} / {partners.length})</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Quản lý thông tin Nhà cung cấp và Khách hàng. Dữ liệu được liên kết tự động khi lập Phiếu Nhập / Phiếu Xuất kho.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openPartnerModal()}
                    className="px-4 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm đối tác</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[240px] max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={partnerSearch}
                      onChange={(e) => setPartnerSearch(e.target.value)}
                      placeholder="Tìm theo mã đối tác, tên công ty, người liên hệ, SĐT, MST..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#2ca01c] focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
                    {[
                      { id: 'ALL', label: `Tất cả (${partners.length})` },
                      { id: 'SUPPLIER', label: `Nhà cung cấp (${supplierCount})` },
                      { id: 'CUSTOMER', label: `Khách hàng (${customerCount})` },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPartnerTypeFilter(opt.id as 'ALL' | 'SUPPLIER' | 'CUSTOMER')}
                        className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                          partnerTypeFilter === opt.id
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <tr>
                        <th className="py-3 px-4">Mã đối tác</th>
                        <th className="py-3 px-4">Loại đối tác</th>
                        <th className="py-3 px-4">Tên đối tác / Công ty</th>
                        <th className="py-3 px-4">Người liên hệ</th>
                        <th className="py-3 px-4">SĐT / MST</th>
                        <th className="py-3 px-4">Địa chỉ</th>
                        <th className="py-3 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPartners.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            Không tìm thấy đối tác phù hợp với bộ lọc hiện tại.
                          </td>
                        </tr>
                      ) : (
                        filteredPartners.map((pt) => (
                          <tr key={pt.code} className="hover:bg-slate-50/80 transition">
                            <td className="py-3 px-4 font-mono font-bold text-[#2ca01c] whitespace-nowrap">
                              {pt.code}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {pt.type === 'SUPPLIER' ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 font-bold text-[10px]">
                                  Nhà cung cấp
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold text-[10px]">
                                  Khách hàng
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{pt.name}</div>
                              {pt.note && (
                                <div className="text-[11px] text-slate-400 mt-0.5">{pt.note}</div>
                              )}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                              {pt.contactPerson}
                            </td>
                            <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                              <div>{pt.phone || '—'}</div>
                              {pt.taxCode && (
                                <div className="text-[10px] font-mono text-slate-400">
                                  MST: {pt.taxCode}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-600 max-w-xs">{pt.address}</td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openPartnerModal(pt)}
                                  title="Sửa thông tin đối tác"
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-[#2ca01c] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Sửa</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await api.delete(`/wms/partners/${encodeURIComponent(pt.code)}`);
                                      await refreshFromDb();
                                      showToast(`Đã xóa đối tác "${pt.name}" (${pt.code})`);
                                    } catch (err: any) {
                                      alert(err?.response?.data?.message || 'Lỗi khi xóa đối tác');
                                    }
                                  }}
                                  title="Xóa đối tác"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

        {activeTab === 'RACKS' && (() => {
          const filteredRacks = racks.filter((r) => {
            const matchWh = rackWarehouseFilter === 'ALL' || r.warehouseId === rackWarehouseFilter;
            const q = rackSearch.trim().toLowerCase();
            const matchQuery =
              !q ||
              r.code.toLowerCase().includes(q) ||
              r.name.toLowerCase().includes(q) ||
              getWarehouseName(r.warehouseId).toLowerCase().includes(q);
            return matchWh && matchQuery;
          });

          const totalSlotsAll = filteredRacks.reduce(
            (s, r) => s + r.columns * r.tiers * (r.slotsPerBay || 1),
            0
          );
          const occupiedSlotsAll = filteredRacks.reduce(
            (s, r) =>
              s +
              binLocations.filter((b) => b.warehouseId === r.warehouseId && b.row === r.code).length,
            0
          );
          const totalLoadCapacityKg = filteredRacks.reduce(
            (s, r) => s + r.columns * r.tiers * (r.slotsPerBay || 1) * r.maxLoadKg,
            0
          );

          const RACK_TYPE_LABEL: Record<WmsRackConfig['rackType'], string> = {
            PALLET: 'Kệ Pallet',
            MEDIUM_DUTY: 'Kệ Trung tải',
            SELECTIVE: 'Kệ Selective',
            COLD_RACK: 'Kệ Kho lạnh',
          };

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Tổng số kệ đang quản lý
                    </div>
                    <div className="text-2xl font-black text-slate-900 mt-1">
                      {filteredRacks.length} kệ
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Đồng bộ trực tiếp với Mô phỏng 3D &amp; Sơ đồ 2D
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#2ca01c]">
                    <Layers className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Tổng sức chứa ô kệ
                    </div>
                    <div className="text-2xl font-black text-indigo-700 mt-1">
                      {totalSlotsAll} ô
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Đang chứa hàng: <strong>{occupiedSlotsAll}</strong> ô • Trống:{' '}
                      <strong>{Math.max(0, totalSlotsAll - occupiedSlotsAll)}</strong> ô
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 font-black text-xs">
                    Ô KỆ
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Tổng tải trọng thiết kế
                    </div>
                    <div className="text-2xl font-black text-amber-700 mt-1">
                      {(totalLoadCapacityKg / 1000).toLocaleString('vi-VN', {
                        maximumFractionDigits: 1,
                      })}{' '}
                      tấn
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {totalLoadCapacityKg.toLocaleString('vi-VN')} kg toàn hệ thống kệ
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 font-black text-xs">
                    KG
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                      <Layers className="w-5 h-5 text-[#2ca01c]" />
                      <span>Quản Lý Cấu Hình Kệ Trong Kho ({filteredRacks.length} kệ)</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Cấu hình số lượng dãy kệ, số cột, số tầng, số ô và kích thước tiêu chuẩn. Thay đổi được đồng bộ tức thì sang Mô phỏng Kho &amp; Kệ.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRackModal()}
                    className="px-4 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm kệ mới</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={rackSearch}
                      onChange={(e) => setRackSearch(e.target.value)}
                      placeholder="Tìm theo mã kệ, tên kệ, tên kho..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#2ca01c]"
                    />
                  </div>
                  <select
                    value={rackWarehouseFilter}
                    onChange={(e) => setRackWarehouseFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">Tất cả kho lưu trữ ({warehouses.length})</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <tr>
                        <th className="py-3 px-3">Mã kệ</th>
                        <th className="py-3 px-3">Tên kệ</th>
                        <th className="py-3 px-3">Thuộc kho</th>
                        <th className="py-3 px-3">Loại kệ</th>
                        <th className="py-3 px-3 text-center">Cấu hình (Cột × Tầng)</th>
                        <th className="py-3 px-3 text-center">Tổng số ô</th>
                        <th className="py-3 px-3 text-center">Kích thước (cm)</th>
                        <th className="py-3 px-3 text-right">Tải trọng / ô</th>
                        <th className="py-3 px-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRacks.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-slate-400">
                            Chưa có kệ phù hợp với bộ lọc hiện tại.
                          </td>
                        </tr>
                      ) : (
                        filteredRacks.map((r) => {
                          const totalSlots = r.columns * r.tiers * (r.slotsPerBay || 1);
                          const usedSlots = binLocations.filter(
                            (b) => b.warehouseId === r.warehouseId && b.row === r.code
                          ).length;
                          return (
                            <tr key={r.id} className="hover:bg-slate-50/80 transition">
                              <td className="py-3 px-3 font-mono font-black text-[#2ca01c] whitespace-nowrap">
                                KỆ {r.code}
                              </td>
                              <td className="py-3 px-3 max-w-[220px] truncate" title={r.name}>
                                <div className="font-bold text-slate-900 truncate">{r.name}</div>
                                {r.note && (
                                  <div className="text-[10px] text-slate-400 truncate">{r.note}</div>
                                )}
                              </td>
                              <td
                                className="py-3 px-3 text-slate-600 max-w-[190px] truncate"
                                title={getWarehouseName(r.warehouseId)}
                              >
                                {getWarehouseName(r.warehouseId)}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-[10px]">
                                  {RACK_TYPE_LABEL[r.rackType]}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-semibold text-slate-700 whitespace-nowrap">
                                {r.columns} cột × {r.tiers} tầng
                                {(r.slotsPerBay || 1) > 1 ? ` × ${r.slotsPerBay} ô` : ''}
                              </td>
                              <td className="py-3 px-3 text-center whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold text-[11px]">
                                  {usedSlots}/{totalSlots} ô
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center font-mono text-slate-600 whitespace-nowrap">
                                {r.widthCm} × {r.depthCm} × {r.tierHeightCm}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                                {r.maxLoadKg.toLocaleString('vi-VN')} kg
                              </td>
                              <td className="py-3 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openRackModal(r)}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-[#2ca01c] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                                    title="Chỉnh sửa cấu hình kệ"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Sửa</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRack(r)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition"
                                    title="Xóa kệ"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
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
          );
        })()}
      </div>

      {isTransferAuditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-sky-50 border-b border-sky-200 flex items-center justify-between">
              <h3 className="ui-card-title text-sky-950">
                {taType === 'AUDIT' ? '📋 Lập Biên Bản Kiểm Kê Kho' : '🔄 Lập Phiếu Chuyển Kho Nội Bộ'}
              </h3>
              <button
                type="button"
                onClick={() => setIsTransferAuditModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateTransferOrAudit} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Kho thực hiện</label>
                  <select
                    value={taWarehouseId}
                    onChange={(e) => setTaWarehouseId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                {taType === 'TRANSFER' ? (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Kho nhận điều chuyển</label>
                    <select
                      value={taTargetWarehouseId}
                      onChange={(e) => setTaTargetWarehouseId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Nhân sự kiểm kê</label>
                    <input
                      type="text"
                      value={taPicName}
                      onChange={(e) => setTaPicName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Chọn vật tư hàng hóa</label>
                <select
                  value={taProductId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setTaProductId(id);
                    const found = products.find((p) => p.id === id);
                    if (found) setTaActualQty(found.currentQty);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                >
                  {products
                    .filter((p) => p.itemType !== 'SERVICE')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} - {p.name} (Tồn sổ sách: {p.currentQty})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {taType === 'AUDIT' ? 'Số lượng kiểm đếm thực tế tại kho' : 'Số lượng điều chuyển'}
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={taActualQty}
                  onChange={(e) => setTaActualQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Ghi chú biên bản</label>
                <input
                  type="text"
                  value={taNote}
                  onChange={(e) => setTaNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTransferAuditModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white font-bold cursor-pointer"
                >
                  Xác nhận & Cập nhật sổ kho
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCostingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <h3 className="ui-card-title text-emerald-950">
                🧮 Tính Giá Xuất Kho Tự Động
              </h3>
              <button
                type="button"
                onClick={() => setIsCostingModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <p className="text-slate-600">
                Chọn phương pháp tính giá vốn xuất kho áp dụng cho kỳ hạch toán hiện tại:
              </p>
              {[
                {
                  id: 'WEIGHTED_AVERAGE',
                  label: 'Bình quân gia quyền cuối kỳ',
                  desc: 'Đơn giá xuất được tính bình quân từ tồn đầu kỳ và các đợt nhập trong kỳ.',
                },
                {
                  id: 'FIFO',
                  label: 'Nhập trước xuất trước (FIFO)',
                  desc: 'Lô hàng nào nhập kho trước sẽ được ưu tiên áp giá xuất trước.',
                },
                {
                  id: 'SPECIFIC',
                  label: 'Thực tế đích danh',
                  desc: 'Xuất lô nào tính chính xác theo đơn giá mua thực tế của lô đó.',
                },
              ].map((m) => (
                <label
                  key={m.id}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${
                    costingMethod === m.id
                      ? 'bg-emerald-50 border-emerald-400'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="costingMethod"
                    checked={costingMethod === m.id}
                    onChange={() => setCostingMethod(m.id as any)}
                    className="mt-0.5 accent-[#2ca01c]"
                  />
                  <div>
                    <div className="font-bold text-slate-900">{m.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{m.desc}</div>
                  </div>
                </label>
              ))}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCostingModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCostingModalOpen(false);
                    showToast('Đã chạy tính giá xuất kho và cập nhật giá trị tồn kho toàn hệ thống!');
                  }}
                  className="px-5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white font-bold cursor-pointer"
                >
                  Thực hiện tính giá
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <h3 className="ui-card-title text-emerald-950">
                {editingProduct ? '✏️ Chỉnh Sửa Vật Tư Hàng Hóa / Dịch Vụ' : '📦 Thêm Mới Sản Phẩm, Vật Tư & Dịch Vụ'}
              </h3>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mã hàng / Dịch vụ *</label>
                  <input
                    type="text"
                    required
                    value={prdCode}
                    onChange={(e) => setPrdCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tính chất</label>
                  <select
                    value={prdType}
                    onChange={(e) => setPrdType(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <option value="GOODS">Hàng hóa / Sản phẩm</option>
                    <option value="MATERIAL">Nguyên vật liệu / Bao bì</option>
                    <option value="SERVICE">Dịch vụ</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Tên sản phẩm / Vật tư / Dịch vụ *</label>
                <input
                  type="text"
                  required
                  value={prdName}
                  onChange={(e) => setPrdName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Danh mục</label>
                  <select
                    value={prdCategoryId}
                    onChange={(e) => setPrdCategoryId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Đơn vị tính</label>
                  <select
                    value={prdUnitId}
                    onChange={(e) => setPrdUnitId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Kho ngầm định</label>
                  <select
                    value={prdWarehouseId}
                    onChange={(e) => setPrdWarehouseId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Đơn giá mua (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    value={prdCostPrice}
                    onChange={(e) => setPrdCostPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Đơn giá bán (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    value={prdSellingPrice}
                    onChange={(e) => setPrdSellingPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                  />
                </div>
              </div>
              {prdType !== 'SERVICE' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Số lượng tồn hiện tại</label>
                    <input
                      type="number"
                      min={0}
                      value={prdCurrentQty}
                      onChange={(e) => setPrdCurrentQty(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Định mức tồn tối thiểu</label>
                    <input
                      type="number"
                      min={0}
                      value={prdMinStockQty}
                      onChange={(e) => setPrdMinStockQty(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                    />
                  </div>
                </div>
              )}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white font-bold cursor-pointer"
                >
                  Lưu thông tin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <h3 className="ui-card-title text-emerald-950">🗂️ Thêm Danh Mục Nhóm Hàng Hóa</h3>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateCategory} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Mã nhóm hàng *</label>
                <input
                  type="text"
                  required
                  value={catCode}
                  onChange={(e) => setCatCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Tên danh mục hàng hóa *</label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Điều kiện bảo quản</label>
                <input
                  type="text"
                  value={catCondition}
                  onChange={(e) => setCatCondition(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Mô tả chi tiết</label>
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white font-bold cursor-pointer"
                >
                  Lưu danh mục
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isWarehouseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-sky-50 border-b border-sky-200 flex items-center justify-between">
              <h3 className="ui-card-title text-sky-950">🏭 Thêm Kho Lưu Trữ Mới</h3>
              <button
                type="button"
                onClick={() => setIsWarehouseModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateWarehouse} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mã kho *</label>
                  <input
                    type="text"
                    required
                    value={whCode}
                    onChange={(e) => setWhCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Sức chứa (ĐVT)</label>
                  <input
                    type="number"
                    min={100}
                    value={whCapacity}
                    onChange={(e) => setWhCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Tên kho lưu trữ *</label>
                <input
                  type="text"
                  required
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Địa chỉ kho</label>
                <input
                  type="text"
                  value={whAddress}
                  onChange={(e) => setWhAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Thủ kho phụ trách</label>
                <input
                  type="text"
                  value={whManager}
                  onChange={(e) => setWhManager(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsWarehouseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer"
                >
                  Lưu kho mới
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isUnitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <h3 className="ui-card-title text-emerald-950">📏 Thêm Đơn Vị Tính Mới</h3>
              <button
                type="button"
                onClick={() => setIsUnitModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateUnit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Mã đơn vị tính *</label>
                <input
                  type="text"
                  required
                  value={unitCode}
                  onChange={(e) => setUnitCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Tên đơn vị tính (VD: Thùng, Hộp, Pallet) *</label>
                <input
                  type="text"
                  required
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Ghi chú quy đổi</label>
                <input
                  type="text"
                  value={unitNote}
                  onChange={(e) => setUnitNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsUnitModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white font-bold cursor-pointer"
                >
                  Lưu đơn vị tính
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isStaffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <h3 className="ui-card-title text-emerald-950">👷 Thêm Nhân Lực Vận Hành Kho</h3>
              <button
                type="button"
                onClick={() => setIsStaffModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateStaff} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mã nhân viên *</label>
                  <input
                    type="text"
                    required
                    value={stCode}
                    onChange={(e) => setStCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    value={stPhone}
                    onChange={(e) => setStPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Họ và tên nhân sự *</label>
                <input
                  type="text"
                  required
                  value={stName}
                  onChange={(e) => setStName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Chức vụ / Vai trò trong kho</label>
                <select
                  value={stPosition}
                  onChange={(e) => setStPosition(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <option value="Thủ kho">Thủ kho</option>
                  <option value="Nhân viên KCS">Nhân viên KCS</option>
                  <option value="Điều phối nhập xuất">Điều phối nhập xuất</option>
                  <option value="Nhân viên kiểm kê">Nhân viên kiểm kê</option>
                  <option value="Nhân viên bốc xếp">Nhân viên bốc xếp</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Kho phụ trách</label>
                <select
                  value={stWarehouse}
                  onChange={(e) => setStWarehouse(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Ca làm việc</label>
                <select
                  value={stShift}
                  onChange={(e) => setStShift(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <option value="Hành chính (08:00 - 17:30)">Hành chính (08:00 - 17:30)</option>
                  <option value="Ca sáng (07:00 - 15:00)">Ca sáng (07:00 - 15:00)</option>
                  <option value="Ca chiều (15:00 - 23:00)">Ca chiều (15:00 - 23:00)</option>
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsStaffModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white font-bold cursor-pointer"
                >
                  Lưu nhân sự
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isPartnerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <h3 className="ui-card-title text-emerald-950">
                {editingPartner ? `✏️ Cập Nhật Đối Tác (${editingPartner.code})` : '🏢 Thêm Đối Tác Mới'}
              </h3>
              <button
                type="button"
                onClick={() => setIsPartnerModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSavePartner} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mã đối tác *</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingPartner}
                    value={ptCode}
                    onChange={(e) => setPtCode(e.target.value)}
                    placeholder="VD: NCC-2026-04 hoặc KH-2026-04"
                    className={`w-full px-3 py-2 rounded-xl border font-mono font-bold ${
                      editingPartner
                        ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Loại đối tác *</label>
                  <select
                    value={ptType}
                    onChange={(e) => {
                      const nextType = e.target.value as 'SUPPLIER' | 'CUSTOMER';
                      setPtType(nextType);
                      if (!editingPartner && (ptCode.startsWith('NCC-') || ptCode.startsWith('KH-'))) {
                        const prefix = nextType === 'SUPPLIER' ? 'NCC' : 'KH';
                        setPtCode(`${prefix}-2026-${String(partners.length + 1).padStart(2, '0')}`);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                  >
                    <option value="SUPPLIER">Nhà cung cấp (NCC)</option>
                    <option value="CUSTOMER">Khách hàng / Đại lý (KH)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Tên đối tác / Công ty *</label>
                <input
                  type="text"
                  required
                  value={ptName}
                  onChange={(e) => setPtName(e.target.value)}
                  placeholder="VD: Công ty TNHH Thương Mại & Logistics Việt Nam"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Người liên hệ</label>
                  <input
                    type="text"
                    value={ptContact}
                    onChange={(e) => setPtContact(e.target.value)}
                    placeholder="Họ và tên"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    value={ptPhone}
                    onChange={(e) => setPtPhone(e.target.value)}
                    placeholder="09xx..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mã số thuế</label>
                  <input
                    type="text"
                    value={ptTaxCode}
                    onChange={(e) => setPtTaxCode(e.target.value)}
                    placeholder="010xxxxxxx"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Địa chỉ giao dịch</label>
                <input
                  type="text"
                  value={ptAddress}
                  onChange={(e) => setPtAddress(e.target.value)}
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={ptNote}
                  onChange={(e) => setPtNote(e.target.value)}
                  placeholder="Điều khoản thanh toán, lịch giao nhận..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPartnerModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white font-bold cursor-pointer"
                >
                  {editingPartner ? 'Lưu thay đổi' : 'Thêm đối tác'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isRackModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <h3 className="ui-card-title text-emerald-950">
                {editingRack ? `✏️ Cấu Hình Kệ ${editingRack.code}` : '🗄️ Thêm Kệ Kho Mới'}
              </h3>
              <button
                type="button"
                onClick={() => setIsRackModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveRack} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Thuộc kho lưu trữ *</label>
                  <select
                    value={rkWarehouseId}
                    onChange={(e) => setRkWarehouseId(e.target.value)}
                    disabled={!!editingRack}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold disabled:opacity-70"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} — {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Loại kệ</label>
                  <select
                    value={rkType}
                    onChange={(e) => setRkType(e.target.value as WmsRackConfig['rackType'])}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                  >
                    <option value="PALLET">Kệ Pallet</option>
                    <option value="MEDIUM_DUTY">Kệ Trung tải</option>
                    <option value="SELECTIVE">Kệ Selective</option>
                    <option value="COLD_RACK">Kệ Kho lạnh</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mã dãy kệ *</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingRack}
                    value={rkCode}
                    onChange={(e) => setRkCode(e.target.value.toUpperCase())}
                    placeholder="VD: D, E, KE-01"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold disabled:opacity-70"
                  />
                </div>
                <div className="col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Tên kệ *</label>
                  <input
                    type="text"
                    required
                    value={rkName}
                    onChange={(e) => setRkName(e.target.value)}
                    placeholder="VD: Dãy Kệ D - Hàng Nhanh"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-800">Cấu hình số lượng cột, tầng &amp; ô</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                    Tổng sức chứa: {(Number(rkColumns) || 0) * (Number(rkTiers) || 0) * (Number(rkSlotsPerBay) || 1)} ô
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Số cột (khoang)</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      required
                      value={rkColumns}
                      onChange={(e) => setRkColumns(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Số tầng kệ</label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      required
                      value={rkTiers}
                      onChange={(e) => setRkTiers(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Số ô / khoang tầng</label>
                    <input
                      type="number"
                      min={1}
                      max={4}
                      required
                      value={rkSlotsPerBay}
                      onChange={(e) => setRkSlotsPerBay(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Dài khoang (cm)</label>
                  <input
                    type="number"
                    min={60}
                    required
                    value={rkWidthCm}
                    onChange={(e) => setRkWidthCm(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Sâu kệ (cm)</label>
                  <input
                    type="number"
                    min={40}
                    required
                    value={rkDepthCm}
                    onChange={(e) => setRkDepthCm(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Cao/tầng (cm)</label>
                  <input
                    type="number"
                    min={40}
                    required
                    value={rkTierHeightCm}
                    onChange={(e) => setRkTierHeightCm(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tải trọng/ô (kg)</label>
                  <input
                    type="number"
                    min={50}
                    required
                    value={rkMaxLoadKg}
                    onChange={(e) => setRkMaxLoadKg(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={rkNote}
                  onChange={(e) => setRkNote(e.target.value)}
                  placeholder="Ghi chú khu vực, quy chuẩn lưu trữ..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRackModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] text-white font-bold cursor-pointer"
                >
                  {editingRack ? 'Lưu cấu hình kệ' : 'Thêm kệ mới'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {simulatingVoucher && (
        <WmsVoucherAutomationSimModal
          voucher={simulatingVoucher}
          warehouse={warehouses.find((w) => w.id === simulatingVoucher.warehouseId)}
          racks={racks}
          products={products}
          binLocations={binLocations}
          staffList={staffList}
          getUnitName={getUnitName}
          getWarehouseProductStock={getProductStockInWarehouse}
          onApproveFromSim={(voucherId) =>
            handleToggleVoucherStatus(simulatingVoucher.kind, voucherId)
          }
          onClose={() => setSimulatingVoucher(null)}
        />
      )}
    </div>
  );
};

