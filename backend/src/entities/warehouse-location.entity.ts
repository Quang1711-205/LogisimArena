import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

export enum ZoneType {
  STORAGE = 'STORAGE',
  RECEIVING = 'RECEIVING',
  PACKING = 'PACKING',
  DISPATCH = 'DISPATCH',
  RETURN = 'RETURN',
}

@Entity('warehouse_locations')
export class WarehouseLocation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teamId: string;

  @Column({ length: 20 })
  code: string;

  @Column({ type: 'int' })
  row: number;

  @Column({ type: 'int' })
  col: number;

  @Column({ type: 'enum', enum: ZoneType, default: ZoneType.STORAGE })
  zoneType: ZoneType;

  @Column({ type: 'int', default: 1 })
  tier: number;

  @Column({ type: 'int', default: 1 })
  zoneIndex: number;

  @Column({ type: 'int', default: 100 })
  capacity: number;

  @Column({ type: 'int', default: 0 })
  currentLoad: number;

  @Column({ length: 50, nullable: true })
  assignedSkuCode: string;
}

