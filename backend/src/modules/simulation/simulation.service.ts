import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Room, RoomStatus } from '../../entities/room.entity';
import { Team } from '../../entities/team.entity';
import { WarehouseLocation, ZoneType } from '../../entities/warehouse-location.entity';
import { InventoryItem } from '../../entities/inventory.entity';
import { Order, OrderPriority, OrderStatus } from '../../entities/order.entity';
import { OrderItem } from '../../entities/order-item.entity';
import { Vehicle } from '../../entities/vehicle.entity';
import { Trip, TripStatus } from '../../entities/trip.entity';
import { Incident, IncidentStatus } from '../../entities/incident.entity';
import { SCENARIO_1111 } from './scenario-1111.seed';
import { SimulationGateway } from '../realtime/simulation.gateway';
import { ScoringService } from './scoring.service';
import { DecisionLoggerService } from './decision-logger.service';

@Injectable()
export class SimulationService implements OnModuleInit {
  private logger = new Logger('SimulationService');
  private roomTimers = new Map<string, NodeJS.Timeout>();
  private tickingRooms = new Set<string>();
  private startingRooms = new Set<string>();
  private syncingRoomPromises = new Map<string, Promise<void>>();

  constructor(
    @InjectRepository(Room) private roomRepo: Repository<Room>,
    @InjectRepository(Team) private teamRepo: Repository<Team>,
    @InjectRepository(WarehouseLocation) private locRepo: Repository<WarehouseLocation>,
    @InjectRepository(InventoryItem) private invRepo: Repository<InventoryItem>,
    @InjectRepository(Order) private orderRepo: Repository<Order>,
    @InjectRepository(OrderItem) private orderItemRepo: Repository<OrderItem>,
    @InjectRepository(Vehicle) private vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Trip) private tripRepo: Repository<Trip>,
    @InjectRepository(Incident) private incidentRepo: Repository<Incident>,
    private gateway: SimulationGateway,
    private scoringService: ScoringService,
    private decisionLogger: DecisionLoggerService,
  ) {}

  async onModuleInit() {
    try {
      const runningRooms = await this.roomRepo.find({
        where: { status: RoomStatus.RUNNING },
      });
      for (const room of runningRooms) {
        this.logger.log(`Resuming simulation timer for RUNNING room ${room.id} (${room.roomCode})`);
        this.startRoomTimer(room.id);
      }
    } catch (err) {
      this.logger.error('Failed to resume running room timers on startup', err);
    }
  }

  async cleanupTeamData(teamId: string) {
    const oldOrders = await this.orderRepo.find({ where: { teamId } });
    if (oldOrders.length > 0) {
      for (const o of oldOrders) {
        await this.orderItemRepo.delete({ orderId: o.id });
      }
      await this.orderRepo.delete({ teamId });
    }
    await this.invRepo.delete({ teamId });
    await this.locRepo.delete({ teamId });
    await this.vehicleRepo.delete({ teamId });
    await this.incidentRepo.delete({ teamId });
  }

  sanitizePredefinedOrdersAgainstSkus(
    predefinedOrders: any[],
    skusConfig: any[],
  ): { sanitized: any[]; changed: boolean } {
    if (!Array.isArray(predefinedOrders) || predefinedOrders.length === 0 || !Array.isArray(skusConfig) || skusConfig.length === 0) {
      return { sanitized: predefinedOrders || [], changed: false };
    }

    const skuMap = new Map<string, any>();
    skusConfig.forEach((s) => skuMap.set(String(s.skuCode), s));
    let changed = false;

    const sanitized = predefinedOrders.map((pOrder) => {
      const rawItems =
        Array.isArray(pOrder.items) && pOrder.items.length > 0
          ? pOrder.items
          : [
              {
                skuCode: skusConfig[0].skuCode,
                skuName: skusConfig[0].skuName,
                quantity: 1,
                unitPrice: skusConfig[0].sellingPrice ?? skusConfig[0].unitPrice,
                costPrice: skusConfig[0].costPrice,
              },
            ];

      const usedValidCodes = new Set<string>(
        rawItems
          .filter((it: any) => skuMap.has(String(it?.skuCode || '')))
          .map((it: any) => String(it.skuCode)),
      );

      const mappedItems: any[] = [];
      for (const it of rawItems) {
        let targetSku = skuMap.get(String(it?.skuCode || ''));
        if (!targetSku) {
          targetSku =
            skusConfig.find((s) => !usedValidCodes.has(String(s.skuCode))) ||
            skusConfig[0];
          usedValidCodes.add(String(targetSku.skuCode));
          changed = true;
        }

        const expectedCode = String(targetSku.skuCode);
        const expectedName = String(targetSku.skuName || expectedCode);
        const expectedPrice = Number(targetSku.sellingPrice ?? targetSku.unitPrice ?? it?.unitPrice ?? 100000);
        const expectedCost = Number(targetSku.costPrice ?? it?.costPrice ?? Math.round(expectedPrice * 0.7));
        const qty = Math.max(1, Number(it?.quantity) || 1);

        if (
          String(it?.skuCode) !== expectedCode ||
          String(it?.skuName) !== expectedName ||
          Number(it?.unitPrice) !== expectedPrice ||
          Number(it?.quantity) !== qty
        ) {
          changed = true;
        }

        const existingSameSku = mappedItems.find((m) => m.skuCode === expectedCode);
        if (existingSameSku) {
          existingSameSku.quantity += qty;
          changed = true;
        } else {
          mappedItems.push({
            skuCode: expectedCode,
            skuName: expectedName,
            quantity: qty,
            unitPrice: expectedPrice,
            costPrice: expectedCost,
          });
        }
      }

      const expectedRevenue = mappedItems.reduce(
        (sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 1),
        0,
      );
      if (Number(pOrder.totalRevenue) !== expectedRevenue) {
        changed = true;
      }

      return {
        ...pOrder,
        items: mappedItems,
        totalRevenue: expectedRevenue,
      };
    });

    return { sanitized, changed };
  }

  async syncRoomOrdersWithConfig(roomId: string): Promise<void> {
    const existingPromise = this.syncingRoomPromises.get(roomId);
    if (existingPromise) {
      return existingPromise;
    }

    const work = (async () => {
      const room = await this.roomRepo.findOne({ where: { id: roomId }, relations: ['teams'] });
      if (!room || !room.configSnapshot) return;

      const scenario = room.configSnapshot;
      const skusConfig =
        Array.isArray(scenario.skus) && scenario.skus.length > 0
          ? scenario.skus
          : SCENARIO_1111.skus;
      const ordersConfig = scenario.ordersConfig;
      const rawPredefined = ordersConfig?.predefinedOrders || scenario.predefinedOrders;
      if (!Array.isArray(rawPredefined) || rawPredefined.length === 0) return;

      const { sanitized: predefinedOrdersList, changed: snapshotChanged } =
        this.sanitizePredefinedOrdersAgainstSkus(rawPredefined, skusConfig);

      if (snapshotChanged) {
        const updatedSnapshot = {
          ...scenario,
          ordersConfig: {
            ...(ordersConfig || {}),
            predefinedOrders: predefinedOrdersList,
          },
        };
        room.configSnapshot = updatedSnapshot;
        await this.roomRepo.update(room.id, { configSnapshot: updatedSnapshot });
      }

      for (const team of room.teams || []) {
        await this.reconcileTeamOrdersWithPredefined(
          team.id,
          predefinedOrdersList,
          ordersConfig?.latePenaltyRate || 200000,
        );
      }
    })().finally(() => {
      this.syncingRoomPromises.delete(roomId);
    });

    this.syncingRoomPromises.set(roomId, work);
    return work;
  }

  async syncTeamOrdersIfNeeded(teamId: string): Promise<void> {
    const team = await this.teamRepo.findOne({ where: { id: teamId }, relations: ['room'] });
    if (!team?.room?.id) return;
    await this.syncRoomOrdersWithConfig(team.room.id);
  }

  async getTeamCurrentSimMinute(teamId: string): Promise<number> {
    const team = await this.teamRepo.findOne({ where: { id: teamId }, relations: ['room'] });
    const room = team?.room;
    if (!room) return 0;
    if (room.status === RoomStatus.WAITING) return 0;
    if (room.status === RoomStatus.FINISHED || room.status === RoomStatus.CANCELLED) {
      return Math.max(Number(room.durationMinutes || 60), Math.floor(Number(room.elapsedSeconds || 0) / 60));
    }
    return Math.max(0, Math.floor(Number(room.elapsedSeconds || 0) / 60));
  }

  private async reconcileTeamOrdersWithPredefined(
    teamId: string,
    predefinedOrdersList: any[],
    defaultLatePenalty: number,
  ): Promise<void> {
    const existingOrders = await this.orderRepo.find({
      where: { teamId },
      relations: ['items'],
    });
    const existingByCode = new Map<string, Order>();
    existingOrders.forEach((o) => existingByCode.set(o.code, o));

    const configuredCodes = new Set<string>();
    let anyUpdated = false;

    for (const pOrder of predefinedOrdersList) {
      const orderCode = String(pOrder.code || '').trim();
      if (!orderCode) continue;
      configuredCodes.add(orderCode);

      let priority = OrderPriority.NORMAL;
      if (pOrder.priority === 'URGENT') priority = OrderPriority.URGENT;
      else if (pOrder.priority === 'VIP' || pOrder.priority === 'HIGH') priority = OrderPriority.VIP;

      const releaseMinute = Math.max(0, Number(pOrder.releaseMinute) || 0);
      const deadlineMinute = releaseMinute + (Number(pOrder.slaMinutes) || 30);
      const penalty = Number(pOrder.latePenalty ?? defaultLatePenalty);
      const totalValue = Number(pOrder.totalRevenue || 1500000);
      const deliveryZone = pOrder.deliveryZone || 'Khu vực A (Nội thành)';
      const customerName = pOrder.customerName || 'Khách hàng chỉ định';
      const targetItems: any[] = Array.isArray(pOrder.items) ? pOrder.items : [];

      const existing = existingByCode.get(orderCode);
      if (!existing) {
        const savedOrder = await this.orderRepo.save(
          this.orderRepo.create({
            teamId,
            code: orderCode,
            priority,
            status: OrderStatus.NEW,
            releaseSimulationMinute: releaseMinute,
            deadlineSimulationMinute: deadlineMinute,
            totalValue,
            penaltyValue: penalty,
            deliveryZone,
            customerName,
          }),
        );
        for (const item of targetItems) {
          await this.orderItemRepo.save(
            this.orderItemRepo.create({
              orderId: savedOrder.id,
              skuCode: item.skuCode,
              skuName: item.skuName || item.skuCode,
              requiredQty: Math.max(1, Number(item.quantity) || 1),
              pickedQty: 0,
              unitPrice: Number(item.unitPrice || 100000),
            }),
          );
        }
        anyUpdated = true;
        continue;
      }

      const metaDiff =
        existing.priority !== priority ||
        Number(existing.releaseSimulationMinute || 0) !== releaseMinute ||
        Number(existing.deadlineSimulationMinute) !== deadlineMinute ||
        Number(existing.totalValue) !== totalValue ||
        Number(existing.penaltyValue) !== penalty ||
        existing.deliveryZone !== deliveryZone ||
        existing.customerName !== customerName;

      const curItems = existing.items || [];
      const itemsDiff =
        curItems.length !== targetItems.length ||
        targetItems.some((tItem, idx) => {
          const cItem = curItems[idx];
          return (
            !cItem ||
            cItem.skuCode !== tItem.skuCode ||
            cItem.skuName !== (tItem.skuName || tItem.skuCode) ||
            Number(cItem.requiredQty) !== Math.max(1, Number(tItem.quantity) || 1) ||
            Number(cItem.unitPrice) !== Number(tItem.unitPrice || 100000)
          );
        });

      if (metaDiff) {
        existing.priority = priority;
        existing.releaseSimulationMinute = releaseMinute;
        existing.deadlineSimulationMinute = deadlineMinute;
        existing.totalValue = totalValue;
        existing.penaltyValue = penalty;
        existing.deliveryZone = deliveryZone;
        existing.customerName = customerName;
        await this.orderRepo.save(existing);
        anyUpdated = true;
      }

      if (itemsDiff) {
        const pickedBySku = new Map<string, number>();
        curItems.forEach((ci) => {
          pickedBySku.set(ci.skuCode, (pickedBySku.get(ci.skuCode) || 0) + Number(ci.pickedQty || 0));
        });

        await this.orderItemRepo.delete({ orderId: existing.id });
        for (const item of targetItems) {
          const reqQty = Math.max(1, Number(item.quantity) || 1);
          const preservedPicked = Math.min(reqQty, pickedBySku.get(item.skuCode) || 0);
          await this.orderItemRepo.save(
            this.orderItemRepo.create({
              orderId: existing.id,
              skuCode: item.skuCode,
              skuName: item.skuName || item.skuCode,
              requiredQty: reqQty,
              pickedQty: preservedPicked,
              unitPrice: Number(item.unitPrice || 100000),
            }),
          );
        }
        anyUpdated = true;
      }
    }

    for (const oldOrder of existingOrders) {
      if (!configuredCodes.has(oldOrder.code) && oldOrder.status === OrderStatus.NEW) {
        await this.orderItemRepo.delete({ orderId: oldOrder.id });
        await this.orderRepo.delete(oldOrder.id);
        anyUpdated = true;
      }
    }

    if (anyUpdated) {
      this.gateway.broadcastTeamUpdate(teamId, 'order_updated', { synced: true });
    }
  }

  async initializeRoomData(roomId: string) {
    const room = await this.roomRepo.findOne({ where: { id: roomId }, relations: ['teams'] });
    if (!room) return;

    const scenario = room.configSnapshot || SCENARIO_1111;
    const warehouseConfig = scenario.warehouse || SCENARIO_1111.warehouse;
    const skusConfig = (scenario.skus && scenario.skus.length > 0) ? scenario.skus : SCENARIO_1111.skus;
    const vehiclesConfig = (scenario.vehicles && scenario.vehicles.length > 0) ? scenario.vehicles : SCENARIO_1111.vehicles;
    const enableIncidents = Boolean(scenario.enableIncidents);
    const incidentsConfig = enableIncidents
      ? (scenario.incidents && scenario.incidents.length > 0 ? scenario.incidents : SCENARIO_1111.incidents)
      : [];
    const initialBudget = scenario.initialBudget || 20000000;

    for (const team of room.teams) {
      if (Number(team.budget) !== initialBudget) {
        team.budget = initialBudget;
        await this.teamRepo.save(team);
      }

      await this.cleanupTeamData(team.id);

      const rows = Number(warehouseConfig.rows || 4);
      const cols = Number(warehouseConfig.columns || warehouseConfig.cols || 5);
      const capacity = warehouseConfig.locationCapacity || 100;
      const locations: WarehouseLocation[] = [];
      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= cols; c++) {
          let zoneType = ZoneType.STORAGE;
          if (r === 1 && c === 1) zoneType = ZoneType.RECEIVING;
          else if (r === rows && c === cols) zoneType = ZoneType.DISPATCH;
          else if (r === rows && c === cols - 1) zoneType = ZoneType.PACKING;
          else if (r === rows && c === 1) zoneType = ZoneType.RETURN;

          const loc = this.locRepo.create({
            teamId: team.id,
            code: `R0${r}-C0${c}`,
            row: r,
            col: c,
            zoneType,
            capacity: capacity,
            currentLoad: 0,
          });
          locations.push(loc);
        }
      }
      await this.locRepo.save(locations);

      const invItems: InventoryItem[] = [];
      const now = new Date();

      const totalInitialCartons = skusConfig.reduce(
        (sum: number, s: any) => sum + Math.max(0, Math.floor(Number(s.initialQty || 0))),
        0,
      );
      const rawDefectTarget =
        scenario.inboundDefectMode === 'PERCENT'
          ? Math.round((totalInitialCartons * Number(scenario.inboundDefectPercent || 0)) / 100)
          : Math.floor(Number(scenario.inboundDefectCount || 0));
      const defectTarget = Math.min(totalInitialCartons, Math.max(0, rawDefectTarget));

      const cartonPool: number[] = [];
      for (let i = 0; i < skusConfig.length; i++) {
        const qty = Math.max(0, Math.floor(Number(skusConfig[i].initialQty || 0)));
        for (let q = 0; q < qty; q++) {
          cartonPool.push(i);
        }
      }
      for (let k = cartonPool.length - 1; k > 0; k--) {
        const j = Math.floor(Math.random() * (k + 1));
        const tmp = cartonPool[k];
        cartonPool[k] = cartonPool[j];
        cartonPool[j] = tmp;
      }

      const defectDetailsBySkuIdx = new Map<
        number,
        Array<{ type: 'EMPTY_BOX' | 'WRONG_BARCODE' | 'DAMAGED_INNER'; wrongSkuCode?: string; reason: string }>
      >();
      const defectTypes: Array<'EMPTY_BOX' | 'WRONG_BARCODE' | 'DAMAGED_INNER'> = [
        'EMPTY_BOX',
        'WRONG_BARCODE',
        'DAMAGED_INNER',
      ];
      for (let d = 0; d < defectTarget; d++) {
        const skuIdx = cartonPool[d];
        const skuObj = skusConfig[skuIdx];
        const chosenType = defectTypes[Math.floor(Math.random() * defectTypes.length)];
        const list = defectDetailsBySkuIdx.get(skuIdx) || [];
        if (chosenType === 'EMPTY_BOX') {
          list.push({
            type: 'EMPTY_BOX',
            reason: 'Thùng rỗng hoàn toàn — không có sản phẩm bên trong khi mở nắp',
          });
        } else if (chosenType === 'WRONG_BARCODE') {
          const otherSku = skusConfig.find((s: any, idx: number) => idx !== skuIdx);
          const wrongCode = otherSku ? String(otherSku.skuCode) : `ERR-${String(skuObj.skuCode)}-X`;
          list.push({
            type: 'WRONG_BARCODE',
            wrongSkuCode: wrongCode,
            reason: `Mã vạch / RFID quét ra sai mã (${wrongCode} thay vì ${skuObj.skuCode})`,
          });
        } else {
          list.push({
            type: 'DAMAGED_INNER',
            reason: 'Sản phẩm bên trong bị vỡ / hư hỏng quy cách đóng gói',
          });
        }
        defectDetailsBySkuIdx.set(skuIdx, list);
      }

      for (let i = 0; i < skusConfig.length; i++) {
        const sku = skusConfig[i];
        const daysToExpiry = sku.expirationDays || sku.shelfLifeDays || (i % 3 === 0 ? 15 : i % 3 === 1 ? 45 : 180);
        const expDate = new Date(now.getTime() + daysToExpiry * 24 * 60 * 60 * 1000);
        const itemTier = sku.tier || ((i % 3) + 1);
        const hiddenList = defectDetailsBySkuIdx.get(i) || [];

        const item = this.invRepo.create({
          teamId: team.id,
          skuCode: sku.skuCode,
          skuName: sku.skuName || sku.skuCode,
          category: sku.category || 'CATEGORY_B',
          tier: itemTier,
          expirationDate: expDate,
          isDiscounted: false,
          systemQty: Number(sku.initialQty || 0),
          actualQty: Number(sku.initialQty || 0),
          reservedQty: 0,
          damagedQty: 0,
          unitWeightKg: Number(sku.unitWeightKg || 0.5),
          unitVolumeL: Number(sku.unitVolumeL || 1.0),
          shelfLifeDays: daysToExpiry,
          costPrice: Number(sku.costPrice || Math.round((sku.unitPrice || 100000) * 0.75)),
          unitPrice: Number(sku.unitPrice || 100000),
          inboundQcStatus: 'PENDING_QC',
          inboundDefectQty: 0,
          hiddenDefectQty: hiddenList.length,
          hiddenDefectDetails: hiddenList.length > 0 ? hiddenList : null,
          leakedThroughQuickApprove: false,
        });
        invItems.push(item);
      }
      await this.invRepo.save(invItems);

      const vehicles: Vehicle[] = vehiclesConfig.map((v: any, idx: number) =>
        this.vehicleRepo.create({
          teamId: team.id,
          code: v.code || `VH-${String(idx + 1).padStart(2, '0')}`,
          type: v.type || 'VAN',
          maxWeightKg: Number(v.maxWeightKg || 1000),
          maxVolumeL: Number(v.maxVolumeL || 3000),
          costPerKm: Number(v.costPerKm || 15000),
        }),
      );
      await this.vehicleRepo.save(vehicles);

      const ordersConfig = scenario.ordersConfig;
      const rawPredefinedOrders = ordersConfig?.predefinedOrders || scenario.predefinedOrders;
      const { sanitized: predefinedOrdersList, changed: ordersSanitized } =
        this.sanitizePredefinedOrdersAgainstSkus(rawPredefinedOrders, skusConfig);

      if (ordersSanitized && room.configSnapshot) {
        room.configSnapshot = {
          ...room.configSnapshot,
          ordersConfig: {
            ...(room.configSnapshot.ordersConfig || {}),
            predefinedOrders: predefinedOrdersList,
          },
        };
        await this.roomRepo.update(room.id, { configSnapshot: room.configSnapshot });
      }

      if (predefinedOrdersList && Array.isArray(predefinedOrdersList) && predefinedOrdersList.length > 0) {
        const allOrderItems: OrderItem[] = [];
        for (const pOrder of predefinedOrdersList) {
          let priority = OrderPriority.NORMAL;
          if (pOrder.priority === 'URGENT') priority = OrderPriority.URGENT;
          else if (pOrder.priority === 'VIP' || pOrder.priority === 'HIGH') priority = OrderPriority.VIP;

          const releaseMinute = Math.max(0, Number(pOrder.releaseMinute) || 0);
          const deadlineMinute = releaseMinute + (pOrder.slaMinutes || 30);
          const penalty = pOrder.latePenalty || ordersConfig?.latePenaltyRate || 200000;

          const savedOrder = await this.orderRepo.save(
            this.orderRepo.create({
              teamId: team.id,
              code: pOrder.code,
              priority,
              status: OrderStatus.NEW,
              releaseSimulationMinute: releaseMinute,
              deadlineSimulationMinute: deadlineMinute,
              totalValue: pOrder.totalRevenue || 1500000,
              penaltyValue: penalty,
              deliveryZone: pOrder.deliveryZone || 'Khu vực A (Nội thành)',
              customerName: pOrder.customerName || 'Khách hàng chỉ định',
            }),
          );

          if (pOrder.items && Array.isArray(pOrder.items)) {
            for (const item of pOrder.items) {
              allOrderItems.push(
                this.orderItemRepo.create({
                  orderId: savedOrder.id,
                  skuCode: item.skuCode,
                  skuName: item.skuName || item.skuCode,
                  requiredQty: item.quantity || 1,
                  unitPrice: item.unitPrice || 100000,
                }),
              );
            }
          }
        }
        if (allOrderItems.length > 0) {
          await this.orderItemRepo.save(allOrderItems);
        }
      } else {
        const totalOrdersToSeed = ordersConfig?.totalOrders || 20;
        const baseSla = ordersConfig?.slaMinutes || 35;
        const basePenalty = ordersConfig?.latePenaltyRate || 200000;
        const allOrderItems: OrderItem[] = [];

        for (let i = 1; i <= totalOrdersToSeed; i++) {
          const isVip = i % 5 === 0;
          const isUrgent = i % 3 === 0;
          const priority = isVip ? OrderPriority.VIP : isUrgent ? OrderPriority.URGENT : OrderPriority.NORMAL;
          const deadline = baseSla + (i % 5) * 5;

          const order = await this.orderRepo.save(
            this.orderRepo.create({
              teamId: team.id,
              code: `ORD-1111-${String(i).padStart(3, '0')}`,
              priority,
              status: OrderStatus.NEW,
              deadlineSimulationMinute: deadline,
              totalValue: 1200000 + (i % 6) * 350000,
              penaltyValue: isVip ? basePenalty * 2 : basePenalty,
              deliveryZone: `Khu vực ${['A (Nội thành)', 'B (Ngoại ô)', 'C (Khu công nghệ)'][i % 3]}`,
              customerName: `Khách hàng Doanh nghiệp ${['Alpha', 'Beta', 'Gamma', 'Delta'][i % 4]}`,
            }),
          );

          const orderSku = skusConfig[i % skusConfig.length];
          allOrderItems.push(
            this.orderItemRepo.create({
              orderId: order.id,
              skuCode: orderSku.skuCode,
              skuName: orderSku.skuName,
              requiredQty: 1 + (i % 3),
              unitPrice: orderSku.unitPrice,
            }),
          );
        }
        if (allOrderItems.length > 0) {
          await this.orderItemRepo.save(allOrderItems);
        }
      }

      if (enableIncidents && incidentsConfig.length > 0) {
        const roomDuration = Math.max(5, Number(scenario.durationMinutes || 60));
        const incidents: Incident[] = incidentsConfig.map((inc: any, idx: number) => {
          const triggerMode = inc.triggerMode === 'RANDOM' ? 'RANDOM' : 'FIXED';
          let triggerMin = Number(inc.minute || inc.triggerSimulationMinute || 5);
          if (triggerMode === 'RANDOM') {
            const minM = Math.max(1, Number(inc.minMinute || 2));
            const maxM = Math.max(minM, Math.min(roomDuration - 2, Number(inc.maxMinute || minM + 8)));
            triggerMin = minM + Math.floor(Math.random() * (maxM - minM + 1));
          }
          const category = inc.category || 'ORDER_SURGE';
          const faultPoolRobot = [
            'Lỗi cảm biến dẫn đường quang học (ERR-NAV-04)',
            'Kẹt mô-tơ nâng hạ thủy lực (ERR-LIFT-02)',
            'Quá nhiệt bộ điều khiển truyền động (ERR-DRV-07)',
          ];
          const faultPoolBelt = [
            'Đứt cảm biến quang đầu băng tải (ERR-BELT-01)',
            'Kẹt trục con lăn truyền động (ERR-ROLL-05)',
            'Quá tải động cơ băng chuyền KCS (ERR-MTR-03)',
          ];
          const faultPoolTruck = [
            'Hỏng bơm nhiên liệu giữa tuyến (ERR-ENG-09)',
            'Nổ lốp sau trục tải (ERR-TIRE-02)',
            'Quá nhiệt hệ thống làm mát động cơ (ERR-COOL-06)',
          ];
          const faultReason =
            category === 'ROBOT_BREAKDOWN'
              ? faultPoolRobot[idx % faultPoolRobot.length]
              : category === 'CONVEYOR_BREAKDOWN'
              ? faultPoolBelt[idx % faultPoolBelt.length]
              : category === 'VEHICLE_BREAKDOWN'
              ? faultPoolTruck[idx % faultPoolTruck.length]
              : undefined;

          return this.incidentRepo.create({
            teamId: team.id,
            code: inc.code,
            title: inc.title,
            category,
            delayMinutes: Number(inc.repairDurationMinutes ?? inc.delayMinutes ?? 2),
            penaltyAmount: Number(inc.repairCost ?? inc.penaltyAmount ?? 0),
            description: inc.description,
            triggerSimulationMinute: triggerMin,
            timeoutSeconds: inc.timeoutSeconds || 300,
            status: IncidentStatus.PENDING,
            options: inc.options || [],
            metadata: {
              triggerMode,
              minMinute: inc.minMinute,
              maxMinute: inc.maxMinute,
              severity: inc.severity || 'MEDIUM',
              repairDurationMinutes: Math.max(1, Math.min(5, Number(inc.repairDurationMinutes || 2))),
              repairCost: Math.max(0, Number(inc.repairCost ?? 250000)),
              substituteTransferCost: Math.max(0, Number(inc.substituteTransferCost ?? 200000)),
              surgeOrders: Array.isArray(inc.surgeOrders) ? inc.surgeOrders : [],
              faultReason,
              inProgress: false,
            },
          });
        });
        await this.incidentRepo.save(incidents);
      }

      await this.scoringService.recalculateTeamScore(team.id, 0);
    }
  }

  async triggerEmergencyIncident(
    roomId: string,
    data: { title: string; description: string; options?: any[] },
  ) {
    const room = await this.roomRepo.findOne({ where: { id: roomId }, relations: ['teams'] });
    if (!room) return { success: false, message: 'Phòng không tồn tại' };

    const simMinute = Math.floor((room.elapsedSeconds || 0) / 60);
    const created: Incident[] = [];

    for (const team of room.teams) {
      const inc = this.incidentRepo.create({
        teamId: team.id,
        code: `INC-LIVE-${Date.now().toString().slice(-4)}`,
        title: data.title || 'Sự cố khẩn cấp từ Giảng viên',
        description: data.description || 'Giảng viên đã phát động tình huống thử thách đột xuất.',
        triggerSimulationMinute: simMinute,
        timeoutSeconds: 120,
        status: IncidentStatus.ACTIVE,
        options: data.options || [
          { code: 'ACCEPT_COST', label: 'Chi ngân sách khắc phục ngay (800.000đ)', costImpact: 800000, description: 'Bảo vệ SLA và điểm dịch vụ' },
          { code: 'ACCEPT_DELAY', label: 'Chấp nhận chậm trễ để tiết kiệm tiền', costImpact: 0, description: 'Giảm 5 điểm đánh giá KPI' },
        ],
      });
      const saved = await this.incidentRepo.save(inc);
      created.push(saved);
      this.gateway.broadcastIncidentTriggered(team.id, saved);
    }

    return { success: true, count: created.length, incidents: created };
  }

  async startRoom(roomId: string) {
    if (this.startingRooms.has(roomId)) {
      return;
    }
    this.startingRooms.add(roomId);
    try {
      const room = await this.roomRepo.findOne({ where: { id: roomId }, relations: ['teams', 'teams.members'] });
      if (!room) throw new BadRequestException('Không tìm thấy phòng mô phỏng');

      if (room.status === RoomStatus.FINISHED || room.status === RoomStatus.CANCELLED) {
        throw new BadRequestException('Phòng thi đã kết thúc, không thể bắt đầu lại');
      }

      const updateFields: Partial<Room> = { status: RoomStatus.RUNNING };

      if (room.status === RoomStatus.WAITING) {
        const maxMembers = Math.min(5, Math.max(1, room.configSnapshot?.maxMembersPerTeam || 3));
        const errors: string[] = [];

        for (const team of room.teams || []) {
          const members = team.members || [];
          if (members.length !== maxMembers) {
            errors.push(`${team.name}: hiện có ${members.length}/${maxMembers} thành viên`);
            continue;
          }
          const uniqueRoles = new Set(members.map((m) => m.role));
          if (uniqueRoles.size !== maxMembers) {
            errors.push(`${team.name}: có vai trò bị trùng lặp (mỗi thành viên phải giữ 1 vai trò riêng)`);
          }
        }

        if (errors.length > 0) {
          throw new BadRequestException(
            `Chưa thể bắt đầu! Tất cả các đội phải đủ ${maxMembers} thành viên và không trùng vai trò. Chi tiết: ${errors.join('; ')}`
          );
        }

        let needsInit = false;
        for (const team of room.teams || []) {
          const existingLoc = await this.locRepo.findOne({ where: { teamId: team.id } });
          if (!existingLoc) {
            needsInit = true;
            break;
          }
        }
        if (needsInit) {
          await this.initializeRoomData(roomId);
        } else {
          await this.syncRoomOrdersWithConfig(roomId);
        }

        updateFields.elapsedSeconds = 0;
        updateFields.remainingSeconds = (room.durationMinutes || 60) * 60;
      }

      await this.roomRepo.update(roomId, updateFields);
      this.gateway.broadcastRoomStatus(roomId, RoomStatus.RUNNING);
      this.startRoomTimer(roomId);

      setTimeout(() => {
        this.gateway.broadcastRoomStatus(roomId, RoomStatus.RUNNING);
      }, 650);
    } finally {
      this.startingRooms.delete(roomId);
    }
  }

  private startRoomTimer(roomId: string) {
    if (this.roomTimers.has(roomId)) {
      clearInterval(this.roomTimers.get(roomId));
      this.roomTimers.delete(roomId);
    }

    let inMemoryElapsed: number | null = null;
    let inMemoryRemaining: number | null = null;
    let lastOrderReleaseMinute: number | null = null;
    let tickCounter = 0;

    const timer = setInterval(async () => {
      if (this.tickingRooms.has(roomId)) return;
      this.tickingRooms.add(roomId);
      try {
        const currentRoom = await this.roomRepo.findOne({ where: { id: roomId } });
        if (!currentRoom || currentRoom.status !== RoomStatus.RUNNING) {
          clearInterval(timer);
          this.roomTimers.delete(roomId);
          return;
        }

        if (inMemoryElapsed === null || inMemoryRemaining === null) {
          inMemoryElapsed = currentRoom.elapsedSeconds || 0;
          inMemoryRemaining = currentRoom.remainingSeconds ?? (currentRoom.durationMinutes || 60) * 60;
          lastOrderReleaseMinute = Math.floor(inMemoryElapsed / 60);
        }

        inMemoryElapsed += 1;
        inMemoryRemaining = Math.max(0, inMemoryRemaining - 1);
        tickCounter += 1;
        const simMinute = Math.floor(inMemoryElapsed / 60);

        this.gateway.broadcastClockTick(roomId, {
          elapsedSeconds: inMemoryElapsed,
          remainingSeconds: inMemoryRemaining,
          simMinute,
        });

        await this.roomRepo.update(roomId, {
          elapsedSeconds: inMemoryElapsed,
          remainingSeconds: inMemoryRemaining,
        });

        if (tickCounter % 2 === 0) {
          const leaderboard = await this.scoringService.getRoomLeaderboard(roomId, simMinute);
          this.gateway.broadcastLeaderboard(roomId, leaderboard);
        }

        const isIncidentsEnabled = Boolean(currentRoom.configSnapshot?.enableIncidents);
        const roomTeams = await this.teamRepo.find({ where: { roomId } });
        const roomTeamIds = new Set(roomTeams.map((t) => t.id));

        if (lastOrderReleaseMinute !== null && simMinute > lastOrderReleaseMinute) {
          const prevMin = lastOrderReleaseMinute;
          lastOrderReleaseMinute = simMinute;
          for (const team of roomTeams) {
            const teamOrders = await this.orderRepo.find({
              where: { teamId: team.id },
              relations: ['items'],
            });
            const newlyReleased = teamOrders.filter((ord) => {
              const relMin = Number(ord.releaseSimulationMinute || 0);
              return relMin > prevMin && relMin <= simMinute;
            });
            if (newlyReleased.length > 0) {
              this.gateway.broadcastTeamUpdate(team.id, 'order_released', {
                simMinute,
                orders: newlyReleased.map((o) => ({
                  id: o.id,
                  code: o.code,
                  customerName: o.customerName,
                  deliveryZone: o.deliveryZone,
                  priority: o.priority,
                  releaseSimulationMinute: o.releaseSimulationMinute,
                  deadlineSimulationMinute: o.deadlineSimulationMinute,
                  totalValue: o.totalValue,
                })),
              });
              this.gateway.broadcastTeamUpdate(team.id, 'orders_updated', {
                simMinute,
                releasedCodes: newlyReleased.map((o) => o.code),
              });
            }
          }
        }

        if (isIncidentsEnabled) {
          const pendingIncidents = await this.incidentRepo.find({
            where: { status: IncidentStatus.PENDING },
            order: { triggerSimulationMinute: 'ASC' },
          });
          const currentlyActive = await this.incidentRepo.find({
            where: { status: IncidentStatus.ACTIVE },
          });
          const activeByTeam = new Set(
            currentlyActive
              .filter((a) => roomTeamIds.has(a.teamId) && a.category !== 'ORDER_SURGE')
              .map((a) => a.teamId),
          );

          for (const inc of pendingIncidents) {
            if (!roomTeamIds.has(inc.teamId)) continue;
            if (simMinute < inc.triggerSimulationMinute) continue;

            const cat = String(inc.category || 'ORDER_SURGE');

            if (cat === 'VEHICLE_BREAKDOWN') {
              if (activeByTeam.has(inc.teamId)) continue;
              const dispatchedTrip = await this.tripRepo.findOne({
                where: { teamId: inc.teamId, status: TripStatus.DISPATCHED },
                order: { createdAt: 'DESC' },
              });
              if (!dispatchedTrip) continue;

              const veh = dispatchedTrip.vehicleId
                ? await this.vehicleRepo.findOne({ where: { id: dispatchedTrip.vehicleId } })
                : null;
              inc.status = IncidentStatus.ACTIVE;
              inc.metadata = {
                ...(inc.metadata || {}),
                triggeredAt: Date.now(),
                triggeredSimMinute: simMinute,
                tripId: dispatchedTrip.id,
                vehicleId: dispatchedTrip.vehicleId,
                vehicleCode: veh?.code || 'VH',
                inProgress: false,
              };
              await this.incidentRepo.save(inc);
              activeByTeam.add(inc.teamId);
              this.gateway.broadcastIncident(inc.teamId, inc);
              continue;
            }

            if (cat === 'ORDER_SURGE') {
              const surgeList = Array.isArray(inc.metadata?.surgeOrders)
                ? inc.metadata!.surgeOrders
                : [];
              const spawnedOrderIds: string[] = [];
              const spawnedOrderCodes: string[] = [];
              for (let sIdx = 0; sIdx < surgeList.length; sIdx++) {
                const so = surgeList[sIdx];
                const items = Array.isArray(so.items) ? so.items : [];
                const totalValue = items.reduce(
                  (sum: number, it: any) =>
                    sum + Number(it.unitPrice || 500000) * Math.max(1, Number(it.quantity || 1)),
                  0,
                );
                const priorityVal = Object.values(OrderPriority).includes(so.priority)
                  ? so.priority
                  : OrderPriority.URGENT;
                const orderCode =
                  String(so.code || '').trim() || `${inc.code}-ORD${sIdx + 1}`;
                const createdOrder = await this.orderRepo.save(
                  this.orderRepo.create({
                    teamId: inc.teamId,
                    code: orderCode,
                    customerName: String(so.customerName || 'Khách hàng khẩn cấp'),
                    deliveryZone: String(so.deliveryZone || 'Khu vực A (Nội thành)'),
                    priority: priorityVal,
                    status: OrderStatus.NEW,
                    releaseSimulationMinute: simMinute,
                    deadlineSimulationMinute: simMinute + Math.max(3, Number(so.slaMinutes || 20)),
                    totalValue,
                    penaltyValue: Math.max(0, Number(so.latePenalty || 250000)),
                  }),
                );
                for (const it of items) {
                  await this.orderItemRepo.save(
                    this.orderItemRepo.create({
                      orderId: createdOrder.id,
                      skuCode: String(it.skuCode || ''),
                      skuName: String(it.skuName || it.skuCode || ''),
                      requiredQty: Math.max(1, Number(it.quantity || 1)),
                      unitPrice: Number(it.unitPrice || 500000),
                      pickedQty: 0,
                      packedQty: 0,
                    }),
                  );
                }
                spawnedOrderIds.push(createdOrder.id);
                spawnedOrderCodes.push(createdOrder.code);
              }

              inc.status = IncidentStatus.ACTIVE;
              inc.metadata = {
                ...(inc.metadata || {}),
                triggeredAt: Date.now(),
                triggeredSimMinute: simMinute,
                spawnedOrderIds,
                spawnedOrderCodes,
                inProgress: true,
              };
              await this.incidentRepo.save(inc);
              this.gateway.broadcastIncident(inc.teamId, inc);
              this.gateway.broadcastTeamUpdate(inc.teamId, 'orders_updated', {
                spawnedOrderCodes,
              });
              continue;
            }

            if (activeByTeam.has(inc.teamId)) continue;
            inc.status = IncidentStatus.ACTIVE;
            inc.metadata = {
              ...(inc.metadata || {}),
              triggeredAt: Date.now(),
              triggeredSimMinute: simMinute,
              targetIndex: 0,
              inProgress: false,
            };
            await this.incidentRepo.save(inc);
            activeByTeam.add(inc.teamId);
            this.gateway.broadcastIncident(inc.teamId, inc);
          }
        }

        const activeIncidents = await this.incidentRepo.find({
          where: { status: IncidentStatus.ACTIVE },
        });
        for (const inc of activeIncidents) {
          if (!roomTeamIds.has(inc.teamId)) continue;
          const cat = String(inc.category || '');

          if (cat === 'ORDER_SURGE') {
            const spawnedIds: string[] = Array.isArray(inc.metadata?.spawnedOrderIds)
              ? inc.metadata!.spawnedOrderIds
              : [];
            if (spawnedIds.length > 0) {
              const teamOrders = await this.orderRepo.find({ where: { teamId: inc.teamId } });
              const spawnedMap = new Map(teamOrders.map((o) => [o.id, o]));
              const allDelivered = spawnedIds.every(
                (oid) => spawnedMap.get(oid)?.status === OrderStatus.DELIVERED,
              );
              if (allDelivered) {
                inc.status = IncidentStatus.RESOLVED;
                inc.metadata = {
                  ...(inc.metadata || {}),
                  resolvedAt: Date.now(),
                  resolvedSimMinute: simMinute,
                  actionTaken: 'DELIVERED_SURGE_ORDERS',
                };
                await this.incidentRepo.save(inc);
                const newScore = await this.scoringService.recalculateTeamScore(inc.teamId, simMinute);
                this.gateway.broadcastTeamUpdate(inc.teamId, 'incident_resolved', {
                  incident: inc,
                  score: newScore,
                });
              }
            }
            continue;
          }

          if (
            ['ROBOT_BREAKDOWN', 'CONVEYOR_BREAKDOWN', 'VEHICLE_BREAKDOWN'].includes(cat) ||
            inc.metadata?.inProgress
          ) {
            continue;
          }

          const deadlineMin = inc.triggerSimulationMinute + Number(inc.delayMinutes || 0);
          if (Number(inc.delayMinutes || 0) > 0 && simMinute > deadlineMin) {
            inc.status = IncidentStatus.EXPIRED;
            await this.incidentRepo.save(inc);

            const penalty = Number(inc.penaltyAmount || 0);
            let updatedTeam: Team | null = null;
            if (penalty > 0) {
              updatedTeam = await this.teamRepo.findOne({ where: { id: inc.teamId } });
              if (updatedTeam) {
                updatedTeam.totalCost = Number(updatedTeam.totalCost) + penalty;
                updatedTeam.profit = Number(updatedTeam.revenue) - Number(updatedTeam.totalCost);
                await this.teamRepo.save(updatedTeam);
              }
            }

            const newScore = await this.scoringService.recalculateTeamScore(inc.teamId, simMinute);
            this.gateway.broadcastTeamUpdate(inc.teamId, 'incident_expired', {
              incident: inc,
              penaltyAmount: penalty,
              team: updatedTeam,
              score: newScore,
            });
          }
        }

        if (inMemoryRemaining <= 0) {
          clearInterval(timer);
          this.roomTimers.delete(roomId);
          await this.finishRoom(roomId);
        }
      } catch (err) {
        this.logger.error(`Error in room timer tick for ${roomId}`, err);
      } finally {
        this.tickingRooms.delete(roomId);
      }
    }, 1000);

    this.roomTimers.set(roomId, timer);
  }

  async pauseRoom(roomId: string) {
    const room = await this.roomRepo.findOne({ where: { id: roomId } });
    if (!room) return;
    room.status = RoomStatus.PAUSED;
    await this.roomRepo.save(room);

    if (this.roomTimers.has(roomId)) {
      clearInterval(this.roomTimers.get(roomId));
      this.roomTimers.delete(roomId);
    }

    this.gateway.broadcastRoomStatus(roomId, RoomStatus.PAUSED);
  }

  async resumeRoom(roomId: string) {
    await this.startRoom(roomId);
  }

  async submitTeam(teamId: string, userName: string, userId?: string) {
    const team = await this.teamRepo.findOne({
      where: { id: teamId },
      relations: ['room', 'room.teams'],
    });
    if (!team || !team.room) {
      throw new BadRequestException('Không tìm thấy đội thi hoặc phòng mô phỏng');
    }

    const room = team.room;
    const currentElapsed = Number(room.elapsedSeconds || 0);
    const currentSimMinute = Math.floor(currentElapsed / 60);

    if (!team.isSubmitted) {
      const orders = await this.orderRepo.find({ where: { teamId: team.id } });
      const deliveredCount = orders.filter((o) => o.status === OrderStatus.DELIVERED).length;

      team.isSubmitted = true;
      team.submittedAt = new Date();
      team.submittedElapsedSeconds = currentElapsed;
      team.submittedSimMinute = currentSimMinute;
      team.submittedBy = userName || 'Sinh viên';
      await this.teamRepo.save(team);

      await this.decisionLogger.logDecision({
        roomId: room.id,
        teamId: team.id,
        userId,
        userName: userName || 'Sinh viên',
        decisionType: 'TEAM_SUBMIT_EXAM',
        simulationMinute: currentSimMinute,
        beforeData: { isSubmitted: false, elapsedSeconds: currentElapsed },
        commandData: {
          action: 'SUBMIT_EXAM',
          ordersDelivered: deliveredCount,
          ordersTotal: orders.length,
          elapsedSeconds: currentElapsed,
        },
        afterData: {
          isSubmitted: true,
          submittedAt: team.submittedAt,
          revenue: Number(team.revenue || 0),
          totalCost: Number(team.totalCost || 0),
          profit: Number(team.profit || 0),
        },
        note: `Nộp bài thi & chốt kết quả (${deliveredCount}/${orders.length} đơn đã giao • Phút P.${currentSimMinute} • Lợi nhuận ${Number(team.profit || 0).toLocaleString('vi-VN')}đ)`,
      });

      await this.scoringService.recalculateTeamScore(team.id, currentSimMinute);
    }

    const judgeReport = await this.scoringService.getRoomJudgeReport(room.id);
    const teamJudge = judgeReport.teams.find((t) => t.teamId === team.id) || null;
    if (teamJudge) {
      team.finalJudgeScore = Number(teamJudge.teamScore100 || 0);
      await this.teamRepo.save(team);
    }

    const allTeams = await this.teamRepo.find({ where: { roomId: room.id } });
    const allSubmitted = allTeams.length > 0 && allTeams.every((t) => Boolean(t.isSubmitted));

    if (allSubmitted && room.status !== RoomStatus.FINISHED) {
      room.status = RoomStatus.FINISHED;
      await this.roomRepo.save(room);
      if (this.roomTimers.has(room.id)) {
        clearInterval(this.roomTimers.get(room.id));
        this.roomTimers.delete(room.id);
      }
      this.gateway.broadcastRoomStatus(room.id, RoomStatus.FINISHED);
    }

    const leaderboard = await this.scoringService.getRoomLeaderboard(room.id, currentSimMinute);
    this.gateway.broadcastLeaderboard(room.id, leaderboard);
    this.gateway.broadcastTeamSubmitted(room.id, team.id, {
      roomId: room.id,
      teamId: team.id,
      teamName: team.name,
      isSubmitted: true,
      submittedAt: team.submittedAt,
      submittedElapsedSeconds: team.submittedElapsedSeconds,
      submittedSimMinute: team.submittedSimMinute,
      submittedBy: team.submittedBy,
      allTeamsSubmitted: allSubmitted,
      roomStatus: room.status,
      teamJudge,
    });

    return {
      success: true,
      team,
      roomStatus: room.status,
      allTeamsSubmitted: allSubmitted,
      teamJudge,
      leaderboard,
    };
  }

  async finishRoom(roomId: string) {
    const room = await this.roomRepo.findOne({ where: { id: roomId }, relations: ['teams'] });
    if (!room) return;
    room.status = RoomStatus.FINISHED;
    await this.roomRepo.save(room);

    if (this.roomTimers.has(roomId)) {
      clearInterval(this.roomTimers.get(roomId));
      this.roomTimers.delete(roomId);
    }

    const finalSimMinute = Math.floor((room.elapsedSeconds || 0) / 60);

    for (const team of room.teams) {
      await this.scoringService.recalculateTeamScore(team.id, finalSimMinute);
    }

    try {
      const judgeReport = await this.scoringService.getRoomJudgeReport(roomId);
      for (const team of room.teams) {
        const tj = judgeReport.teams.find((t) => t.teamId === team.id);
        if (tj) {
          team.finalJudgeScore = Number(tj.teamScore100 || 0);
          await this.teamRepo.save(team);
        }
      }
    } catch (err) {
      this.logger.warn(`Failed to compute final judge report on room finish: ${err}`);
    }

    const leaderboard = await this.scoringService.getRoomLeaderboard(roomId, finalSimMinute);
    this.gateway.broadcastLeaderboard(roomId, leaderboard);
    this.gateway.broadcastRoomStatus(roomId, RoomStatus.FINISHED);
  }
}

