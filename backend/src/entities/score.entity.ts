import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn } from 'typeorm';

@Entity('scores')
export class Score {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  teamId: string;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 100.0 })
  orderAccuracy: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 100.0 })
  onTimeDelivery: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 100.0 })
  costEfficiency: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  completionRate: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 100.0 })
  inventoryAccuracy: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 100.0 })
  greenScore: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 80.0 })
  totalScore: number;

  @UpdateDateColumn()
  updatedAt: Date;
}

