import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export enum TripStatus {
  PLANNING = 'PLANNING',
  DISPATCHED = 'DISPATCHED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

@Entity('trips')
export class Trip {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teamId: string;

  @Column()
  vehicleId: string;

  @Column({ length: 20 })
  vehicleCode: string;

  @Column({ type: 'json' })
  orderIds: string[];

  @Column({ type: 'decimal', precision: 8, scale: 2, default: 0 })
  totalWeightKg: number;

  @Column({ type: 'decimal', precision: 8, scale: 2, default: 15.0 })
  distanceKm: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  tripCost: number;

  @Column({ type: 'enum', enum: TripStatus, default: TripStatus.PLANNING })
  status: TripStatus;

  @Column({ type: 'int', default: 0 })
  dispatchSimulationMinute: number;

  @CreateDateColumn()
  createdAt: Date;
}

