import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

import { User } from './entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { UserActivityLog } from './entities/user-activity-log.entity';
import { Room } from './entities/room.entity';
import { Team } from './entities/team.entity';
import { TeamMember } from './entities/team-member.entity';
import { WarehouseLocation } from './entities/warehouse-location.entity';
import { InventoryItem } from './entities/inventory.entity';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { Vehicle } from './entities/vehicle.entity';
import { Trip } from './entities/trip.entity';
import { Incident } from './entities/incident.entity';
import { DecisionLog } from './entities/decision-log.entity';
import { Score } from './entities/score.entity';
import { PurchaseOrder } from './entities/purchase-order.entity';
import {
  WmsWarehouse,
  WmsUnitEntity,
  WmsCategoryEntity,
  WmsProductEntity,
  WmsRackEntity,
  WmsBinLocationEntity,
  WmsPartnerEntity,
  WmsStaffEntity,
  WmsVoucherEntity,
  WmsTransferAuditEntity,
} from './entities/wms.entities';

import { SimulationGateway } from './modules/realtime/simulation.gateway';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from './modules/auth/guards/roles.guard';
import { ActivityAuditInterceptor } from './modules/audit/activity-audit.interceptor';
import { AuditController } from './modules/audit/audit.controller';

import { SimulationService } from './modules/simulation/simulation.service';
import { ScoringService } from './modules/simulation/scoring.service';
import { DecisionLoggerService } from './modules/simulation/decision-logger.service';
import { RoomsService } from './modules/rooms/rooms.service';
import { WarehouseService } from './modules/warehouse/warehouse.service';
import { OrdersService } from './modules/orders/orders.service';
import { TransportService } from './modules/transport/transport.service';
import { IncidentsService } from './modules/incidents/incidents.service';
import { WmsService } from './modules/wms/wms.service';

import { RoomsController } from './modules/rooms/rooms.controller';
import { WarehouseController } from './modules/warehouse/warehouse.controller';
import { OrdersController } from './modules/orders/orders.controller';
import { TransportController } from './modules/transport/transport.controller';
import { IncidentsController } from './modules/incidents/incidents.controller';
import { TeamReplayController } from './modules/teams/team-replay.controller';
import { AdminController } from './modules/admin/admin.controller';
import { WmsController } from './modules/wms/wms.controller';

const entities = [
  User,
  RefreshToken,
  UserActivityLog,
  Room,
  Team,
  TeamMember,
  WarehouseLocation,
  InventoryItem,
  Order,
  OrderItem,
  Vehicle,
  Trip,
  Incident,
  DecisionLog,
  Score,
  PurchaseOrder,
  WmsWarehouse,
  WmsUnitEntity,
  WmsCategoryEntity,
  WmsProductEntity,
  WmsRackEntity,
  WmsBinLocationEntity,
  WmsPartnerEntity,
  WmsStaffEntity,
  WmsVoucherEntity,
  WmsTransferAuditEntity,
];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306', 10) || 3306,
      username: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'logisim_arena',
      entities,
      synchronize: process.env.DB_SYNC !== 'false',
      charset: 'utf8mb4_unicode_ci',
      ssl:
        process.env.DB_SSL === 'true'
          ? {
              minVersion: 'TLSv1.2',
              rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
            }
          : undefined,
      extra: {
        connectionLimit: parseInt(process.env.DB_POOL_LIMIT || '10', 10) || 10,
        connectTimeout: 20000,
        enableKeepAlive: true,
      },
    }),
    TypeOrmModule.forFeature(entities),
    AuthModule,
  ],
  controllers: [
    RoomsController,
    WarehouseController,
    OrdersController,
    TransportController,
    IncidentsController,
    TeamReplayController,
    AdminController,
    WmsController,
    AuditController,
  ],
  providers: [
    SimulationGateway,
    SimulationService,
    ScoringService,
    DecisionLoggerService,
    RoomsService,
    WarehouseService,
    OrdersService,
    TransportService,
    IncidentsService,
    WmsService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ActivityAuditInterceptor,
    },
  ],
})
export class AppModule {}
