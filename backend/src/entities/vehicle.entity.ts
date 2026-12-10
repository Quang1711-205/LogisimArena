import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

export enum VehicleType {
  MOTORBIKE = 'MOTORBIKE',
  VAN = 'VAN',
  OUTSOURCE = 'OUTSOURCE',
}

export enum VehicleStatus {
  AVAILABLE = 'AVAILABLE',
  LOADING = 'LOADING',
  IN_TRANSIT = 'IN_TRANSIT',
  BROKEN = 'BROKEN',
  MAINTENANCE = 'MAINTENANCE',
}

@Entity('vehicles')
export class Vehicle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teamId: string;

  @Column({ length: 20 })
  code: string;

  @Column({ type: 'varchar', length: 40, default: 'VAN' })
  type: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 1000 })
  maxWeightKg: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 3000 })
  maxVolumeL: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 15000 })
  costPerKm: number;

  @Column({ type: 'enum', enum: VehicleStatus, default: VehicleStatus.AVAILABLE })
  status: VehicleStatus;
}

