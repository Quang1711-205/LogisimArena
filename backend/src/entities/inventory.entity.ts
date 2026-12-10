import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn, VersionColumn } from 'typeorm';

export enum SkuCategory {
  A = 'A', // Fast moving
  B = 'B', // Medium
  C = 'C', // Slow moving
}

@Entity('inventory')
export class InventoryItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teamId: string;

  @Column({ length: 50 })
  skuCode: string;

  @Column()
  skuName: string;

  @Column({ type: 'varchar', length: 50, default: 'CATEGORY_B' })
  category: string;

  @Column({ nullable: true })
  locationId: string;

  @Column({ type: 'int', default: 1 })
  tier: number;

  @Column({ type: 'datetime', nullable: true })
  expirationDate: Date;

  @Column({ type: 'boolean', default: false })
  isDiscounted: boolean;

  @Column({ type: 'int', default: 0 })
  systemQty: number;

  @Column({ type: 'int', default: 0 })
  actualQty: number;

  @Column({ type: 'int', default: 0 })
  reservedQty: number;

  @Column({ type: 'int', default: 0 })
  damagedQty: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, default: 0.5 })
  unitWeightKg: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, default: 1.0 })
  unitVolumeL: number;

  @Column({ type: 'int', default: 30 })
  shelfLifeDays: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 70000.00 })
  costPrice: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 100000.00 })
  unitPrice: number;

  @VersionColumn()
  version: number;

  @Column({ type: 'varchar', length: 30, default: 'PENDING_QC' })
  inboundQcStatus: string;

  @Column({ type: 'int', default: 0 })
  inboundDefectQty: number;

  @Column({ type: 'int', default: 0 })
  hiddenDefectQty: number;

  @Column({ type: 'json', nullable: true })
  hiddenDefectDetails: Array<{
    type: 'EMPTY_BOX' | 'WRONG_BARCODE' | 'DAMAGED_INNER';
    wrongSkuCode?: string;
    reason: string;
  }> | null;

  @Column({ type: 'boolean', default: false })
  leakedThroughQuickApprove: boolean;

  @UpdateDateColumn()
  updatedAt: Date;
}

