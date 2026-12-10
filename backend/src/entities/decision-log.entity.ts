import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('decisions')
export class DecisionLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  roomId: string;

  @Column()
  teamId: string;

  @Column({ nullable: true })
  userId: string;

  @Column({ length: 100 })
  userName: string;

  @Column({ length: 100 })
  decisionType: string;

  @Column({ type: 'int', default: 0 })
  simulationMinute: number;

  @Column({ type: 'json', nullable: true })
  beforeData: any;

  @Column({ type: 'json' })
  commandData: any;

  @Column({ type: 'json', nullable: true })
  afterData: any;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  costImpact: number;

  @Column({ type: 'int', default: 0 })
  timeImpactSeconds: number;

  @Column({ type: 'json', nullable: true })
  scoreImpact: any;

  @Column({ type: 'text', nullable: true })
  note: string;

  @CreateDateColumn()
  createdAt: Date;
}

