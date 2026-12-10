import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { Team } from './team.entity';

export enum SimulationRole {
  CEO = 'CEO',
  WAREHOUSE_MANAGER = 'WAREHOUSE_MANAGER',
  INVENTORY_MANAGER = 'INVENTORY_MANAGER',
  TRANSPORT_DISPATCHER = 'TRANSPORT_DISPATCHER',
  FINANCE_CUSTOMER = 'FINANCE_CUSTOMER',
}

@Entity('team_members')
export class TeamMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teamId: string;

  @ManyToOne(() => Team, (team) => team.members, { onDelete: 'CASCADE' })
  team: Team;

  @Column()
  userId: string;

  @Column()
  userName: string;

  @Column({ type: 'enum', enum: SimulationRole })
  role: SimulationRole;

  @Column({ type: 'boolean', default: false })
  isReady: boolean;

  @CreateDateColumn()
  joinedAt: Date;
}

