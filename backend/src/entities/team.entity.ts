import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany } from 'typeorm';
import { Room } from './room.entity';
import { TeamMember } from './team-member.entity';

@Entity('teams')
export class Team {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  roomId: string;

  @ManyToOne(() => Room, (room) => room.teams, { onDelete: 'CASCADE' })
  room: Room;

  @Column()
  name: string;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 20000000.00 })
  budget: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0.00 })
  revenue: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0.00 })
  totalCost: number;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0.00 })
  profit: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.00 })
  score: number;

  @Column({ type: 'boolean', default: false })
  isSubmitted: boolean;

  @Column({ type: 'timestamp', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'int', nullable: true })
  submittedElapsedSeconds: number | null;

  @Column({ type: 'int', nullable: true })
  submittedSimMinute: number | null;

  @Column({ length: 120, nullable: true })
  submittedBy: string | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  finalJudgeScore: number | null;

  @OneToMany(() => TeamMember, (member) => member.team)
  members: TeamMember[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

