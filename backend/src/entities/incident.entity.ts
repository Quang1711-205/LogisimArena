import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export enum IncidentStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  RESPONDED = 'RESPONDED',
  EXPIRED = 'EXPIRED',
  RESOLVED = 'RESOLVED',
}

@Entity('incidents')
export class Incident {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teamId: string;

  @Column({ length: 50 })
  code: string;

  @Column()
  title: string;

  @Column({ length: 50, nullable: true })
  category?: string;

  @Column({ type: 'int', default: 0 })
  delayMinutes: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  penaltyAmount: number;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'int' })
  triggerSimulationMinute: number;

  @Column({ type: 'int', default: 180 })
  timeoutSeconds: number;

  @Column({ type: 'enum', enum: IncidentStatus, default: IncidentStatus.PENDING })
  status: IncidentStatus;

  @Column({ type: 'json' })
  options: {
    code: string;
    label: string;
    costImpact: number;
    delayMinutes?: number;
    actionEffect?: string;
    extraOrdersCount?: number;
    description: string;
  }[];

  @Column({ length: 50, nullable: true })
  chosenOptionCode: string;

  @Column({ type: 'json', nullable: true })
  metadata?: Record<string, any>;

  @Column({ nullable: true })
  approvedByUserId: string;

  @CreateDateColumn()
  createdAt: Date;
}

