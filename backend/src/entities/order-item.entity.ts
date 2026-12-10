import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { Order } from './order.entity';

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  orderId: string;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  order: Order;

  @Column()
  skuCode: string;

  @Column()
  skuName: string;

  @Column({ type: 'int' })
  requiredQty: number;

  @Column({ type: 'int', default: 0 })
  pickedQty: number;

  @Column({ type: 'int', default: 0 })
  packedQty: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  unitPrice: number;
}

