import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order, OrderStatus, BoxSize } from '../../entities/order.entity';
import { InventoryItem } from '../../entities/inventory.entity';
import { WarehouseLocation } from '../../entities/warehouse-location.entity';
import { DecisionLoggerService } from '../simulation/decision-logger.service';
import { SimulationGateway } from '../realtime/simulation.gateway';
import { ScoringService } from '../simulation/scoring.service';
import { SimulationService } from '../simulation/simulation.service';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private orderRepo: Repository<Order>,
    @InjectRepository(InventoryItem) private invRepo: Repository<InventoryItem>,
    @InjectRepository(WarehouseLocation) private locRepo: Repository<WarehouseLocation>,
    private logger: DecisionLoggerService,
    private gateway: SimulationGateway,
    private scoringService: ScoringService,
    private simulationService: SimulationService,
  ) {}

  async getTeamOrders(teamId: string) {
    const currentSimMinute = await this.simulationService.getTeamCurrentSimMinute(teamId);
    const allOrders = await this.orderRepo.find({
      where: { teamId },
      relations: ['items'],
      order: { deadlineSimulationMinute: 'ASC' },
    });
    return allOrders.filter((o) => Number(o.releaseSimulationMinute || 0) <= currentSimMinute);
  }

  async startPicking(
    orderId: string,
    userName: string,
    roomId: string,
    skuCode?: string,
    qty?: number,
    locationCode?: string,
    tier?: number,
    locationId?: string,
    inventoryId?: string,
  ) {
    const order = await this.orderRepo.findOne({ where: { id: orderId }, relations: ['items'] });
    if (!order) throw new NotFoundException('Đơn hàng không tồn tại');
    if (order.status !== OrderStatus.NEW && order.status !== OrderStatus.ALLOCATED && order.status !== OrderStatus.PICKING) {
      throw new BadRequestException('Đơn hàng đã được lấy xong hoặc đang xử lý');
    }

    const beforeStatus = order.status;
    const currentSimMinute = await this.logger.getCurrentSimMinute(roomId);
    if (Number(order.releaseSimulationMinute || 0) > currentSimMinute) {
      throw new BadRequestException(
        `Đơn hàng ${order.code} chưa đến thời điểm phát sinh (Phút ${order.releaseSimulationMinute})`,
      );
    }

    if (skuCode && qty && qty > 0) {
      const targetItem = order.items.find((it) => it.skuCode === skuCode);
      if (!targetItem) {
        throw new BadRequestException(`Đơn hàng ${order.code} không yêu cầu mã SKU ${skuCode}`);
      }
      const remainingNeeded = Math.max(0, Number(targetItem.requiredQty) - Number(targetItem.pickedQty || 0));
      if (remainingNeeded <= 0) {
        throw new BadRequestException(`Mặt hàng ${skuCode} trong đơn ${order.code} đã lấy đủ số lượng`);
      }

      const pickAmount = Math.min(remainingNeeded, Math.max(1, Math.floor(qty)));
      targetItem.pickedQty = Number(targetItem.pickedQty || 0) + pickAmount;

      let resolvedLocationId = locationId || undefined;
      if (!resolvedLocationId && locationCode) {
        const locRec = await this.locRepo.findOne({ where: { teamId: order.teamId, code: locationCode } });
        if (locRec) resolvedLocationId = locRec.id;
      }

      const skuInvs = await this.invRepo.find({ where: { skuCode, teamId: order.teamId } });
      const inv =
        (inventoryId ? skuInvs.find((i) => i.id === inventoryId && Number(i.actualQty) > 0) : undefined) ||
        (resolvedLocationId && tier !== undefined
          ? skuInvs.find(
              (i) => i.locationId === resolvedLocationId && Number(i.tier || 1) === Number(tier) && Number(i.actualQty) > 0,
            )
          : undefined) ||
        (resolvedLocationId
          ? skuInvs.find((i) => i.locationId === resolvedLocationId && Number(i.actualQty) > 0)
          : undefined) ||
        skuInvs.find((i) => i.locationId && Number(i.actualQty) > 0) ||
        skuInvs.find((i) => Number(i.actualQty) > 0) ||
        skuInvs[0];

      const availableRackLots = skuInvs.filter((i) => Boolean(i.locationId) && Number(i.actualQty) > 0 && i.expirationDate);
      const distinctExpDates = new Set(
        availableRackLots.map((i) => Math.floor(new Date(i.expirationDate).getTime() / 86400000)),
      );
      let fefoChecked = distinctExpDates.size > 1;
      let fefoCompliant = true;
      let pickedExpDays: number | null = null;
      let earliestExpDays: number | null = null;
      if (inv && inv.expirationDate && availableRackLots.length > 0) {
        const nowMs = Date.now();
        const pickedMs = new Date(inv.expirationDate).getTime();
        const earliestMs = Math.min(...availableRackLots.map((i) => new Date(i.expirationDate).getTime()));
        pickedExpDays = Math.max(0, Math.round((pickedMs - nowMs) / 86400000));
        earliestExpDays = Math.max(0, Math.round((earliestMs - nowMs) / 86400000));
        if (pickedMs > earliestMs + 86400000) {
          fefoCompliant = false;
        }
      }

      let pickedRow = 1;
      let pickedHiddenDefect: { type: string; wrongSkuCode?: string; reason: string } | null = null;
      if (inv && inv.actualQty > 0) {
        if (Number(inv.hiddenDefectQty || 0) > 0) {
          const details = Array.isArray(inv.hiddenDefectDetails) ? [...inv.hiddenDefectDetails] : [];
          pickedHiddenDefect = details.shift() || {
            type: 'EMPTY_BOX',
            reason: 'Thùng rỗng hoàn toàn — không có sản phẩm bên trong',
          };
          inv.hiddenDefectQty = Math.max(0, Number(inv.hiddenDefectQty || 0) - 1);
          inv.hiddenDefectDetails = details.length > 0 ? details : null;
        }
        inv.actualQty = Math.max(0, Number(inv.actualQty) - pickAmount);
        inv.systemQty = Math.max(0, Number(inv.systemQty || 0) - pickAmount);
        await this.invRepo.save(inv);

        if (inv.locationId) {
          const loc = await this.locRepo.findOne({ where: { id: inv.locationId, teamId: order.teamId } });
          if (loc) {
            pickedRow = Number(loc.row || 1);
            const itemsAtLoc = await this.invRepo.find({ where: { teamId: order.teamId, locationId: loc.id } });
            loc.currentLoad = itemsAtLoc.reduce((sum, it) => sum + Number(it.actualQty || 0), 0);
            await this.locRepo.save(loc);
          }
        }
      }

      const allItemsPicked = order.items.every((it) => Number(it.pickedQty || 0) >= Number(it.requiredQty));
      order.status = allItemsPicked ? OrderStatus.PICKED : OrderStatus.PICKING;
      await this.orderRepo.save(order);

      const pickSlackMinutes = Number(order.deadlineSimulationMinute || 0) - currentSimMinute;
      const estimatedAmrSec = Math.round(6 + pickedRow * 2.5 + (Number(tier || inv?.tier || 1) - 1) * 2);

      await this.logger.logDecision({
        roomId,
        teamId: order.teamId,
        userName,
        decisionType: 'ORDER_PICKING',
        simulationMinute: currentSimMinute,
        beforeData: {
          orderCode: order.code,
          priority: order.priority,
          status: beforeStatus,
          skuCode,
          deadlineSimulationMinute: order.deadlineSimulationMinute,
          slackMinutes: pickSlackMinutes,
        },
        commandData: {
          action: 'PICK_SKU_BOXES',
          orderId: order.id,
          orderCode: order.code,
          priority: order.priority,
          skuCode,
          qty: pickAmount,
          locationCode,
          tier: tier ?? inv?.tier ?? 1,
          row: pickedRow,
        },
        afterData: {
          orderCode: order.code,
          status: order.status,
          pickedQty: targetItem.pickedQty,
          requiredQty: targetItem.requiredQty,
          fefoChecked,
          fefoCompliant,
          pickedExpDays,
          earliestExpDays,
          pickedHiddenDefect,
        },
        timeImpactSeconds: estimatedAmrSec,
        note: `Gửi lệnh AMR lấy ${pickAmount} thùng ${skuCode}${locationCode ? ` tại ${locationCode}·T0${tier ?? inv?.tier ?? 1}` : ''} cho đơn ${order.code}${
          !fefoCompliant ? ` ⚠️ Vi phạm FEFO (chọn lô HSD ${pickedExpDays}d thay vì lô cận hạn ${earliestExpDays}d)` : ''
        }`,
      });

      this.gateway.broadcastTeamUpdate(order.teamId, 'order_updated', order);
      this.gateway.broadcastTeamUpdate(order.teamId, 'warehouse_updated', { teamId: order.teamId });
      this.gateway.broadcastTeamUpdate(order.teamId, 'team_notification', {
        title: order.status === OrderStatus.PICKED
          ? `Đã lấy đủ hàng đơn ${order.code}`
          : `Đang lấy hàng đơn ${order.code}`,
        detail: order.status === OrderStatus.PICKED
          ? 'Tất cả sản phẩm đã lên băng chuyền chờ kiểm tra & đóng gói'
          : `Robot lấy ${pickAmount} thùng ${skuCode}${locationCode ? ` từ ${locationCode}` : ''}`,
        tone: order.status === OrderStatus.PICKED ? 'success' : 'info',
      });
      return { ...order, pickedHiddenDefect };
    }

    order.status = OrderStatus.PICKED;
    for (const item of order.items) {
      item.pickedQty = item.requiredQty;
      const inv = await this.invRepo.findOne({ where: { skuCode: item.skuCode, teamId: order.teamId } });
      if (inv && inv.actualQty >= item.requiredQty) {
        inv.actualQty -= item.requiredQty;
        inv.systemQty = Math.max(0, Number(inv.systemQty || 0) - item.requiredQty);
        await this.invRepo.save(inv);
      }
    }
    await this.orderRepo.save(order);

    await this.logger.logDecision({
      roomId,
      teamId: order.teamId,
      userName,
      decisionType: 'ORDER_PICKING',
      simulationMinute: currentSimMinute,
      beforeData: {
        orderCode: order.code,
        priority: order.priority,
        status: beforeStatus,
        deadlineSimulationMinute: order.deadlineSimulationMinute,
        slackMinutes: Number(order.deadlineSimulationMinute || 0) - currentSimMinute,
      },
      commandData: { action: 'PICK_ORDER', orderId: order.id, orderCode: order.code, priority: order.priority },
      afterData: { orderCode: order.code, status: order.status, fefoChecked: false, fefoCompliant: true },
      timeImpactSeconds: 10,
      note: `Hoàn tất lấy hàng cho đơn ${order.code}`,
    });

    this.gateway.broadcastTeamUpdate(order.teamId, 'order_updated', order);
    this.gateway.broadcastTeamUpdate(order.teamId, 'warehouse_updated', { teamId: order.teamId });
    this.gateway.broadcastTeamUpdate(order.teamId, 'team_notification', {
      title: `Đã lấy đủ hàng đơn ${order.code}`,
      detail: 'Hàng đang chuyển ra băng chuyền kiểm tra & đóng gói',
      tone: 'success',
    });
    return order;
  }

  async packOrder(orderId: string, chosenBoxSize: BoxSize, userName: string, roomId: string) {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Đơn hàng không tồn tại');
    if (order.status !== OrderStatus.PICKED) {
      throw new BadRequestException('Đơn hàng phải hoàn thành picking trước khi đóng gói');
    }

    let packagingCost = 5000;
    let greenPenalty = 0;
    let note = 'Đóng gói thành công';

    if (chosenBoxSize === BoxSize.LARGE) {
      packagingCost = 15000;
      greenPenalty = -1.0;
      note = 'Lãng phí vật liệu: Dùng thùng to vượt mức cho đơn hàng nhỏ, tăng chi phí đóng gói!';
    } else if (chosenBoxSize === BoxSize.SMALL) {
      packagingCost = 3000;
    }

    order.chosenBoxSize = chosenBoxSize;
    order.status = OrderStatus.READY_TO_SHIP;
    await this.orderRepo.save(order);

    const currentSimMinute = await this.logger.getCurrentSimMinute(roomId);
    await this.logger.logDecision({
      roomId,
      teamId: order.teamId,
      userName,
      decisionType: 'ORDER_PACKING',
      simulationMinute: currentSimMinute,
      beforeData: { orderCode: order.code, status: 'PICKED' },
      commandData: { action: 'PACK_ORDER', boxSize: chosenBoxSize },
      afterData: { orderCode: order.code, status: order.status, chosenBoxSize },
      costImpact: packagingCost,
      scoreImpact: { green: greenPenalty },
      note,
    });

    await this.scoringService.recalculateTeamScore(order.teamId, currentSimMinute);
    this.gateway.broadcastTeamUpdate(order.teamId, 'order_updated', order);
    return order;
  }
}

