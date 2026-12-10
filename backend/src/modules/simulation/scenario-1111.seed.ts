import { SkuCategory } from '../../entities/inventory.entity';
import { OrderPriority } from '../../entities/order.entity';
import { VehicleType } from '../../entities/vehicle.entity';
import { ZoneType } from '../../entities/warehouse-location.entity';

export const SCENARIO_1111 = {
  scenarioName: 'Cao điểm thương mại điện tử 11.11',
  durationMinutes: 60,
  simulationTimeRatio: 1, // 1 real min = 1 sim min (synced 1:1 with exam duration)
  initialBudget: 20000000, // 20,000,000 VND
  warehouse: {
    rows: 4,
    columns: 5,
    tiers: 3, // 3 tầng kệ (T1, T2, T3)
    locationCapacity: 100,
  },
  skus: [
    { skuCode: 'SKU-A01', skuName: 'Điện thoại thông minh X', category: SkuCategory.A, unitWeightKg: 0.3, unitVolumeL: 0.5, shelfLifeDays: 365, expirationDays: 180, costPrice: 6500000, unitPrice: 8500000, initialQty: 80, tier: 1 },
    { skuCode: 'SKU-A02', skuName: 'Tai nghe Bluetooth Pro', category: SkuCategory.A, unitWeightKg: 0.1, unitVolumeL: 0.2, shelfLifeDays: 365, expirationDays: 15, costPrice: 850000, unitPrice: 1200000, initialQty: 100, tier: 2 }, // Cận hạn FEFO 15 ngày
    { skuCode: 'SKU-A03', skuName: 'Sạc nhanh GaN 65W', category: SkuCategory.A, unitWeightKg: 0.2, unitVolumeL: 0.3, shelfLifeDays: 365, expirationDays: 300, costPrice: 320000, unitPrice: 450000, initialQty: 120, tier: 1 },
    { skuCode: 'SKU-A04', skuName: 'Đồng hồ thông minh Fit', category: SkuCategory.A, unitWeightKg: 0.15, unitVolumeL: 0.3, shelfLifeDays: 365, expirationDays: 20, costPrice: 1500000, unitPrice: 2100000, initialQty: 70, tier: 3 }, // Cận hạn FEFO 20 ngày
    { skuCode: 'SKU-A05', skuName: 'Pin sạc dự phòng 20.000mAh', category: SkuCategory.A, unitWeightKg: 0.45, unitVolumeL: 0.6, shelfLifeDays: 365, expirationDays: 365, costPrice: 450000, unitPrice: 650000, initialQty: 90, tier: 2 },
    { skuCode: 'SKU-B01', skuName: 'Nồi chiên không dầu 5L', category: SkuCategory.B, unitWeightKg: 4.5, unitVolumeL: 15.0, shelfLifeDays: 730, expirationDays: 730, costPrice: 1050000, unitPrice: 1500000, initialQty: 40, tier: 1 },
    { skuCode: 'SKU-B02', skuName: 'Bàn là hơi nước cầm tay', category: SkuCategory.B, unitWeightKg: 1.2, unitVolumeL: 3.5, shelfLifeDays: 730, expirationDays: 730, costPrice: 380000, unitPrice: 550000, initialQty: 50, tier: 2 },
    { skuCode: 'SKU-B03', skuName: 'Máy xay sinh tố đa năng', category: SkuCategory.B, unitWeightKg: 2.5, unitVolumeL: 6.0, shelfLifeDays: 730, expirationDays: 45, costPrice: 620000, unitPrice: 890000, initialQty: 45, tier: 3 }, // Trung hạn FEFO 45 ngày
    { skuCode: 'SKU-B04', skuName: 'Máy lọc không khí Mini', category: SkuCategory.B, unitWeightKg: 3.2, unitVolumeL: 12.0, shelfLifeDays: 730, expirationDays: 730, costPrice: 1400000, unitPrice: 1950000, initialQty: 30, tier: 1 },
    { skuCode: 'SKU-B05', skuName: 'Máy cạo râu tự động 3 lưỡi', category: SkuCategory.B, unitWeightKg: 0.3, unitVolumeL: 0.8, shelfLifeDays: 365, expirationDays: 365, costPrice: 260000, unitPrice: 380000, initialQty: 60, tier: 2 },
    { skuCode: 'SKU-C01', skuName: 'Bộ ga gối cotton cao cấp', category: SkuCategory.C, unitWeightKg: 1.8, unitVolumeL: 8.0, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 520000, unitPrice: 750000, initialQty: 25, tier: 1 },
    { skuCode: 'SKU-C02', skuName: 'Thảm tập Yoga chống trượt', category: SkuCategory.C, unitWeightKg: 1.1, unitVolumeL: 5.0, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 220000, unitPrice: 320000, initialQty: 35, tier: 2 },
    { skuCode: 'SKU-C03', skuName: 'Bộ dao làm bếp inox 6 món', category: SkuCategory.C, unitWeightKg: 1.5, unitVolumeL: 4.0, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 340000, unitPrice: 490000, initialQty: 30, tier: 3 },
    { skuCode: 'SKU-C04', skuName: 'Đèn bàn bảo vệ thị lực', category: SkuCategory.C, unitWeightKg: 0.9, unitVolumeL: 3.0, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 190000, unitPrice: 280000, initialQty: 40, tier: 1 },
    { skuCode: 'SKU-C05', skuName: 'Bình giữ nhiệt 800ml', category: SkuCategory.C, unitWeightKg: 0.4, unitVolumeL: 1.2, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 140000, unitPrice: 210000, initialQty: 55, tier: 2 },
  ],
  predefinedOrders: [
    {
      code: 'ORD-001',
      customerName: 'Bệnh viện Chợ Rẫy (Y Tế Khẩn Cấp)',
      priority: 'URGENT',
      releaseMinute: 0,
      slaMinutes: 15,
      latePenalty: 300000,
      deliveryZone: 'Khu vực A (Nội thành)',
      items: [
        { skuCode: 'SKU-A01', skuName: 'Điện thoại thông minh X', quantity: 2, unitPrice: 8500000, costPrice: 6500000 },
        { skuCode: 'SKU-A02', skuName: 'Tai nghe Bluetooth Pro', quantity: 3, unitPrice: 1200000, costPrice: 850000 },
      ],
      totalRevenue: 20600000,
    },
    {
      code: 'ORD-002',
      customerName: 'Siêu thị Co.opmart Cống Quỳnh',
      priority: 'HIGH',
      releaseMinute: 0,
      slaMinutes: 25,
      latePenalty: 200000,
      deliveryZone: 'Khu vực A (Nội thành)',
      items: [
        { skuCode: 'SKU-B01', skuName: 'Nồi chiên không dầu 5L', quantity: 2, unitPrice: 1500000, costPrice: 1050000 },
        { skuCode: 'SKU-B03', skuName: 'Máy xay sinh tố đa năng', quantity: 2, unitPrice: 890000, costPrice: 620000 },
      ],
      totalRevenue: 4780000,
    },
    {
      code: 'ORD-003',
      customerName: 'Khách VIP: Anh Lê Hoàng Minh',
      priority: 'URGENT',
      releaseMinute: 5,
      slaMinutes: 20,
      latePenalty: 250000,
      deliveryZone: 'Khu vực B (Ngoại ô)',
      items: [
        { skuCode: 'SKU-A04', skuName: 'Đồng hồ thông minh Fit', quantity: 1, unitPrice: 2100000, costPrice: 1500000 },
        { skuCode: 'SKU-A03', skuName: 'Sạc nhanh GaN 65W', quantity: 2, unitPrice: 450000, costPrice: 320000 },
      ],
      totalRevenue: 3000000,
    },
    {
      code: 'ORD-004',
      customerName: 'Công ty Cổ phần Công nghệ FPT',
      priority: 'NORMAL',
      releaseMinute: 10,
      slaMinutes: 35,
      latePenalty: 120000,
      deliveryZone: 'Khu vực C (Khu công nghệ)',
      items: [
        { skuCode: 'SKU-A05', skuName: 'Pin sạc dự phòng 20.000mAh', quantity: 4, unitPrice: 650000, costPrice: 450000 },
        { skuCode: 'SKU-A03', skuName: 'Sạc nhanh GaN 65W', quantity: 3, unitPrice: 450000, costPrice: 320000 },
      ],
      totalRevenue: 3950000,
    },
    {
      code: 'ORD-005',
      customerName: 'Cửa hàng Tiện lợi Circle K Quận 1',
      priority: 'HIGH',
      releaseMinute: 15,
      slaMinutes: 30,
      latePenalty: 180000,
      deliveryZone: 'Khu vực A (Nội thành)',
      items: [
        { skuCode: 'SKU-B02', skuName: 'Bàn là hơi nước cầm tay', quantity: 2, unitPrice: 550000, costPrice: 380000 },
        { skuCode: 'SKU-C05', skuName: 'Bình giữ nhiệt 800ml', quantity: 5, unitPrice: 210000, costPrice: 140000 },
      ],
      totalRevenue: 2150000,
    },
    {
      code: 'ORD-006',
      customerName: 'Trường Đại học Bách Khoa',
      priority: 'NORMAL',
      releaseMinute: 20,
      slaMinutes: 40,
      latePenalty: 100000,
      deliveryZone: 'Khu vực A (Nội thành)',
      items: [
        { skuCode: 'SKU-C04', skuName: 'Đèn bàn bảo vệ thị lực', quantity: 6, unitPrice: 280000, costPrice: 190000 },
      ],
      totalRevenue: 1680000,
    },
    {
      code: 'ORD-007',
      customerName: 'Trung tâm Yoga FitLife',
      priority: 'NORMAL',
      releaseMinute: 25,
      slaMinutes: 45,
      latePenalty: 80000,
      deliveryZone: 'Khu vực B (Ngoại ô)',
      items: [
        { skuCode: 'SKU-C02', skuName: 'Thảm tập Yoga chống trượt', quantity: 5, unitPrice: 320000, costPrice: 220000 },
        { skuCode: 'SKU-C05', skuName: 'Bình giữ nhiệt 800ml', quantity: 4, unitPrice: 210000, costPrice: 140000 },
      ],
      totalRevenue: 2440000,
    },
    {
      code: 'ORD-008',
      customerName: 'Tập đoàn Dược phẩm MegaPharma',
      priority: 'URGENT',
      releaseMinute: 30,
      slaMinutes: 18,
      latePenalty: 350000,
      deliveryZone: 'Khu vực C (Khu công nghệ)',
      items: [
        { skuCode: 'SKU-B04', skuName: 'Máy lọc không khí Mini', quantity: 2, unitPrice: 1950000, costPrice: 1400000 },
        { skuCode: 'SKU-A01', skuName: 'Điện thoại thông minh X', quantity: 1, unitPrice: 8500000, costPrice: 6500000 },
      ],
      totalRevenue: 12400000,
    },
    {
      code: 'ORD-009',
      customerName: 'Khách hàng VIP: Chị Bùi Thu Thủy',
      priority: 'HIGH',
      releaseMinute: 35,
      slaMinutes: 25,
      latePenalty: 220000,
      deliveryZone: 'Khu vực A (Nội thành)',
      items: [
        { skuCode: 'SKU-C01', skuName: 'Bộ ga gối cotton cao cấp', quantity: 2, unitPrice: 750000, costPrice: 520000 },
        { skuCode: 'SKU-C03', skuName: 'Bộ dao làm bếp inox 6 món', quantity: 1, unitPrice: 490000, costPrice: 340000 },
      ],
      totalRevenue: 1990000,
    },
    {
      code: 'ORD-010',
      customerName: 'Đại lý Điện máy Hoàng Gia',
      priority: 'NORMAL',
      releaseMinute: 40,
      slaMinutes: 50,
      latePenalty: 90000,
      deliveryZone: 'Khu vực B (Ngoại ô)',
      items: [
        { skuCode: 'SKU-B01', skuName: 'Nồi chiên không dầu 5L', quantity: 3, unitPrice: 1500000, costPrice: 1050000 },
        { skuCode: 'SKU-B05', skuName: 'Máy cạo râu tự động 3 lưỡi', quantity: 4, unitPrice: 380000, costPrice: 260000 },
      ],
      totalRevenue: 6020000,
    },
  ],
  workforce: {
    pickingAmrsCount: 2, // 2 Robot AMR lấy hàng khu kệ
    stagingAmrsCount: 2, // 2 Robot AMR trung chuyển vùng đệm
    amrSpeedMps: 1.5, // 1.5 m/s
    amrHourlyCost: 12000, // 12,000 đ/giờ

    inspectorsCount: 2, // 2 NPC KCS kiểm định chất lượng (áo đỏ)
    dockWorkersCount: 4, // 4 NPC Bốc xếp tại Dock xuất xe tải (áo xanh)
    pickersCount: 2, // 2 Nhân viên lấy hàng thủ công
    packersCount: 2, // 2 Nhân viên đóng gói
    hourlyWage: 35000, // 35,000 đ/giờ
    pickingSpeedPerMin: 3, // 3 món/phút
  },
  vehicles: [
    { code: 'VH01', type: VehicleType.MOTORBIKE, maxWeightKg: 50, maxVolumeL: 120, costPerKm: 3000 },
    { code: 'VH02', type: VehicleType.MOTORBIKE, maxWeightKg: 50, maxVolumeL: 120, costPerKm: 3000 },
    { code: 'VH03', type: VehicleType.VAN, maxWeightKg: 800, maxVolumeL: 3000, costPerKm: 12000 },
  ],
  incidents: [
    {
      minute: 15,
      code: 'INC-INV-01',
      title: 'Phát hiện sai lệch số liệu tồn kho',
      description: 'Hệ thống đối soát cảnh báo SKU-A01 bị chênh lệch giữa số sổ sách và thực tế tại ô R01-C02. Cần ra quyết định kiểm kê ngay hoặc chấp nhận rủi ro xuất thiếu hàng.',
      timeoutSeconds: 180,
      options: [
        { code: 'COUNT_NOW', label: 'Tổ chức kiểm kê đột xuất ngay (Chi phí 300.000đ, dừng xuất ô này 5p)', costImpact: 300000, description: 'Đảm bảo độ chính xác tồn kho 100%' },
        { code: 'IGNORE_RISK', label: 'Bỏ qua kiểm kê, tiếp tục giao hàng', costImpact: 0, description: 'Nguy cơ giao sai hàng, bị khách khiếu nại phạt 1.500.000đ' },
      ],
    },
    {
      minute: 25,
      code: 'INC-SURGE-01',
      title: 'Đơn hàng tăng đột biến khung giờ vàng (+20 đơn)',
      description: 'Chương trình Flash Sale kích nổ khiến lượng đơn dồn dập đổ về. Cần huy động thêm nguồn lực picking hoặc bổ sung nhân sự tăng ca.',
      timeoutSeconds: 180,
      options: [
        { code: 'OVERTIME_WORKERS', label: 'Duyệt làm thêm giờ (Chi phí 800.000đ)', costImpact: 800000, description: 'Tăng 50% tốc độ picking cho toàn bộ đơn' },
        { code: 'NORMAL_PACE', label: 'Giữ nguyên tốc độ thông thường', costImpact: 0, description: 'Có thể bị trễ giờ 30% số đơn hàng khẩn cấp' },
      ],
    },
    {
      minute: 35,
      code: 'INC-BREAKDOWN-01',
      title: 'Xe giao hàng VH01 gặp sự cố chết máy dọc đường',
      description: 'Xe máy VH01 bị hỏng khi đang chở 6 đơn hàng VIP. Đơn có nguy cơ quá hạn SLA trong 20 phút tới.',
      timeoutSeconds: 180,
      options: [
        { code: 'OUTSOURCE_PARTNER', label: 'Thuê đối tác giao hàng hỏa tốc sang bốc dỡ (Chi phí 650.000đ)', costImpact: 650000, description: 'Cứu 100% tỷ lệ giao đúng hạn cho đơn VIP' },
        { code: 'WAIT_REPAIR', label: 'Gọi xe cứu hộ kéo về sửa (Chi phí 200.000đ, mất 40 phút)', costImpact: 200000, description: 'Toàn bộ 6 đơn VIP bị trễ hạn, phạt hợp đồng 1.800.000đ' },
      ],
    },
  ],
};

