import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Vehicle, VehicleStatus } from '../../entities/vehicle.entity';
import { Trip, TripStatus } from '../../entities/trip.entity';
import { Order, OrderStatus } from '../../entities/order.entity';
import { Team } from '../../entities/team.entity';
import { DecisionLoggerService } from '../simulation/decision-logger.service';
import { SimulationGateway } from '../realtime/simulation.gateway';
import { ScoringService } from '../simulation/scoring.service';

@Injectable()
export class TransportService {
  constructor(
    @InjectRepository(Vehicle) private vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Trip) private tripRepo: Repository<Trip>,
    @InjectRepository(Order) private orderRepo: Repository<Order>,
    @InjectRepository(Team) private teamRepo: Repository<Team>,
    private logger: DecisionLoggerService,
    private gateway: SimulationGateway,
    private scoringService: ScoringService,
  ) {}

  async getTeamVehicles(teamId: string) {
    let vehicles = await this.vehicleRepo.find({ where: { teamId } });
    if (vehicles.length === 0) {
      const team = await this.teamRepo.findOne({ where: { id: teamId }, relations: ['room'] });
      const cfgVehicles = Array.isArray(team?.room?.configSnapshot?.vehicles)
        ? team.room.configSnapshot.vehicles
        : [];
      const toSeed =
        cfgVehicles.length > 0
          ? cfgVehicles.map((v: any, idx: number) =>
              this.vehicleRepo.create({
                teamId,
                code: v.code || `VH0${idx + 1}`,
                type: v.type || 'VAN',
                maxWeightKg: Number(v.maxWeightKg || 1500),
                maxVolumeL: Number(v.maxVolumeL || 4000),
                costPerKm: Number(v.costPerKm || 15000),
                status: VehicleStatus.AVAILABLE,
              }),
            )
          : [
              this.vehicleRepo.create({
                teamId,
                code: 'XE-01',
                type: 'VAN',
                maxWeightKg: 1500,
                maxVolumeL: 4000,
                costPerKm: 15000,
                status: VehicleStatus.AVAILABLE,
              }),
              this.vehicleRepo.create({
                teamId,
                code: 'XE-02',
                type: 'VAN',
                maxWeightKg: 2500,
                maxVolumeL: 7000,
                costPerKm: 22000,
                status: VehicleStatus.AVAILABLE,
              }),
              this.vehicleRepo.create({
                teamId,
                code: 'XE-03',
                type: 'MOTORBIKE',
                maxWeightKg: 500,
                maxVolumeL: 1200,
                costPerKm: 8000,
                status: VehicleStatus.AVAILABLE,
              }),
            ];
      vehicles = await this.vehicleRepo.save(toSeed);
    }
    return vehicles;
  }

  private computeOrdersMetrics(orders: Order[]) {
    let totalWeight = 0;
    let totalOrderRevenue = 0;
    const zones = new Set<string>();
    for (const ord of orders) {
      totalOrderRevenue += Number(ord.totalValue || 0);
      if (ord.deliveryZone) zones.add(ord.deliveryZone);
      for (const item of ord.items || []) {
        totalWeight += Number(item.requiredQty || 1) * 0.8;
      }
    }
    const distance = zones.size > 0 ? Math.max(10, zones.size * 8 + 5) : 15;
    return { totalWeight, totalOrderRevenue, distance };
  }

  async getTeamTrips(teamId: string) {
    return await this.tripRepo.find({ where: { teamId }, order: { createdAt: 'DESC' } });
  }

  async dispatchTrip(data: {
    roomId: string;
    teamId: string;
    vehicleId: string;
    orderIds: string[];
    userName: string;
  }) {
    const vehicle = await this.vehicleRepo.findOne({ where: { id: data.vehicleId, teamId: data.teamId } });
    if (!vehicle) throw new NotFoundException('Phương tiện không tồn tại');
    if (vehicle.status !== VehicleStatus.AVAILABLE) {
      throw new BadRequestException('Phương tiện đang bận hoặc hỏng');
    }

    const orders = await this.orderRepo.find({
      where: { id: In(data.orderIds), teamId: data.teamId },
      relations: ['items'],
    });

    if (orders.length === 0) throw new BadRequestException('Chưa chọn đơn hàng cho chuyến xe');

    let totalWeight = 0;
    let totalOrderRevenue = 0;
    for (const ord of orders) {
      totalOrderRevenue += Number(ord.totalValue);
      for (const item of ord.items) {
        totalWeight += item.requiredQty * 0.8;
      }
    }

    if (totalWeight > vehicle.maxWeightKg) {
      throw new BadRequestException(
        `Xe quá tải! Tổng khối lượng hàng ${totalWeight.toFixed(1)}kg vượt quá tải trọng ${vehicle.maxWeightKg}kg của xe ${vehicle.code}.`,
      );
    }

    const distance = 15.0;
    const tripCost = distance * Number(vehicle.costPerKm);

    const trip = this.tripRepo.create({
      teamId: data.teamId,
      vehicleId: vehicle.id,
      vehicleCode: vehicle.code,
      orderIds: data.orderIds,
      totalWeightKg: totalWeight,
      distanceKm: distance,
      tripCost,
      status: TripStatus.COMPLETED,
    });
    await this.tripRepo.save(trip);

    const currentSimMinute = await this.logger.getCurrentSimMinute(data.roomId);
    const now = new Date();
    for (const ord of orders) {
      ord.status = OrderStatus.DELIVERED;
      ord.deliveredSimulationMinute = currentSimMinute;
      ord.deliveredAt = now;
      await this.orderRepo.save(ord);
    }

    const team = await this.teamRepo.findOne({ where: { id: data.teamId } });
    if (team) {
      team.totalCost = Number(team.totalCost) + tripCost;
      team.revenue = Number(team.revenue) + totalOrderRevenue;
      team.profit = team.revenue - team.totalCost;
      await this.teamRepo.save(team);
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'DISPATCH_TRIP',
      simulationMinute: currentSimMinute,
      beforeData: { vehicleStatus: vehicle.status, orderCount: orders.length },
      commandData: { vehicleCode: vehicle.code, orderCodes: orders.map((o) => o.code), orderCount: orders.length, distance },
      afterData: {
        totalCost: team?.totalCost,
        revenue: team?.revenue,
        deliveredSimulationMinute: currentSimMinute,
        onTimeOrders: orders.filter((o) => currentSimMinute <= Number(o.deadlineSimulationMinute || 999)).length,
      },
      costImpact: tripCost,
      note: `Khởi hành chuyến xe ${vehicle.code} giao ${orders.length} đơn hàng. Doanh thu: +${totalOrderRevenue.toLocaleString()}đ, Chi phí xe: -${tripCost.toLocaleString()}đ`,
    });

    const newScore = await this.scoringService.recalculateTeamScore(data.teamId, currentSimMinute);

    this.gateway.broadcastTeamUpdate(data.teamId, 'trip_dispatched', {
      trip,
      team,
      score: newScore,
    });

    return { success: true, trip, team, newScore };
  }

  async callVehicleToDock(data: {
    roomId: string;
    teamId: string;
    vehicleId: string;
    userName: string;
  }) {
    const vehicle = await this.vehicleRepo.findOne({
      where: { id: data.vehicleId, teamId: data.teamId },
    });
    if (!vehicle) throw new NotFoundException('Phương tiện không tồn tại');

    const otherLoading = await this.vehicleRepo.findOne({
      where: { teamId: data.teamId, status: VehicleStatus.LOADING },
    });
    if (otherLoading && otherLoading.id !== vehicle.id) {
      throw new BadRequestException(
        `Xe ${otherLoading.code} đang đỗ tại bến xuất hàng. Vui lòng xuất bến hoặc thu hồi xe này trước.`,
      );
    }

    if (vehicle.status !== VehicleStatus.AVAILABLE && vehicle.status !== VehicleStatus.LOADING) {
      throw new BadRequestException(`Xe ${vehicle.code} hiện đang ở trạng thái ${vehicle.status}`);
    }

    vehicle.status = VehicleStatus.LOADING;
    await this.vehicleRepo.save(vehicle);

    let trip = await this.tripRepo.findOne({
      where: { teamId: data.teamId, vehicleId: vehicle.id, status: TripStatus.PLANNING },
    });
    if (!trip) {
      trip = await this.tripRepo.save(
        this.tripRepo.create({
          teamId: data.teamId,
          vehicleId: vehicle.id,
          vehicleCode: vehicle.code,
          orderIds: [],
          totalWeightKg: 0,
          distanceKm: 15,
          tripCost: 15 * Number(vehicle.costPerKm || 15000),
          status: TripStatus.PLANNING,
        }),
      );
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'CALL_VEHICLE',
      simulationMinute: 0,
      beforeData: null,
      commandData: { vehicleId: vehicle.id, vehicleCode: vehicle.code },
      afterData: { tripId: trip.id, status: vehicle.status },
      costImpact: 0,
      note: `Gọi xe ${vehicle.code} (${vehicle.maxWeightKg}kg) vào bến Dock xuất hàng chờ gán đơn`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'vehicle_called_to_dock', { vehicle, trip });
    this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
      title: `Đã gọi xe ${vehicle.code} vào cửa xuất`,
      detail: 'Xe đang di chuyển vào Dock chờ bốc hàng',
      tone: 'info',
    });
    return { vehicle, trip };
  }

  async recallVehicleFromDock(data: {
    roomId: string;
    teamId: string;
    vehicleId: string;
    userName: string;
  }) {
    const vehicle = await this.vehicleRepo.findOne({
      where: { id: data.vehicleId, teamId: data.teamId },
    });
    if (!vehicle) throw new NotFoundException('Phương tiện không tồn tại');

    vehicle.status = VehicleStatus.AVAILABLE;
    await this.vehicleRepo.save(vehicle);

    const planningTrips = await this.tripRepo.find({
      where: { teamId: data.teamId, vehicleId: vehicle.id, status: TripStatus.PLANNING },
    });
    for (const pt of planningTrips) {
      pt.status = TripStatus.CANCELLED;
      await this.tripRepo.save(pt);
    }

    const currentSimMinute = await this.logger.getCurrentSimMinute(data.roomId);
    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'RECALL_VEHICLE',
      simulationMinute: currentSimMinute,
      beforeData: { status: VehicleStatus.LOADING },
      commandData: { vehicleId: vehicle.id, vehicleCode: vehicle.code },
      afterData: { status: VehicleStatus.AVAILABLE },
      costImpact: 0,
      note: `Thu hồi xe ${vehicle.code} khỏi Dock xuất về trạng thái sẵn sàng`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'vehicle_recalled', { vehicle });
    return { vehicle };
  }

  async assignOrdersToTrip(data: {
    roomId: string;
    teamId: string;
    tripId?: string;
    vehicleId: string;
    orderIds: string[];
    userName: string;
  }) {
    const vehicle = await this.vehicleRepo.findOne({
      where: { id: data.vehicleId, teamId: data.teamId },
    });
    if (!vehicle) throw new NotFoundException('Phương tiện không tồn tại');

    let trip = data.tripId
      ? await this.tripRepo.findOne({ where: { id: data.tripId, teamId: data.teamId } })
      : await this.tripRepo.findOne({
          where: { teamId: data.teamId, vehicleId: vehicle.id, status: TripStatus.PLANNING },
        });
    if (!trip) {
      trip = await this.tripRepo.save(
        this.tripRepo.create({
          teamId: data.teamId,
          vehicleId: vehicle.id,
          vehicleCode: vehicle.code,
          orderIds: [],
          totalWeightKg: 0,
          distanceKm: 15,
          tripCost: 15 * Number(vehicle.costPerKm || 15000),
          status: TripStatus.PLANNING,
        }),
      );
    }

    const orders =
      data.orderIds.length > 0
        ? await this.orderRepo.find({
            where: { id: In(data.orderIds), teamId: data.teamId },
            relations: ['items'],
          })
        : [];

    const { totalWeight, totalOrderRevenue, distance } = this.computeOrdersMetrics(orders);
    if (totalWeight > Number(vehicle.maxWeightKg)) {
      throw new BadRequestException(
        `Xe quá tải! Tổng khối lượng ${totalWeight.toFixed(1)}kg vượt mức tối đa ${vehicle.maxWeightKg}kg của xe ${vehicle.code}`,
      );
    }

    trip.orderIds = orders.map((o) => o.id);
    trip.totalWeightKg = totalWeight;
    trip.distanceKm = distance;
    trip.tripCost = distance * Number(vehicle.costPerKm || 15000);
    await this.tripRepo.save(trip);

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'ASSIGN_ORDERS_TO_VEHICLE',
      simulationMinute: 0,
      beforeData: null,
      commandData: {
        vehicleCode: vehicle.code,
        orderCodes: orders.map((o) => o.code),
      },
      afterData: { tripId: trip.id, totalWeightKg: totalWeight },
      costImpact: 0,
      note: `Gán ${orders.length} đơn (${orders.map((o) => o.code).join(', ')}) lên xe ${vehicle.code} để nhân viên bốc xếp`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'trip_orders_assigned', { trip, vehicle, orders });
    this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
      title: `Đang bốc hàng lên xe ${vehicle.code}`,
      detail: `Đơn hàng: ${orders.map((o) => o.code).join(', ')}`,
      tone: 'info',
    });
    return { trip, vehicle, orders, totalWeight, totalOrderRevenue };
  }

  async departTrip(data: {
    roomId: string;
    teamId: string;
    tripId?: string;
    vehicleId?: string;
    userName: string;
  }) {
    const trip = data.tripId
      ? await this.tripRepo.findOne({ where: { id: data.tripId, teamId: data.teamId } })
      : await this.tripRepo.findOne({
          where: {
            teamId: data.teamId,
            ...(data.vehicleId ? { vehicleId: data.vehicleId } : {}),
            status: TripStatus.PLANNING,
          },
        });
    if (!trip) throw new NotFoundException('Không tìm thấy chuyến xe đang chờ xuất bến');
    if (!trip.orderIds || trip.orderIds.length === 0) {
      throw new BadRequestException('Chưa gán đơn hàng nào lên xe, không thể xuất bến');
    }

    const vehicle = await this.vehicleRepo.findOne({ where: { id: trip.vehicleId } });
    if (vehicle) {
      vehicle.status = VehicleStatus.IN_TRANSIT;
      await this.vehicleRepo.save(vehicle);
    }

    trip.status = TripStatus.DISPATCHED;
    await this.tripRepo.save(trip);

    const orders = await this.orderRepo.find({
      where: { id: In(trip.orderIds), teamId: data.teamId },
    });
    for (const ord of orders) {
      ord.status = OrderStatus.IN_DELIVERY;
      await this.orderRepo.save(ord);
    }

    const team = await this.teamRepo.findOne({ where: { id: data.teamId } });
    if (team) {
      team.totalCost = Number(team.totalCost) + Number(trip.tripCost || 0);
      team.profit = Number(team.revenue) - Number(team.totalCost);
      await this.teamRepo.save(team);
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'DEPART_VEHICLE',
      simulationMinute: 0,
      beforeData: null,
      commandData: { tripId: trip.id, vehicleCode: trip.vehicleCode, orderIds: trip.orderIds },
      afterData: { status: trip.status, tripCost: trip.tripCost },
      costImpact: Number(trip.tripCost || 0),
      note: `Xe ${trip.vehicleCode} xuất bến giao ${orders.length} đơn (${orders.map((o) => o.code).join(', ')}) - Cước vận tải -${Number(trip.tripCost).toLocaleString()}đ`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'trip_departed', { trip, vehicle, team });
    this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
      title: `Xe ${trip.vehicleCode} đã xuất bến đi giao`,
      detail: `Đang giao đơn: ${orders.map((o) => o.code).join(', ')}`,
      tone: 'warning',
    });
    return { trip, vehicle, team };
  }

  async completeTripDelivery(data: {
    roomId: string;
    teamId: string;
    tripId: string;
    userName: string;
  }) {
    const trip = await this.tripRepo.findOne({ where: { id: data.tripId, teamId: data.teamId } });
    if (!trip) throw new NotFoundException('Chuyến xe không tồn tại');
    if (trip.status === TripStatus.COMPLETED) {
      return { alreadyCompleted: true, trip };
    }

    const costAlreadyApplied = trip.status === TripStatus.DISPATCHED;
    const orders =
      trip.orderIds && trip.orderIds.length > 0
        ? await this.orderRepo.find({ where: { id: In(trip.orderIds), teamId: data.teamId } })
        : [];

    const currentSimMinute = await this.logger.getCurrentSimMinute(data.roomId);
    const now = new Date();
    let totalOrderRevenue = 0;
    let onTimeDeliveredCount = 0;
    for (const ord of orders) {
      totalOrderRevenue += Number(ord.totalValue || 0);
      ord.status = OrderStatus.DELIVERED;
      ord.deliveredSimulationMinute = currentSimMinute;
      ord.deliveredAt = now;
      if (currentSimMinute <= Number(ord.deadlineSimulationMinute || 999)) {
        onTimeDeliveredCount++;
      }
      await this.orderRepo.save(ord);
    }

    trip.status = TripStatus.COMPLETED;
    await this.tripRepo.save(trip);

    const vehicle = await this.vehicleRepo.findOne({ where: { id: trip.vehicleId } });
    if (vehicle) {
      vehicle.status = VehicleStatus.AVAILABLE;
      await this.vehicleRepo.save(vehicle);
    }

    const team = await this.teamRepo.findOne({ where: { id: data.teamId } });
    if (team) {
      if (!costAlreadyApplied) {
        team.totalCost = Number(team.totalCost) + Number(trip.tripCost || 0);
      }
      team.revenue = Number(team.revenue) + totalOrderRevenue;
      team.profit = Number(team.revenue) - Number(team.totalCost);
      await this.teamRepo.save(team);
    }

    const newScore = await this.scoringService.recalculateTeamScore(data.teamId, currentSimMinute);

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'COMPLETE_TRIP_DELIVERY',
      simulationMinute: currentSimMinute,
      beforeData: null,
      commandData: { tripId: trip.id, vehicleCode: trip.vehicleCode, orderCodes: orders.map((o) => o.code) },
      afterData: {
        revenueAdded: totalOrderRevenue,
        teamRevenue: team?.revenue,
        deliveredSimulationMinute: currentSimMinute,
        onTimeDeliveredCount,
        totalDeliveredCount: orders.length,
      },
      costImpact: 0,
      note: `Xe ${trip.vehicleCode} giao thành công ${orders.length} đơn hàng (${onTimeDeliveredCount}/${orders.length} đúng hạn SLA • +${totalOrderRevenue.toLocaleString()}đ doanh thu)`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'trip_completed', {
      trip,
      vehicle,
      team,
      score: newScore,
      deliveredOrderIds: orders.map((o) => o.id),
    });
    this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
      title: `Giao hàng thành công: ${orders.map((o) => o.code).join(', ')}`,
      detail: `Xe ${trip.vehicleCode} hoàn tất (${onTimeDeliveredCount}/${orders.length} đúng hạn)`,
      tone: 'success',
    });

    return { success: true, trip, vehicle, team, score: newScore };
  }
}

