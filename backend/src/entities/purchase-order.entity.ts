import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export enum PurchaseOrderStatus {
  PENDING = 'PENDING',     // Chờ Role 3 duyệt chi
  APPROVED = 'APPROVED',   // Đã duyệt
  TRANSIT = 'TRANSIT',     // Hàng đang trên đường vận chuyển về kho
  DELIVERED = 'DELIVERED', // Đã nhập kho
  REJECTED = 'REJECTED',   // Bị Role 3 từ chối
}

@Entity('purchase_orders')
export class PurchaseOrder {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teamId: string;

  @Column()
  roomId: string;

  @Column({ type: 'int' })
  orderNumber: number;

  @Column({ length: 50 })
  skuCode: string;

  @Column({ length: 150 })
  skuName: string;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ length: 100 })
  supplierName: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  unitPrice: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 60000.00 })
  lotFee: number;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  totalCost: number;

  @Column({ type: 'int', default: 12 })
  leadTimeSeconds: number;

  @Column({ type: 'int', default: 12 })
  remainingSeconds: number;

  @Column({ type: 'enum', enum: PurchaseOrderStatus, default: PurchaseOrderStatus.PENDING })
  status: PurchaseOrderStatus;

  @Column({ type: 'json', nullable: true })
  targetRackCodes: string[];

  @Column({ length: 100, nullable: true })
  requestedBy: string;

  @Column({ length: 100, nullable: true })
  approvedBy: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

