import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { Team } from './team.entity';

export enum RoomStatus {
  WAITING = 'WAITING',
  RUNNING = 'RUNNING',
  PAUSED = 'PAUSED',
  FINISHED = 'FINISHED',
  CANCELLED = 'CANCELLED',
}

@Entity('rooms')
export class Room {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 10 })
  roomCode: string;

  @Column()
  roomName: string;

  @Column({ nullable: true })
  teacherId: string;

  @Column({ type: 'enum', enum: RoomStatus, default: RoomStatus.WAITING })
  status: RoomStatus;

  @Column({ type: 'int', default: 60 })
  durationMinutes: number;

  @Column({ type: 'int', default: 3600 })
  remainingSeconds: number;

  @Column({ type: 'int', default: 0 })
  elapsedSeconds: number;

  @Column({ type: 'boolean', default: false })
  showLiveLeaderboard: boolean;

  @Column({ type: 'json', nullable: true })
  configSnapshot: any;

  @OneToMany(() => Team, (team) => team.room)
  teams: Team[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

