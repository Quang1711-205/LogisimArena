import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany, VersionColumn } from 'typeorm';
import { OrderItem } from './order-item.entity';

export enum OrderStatus {
  NEW = 'NEW',
  ALLOCATED = 'ALLOCATED',
  PICKING = 'PICKING',
  PICKED = 'PICKED',
  PACKING = 'PACKING',
  READY_TO_SHIP = 'READY_TO_SHIP',
  IN_DELIVERY = 'IN_DELIVERY',
  DELIVERED = 'DELIVERED',
  FAILED_DELIVERY = 'FAILED_DELIVERY',
  CANCELLED = 'CANCELLED',
}

export enum OrderPriority {
  NORMAL = 'NORMAL',
  URGENT = 'URGENT',
  VIP = 'VIP',
}

export enum BoxSize {
  SMALL = 'SMALL',
  MEDIUM = 'MEDIUM',
  LARGE = 'LARGE',
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teamId: string;

  @Column({ length: 50 })
  code: string;

  @Column({ type: 'enum', enum: OrderPriority, default: OrderPriority.NORMAL })
  priority: OrderPriority;

  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.NEW })
  status: OrderStatus;

  @Column({ type: 'int', default: 0 })
  releaseSimulationMinute: number;

  @Column({ type: 'int' })
  deadlineSimulationMinute: number;

  @Column({ type: 'int', nullable: true })
  deliveredSimulationMinute: number | null;

  @Column({ type: 'timestamp', nullable: true })
  deliveredAt: Date | null;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0.00 })
  totalValue: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0.00 })
  penaltyValue: number;

  @Column({ length: 120, default: 'Zone A' })
  deliveryZone: string;

  @Column({ length: 150, default: 'Đơn hàng nội bộ' })
  customerName: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0.00 })
  cogs: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0.00 })
  freightCost: number;

  @Column({ type: 'json', nullable: true })
  allocatedSlots: string[];

  @Column({ type: 'int', default: 0 })
  pickedCount: number;

  @Column({ type: 'int', default: 0 })
  stagedCount: number;

  @Column({ type: 'int', default: 0 })
  shippedCount: number;

  @Column({ type: 'decimal', precision: 4, scale: 2, default: 1.00 })
  priceMultiplier: number;

  @Column({ type: 'enum', enum: BoxSize, nullable: true })
  chosenBoxSize: BoxSize;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: OrderItem[];

  @VersionColumn()
  version: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

