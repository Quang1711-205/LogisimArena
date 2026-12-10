import { RoomConfigSnapshot } from '../types/simulation';

export const DEFAULT_WAREHOUSE_ZONES = [
  { type: 'RECEIVING' as const, name: 'Khu Tiếp Nhận (Bãi Nhập BN-01..BN-18)', capacity: 18, description: 'Bãi tập kết nhập hàng phẳng 1 tầng (Min 6 – Max 18 thùng, không xếp chồng)' },
  { type: 'STORAGE' as const, name: 'Khu Lưu Kho Chính (Dãy kệ R01 - R04)', capacity: 6000, description: 'Lưu trữ dài hạn trên các dãy kệ đa tầng (tự động tính theo số ô × sức chứa/ô)' },
  { type: 'PACKING' as const, name: 'Khu KCS, Đóng Gói & Cách Ly Lỗi', capacity: 12, description: 'Băng chuyền quét KCS, bàn đóng gói & khu cách ly lỗi băng tải (Min 4 – Max 16 thùng)' },
  { type: 'DISPATCH' as const, name: 'Khu Xuất Hàng (Bãi Xuất TK01..TK36)', capacity: 36, description: 'Bãi tập kết xuất hàng phẳng 1 tầng chờ xe tải (Min 6 – Max 36 thùng, không xếp chồng)' },
  { type: 'RETURNS' as const, name: 'Khu Trả Hàng Lỗi (RTV RT-01..RT-06)', capacity: 6, description: 'Khu cách ly & hoàn trả hàng lỗi về NCC qua cổng RTV riêng (Min 3 – Max 12 thùng)' },
];

export const DEFAULT_SCENARIO_1111: RoomConfigSnapshot = {
  scenarioName: 'Cao điểm thương mại điện tử 11.11',
  description: 'Thử thách dồn dập đơn hàng Flash Sale, yêu cầu tối ưu nhặt hàng (picking wave) và điều phối giao hàng chặng cuối (Last-mile).',
  durationMinutes: 60,
  simulationTimeRatio: 1,
  initialBudget: 20000000,
  teamCount: 2,
  maxMembersPerTeam: 3,
  leaderboardMode: 'PUBLIC',
  allowOutsource3PL: true,

  warehouse: {
    rows: 4,
    columns: 5,
    tiers: 3, // 3 tầng kệ tiêu chuẩn: T1, T2, T3
    locationCapacity: 100,
    totalSlots: 60, // 4 hàng x 5 cột x 3 tầng = 60 ô vị trí
    storageStrategy: 'ABC_OPTIMIZED',
    zones: DEFAULT_WAREHOUSE_ZONES,
  },

  skus: [
    { skuCode: 'SKU-A01', skuName: 'Điện thoại thông minh X', category: 'CATEGORY_A', unitWeightKg: 0.3, unitVolumeL: 0.5, shelfLifeDays: 365, expirationDays: 180, costPrice: 6500000, unitPrice: 8500000, initialQty: 6, safetyStock: 2, storageCondition: 'NORMAL', isFragile: true, assignedLocation: 'R01-C01', tier: 1, fefoPriority: 'OPTIMAL' },
    { skuCode: 'SKU-A02', skuName: 'Tai nghe Bluetooth Pro', category: 'CATEGORY_A', unitWeightKg: 0.1, unitVolumeL: 0.2, shelfLifeDays: 365, expirationDays: 15, costPrice: 850000, unitPrice: 1200000, initialQty: 8, safetyStock: 2, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R01-C02', tier: 2, fefoPriority: 'EXPIRING_SOON' }, // Cận hạn 15 ngày!
    { skuCode: 'SKU-A03', skuName: 'Sạc nhanh GaN 65W', category: 'CATEGORY_A', unitWeightKg: 0.2, unitVolumeL: 0.3, shelfLifeDays: 365, expirationDays: 300, costPrice: 320000, unitPrice: 450000, initialQty: 10, safetyStock: 3, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R01-C03', tier: 1, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-A04', skuName: 'Đồng hồ thông minh Fit', category: 'CATEGORY_A', unitWeightKg: 0.15, unitVolumeL: 0.3, shelfLifeDays: 365, expirationDays: 20, costPrice: 1500000, unitPrice: 2100000, initialQty: 6, safetyStock: 2, storageCondition: 'NORMAL', isFragile: true, assignedLocation: 'R01-C04', tier: 3, fefoPriority: 'EXPIRING_SOON' }, // Cận hạn 20 ngày!
    { skuCode: 'SKU-A05', skuName: 'Pin sạc dự phòng 20.000mAh', category: 'CATEGORY_A', unitWeightKg: 0.45, unitVolumeL: 0.6, shelfLifeDays: 365, expirationDays: 365, costPrice: 450000, unitPrice: 650000, initialQty: 8, safetyStock: 2, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R01-C05', tier: 2, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-B01', skuName: 'Nồi chiên không dầu 5L', category: 'CATEGORY_B', unitWeightKg: 4.5, unitVolumeL: 15.0, shelfLifeDays: 730, expirationDays: 730, costPrice: 1050000, unitPrice: 1500000, initialQty: 4, safetyStock: 1, storageCondition: 'NORMAL', isFragile: true, assignedLocation: 'R02-C01', tier: 1, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-B02', skuName: 'Bàn là hơi nước cầm tay', category: 'CATEGORY_B', unitWeightKg: 1.2, unitVolumeL: 3.5, shelfLifeDays: 730, expirationDays: 730, costPrice: 380000, unitPrice: 550000, initialQty: 5, safetyStock: 1, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R02-C02', tier: 2, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-B03', skuName: 'Máy xay sinh tố đa năng', category: 'CATEGORY_B', unitWeightKg: 2.5, unitVolumeL: 6.0, shelfLifeDays: 730, expirationDays: 45, costPrice: 620000, unitPrice: 890000, initialQty: 5, safetyStock: 1, storageCondition: 'NORMAL', isFragile: true, assignedLocation: 'R02-C03', tier: 3, fefoPriority: 'OPTIMAL' }, // Trung hạn 45 ngày
    { skuCode: 'SKU-B04', skuName: 'Máy lọc không khí Mini', category: 'CATEGORY_B', unitWeightKg: 3.2, unitVolumeL: 12.0, shelfLifeDays: 730, expirationDays: 730, costPrice: 1400000, unitPrice: 1950000, initialQty: 4, safetyStock: 1, storageCondition: 'NORMAL', isFragile: true, assignedLocation: 'R02-C04', tier: 1, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-B05', skuName: 'Máy cạo râu tự động 3 lưỡi', category: 'CATEGORY_B', unitWeightKg: 0.3, unitVolumeL: 0.8, shelfLifeDays: 365, expirationDays: 365, costPrice: 260000, unitPrice: 380000, initialQty: 6, safetyStock: 2, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R02-C05', tier: 2, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-C01', skuName: 'Bộ ga gối cotton cao cấp', category: 'CATEGORY_C', unitWeightKg: 1.8, unitVolumeL: 8.0, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 520000, unitPrice: 750000, initialQty: 4, safetyStock: 1, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R03-C01', tier: 1, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-C02', skuName: 'Thảm tập Yoga chống trượt', category: 'CATEGORY_C', unitWeightKg: 1.1, unitVolumeL: 5.0, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 220000, unitPrice: 320000, initialQty: 4, safetyStock: 1, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R03-C02', tier: 2, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-C03', skuName: 'Bộ dao làm bếp inox 6 món', category: 'CATEGORY_C', unitWeightKg: 1.5, unitVolumeL: 4.0, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 340000, unitPrice: 490000, initialQty: 4, safetyStock: 1, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R03-C03', tier: 3, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-C04', skuName: 'Đèn bàn bảo vệ thị lực', category: 'CATEGORY_C', unitWeightKg: 0.9, unitVolumeL: 3.0, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 190000, unitPrice: 280000, initialQty: 4, safetyStock: 1, storageCondition: 'NORMAL', isFragile: true, assignedLocation: 'R03-C04', tier: 1, fefoPriority: 'LONG_LIFE' },
    { skuCode: 'SKU-C05', skuName: 'Bình giữ nhiệt 800ml', category: 'CATEGORY_C', unitWeightKg: 0.4, unitVolumeL: 1.2, shelfLifeDays: 1000, expirationDays: 1000, costPrice: 140000, unitPrice: 210000, initialQty: 6, safetyStock: 2, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R03-C05', tier: 2, fefoPriority: 'LONG_LIFE' },
  ],

  ordersConfig: {
    generationMode: 'PREDEFINED_ORDERS',
    totalOrders: 10,
    slaMinutes: 30,
    latePenaltyRate: 200000,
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
    waves: [
      { waveMinute: 0, orderCount: 15, priorityDistribution: { normalPct: 60, urgentPct: 25, vipPct: 15 }, deliveryZones: ['Khu vực A (Nội thành)', 'Khu vực B (Ngoại ô)'] },
      { waveMinute: 20, orderCount: 12, priorityDistribution: { normalPct: 40, urgentPct: 40, vipPct: 20 }, deliveryZones: ['Khu vực A (Nội thành)', 'Khu vực C (Khu công nghệ)'] },
      { waveMinute: 35, orderCount: 8, priorityDistribution: { normalPct: 20, urgentPct: 40, vipPct: 40 }, deliveryZones: ['Khu vực B (Ngoại ô)', 'Khu vực C (Khu công nghệ)'] },
    ],
  },

  workforce: {
    pickingAmrsCount: 2, // 2 AMR lấy hàng kho
    stagingAmrsCount: 2, // 2 AMR trung chuyển vùng đệm
    amrSpeedMps: 1.5,
    amrHourlyCost: 12000,

    inspectorsCount: 2, // 2 NPC KCS kiểm định chất lượng (áo đỏ)
    dockWorkersCount: 4, // 4 NPC Bốc xếp tại Dock xuất xe tải (áo xanh)
    pickersCount: 2, // 2 Nhân viên lấy hàng thủ công
    packersCount: 2, // 2 Nhân viên đóng gói
    hourlyWage: 35000,
    pickingSpeedPerMin: 3,
  },
  vehicles: [
    { code: 'VH01', type: 'MOTORBIKE', maxWeightKg: 50, maxVolumeL: 120, costPerKm: 3000 },
    { code: 'VH02', type: 'MOTORBIKE', maxWeightKg: 50, maxVolumeL: 120, costPerKm: 3000 },
    { code: 'VH03', type: 'VAN', maxWeightKg: 800, maxVolumeL: 3000, costPerKm: 12000 },
  ],

  incidents: [
    {
      minute: 15,
      code: 'INC-INV-01',
      title: 'Phát hiện sai lệch số liệu tồn kho',
      description: 'Hệ thống đối soát cảnh báo SKU-A01 bị chênh lệch giữa số sổ sách và thực tế tại ô R01-C02. Cần ra quyết định kiểm kê ngay hoặc chấp nhận rủi ro xuất thiếu hàng.',
      severity: 'MEDIUM',
      targetScope: 'ALL_TEAMS',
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
      severity: 'HIGH',
      targetScope: 'ALL_TEAMS',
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
      severity: 'HIGH',
      targetScope: 'RANDOM_TEAM',
      timeoutSeconds: 180,
      options: [
        { code: 'OUTSOURCE_PARTNER', label: 'Thuê đối tác giao hàng hỏa tốc sang bốc dỡ (Chi phí 650.000đ)', costImpact: 650000, description: 'Cứu 100% tỷ lệ giao đúng hạn cho đơn VIP' },
        { code: 'WAIT_REPAIR', label: 'Gọi xe cứu hộ kéo về sửa (Chi phí 200.000đ, mất 40 phút)', costImpact: 200000, description: 'Toàn bộ 6 đơn VIP bị trễ hạn, phạt hợp đồng 1.800.000đ' },
      ],
    },
  ],

  scoringWeights: {
    orderAccuracy: 25,
    onTimeDelivery: 20,
    costEfficiency: 20,
    inventoryAccuracy: 15,
    cycleTime: 10,
    greenLogistics: 10,
  },
};

export const PRESET_SCENARIOS: { id: string; name: string; tag: string; description: string; config: RoomConfigSnapshot }[] = [
  {
    id: 'ecommerce-1111',
    name: 'Cao Điểm Thương Mại Điện Tử 11.11',
    tag: 'E-Commerce / Flash Sale',
    description: 'Thử thách dồn dập đơn hàng nhỏ lẻ, yêu cầu tốc độ picking cao, giao hàng chặng cuối (Last-mile) chính xác giờ vàng.',
    config: DEFAULT_SCENARIO_1111,
  },
  {
    id: 'pharma-coldchain',
    name: 'Chuỗi Cung Ứng Lạnh Dược Phẩm & Vắc-Xin',
    tag: 'Cold Chain Logistics',
    description: 'Bảo quản nhiệt độ 2°C - 8°C, quản lý hạn dùng nghiêm ngặt (FEFO). Sự cố đứt gãy làm lạnh hoặc giao trễ bị phạt cực nặng.',
    config: {
      ...DEFAULT_SCENARIO_1111,
      scenarioName: 'Chuỗi cung ứng lạnh Dược phẩm & Vắc-xin',
      description: 'Mô phỏng kho dược phẩm và vắc-xin lạnh, kiểm soát nhiệt độ nghiêm ngặt và hạn dùng theo quy tắc FEFO.',
      durationMinutes: 45,
      initialBudget: 35000000,
      warehouse: {
        rows: 3,
        columns: 4,
        locationCapacity: 80,
        storageStrategy: 'FEFO',
        zones: DEFAULT_WAREHOUSE_ZONES,
      },
      skus: [
        { skuCode: 'MED-VAC-01', skuName: 'Vắc-xin Cúm Mùa Mẫu Mới', category: 'CATEGORY_A', unitWeightKg: 0.1, unitVolumeL: 0.1, shelfLifeDays: 90, unitPrice: 380000, initialQty: 150, safetyStock: 30, storageCondition: 'COLD', isFragile: true, assignedLocation: 'R01-C01' },
        { skuCode: 'MED-INS-02', skuName: 'Bút tiêm Insulin sinh học', category: 'CATEGORY_A', unitWeightKg: 0.15, unitVolumeL: 0.2, shelfLifeDays: 120, unitPrice: 650000, initialQty: 100, safetyStock: 20, storageCondition: 'COOL', isFragile: true, assignedLocation: 'R01-C02' },
        { skuCode: 'MED-SER-03', skuName: 'Huyết thanh kháng nọc độc', category: 'CATEGORY_A', unitWeightKg: 0.2, unitVolumeL: 0.25, shelfLifeDays: 60, unitPrice: 1500000, initialQty: 50, safetyStock: 10, storageCondition: 'COLD', isFragile: true, assignedLocation: 'R01-C03' },
        { skuCode: 'MED-KID-04', skuName: 'Dung dịch lọc máu nhân tạo', category: 'CATEGORY_B', unitWeightKg: 5.0, unitVolumeL: 6.0, shelfLifeDays: 365, unitPrice: 220000, initialQty: 60, safetyStock: 15, storageCondition: 'COOL', isFragile: false, assignedLocation: 'R02-C01' },
        { skuCode: 'MED-TES-05', skuName: 'Bộ Kit xét nghiệm PCR lạnh', category: 'CATEGORY_B', unitWeightKg: 0.5, unitVolumeL: 1.0, shelfLifeDays: 180, unitPrice: 420000, initialQty: 80, safetyStock: 20, storageCondition: 'COOL', isFragile: true, assignedLocation: 'R02-C02' },
        { skuCode: 'MED-GEL-06', skuName: 'Túi đá gel giữ nhiệt âm sâu', category: 'CATEGORY_C', unitWeightKg: 1.0, unitVolumeL: 1.2, shelfLifeDays: 1000, unitPrice: 45000, initialQty: 200, safetyStock: 50, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R03-C01' },
      ],
      vehicles: [
        { code: 'COLD-01', type: 'VAN_COLD', maxWeightKg: 600, maxVolumeL: 2000, costPerKm: 18000 },
        { code: 'COLD-02', type: 'TRUCK_COLD', maxWeightKg: 2000, maxVolumeL: 8000, costPerKm: 32000 },
      ],
      scoringWeights: {
        orderAccuracy: 35,
        onTimeDelivery: 25,
        costEfficiency: 15,
        inventoryAccuracy: 15,
        cycleTime: 5,
        greenLogistics: 5,
      },
    },
  },
  {
    id: 'fmcg-retail',
    name: 'Phân Phối Hàng Tiêu Dùng Nhanh (FMCG) Siêu Thị',
    tag: 'Retail Distribution',
    description: 'Quy mô hàng hóa cồng kềnh, khối lượng lớn, tối ưu hóa diện tích chất tải pallet và cước phí xe tải trọng lớn.',
    config: {
      ...DEFAULT_SCENARIO_1111,
      scenarioName: 'Phân phối hàng tiêu dùng nhanh (FMCG) siêu thị',
      description: 'Mô phỏng tổng kho phân phối bán lẻ quy mô lớn, luân chuyển pallet, cân bằng chi phí vận tải đường bộ.',
      durationMinutes: 60,
      initialBudget: 50000000,
      warehouse: {
        rows: 5,
        columns: 6,
        locationCapacity: 200,
        storageStrategy: 'FIFO',
        zones: DEFAULT_WAREHOUSE_ZONES,
      },
      skus: [
        { skuCode: 'FMCG-OIL-01', skuName: 'Thùng Dầu ăn thực vật 1L x 12', category: 'CATEGORY_A', unitWeightKg: 12.0, unitVolumeL: 18.0, shelfLifeDays: 730, unitPrice: 420000, initialQty: 100, safetyStock: 20, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R01-C01' },
        { skuCode: 'FMCG-RIC-02', skuName: 'Bao Gạo ST25 Thượng Hạng 10kg', category: 'CATEGORY_A', unitWeightKg: 10.0, unitVolumeL: 14.0, shelfLifeDays: 365, unitPrice: 340000, initialQty: 120, safetyStock: 25, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R01-C02' },
        { skuCode: 'FMCG-DET-03', skuName: 'Can Nước giặt xả sinh học 3.8kg', category: 'CATEGORY_B', unitWeightKg: 4.0, unitVolumeL: 5.5, shelfLifeDays: 1000, unitPrice: 185000, initialQty: 90, safetyStock: 15, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R02-C01' },
        { skuCode: 'FMCG-MIL-04', skuName: 'Thùng Sữa tươi tiệt trùng 180ml x 48', category: 'CATEGORY_A', unitWeightKg: 9.5, unitVolumeL: 12.0, shelfLifeDays: 180, unitPrice: 390000, initialQty: 150, safetyStock: 30, storageCondition: 'COOL', isFragile: true, assignedLocation: 'R02-C02' },
        { skuCode: 'FMCG-PAP-05', skuName: 'Lốc Giấy vệ sinh cuộn lớn x 10', category: 'CATEGORY_C', unitWeightKg: 1.8, unitVolumeL: 16.0, shelfLifeDays: 1500, unitPrice: 95000, initialQty: 110, safetyStock: 20, storageCondition: 'NORMAL', isFragile: false, assignedLocation: 'R03-C01' },
      ],
      vehicles: [
        { code: 'TRK-01', type: 'TRUCK_2T5', maxWeightKg: 2500, maxVolumeL: 12000, costPerKm: 25000 },
        { code: 'TRK-02', type: 'TRUCK_5T', maxWeightKg: 5000, maxVolumeL: 25000, costPerKm: 40000 },
        { code: 'VAN-01', type: 'VAN', maxWeightKg: 800, maxVolumeL: 3000, costPerKm: 12000 },
      ],
      scoringWeights: {
        orderAccuracy: 20,
        onTimeDelivery: 20,
        costEfficiency: 25,
        inventoryAccuracy: 15,
        cycleTime: 10,
        greenLogistics: 10,
      },
    },
  },
];
