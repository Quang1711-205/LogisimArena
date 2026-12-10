import 'dotenv/config';
import { DataSource } from 'typeorm';
import {
  WmsWarehouse,
  WmsUnitEntity,
  WmsCategoryEntity,
  WmsProductEntity,
  WmsRackEntity,
  WmsBinLocationEntity,
  WmsPartnerEntity,
  WmsStaffEntity,
  WmsVoucherEntity,
} from '../entities/wms.entities';

interface NewRackTemplate {
  nameSuffix: string;
  columns: number;
  tiers: number;
  slotsPerBay: number;
  widthCm: number;
  depthCm: number;
  tierHeightCm: number;
  maxLoadKg: number;
  rackType: 'PALLET' | 'SELECTIVE' | 'MEDIUM_DUTY' | 'COLD_RACK';
  note: string;
}

const RACK_TEMPLATES_BY_WH: Record<string, NewRackTemplate[]> = {
  'KHO-TT01': [
    {
      nameSuffix: 'Thiết Bị Điện Tử Cao Cấp (Laptop & Tablet)',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 240,
      depthCm: 120,
      tierHeightCm: 160,
      maxLoadKg: 500,
      rackType: 'SELECTIVE',
      note: 'Khu lưu trữ máy tính xách tay và máy tính bảng có kiểm soát độ ẩm',
    },
    {
      nameSuffix: 'Màn Hình & Thiết Bị Hiển Thị',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 260,
      depthCm: 120,
      tierHeightCm: 170,
      maxLoadKg: 650,
      rackType: 'PALLET',
      note: 'Kệ pallet tải trọng cao cho thùng màn hình 27 inch nguyên kiện',
    },
    {
      nameSuffix: 'Điện Gia Dụng Thông Minh (Robot & Nồi Chiên)',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 240,
      depthCm: 120,
      tierHeightCm: 160,
      maxLoadKg: 550,
      rackType: 'SELECTIVE',
      note: 'Khu hàng gia dụng thông minh xuất nhập nhanh',
    },
    {
      nameSuffix: 'Đồng Hồ & Thiết Bị Đeo Thông Minh',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 200,
      depthCm: 100,
      tierHeightCm: 140,
      maxLoadKg: 350,
      rackType: 'MEDIUM_DUTY',
      note: 'Kệ trung tải dành cho hộp phụ kiện và đồng hồ thông minh giá trị cao',
    },
  ],
  'KHO-LK02': [
    {
      nameSuffix: 'Bàn Phím Cơ & Chuột Gaming',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 220,
      depthCm: 100,
      tierHeightCm: 150,
      maxLoadKg: 400,
      rackType: 'MEDIUM_DUTY',
      note: 'Khu phụ kiện ngoại vi PC và thiết bị văn phòng',
    },
    {
      nameSuffix: 'Ổ Cứng SSD & Linh Kiện Lưu Trữ ESD',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 200,
      depthCm: 100,
      tierHeightCm: 140,
      maxLoadKg: 350,
      rackType: 'MEDIUM_DUTY',
      note: 'Kệ chống tĩnh điện chuyên dụng cho SSD NVMe và linh kiện nhạy cảm',
    },
    {
      nameSuffix: 'Pin Sạc Dự Phòng & Bộ Chia USB-C',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 220,
      depthCm: 110,
      tierHeightCm: 150,
      maxLoadKg: 450,
      rackType: 'SELECTIVE',
      note: 'Khu lưu trữ pin sạc dự phòng có tiêu chuẩn phòng cháy chữa cháy riêng',
    },
    {
      nameSuffix: 'Thiết Bị Mạng Wi-Fi 6 & Router Mesh',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 240,
      depthCm: 110,
      tierHeightCm: 155,
      maxLoadKg: 450,
      rackType: 'SELECTIVE',
      note: 'Khu lưu trữ bộ phát Wi-Fi và thiết bị kết nối mạng doanh nghiệp',
    },
  ],
  'KHO-TP03': [
    {
      nameSuffix: 'Loa Bluetooth & Thiết Bị Âm Thanh Di Động',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 220,
      depthCm: 110,
      tierHeightCm: 150,
      maxLoadKg: 400,
      rackType: 'MEDIUM_DUTY',
      note: 'Khu thiết bị âm thanh tiêu dùng phân phối kênh siêu thị',
    },
    {
      nameSuffix: 'Chăm Sóc Cá Nhân (Bàn Chải Điện & Máy Sấy)',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 200,
      depthCm: 100,
      tierHeightCm: 145,
      maxLoadKg: 350,
      rackType: 'MEDIUM_DUTY',
      note: 'Kệ hàng tiêu dùng cá nhân đóng hộp gọn nhẹ',
    },
    {
      nameSuffix: 'Gia Dụng Nhà Bếp & Quạt Inverter',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 250,
      depthCm: 120,
      tierHeightCm: 170,
      maxLoadKg: 600,
      rackType: 'PALLET',
      note: 'Kệ pallet kích thước rộng cho thùng quạt đứng và ấm siêu tốc',
    },
    {
      nameSuffix: 'Đèn Chiếu Sáng & Hàng Luân Chuyển Nhanh',
      columns: 4,
      tiers: 3,
      slotsPerBay: 1,
      widthCm: 230,
      depthCm: 110,
      tierHeightCm: 155,
      maxLoadKg: 450,
      rackType: 'SELECTIVE',
      note: 'Khu hàng xuất nhanh gần cửa dock phân phối miền Nam',
    },
  ],
};

async function run() {
  const ds = new DataSource({
    type: 'mysql',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    username: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'logisim_arena',
    entities: [
      WmsWarehouse,
      WmsUnitEntity,
      WmsCategoryEntity,
      WmsProductEntity,
      WmsRackEntity,
      WmsBinLocationEntity,
      WmsPartnerEntity,
      WmsStaffEntity,
      WmsVoucherEntity,
    ],
    synchronize: false,
    charset: 'utf8mb4_unicode_ci',
  });

  await ds.initialize();
  console.log('Connected to MySQL:', process.env.DB_NAME || 'logisim_arena');

  const whRepo = ds.getRepository(WmsWarehouse);
  const rackRepo = ds.getRepository(WmsRackEntity);

  const warehouses = await whRepo.find({ order: { code: 'ASC' } });
  const addedSummary: Array<{
    warehouse: string;
    addedCodes: string[];
    totalRacksNow: number;
    totalSlotsNow: number;
  }> = [];

  for (const wh of warehouses) {
    const existingRacks = await rackRepo.find({
      where: { warehouseId: wh.id },
      order: { code: 'ASC' },
    });
    const usedCodes = new Set(existingRacks.map((r) => r.code.toUpperCase()));
    const templates = RACK_TEMPLATES_BY_WH[wh.code] || RACK_TEMPLATES_BY_WH['KHO-TT01'];

    const addedCodes: string[] = [];
    let charCode = 65;

    for (const tpl of templates) {
      while (usedCodes.has(String.fromCharCode(charCode)) && charCode < 90) {
        charCode++;
      }
      const nextCode = String.fromCharCode(charCode);
      usedCodes.add(nextCode);

      await rackRepo.save(
        rackRepo.create({
          warehouseId: wh.id,
          code: nextCode,
          name: `Dãy Kệ ${nextCode} — ${tpl.nameSuffix}`,
          columns: tpl.columns,
          tiers: tpl.tiers,
          slotsPerBay: tpl.slotsPerBay,
          widthCm: tpl.widthCm,
          depthCm: tpl.depthCm,
          tierHeightCm: tpl.tierHeightCm,
          maxLoadKg: tpl.maxLoadKg,
          rackType: tpl.rackType,
          note: tpl.note,
        })
      );
      addedCodes.push(nextCode);
    }

    const updatedRacks = await rackRepo.find({ where: { warehouseId: wh.id } });
    const totalSlotsNow = updatedRacks.reduce(
      (s, r) => s + Number(r.columns) * Number(r.tiers) * Number(r.slotsPerBay || 1),
      0
    );
    addedSummary.push({
      warehouse: `${wh.code} (${wh.name})`,
      addedCodes,
      totalRacksNow: updatedRacks.length,
      totalSlotsNow,
    });
  }

  console.table(addedSummary);
  await ds.destroy();
}

run().catch((err) => {
  console.error('Seed racks error:', err);
  process.exit(1);
});
