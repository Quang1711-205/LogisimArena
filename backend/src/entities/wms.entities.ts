import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('wms_warehouses')
export class WmsWarehouse {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 64 })
  code: string;

  @Column()
  name: string;

  @Column({ default: '' })
  address: string;

  @Column({ default: '' })
  managerName: string;

  @Column({ type: 'int', default: 5000 })
  maxCapacity: number;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('wms_units')
export class WmsUnitEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 32 })
  code: string;

  @Column()
  name: string;

  @Column({ default: '' })
  conversionNote: string;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('wms_categories')
export class WmsCategoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 64 })
  code: string;

  @Column()
  name: string;

  @Column({ default: '' })
  description: string;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('wms_products')
export class WmsProductEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 64 })
  code: string;

  @Column()
  name: string;

  @Column({ length: 24, default: 'GOODS' })
  itemType: 'GOODS' | 'MATERIAL' | 'SERVICE';

  @Column({ nullable: true })
  categoryId: string;

  @Column({ nullable: true })
  unitId: string;

  @Column({ nullable: true })
  warehouseId: string;

  @Column({ type: 'double', default: 0 })
  costPrice: number;

  @Column({ type: 'double', default: 0 })
  sellingPrice: number;

  @Column({ type: 'int', default: 10 })
  minStockQty: number;

  @Column({ type: 'int', default: 0 })
  currentQty: number;

  @Column({ nullable: true })
  barcode: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

@Entity('wms_racks')
export class WmsRackEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  warehouseId: string;

  @Column({ length: 32 })
  code: string;

  @Column()
  name: string;

  @Column({ type: 'int', default: 4 })
  columns: number;

  @Column({ type: 'int', default: 3 })
  tiers: number;

  @Column({ type: 'int', default: 1 })
  slotsPerBay: number;

  @Column({ type: 'int', default: 240 })
  widthCm: number;

  @Column({ type: 'int', default: 120 })
  depthCm: number;

  @Column({ type: 'int', default: 160 })
  tierHeightCm: number;

  @Column({ type: 'int', default: 500 })
  maxLoadKg: number;

  @Column({ length: 32, default: 'PALLET' })
  rackType: 'PALLET' | 'MEDIUM_DUTY' | 'SELECTIVE' | 'COLD_RACK';

  @Column({ nullable: true })
  note: string;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('wms_bin_locations')
export class WmsBinLocationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  warehouseId: string;

  @Column({ length: 64 })
  binCode: string;

  @Column({ length: 32 })
  row: string;

  @Column({ type: 'int' })
  col: number;

  @Column({ type: 'int' })
  tier: number;

  @Column()
  productId: string;

  @Column({ type: 'int', default: 1 })
  qty: number;

  @Column({ nullable: true })
  note: string;

  @UpdateDateColumn()
  updatedAt: Date;
}

@Entity('wms_partners')
export class WmsPartnerEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 64 })
  code: string;

  @Column()
  name: string;

  @Column({ default: '' })
  address: string;

  @Column({ default: '' })
  contactPerson: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  taxCode: string;

  @Column({ nullable: true })
  note: string;

  @Column({ length: 24, default: 'SUPPLIER' })
  type: 'SUPPLIER' | 'CUSTOMER';

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('wms_staff')
export class WmsStaffEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 64 })
  code: string;

  @Column()
  fullName: string;

  @Column()
  position: string;

  @Column({ default: '' })
  warehouseName: string;

  @Column({ default: '' })
  phone: string;

  @Column({ default: 'Hành chính (08:00 - 17:30)' })
  shift: string;

  @Column({ length: 24, default: 'ACTIVE' })
  status: 'ACTIVE' | 'ON_LEAVE';

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('wms_vouchers')
export class WmsVoucherEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 16 })
  kind: 'INBOUND' | 'OUTBOUND';

  @Column({ unique: true, length: 64 })
  voucherNo: string;

  @Column({ length: 24 })
  date: string;

  @Column({ nullable: true })
  partnerCode: string;

  @Column()
  partnerName: string;

  @Column({ nullable: true })
  deliveryPerson: string;

  @Column({ nullable: true })
  address: string;

  @Column({ length: 32, default: 'SALE' })
  reasonType: 'SALE' | 'INTERNAL_USE' | 'RETURN_VENDOR';

  @Column({ nullable: true })
  warehouseId: string;

  @Column({ default: '' })
  picName: string;

  @Column({ nullable: true })
  createdBy: string;

  @Column({ default: '' })
  note: string;

  @Column({ length: 24, default: 'COMPLETED' })
  status: 'COMPLETED' | 'DRAFT';

  @Column({ type: 'json' })
  lines: any[];

  @Column({ type: 'double', default: 0 })
  totalAmount: number;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('wms_transfer_audits')
export class WmsTransferAuditEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 64 })
  voucherNo: string;

  @Column({ length: 24 })
  date: string;

  @Column({ length: 24 })
  type: 'TRANSFER' | 'AUDIT';

  @Column()
  warehouseId: string;

  @Column({ nullable: true })
  targetWarehouseId: string;

  @Column()
  productId: string;

  @Column()
  productName: string;

  @Column({ type: 'int', default: 0 })
  bookQty: number;

  @Column({ type: 'int', default: 0 })
  actualOrTransferQty: number;

  @Column({ type: 'int', default: 0 })
  variance: number;

  @Column({ default: '' })
  picName: string;

  @Column({ default: '' })
  note: string;

  @CreateDateColumn()
  createdAt: Date;
}

