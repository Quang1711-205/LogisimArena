import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { WarehouseLocation } from '../../entities/warehouse-location.entity';
import { InventoryItem, SkuCategory } from '../../entities/inventory.entity';
import { Team } from '../../entities/team.entity';
import { PurchaseOrder, PurchaseOrderStatus } from '../../entities/purchase-order.entity';
import { Order, OrderStatus, OrderPriority } from '../../entities/order.entity';
import { OrderItem } from '../../entities/order-item.entity';
import { DecisionLoggerService } from '../simulation/decision-logger.service';
import { SimulationGateway } from '../realtime/simulation.gateway';
import { SimulationService } from '../simulation/simulation.service';

@Injectable()
export class WarehouseService {
  constructor(
    @InjectRepository(WarehouseLocation) private locRepo: Repository<WarehouseLocation>,
    @InjectRepository(InventoryItem) private invRepo: Repository<InventoryItem>,
    @InjectRepository(Team) private teamRepo: Repository<Team>,
    @InjectRepository(PurchaseOrder) private poRepo: Repository<PurchaseOrder>,
    @InjectRepository(Order) private orderRepo: Repository<Order>,
    @InjectRepository(OrderItem) private orderItemRepo: Repository<OrderItem>,
    private logger: DecisionLoggerService,
    private gateway: SimulationGateway,
    private simulationService: SimulationService,
  ) {}

  async getTeamWarehouse(teamId: string) {
    let locations = await this.locRepo.find({
      where: { teamId },
      order: { row: 'ASC', col: 'ASC' },
    });
    let inventory = await this.invRepo.find({ where: { teamId } });

    const team = await this.teamRepo.findOne({ where: { id: teamId }, relations: ['room'] });
    const cfg = team?.room?.configSnapshot;
    const whCfg = cfg?.warehouse;
    const expectedRows = Number(whCfg?.rows || 4);
    const expectedCols = Number(whCfg?.columns || whCfg?.cols || 5);
    const expectedLocCount = expectedRows * expectedCols;
    const cfgSkuCodes = Array.isArray(cfg?.skus)
      ? Array.from(new Set(cfg.skus.map((s: any) => s.skuCode))).sort().join(',')
      : '';
    const dbSkuCodes = Array.from(new Set(inventory.map((i) => i.skuCode))).sort().join(',');

    if (
      team &&
      (locations.length === 0 ||
        (cfg && locations.length !== expectedLocCount) ||
        (cfgSkuCodes && cfgSkuCodes !== dbSkuCodes))
    ) {
      await this.simulationService.initializeRoomData(team.roomId);
      locations = await this.locRepo.find({
        where: { teamId },
        order: { row: 'ASC', col: 'ASC' },
      });
      inventory = await this.invRepo.find({ where: { teamId } });
    } else if (inventory.some((i) => i.locationId != null)) {
      const logs = await this.logger.getTeamReplayTimeline(teamId);
      const hasStudentAssign = logs.some(
        (l: any) => l.decisionType === 'WAREHOUSE_SLOTTING' || l.decisionType === 'WAREHOUSE_ASSIGN',
      );
      if (!hasStudentAssign) {
        for (const inv of inventory) {
          inv.locationId = null as any;
        }
        await this.invRepo.save(inventory);
        for (const loc of locations) {
          loc.assignedSkuCode = null as any;
          loc.currentLoad = 0;
        }
        await this.locRepo.save(locations);
      }
    }

    return { locations, inventory };
  }

  async assignSkuToLocation(data: {
    roomId: string;
    teamId: string;
    locationId: string;
    skuCode: string;
    userName: string;
    simulationMinute?: number;
    tier?: number;
    quantity?: number;
    skipBroadcast?: boolean;
  }) {
    const loc = await this.locRepo.findOne({ where: { id: data.locationId, teamId: data.teamId } });
    if (!loc) throw new NotFoundException('Vị trí kệ kho không tồn tại');

    const skuItems = await this.invRepo.find({ where: { skuCode: data.skuCode, teamId: data.teamId } });
    const unassignedItems = skuItems.filter((i) => !i.locationId && Number(i.actualQty) > 0);
    const inv = unassignedItems.find((i) => i.inboundQcStatus === 'PASSED_QC');
    if (!inv) {
      if (unassignedItems.length > 0) {
        throw new BadRequestException(
          `Thùng hàng ${data.skuCode} ở Bãi Tập Kết chưa đạt Kiểm soát Chất lượng (KCS Nhập). Vui lòng kiểm định đạt chuẩn trước khi xếp lên kệ!`,
        );
      }
      throw new BadRequestException(`Không còn thùng hàng ${data.skuCode} tại Bãi Tập Kết Nhập để xếp lên kệ!`);
    }

    const beforeState = {
      locationCode: loc.code,
      previousSku: loc.assignedSkuCode,
      currentLoad: loc.currentLoad,
    };

    let timeImpactSeconds = 0;
    let scoreImpact = 0;
    let note = '';

    if ((inv.category === SkuCategory.A || inv.category === 'A' || inv.category === 'CATEGORY_A') && loc.row >= 3) {
      timeImpactSeconds = 45;
      scoreImpact = -2.5;
      note = 'Cảnh báo: Hàng luân chuyển nhanh nhóm A bị xếp ở vị trí xa cửa xuất (Row ' + loc.row + '), làm tăng thời gian picking!';
    } else if ((inv.category === SkuCategory.A || inv.category === 'A' || inv.category === 'CATEGORY_A') && loc.row === 1) {
      timeImpactSeconds = -15;
      scoreImpact = +2.0;
      note = 'Tối ưu: Hàng nhóm A được đặt ngay hàng đầu, giảm thiểu thời gian di chuyển nhặt hàng!';
    }

    const targetTier = Number(data.tier || inv.tier || 1);
    const totalAvail = Math.max(0, Number(inv.actualQty || 0));
    if (totalAvail <= 0) {
      throw new BadRequestException(`Không còn thùng hàng ${data.skuCode} khả dụng để xếp lên kệ!`);
    }

    const itemsAtTargetSlot = await this.invRepo.find({
      where: { teamId: data.teamId, locationId: loc.id, tier: targetTier },
    });
    const occupiedSlotItem = itemsAtTargetSlot.find(
      (i) => i.id !== inv.id && Number(i.actualQty || 0) > 0,
    );
    if (occupiedSlotItem) {
      throw new BadRequestException(
        `Vị trí ${loc.code} (Tầng ${targetTier}) đã chứa 1 thùng (${occupiedSlotItem.skuCode}) — Mỗi ô kệ chỉ chứa tối đa 1 thùng, không xếp lẫn lộn hay chồng lấn!`,
      );
    }

    const moveQty = 1;

    let savedTargetInv: InventoryItem;
    const currentHiddenQty = Math.max(0, Number(inv.hiddenDefectQty || 0));
    const currentHiddenDetails = Array.isArray(inv.hiddenDefectDetails) ? [...inv.hiddenDefectDetails] : [];
    const shouldCarryHiddenDefect =
      currentHiddenQty > 0 && (totalAvail <= currentHiddenQty || Math.random() < currentHiddenQty / totalAvail);
    let carriedDefect: any = null;
    if (shouldCarryHiddenDefect) {
      carriedDefect = currentHiddenDetails.shift() || {
        type: 'EMPTY_BOX',
        reason: 'Thùng rỗng không có sản phẩm bên trong',
      };
    }

    if (totalAvail > moveQty) {
      inv.actualQty = totalAvail - moveQty;
      inv.systemQty = Math.max(0, Number(inv.systemQty || totalAvail) - moveQty);
      if (shouldCarryHiddenDefect) {
        inv.hiddenDefectQty = Math.max(0, currentHiddenQty - 1);
        inv.hiddenDefectDetails = currentHiddenDetails.length > 0 ? currentHiddenDetails : null;
      }
      await this.invRepo.save(inv);

      const splitItem = this.invRepo.create({
        teamId: inv.teamId,
        skuCode: inv.skuCode,
        skuName: inv.skuName,
        category: inv.category,
        locationId: loc.id,
        tier: targetTier,
        expirationDate: inv.expirationDate,
        isDiscounted: inv.isDiscounted,
        systemQty: 1,
        actualQty: 1,
        reservedQty: 0,
        damagedQty: 0,
        unitWeightKg: inv.unitWeightKg,
        unitVolumeL: inv.unitVolumeL,
        shelfLifeDays: inv.shelfLifeDays,
        costPrice: inv.costPrice,
        unitPrice: inv.unitPrice,
        inboundQcStatus: 'PASSED_QC',
        inboundDefectQty: 0,
        hiddenDefectQty: shouldCarryHiddenDefect ? 1 : 0,
        hiddenDefectDetails: shouldCarryHiddenDefect ? [carriedDefect] : null,
        leakedThroughQuickApprove: shouldCarryHiddenDefect ? Boolean(inv.leakedThroughQuickApprove || true) : false,
      });
      savedTargetInv = await this.invRepo.save(splitItem);
    } else {
      inv.locationId = loc.id;
      inv.tier = targetTier;
      inv.actualQty = 1;
      inv.systemQty = 1;
      if (currentHiddenQty > 0) {
        inv.hiddenDefectQty = 1;
        inv.hiddenDefectDetails = [carriedDefect || currentHiddenDetails[0] || { type: 'EMPTY_BOX', reason: 'Thùng rỗng' }];
        inv.leakedThroughQuickApprove = true;
      }
      savedTargetInv = await this.invRepo.save(inv);
    }

    const itemsAtLoc = await this.invRepo.find({ where: { teamId: data.teamId, locationId: loc.id } });
    loc.assignedSkuCode = data.skuCode;
    loc.currentLoad = itemsAtLoc.reduce((sum, item) => sum + Number(item.actualQty || 0), 0);
    loc.tier = targetTier;
    await this.locRepo.save(loc);

    const expirationDaysLeft = savedTargetInv.expirationDate
      ? Math.max(0, Math.round((new Date(savedTargetInv.expirationDate).getTime() - Date.now()) / 86400000))
      : Number(savedTargetInv.shelfLifeDays || 180);

    const afterState = {
      locationCode: loc.code,
      row: Number(loc.row || 1),
      col: Number(loc.col || 1),
      assignedSku: loc.assignedSkuCode,
      category: savedTargetInv.category,
      unitWeightKg: Number(savedTargetInv.unitWeightKg || 1),
      expirationDaysLeft,
      currentLoad: loc.currentLoad,
      tier: targetTier,
      quantity: moveQty,
    };

    const resolvedSimMin =
      data.simulationMinute && data.simulationMinute > 0
        ? data.simulationMinute
        : await this.logger.getCurrentSimMinute(data.roomId);

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'WAREHOUSE_SLOTTING',
      simulationMinute: resolvedSimMin,
      beforeData: beforeState,
      commandData: { skuCode: data.skuCode, locationCode: loc.code, row: Number(loc.row || 1), col: Number(loc.col || 1), tier: targetTier, quantity: moveQty },
      afterData: afterState,
      timeImpactSeconds,
      scoreImpact: { warehouse: scoreImpact },
      note: note || `Xếp 1 thùng ${data.skuCode} lên vị trí ${loc.code}·T0${targetTier}`,
    });

    if (!data.skipBroadcast) {
      this.gateway.broadcastTeamUpdate(data.teamId, 'warehouse_updated', {
        location: loc,
        inventory: savedTargetInv,
        note,
      });
      this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
        title: `Đã xếp hàng lên kệ: ${data.skuCode}`,
        detail: `${moveQty} thùng vào vị trí ${loc.code} · Tầng ${targetTier}`,
        tone: 'success',
      });
    }

    return { success: true, location: loc, inventory: savedTargetInv, note, timeImpactSeconds };
  }

  async assignBatchSkusToLocations(data: {
    roomId: string;
    teamId: string;
    userName: string;
    simulationMinute?: number;
    assignments: { locationId: string; skuCode: string; tier?: number; quantity?: number }[];
  }) {
    const results: any[] = [];
    for (const item of data.assignments || []) {
      const res = await this.assignSkuToLocation({
        roomId: data.roomId,
        teamId: data.teamId,
        locationId: item.locationId,
        skuCode: item.skuCode,
        tier: item.tier,
        quantity: item.quantity,
        userName: data.userName,
        simulationMinute: data.simulationMinute,
        skipBroadcast: true,
      });
      results.push(res);
    }
    const warehouse = await this.getTeamWarehouse(data.teamId);
    if (results.length > 0) {
      this.gateway.broadcastTeamUpdate(data.teamId, 'warehouse_updated', {
        batchCount: results.length,
      });
      const skuSummary = Array.from(new Set((data.assignments || []).map((a) => a.skuCode))).join(', ');
      this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
        title: `Đã xếp xong ${results.length} thùng lên kệ`,
        detail: `${skuSummary} đã chuyển từ bãi nhập vào kệ lưu trữ`,
        tone: 'success',
      });
    }
    return {
      success: true,
      count: results.length,
      results,
      ...warehouse,
    };
  }

  async createPurchaseOrder(data: {
    teamId: string;
    roomId: string;
    skuCode: string;
    skuName: string;
    quantity: number;
    supplierName: string;
    unitPrice: number;
    lotFee: number;
    totalCost: number;
    leadTimeSeconds: number;
    targetRackCodes?: string[];
    requestedBy: string;
  }) {
    const count = await this.poRepo.count({ where: { teamId: data.teamId } });
    const po = this.poRepo.create({
      teamId: data.teamId,
      roomId: data.roomId,
      orderNumber: count + 1,
      skuCode: data.skuCode,
      skuName: data.skuName,
      quantity: data.quantity,
      supplierName: data.supplierName,
      unitPrice: data.unitPrice,
      lotFee: data.lotFee,
      totalCost: data.totalCost,
      leadTimeSeconds: data.leadTimeSeconds,
      remainingSeconds: data.leadTimeSeconds,
      status: PurchaseOrderStatus.PENDING,
      targetRackCodes: data.targetRackCodes || [],
      requestedBy: data.requestedBy,
    });
    const saved = await this.poRepo.save(po);

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.requestedBy,
      decisionType: 'PURCHASE_ORDER_CREATE',
      simulationMinute: 0,
      beforeData: null,
      commandData: { poId: saved.id, sku: saved.skuCode, qty: saved.quantity, cost: saved.totalCost },
      afterData: { status: saved.status },
      costImpact: 0,
      timeImpactSeconds: 0,
      scoreImpact: {},
      note: `Tạo yêu cầu nhập lô #${saved.orderNumber} ${saved.skuCode} ×${saved.quantity} (${saved.supplierName}) - Chờ Role 3 duyệt chi`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'purchase_order_created', saved);
    return saved;
  }

  async getTeamPurchaseOrders(teamId: string) {
    return await this.poRepo.find({
      where: { teamId },
      order: { orderNumber: 'DESC' },
    });
  }

  async respondPurchaseOrder(poId: string, action: 'APPROVE' | 'REJECT', userName: string, roomId: string) {
    const po = await this.poRepo.findOne({ where: { id: poId } });
    if (!po) throw new NotFoundException('Yêu cầu nhập hàng không tồn tại');
    if (po.status !== PurchaseOrderStatus.PENDING) {
      throw new BadRequestException('Yêu cầu đã được xử lý trước đó');
    }

    const team = await this.teamRepo.findOne({ where: { id: po.teamId } });
    if (!team) throw new NotFoundException('Đội không tồn tại');

    if (action === 'APPROVE') {
      if (Number(team.budget) < Number(po.totalCost)) {
        throw new BadRequestException(
          `Ngân sách hiện tại (${Number(team.budget).toLocaleString()}đ) không đủ duyệt chi ${Number(po.totalCost).toLocaleString()}đ`,
        );
      }

      team.budget = Number(team.budget) - Number(po.totalCost);
      team.totalCost = Number(team.totalCost) + Number(po.totalCost);
      await this.teamRepo.save(team);

      po.status = PurchaseOrderStatus.TRANSIT;
      po.approvedBy = userName;
      await this.poRepo.save(po);

      setTimeout(async () => {
        try {
          const currentPo = await this.poRepo.findOne({ where: { id: po.id } });
          if (!currentPo || currentPo.status !== PurchaseOrderStatus.TRANSIT) return;

          await this.deliverPoToInboundStaging(currentPo);
        } catch (e) {
          console.error('Error delivering inbound PO', e);
        }
      }, Math.max(1, po.leadTimeSeconds) * 1000);

      await this.logger.logDecision({
        roomId,
        teamId: po.teamId,
        userName,
        decisionType: 'PURCHASE_ORDER_APPROVE',
        simulationMinute: 0,
        beforeData: { budget: Number(team.budget) + Number(po.totalCost) },
        commandData: { poId: po.id, action: 'APPROVE' },
        afterData: { budget: Number(team.budget), status: po.status },
        costImpact: Number(po.totalCost),
        timeImpactSeconds: 0,
        scoreImpact: {},
        note: `Duyệt chi ${Number(po.totalCost).toLocaleString()}đ cho lô hàng #${po.orderNumber}`,
      });
    } else {
      po.status = PurchaseOrderStatus.REJECTED;
      po.approvedBy = userName;
      await this.poRepo.save(po);

      await this.logger.logDecision({
        roomId,
        teamId: po.teamId,
        userName,
        decisionType: 'PURCHASE_ORDER_REJECT',
        simulationMinute: 0,
        beforeData: null,
        commandData: { poId: po.id, action: 'REJECT' },
        afterData: { status: po.status },
        costImpact: 0,
        timeImpactSeconds: 0,
        scoreImpact: {},
        note: `Từ chối duyệt chi lô hàng #${po.orderNumber}`,
      });
    }

    this.gateway.broadcastTeamUpdate(po.teamId, 'purchase_order_updated', po);
    this.gateway.broadcastTeamUpdate(po.teamId, 'team_budget_updated', team);
    return po;
  }

  async auditInventory(data: { teamId: string; roomId: string; skuCode: string; actualCount: number; userName: string }) {
    const inv = await this.invRepo.findOne({ where: { skuCode: data.skuCode, teamId: data.teamId } });
    if (!inv) throw new NotFoundException('Không tìm thấy sản phẩm trong kho');

    const beforeSystem = inv.systemQty;
    const diff = beforeSystem - data.actualCount;
    let lossAmount = 0;

    const team = await this.teamRepo.findOne({ where: { id: data.teamId } });

    if (diff > 0) {
      lossAmount = diff * Number(inv.unitPrice);
      if (team) {
        team.totalCost = Number(team.totalCost) + lossAmount;
        team.profit = Number(team.profit) - lossAmount;
        await this.teamRepo.save(team);
      }
    }

    inv.systemQty = data.actualCount;
    inv.actualQty = data.actualCount;
    await this.invRepo.save(inv);

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'INVENTORY_CYCLE_COUNT',
      simulationMinute: 0,
      beforeData: { systemQty: beforeSystem, actualQty: inv.actualQty },
      commandData: { skuCode: data.skuCode, newCount: data.actualCount },
      afterData: { systemQty: inv.systemQty, lossAmount },
      costImpact: lossAmount,
      timeImpactSeconds: 0,
      scoreImpact: {},
      note:
        diff > 0
          ? `Kiểm kê SKU ${data.skuCode}: Thiếu ${diff} thùng - Ghi nhận hao hụt ${lossAmount.toLocaleString()}đ`
          : `Kiểm kê SKU ${data.skuCode}: Cân bằng sổ sách khớp thực tế ${data.actualCount} thùng`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'warehouse_updated', { inventory: inv });
    if (team) this.gateway.broadcastTeamUpdate(data.teamId, 'team_budget_updated', team);
    return { success: true, inventory: inv, lossAmount };
  }

  async handleExpiryItem(data: {
    teamId: string;
    roomId: string;
    skuCode: string;
    action: 'DISCOUNT_50' | 'DISCARD';
    userName: string;
  }) {
    const inv = await this.invRepo.findOne({ where: { skuCode: data.skuCode, teamId: data.teamId } });
    if (!inv) throw new NotFoundException('Sản phẩm không tồn tại');

    const team = await this.teamRepo.findOne({ where: { id: data.teamId } });
    let note = '';
    let costImpact = 0;

    if (data.action === 'DISCOUNT_50') {
      inv.unitPrice = Number(inv.unitPrice) * 0.5;
      inv.isDiscounted = true;
      await this.invRepo.save(inv);
      note = `Áp dụng giảm giá 50% cho SKU ${data.skuCode} sắp hết hạn`;
    } else {
      costImpact = Number(inv.unitPrice) * inv.actualQty;
      inv.actualQty = 0;
      inv.systemQty = 0;
      await this.invRepo.save(inv);
      if (team) {
        team.totalCost = Number(team.totalCost) + costImpact;
        team.profit = Number(team.profit) - costImpact;
        await this.teamRepo.save(team);
      }
      note = `Tiêu hủy toàn bộ lô hàng ${data.skuCode} hết hạn - Thiệt hại ${costImpact.toLocaleString()}đ`;
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'EXPIRY_DISPOSAL',
      simulationMinute: 0,
      beforeData: null,
      commandData: { skuCode: data.skuCode, action: data.action },
      afterData: { newPrice: inv.unitPrice, actualQty: inv.actualQty },
      costImpact,
      timeImpactSeconds: 0,
      scoreImpact: {},
      note,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'warehouse_updated', { inventory: inv });
    if (team) this.gateway.broadcastTeamUpdate(data.teamId, 'team_budget_updated', team);
    return { success: true, inventory: inv, note };
  }

  async unstickAmr(data: { teamId: string; roomId: string; amrId: number; amrName: string; userName: string }) {
    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'UNSTICK_AMR',
      simulationMinute: 0,
      beforeData: { amrName: data.amrName, status: 'STUCK' },
      commandData: { amrId: data.amrId },
      afterData: { status: 'NORMAL' },
      costImpact: 0,
      timeImpactSeconds: 0,
      scoreImpact: {},
      note: `Gỡ kẹt giao thông thành công cho ${data.amrName}`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'amr_unstick', { amrId: data.amrId, amrName: data.amrName });
    return { success: true, message: `Đã gỡ kẹt cho ${data.amrName}` };
  }

  async handleDefectCargo(data: {
    teamId: string;
    roomId: string;
    skuCode: string;
    action: 'REPACK' | 'RETURN_TO_SHELF' | 'DISCARD';
    rackCode?: string;
    userName: string;
    leakedFromRole1?: boolean;
    defectType?: string;
    defectReason?: string;
  }) {
    const team = await this.teamRepo.findOne({ where: { id: data.teamId } });
    let fee = 0;
    let note = '';
    const decisionType = 'DEFECT_HANDLING';

    if (data.action === 'REPACK') {
      fee = 30000;
      if (team) {
        team.budget = Number(team.budget) - fee;
        team.totalCost = Number(team.totalCost) + fee;
        team.profit = Number(team.revenue) - Number(team.totalCost);
        await this.teamRepo.save(team);
      }
      note = `Role 4 cách ly & xử lý kiện lỗi ${data.skuCode} tại KCS băng chuyền (-30.000đ)${
        data.leakedFromRole1 ? ` [Bắt lỗi lọt từ KCS nhập Role 1: ${data.defectReason || data.defectType || 'Hàng lỗi'}]` : ''
      }`;
    } else if (data.action === 'RETURN_TO_SHELF') {
      fee = 0;
      const shelfItems = await this.invRepo.find({ where: { teamId: data.teamId, skuCode: data.skuCode } });
      const targetInv = shelfItems.find((i) => Boolean(i.locationId)) || shelfItems[0];
      if (targetInv) {
        targetInv.actualQty = Number(targetInv.actualQty || 0) + 1;
        targetInv.damagedQty = Number(targetInv.damagedQty || 0) + 1;
        await this.invRepo.save(targetInv);
        this.gateway.broadcastTeamUpdate(data.teamId, 'warehouse_updated', { inventory: targetInv });
      }
      note = `Role 4 tách kiện lỗi ${data.skuCode} hoàn trả về Kho Khu 1 (${data.rackCode || 'Kiểm kê'})${
        data.leakedFromRole1 ? ` [Bắt lỗi lọt từ KCS nhập Role 1: ${data.defectReason || data.defectType || 'Hàng lỗi'}]` : ''
      }`;
    } else {
      fee = 50000;
      if (team) {
        team.budget = Number(team.budget) - fee;
        team.totalCost = Number(team.totalCost) + fee;
        team.profit = Number(team.revenue) - Number(team.totalCost);
        await this.teamRepo.save(team);
      }
      note = `Role 4 hủy bỏ kiện lỗi ${data.skuCode} tại KCS xuất (-50.000đ) và phát lệnh lấy kiện mới thay thế${
        data.leakedFromRole1 ? ` [Bắt lỗi lọt từ KCS nhập Role 1: ${data.defectReason || data.defectType || 'Hàng lỗi'}]` : ''
      }`;
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType,
      beforeData: null,
      commandData: {
        skuCode: data.skuCode,
        action: data.action,
        rackCode: data.rackCode,
        leakedFromRole1: Boolean(data.leakedFromRole1),
        defectType: data.defectType || null,
        defectReason: data.defectReason || null,
      },
      afterData: {
        fee,
        leakedFromRole1: Boolean(data.leakedFromRole1),
        defectType: data.defectType || null,
      },
      costImpact: fee,
      timeImpactSeconds: 0,
      scoreImpact: {},
      note,
    });

    if (team) this.gateway.broadcastTeamUpdate(data.teamId, 'team_budget_updated', team);
    return { success: true, fee, note, action: data.action };
  }

  async createPickingOrder(data: {
    teamId: string;
    roomId: string;
    skuCode: string;
    quantity: number;
    allocatedSlots: string[];
    userName: string;
  }) {
    const count = await this.orderRepo.count({ where: { teamId: data.teamId } });
    const inv = await this.invRepo.findOne({ where: { skuCode: data.skuCode, teamId: data.teamId } });
    const unitPrice = inv ? Number(inv.unitPrice) : 100000;
    const sellingPrice = Math.round(unitPrice * 1.35);

    const order = this.orderRepo.create({
      teamId: data.teamId,
      code: `ORD-3D-${String(count + 1).padStart(3, '0')}`,
      priority: OrderPriority.NORMAL,
      status: OrderStatus.NEW,
      deadlineSimulationMinute: 45,
      totalValue: sellingPrice * data.quantity,
      cogs: unitPrice * data.quantity,
      penaltyValue: 50000,
      deliveryZone: 'Khu vực nội thành',
      customerName: 'Khách hàng đặt trực tiếp',
      allocatedSlots: data.allocatedSlots,
      pickedCount: 0,
      stagedCount: 0,
      shippedCount: 0,
    });
    const savedOrder = await this.orderRepo.save(order);

    const item = this.orderItemRepo.create({
      orderId: savedOrder.id,
      skuCode: data.skuCode,
      skuName: inv ? inv.skuName : data.skuCode,
      requiredQty: data.quantity,
      pickedQty: 0,
      unitPrice: unitPrice,
    });
    await this.orderItemRepo.save(item);

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'CREATE_PICKING_ORDER',
      simulationMinute: 0,
      beforeData: null,
      commandData: { orderCode: savedOrder.code, sku: data.skuCode, qty: data.quantity, slots: data.allocatedSlots },
      afterData: { orderId: savedOrder.id },
      costImpact: 0,
      timeImpactSeconds: 0,
      scoreImpact: {},
      note: `Tạo đơn lấy hàng #${savedOrder.code} (${data.skuCode} ×${data.quantity}) - Chỉ định ô ${data.allocatedSlots.join(', ')}`,
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'order_updated', savedOrder);
    return savedOrder;
  }

  async respondCustomerOrder(orderId: string, action: 'ACCEPT' | 'REJECT', userName: string, roomId: string) {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Đơn hàng không tồn tại');

    const team = await this.teamRepo.findOne({ where: { id: order.teamId } });

    if (action === 'ACCEPT') {
      order.status = OrderStatus.NEW;
      await this.orderRepo.save(order);

      await this.logger.logDecision({
        roomId,
        teamId: order.teamId,
        userName,
        decisionType: 'ACCEPT_CUSTOMER_ORDER',
        simulationMinute: 0,
        beforeData: null,
        commandData: { orderId, action: 'ACCEPT' },
        afterData: { status: order.status },
        costImpact: 0,
        timeImpactSeconds: 0,
        scoreImpact: {},
        note: `Tiếp nhận đơn hàng ${order.code} từ ${order.customerName}`,
      });
    } else {
      order.status = OrderStatus.CANCELLED;
      const penalty = 20000;
      order.penaltyValue = penalty;
      await this.orderRepo.save(order);

      if (team) {
        team.budget = Number(team.budget) - penalty;
        team.totalCost = Number(team.totalCost) + penalty;
        team.profit = Number(team.profit) - penalty;
        await this.teamRepo.save(team);
      }

      await this.logger.logDecision({
        roomId,
        teamId: order.teamId,
        userName,
        decisionType: 'REJECT_CUSTOMER_ORDER',
        simulationMinute: 0,
        beforeData: null,
        commandData: { orderId, action: 'REJECT' },
        afterData: { status: order.status, penalty },
        costImpact: penalty,
        timeImpactSeconds: 0,
        scoreImpact: {},
        note: `Từ chối đơn hàng ${order.code} từ ${order.customerName} - Bị phạt uy tín 20.000đ`,
      });
    }

    this.gateway.broadcastTeamUpdate(order.teamId, 'order_updated', order);
    if (team) this.gateway.broadcastTeamUpdate(order.teamId, 'team_budget_updated', team);
    return order;
  }

  async getTeamFinancialReport(teamId: string) {
    const team = await this.teamRepo.findOne({ where: { id: teamId } });
    const orders = await this.orderRepo.find({ where: { teamId } });
    const delivered = orders.filter((o) => o.status === OrderStatus.DELIVERED);
    const revenue = delivered.reduce((sum, o) => sum + Number(o.totalValue), 0);
    const cogs = delivered.reduce((sum, o) => sum + Number(o.cogs || 0), 0);
    const freight = delivered.reduce((sum, o) => sum + Number(o.freightCost || 0), 0);
    const penalties = orders.reduce((sum, o) => sum + Number(o.penaltyValue || 0), 0);
    const grossMargin = revenue - cogs;
    const netProfit = grossMargin - freight - penalties;

    return {
      cashBalance: team ? Number(team.budget) : 20000000,
      revenue,
      cogs,
      grossMargin,
      freightCost: freight,
      penalties,
      netProfit,
      ordersDeliveredCount: delivered.length,
      ordersTotalCount: orders.length,
    };
  }

  private async deliverPoToInboundStaging(
    currentPo: PurchaseOrder,
    category: SkuCategory = SkuCategory.B,
  ) {
    currentPo.status = PurchaseOrderStatus.DELIVERED;
    await this.poRepo.save(currentPo);

    let inv = await this.invRepo.findOne({
      where: {
        skuCode: currentPo.skuCode,
        teamId: currentPo.teamId,
        locationId: IsNull(),
        inboundQcStatus: 'PENDING_QC',
      },
    });
    if (inv) {
      inv.actualQty += currentPo.quantity;
      inv.systemQty += currentPo.quantity;
      inv.inboundQcStatus = 'PENDING_QC';
      inv = await this.invRepo.save(inv);
    } else {
      inv = await this.invRepo.save(
        this.invRepo.create({
          teamId: currentPo.teamId,
          skuCode: currentPo.skuCode,
          skuName: currentPo.skuName,
          actualQty: currentPo.quantity,
          systemQty: currentPo.quantity,
          locationId: null as any,
          inboundQcStatus: 'PENDING_QC',
          inboundDefectQty: 0,
          category,
          unitPrice: currentPo.unitPrice,
          shelfLifeDays: 180,
          expirationDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
        }),
      );
    }

    this.gateway.broadcastTeamUpdate(currentPo.teamId, 'inbound_delivered', {
      po: currentPo,
      inventory: inv,
    });
    return inv;
  }

  async createDirectInboundPurchase(data: {
    roomId: string;
    teamId: string;
    supplierName: string;
    leadTimeSeconds?: number;
    autoDeliver?: boolean;
    userName: string;
    items: Array<{ skuCode: string; skuName: string; quantity: number; unitPrice: number; category?: SkuCategory }>;
  }) {
    const validItems = (data.items || []).filter((it) => it && it.skuCode && Number(it.quantity) > 0);
    if (validItems.length === 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 1 mặt hàng với số lượng > 0');
    }

    const team = await this.teamRepo.findOne({ where: { id: data.teamId } });
    if (!team) throw new NotFoundException('Đội không tồn tại');

    const totalCost = validItems.reduce(
      (sum, it) => sum + Number(it.quantity) * Number(it.unitPrice || 0),
      0,
    );
    const shouldDeliver = data.autoDeliver !== false;

    if (shouldDeliver && Number(team.budget) < totalCost) {
      throw new BadRequestException(
        `Ngân sách hiện tại (${Number(team.budget).toLocaleString()}đ) không đủ để nhập lô hàng ${totalCost.toLocaleString()}đ`,
      );
    }

    if (shouldDeliver) {
      team.budget = Number(team.budget) - totalCost;
      team.totalCost = Number(team.totalCost) + totalCost;
      team.profit = Number(team.revenue) - Number(team.totalCost);
      await this.teamRepo.save(team);
    }

    let count = await this.poRepo.count({ where: { teamId: data.teamId } });
    const createdPos: PurchaseOrder[] = [];
    const createdInvs: InventoryItem[] = [];

    for (const item of validItems) {
      count++;
      const qty = Math.floor(Number(item.quantity));
      const unitPrice = Number(item.unitPrice || 0);
      const po = this.poRepo.create({
        teamId: data.teamId,
        roomId: data.roomId,
        orderNumber: count,
        skuCode: item.skuCode,
        skuName: item.skuName || item.skuCode,
        quantity: qty,
        unitPrice,
        totalCost: qty * unitPrice,
        supplierName: data.supplierName || 'NCC Chiến Lược Kho',
        leadTimeSeconds: data.leadTimeSeconds || 3,
        remainingSeconds: data.leadTimeSeconds || 3,
        status: shouldDeliver ? PurchaseOrderStatus.DELIVERED : PurchaseOrderStatus.PENDING,
        requestedBy: data.userName,
        approvedBy: shouldDeliver ? data.userName : undefined,
      });
      const savedPo = await this.poRepo.save(po);
      createdPos.push(savedPo);

      if (shouldDeliver) {
        const inv = await this.deliverPoToInboundStaging(savedPo, item.category || SkuCategory.B);
        createdInvs.push(inv);
      }
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'INBOUND_PURCHASE',
      simulationMinute: 0,
      beforeData: { budget: shouldDeliver ? Number(team.budget) + totalCost : Number(team.budget) },
      commandData: { supplier: data.supplierName, items: validItems, autoDeliver: shouldDeliver },
      afterData: { budget: Number(team.budget), poCount: createdPos.length },
      costImpact: shouldDeliver ? totalCost : 0,
      timeImpactSeconds: 0,
      scoreImpact: {},
      note: shouldDeliver
        ? `Nhập kho ${validItems.reduce((s, i) => s + Number(i.quantity), 0)} thùng từ ${data.supplierName} (-${totalCost.toLocaleString()}đ) -> Bãi tập kết nhập`
        : `Gửi yêu cầu duyệt nhập ${validItems.length} SKU (${totalCost.toLocaleString()}đ) từ ${data.supplierName}`,
    });

    if (shouldDeliver) {
      this.gateway.broadcastTeamUpdate(data.teamId, 'team_budget_updated', team);
    }

    return {
      purchaseOrders: createdPos,
      inventoryItems: createdInvs,
      team,
      totalCost,
      delivered: shouldDeliver,
    };
  }

  private async upsertUnassignedQcRow(
    sourceInv: InventoryItem,
    targetStatus: 'PASSED_QC' | 'FAILED_QC',
    addQty: number,
    options?: {
      defectQtyDelta?: number;
      carriedHiddenDefects?: any[];
      markLeaked?: boolean;
    },
  ): Promise<InventoryItem> {
    const qtyToAdd = Math.max(0, Math.floor(addQty));
    const carried = Array.isArray(options?.carriedHiddenDefects) ? options!.carriedHiddenDefects : [];
    const existing = await this.invRepo.findOne({
      where: {
        teamId: sourceInv.teamId,
        skuCode: sourceInv.skuCode,
        locationId: IsNull(),
        inboundQcStatus: targetStatus,
      },
    });

    if (existing) {
      existing.actualQty = Number(existing.actualQty || 0) + qtyToAdd;
      existing.systemQty = Number(existing.systemQty || 0) + qtyToAdd;
      if (targetStatus === 'FAILED_QC') {
        existing.inboundDefectQty = Number(existing.inboundDefectQty || 0) + (options?.defectQtyDelta ?? qtyToAdd);
      }
      if (carried.length > 0) {
        const prevDetails = Array.isArray(existing.hiddenDefectDetails) ? existing.hiddenDefectDetails : [];
        existing.hiddenDefectDetails = [...prevDetails, ...carried];
        existing.hiddenDefectQty = Number(existing.hiddenDefectQty || 0) + carried.length;
        if (options?.markLeaked) {
          existing.leakedThroughQuickApprove = true;
        }
      }
      return await this.invRepo.save(existing);
    }

    const created = this.invRepo.create({
      teamId: sourceInv.teamId,
      skuCode: sourceInv.skuCode,
      skuName: sourceInv.skuName,
      category: sourceInv.category,
      locationId: null as any,
      tier: sourceInv.tier || 1,
      expirationDate: sourceInv.expirationDate,
      isDiscounted: sourceInv.isDiscounted,
      systemQty: qtyToAdd,
      actualQty: qtyToAdd,
      reservedQty: 0,
      damagedQty: 0,
      unitWeightKg: sourceInv.unitWeightKg,
      unitVolumeL: sourceInv.unitVolumeL,
      shelfLifeDays: sourceInv.shelfLifeDays,
      costPrice: sourceInv.costPrice,
      unitPrice: sourceInv.unitPrice,
      inboundQcStatus: targetStatus,
      inboundDefectQty: targetStatus === 'FAILED_QC' ? (options?.defectQtyDelta ?? qtyToAdd) : 0,
      hiddenDefectQty: carried.length,
      hiddenDefectDetails: carried.length > 0 ? carried : null,
      leakedThroughQuickApprove: Boolean(options?.markLeaked && carried.length > 0),
    });
    return await this.invRepo.save(created);
  }

  async inspectInboundQc(data: {
    teamId: string;
    roomId: string;
    skuCodes?: string[];
    userName: string;
    manualOutcome?: {
      status: 'PASSED_QC' | 'FAILED_QC';
      defectQty?: number;
      countedQty?: number;
      rfidVerified?: boolean;
      quickApprove?: boolean;
      singleBox?: boolean;
      boxHadHiddenDefect?: boolean;
      reason?: string;
    };
  }) {
    const allUnassigned = await this.invRepo.find({
      where: { teamId: data.teamId, locationId: IsNull() },
    });
    const targets = allUnassigned.filter(
      (i) =>
        Number(i.actualQty || 0) > 0 &&
        i.inboundQcStatus !== 'PASSED_QC' &&
        (!data.skuCodes || data.skuCodes.length === 0 || data.skuCodes.includes(i.skuCode)),
    );

    const isQuickApprove =
      !data.manualOutcome || Boolean(data.manualOutcome.quickApprove);
    const isSingleBox = !isQuickApprove && Boolean(data.manualOutcome?.singleBox !== false);

    const results: Array<{
      skuCode: string;
      skuName: string;
      status: string;
      inspectedQty: number;
      remainingPendingQty: number;
      defectQty: number;
      caughtHiddenDefect?: boolean;
      leakedDefectQty?: number;
      reason?: string;
    }> = [];
    let totalLeakedDefectQty = 0;

    for (const inv of targets) {
      const currentQty = Math.max(0, Number(inv.actualQty || 0));
      if (currentQty <= 0) continue;
      const hiddenDetails = Array.isArray(inv.hiddenDefectDetails) ? [...inv.hiddenDefectDetails] : [];
      const hiddenCount = Math.max(0, Number(inv.hiddenDefectQty || hiddenDetails.length || 0));

      if (isQuickApprove) {
        const existingPassed = await this.invRepo.findOne({
          where: {
            teamId: inv.teamId,
            skuCode: inv.skuCode,
            locationId: IsNull(),
            inboundQcStatus: 'PASSED_QC',
          },
        });
        if (existingPassed && existingPassed.id !== inv.id) {
          existingPassed.actualQty = Number(existingPassed.actualQty || 0) + currentQty;
          existingPassed.systemQty = Number(existingPassed.systemQty || 0) + currentQty;
          if (hiddenCount > 0) {
            const prevDetails = Array.isArray(existingPassed.hiddenDefectDetails)
              ? existingPassed.hiddenDefectDetails
              : [];
            existingPassed.hiddenDefectDetails = [...prevDetails, ...hiddenDetails];
            existingPassed.hiddenDefectQty = Number(existingPassed.hiddenDefectQty || 0) + hiddenCount;
            existingPassed.leakedThroughQuickApprove = true;
            totalLeakedDefectQty += hiddenCount;
          }
          await this.invRepo.save(existingPassed);
          await this.invRepo.remove(inv);
        } else {
          inv.inboundQcStatus = 'PASSED_QC';
          inv.inboundDefectQty = 0;
          if (hiddenCount > 0) {
            inv.leakedThroughQuickApprove = true;
            totalLeakedDefectQty += hiddenCount;
          }
          await this.invRepo.save(inv);
        }
        results.push({
          skuCode: inv.skuCode,
          skuName: inv.skuName,
          status: 'PASSED_QC',
          inspectedQty: currentQty,
          remainingPendingQty: 0,
          defectQty: 0,
          leakedDefectQty: hiddenCount,
        });
        continue;
      }

      const isFailed =
        data.manualOutcome!.status === 'FAILED_QC' && Number(data.manualOutcome!.defectQty || 0) > 0;

      if (isFailed) {
        const defectCount = Math.min(currentQty, Math.max(1, Number(data.manualOutcome!.defectQty || 1)));
        const remainingQty = Math.max(0, currentQty - defectCount);
        const takeHidden =
          data.manualOutcome?.boxHadHiddenDefect === false
            ? []
            : hiddenDetails.splice(0, Math.min(defectCount, hiddenCount));
        const nextHiddenQty = Math.max(0, hiddenCount - takeHidden.length);

        if (remainingQty > 0) {
          inv.actualQty = remainingQty;
          inv.systemQty = Math.max(remainingQty, Number(inv.systemQty || currentQty) - defectCount);
          inv.hiddenDefectQty = nextHiddenQty;
          inv.hiddenDefectDetails = hiddenDetails.length > 0 ? hiddenDetails : null;
          inv.inboundQcStatus = 'PENDING_QC';
          await this.invRepo.save(inv);
          await this.upsertUnassignedQcRow(inv, 'FAILED_QC', defectCount, {
            defectQtyDelta: defectCount,
            carriedHiddenDefects: takeHidden,
          });
        } else {
          inv.inboundQcStatus = 'FAILED_QC';
          inv.inboundDefectQty = defectCount;
          await this.invRepo.save(inv);
        }

        results.push({
          skuCode: inv.skuCode,
          skuName: inv.skuName,
          status: 'FAILED_QC',
          inspectedQty: defectCount,
          remainingPendingQty: remainingQty,
          defectQty: defectCount,
          caughtHiddenDefect: takeHidden.length > 0 || hiddenCount > 0,
          reason:
            data.manualOutcome!.reason ||
            'Phát hiện thùng lỗi khi mở nắp kiểm tra & quét RFID thủ công',
        });
      } else {
        const passQty = isSingleBox ? 1 : currentQty;
        const actualPassQty = Math.min(currentQty, passQty);
        const remainingQty = Math.max(0, currentQty - actualPassQty);

        const missedDefectOnThisBox =
          Boolean(data.manualOutcome?.boxHadHiddenDefect) && hiddenCount > 0;
        const carriedDefects = missedDefectOnThisBox
          ? hiddenDetails.splice(0, Math.min(actualPassQty, hiddenCount))
          : !isSingleBox && hiddenCount > 0
            ? hiddenDetails.splice(0, hiddenCount)
            : [];
        const leakedNow = carriedDefects.length;
        if (leakedNow > 0) {
          totalLeakedDefectQty += leakedNow;
        }
        const nextHiddenQty = Math.max(0, hiddenCount - leakedNow);

        if (remainingQty > 0) {
          inv.actualQty = remainingQty;
          inv.systemQty = Math.max(remainingQty, Number(inv.systemQty || currentQty) - actualPassQty);
          inv.inboundQcStatus = 'PENDING_QC';
          inv.hiddenDefectQty = nextHiddenQty;
          inv.hiddenDefectDetails = hiddenDetails.length > 0 ? hiddenDetails : null;
          await this.invRepo.save(inv);
          await this.upsertUnassignedQcRow(inv, 'PASSED_QC', actualPassQty, {
            carriedHiddenDefects: carriedDefects,
            markLeaked: leakedNow > 0,
          });
        } else {
          const existingPassed = await this.invRepo.findOne({
            where: {
              teamId: inv.teamId,
              skuCode: inv.skuCode,
              locationId: IsNull(),
              inboundQcStatus: 'PASSED_QC',
            },
          });
          if (existingPassed && existingPassed.id !== inv.id) {
            await this.upsertUnassignedQcRow(inv, 'PASSED_QC', actualPassQty, {
              carriedHiddenDefects: carriedDefects,
              markLeaked: leakedNow > 0,
            });
            await this.invRepo.remove(inv);
          } else {
            inv.inboundQcStatus = 'PASSED_QC';
            inv.inboundDefectQty = 0;
            inv.hiddenDefectQty = leakedNow;
            inv.hiddenDefectDetails = carriedDefects.length > 0 ? carriedDefects : null;
            if (leakedNow > 0) inv.leakedThroughQuickApprove = true;
            await this.invRepo.save(inv);
          }
        }

        results.push({
          skuCode: inv.skuCode,
          skuName: inv.skuName,
          status: 'PASSED_QC',
          inspectedQty: actualPassQty,
          remainingPendingQty: remainingQty,
          defectQty: 0,
          leakedDefectQty: leakedNow,
          reason: `Đã mở thùng & quét RFID xác nhận đạt chuẩn ${actualPassQty} thùng (còn ${remainingQty} thùng chờ KCS)`,
        });
      }
    }

    const passedCount = results.filter((r) => r.status === 'PASSED_QC').length;
    const failedCount = results.filter((r) => r.status === 'FAILED_QC').length;
    const totalInspectedBoxes = results.reduce((s, r) => s + r.inspectedQty, 0);

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'INBOUND_QC_INSPECT',
      beforeData: null,
      commandData: {
        skuCodes: targets.map((t) => t.skuCode),
        quickApprove: isQuickApprove,
        singleBox: isSingleBox,
        inspectedBoxes: totalInspectedBoxes,
        rfidVerified: Boolean(data.manualOutcome?.rfidVerified && !isQuickApprove),
      },
      afterData: {
        results,
        quickApprove: isQuickApprove,
        singleBox: isSingleBox,
        leakedDefectQty: totalLeakedDefectQty,
      },
      costImpact: 0,
      timeImpactSeconds: 0,
      scoreImpact: { warehouse: passedCount > 0 ? 1 : 0 },
      note: isQuickApprove
        ? `Duyệt KCS nhanh ${totalInspectedBoxes} thùng (${results.length} lô) tại Bãi Nhập`
        : `KCS Nhập kiểm tra thủ công ${totalInspectedBoxes} thùng: ${passedCount > 0 ? 'Đạt chuẩn' : ''}${failedCount > 0 ? 'Phát hiện lỗi' : ''}`,
    });

    const warehouse = await this.getTeamWarehouse(data.teamId);
    this.gateway.broadcastTeamUpdate(data.teamId, 'warehouse_updated', { inboundQcResults: results });
    this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
      title: failedCount > 0
        ? `Phát hiện hàng lỗi tại bãi nhập`
        : `Kiểm tra nhập đạt: ${totalInspectedBoxes} thùng`,
      detail: failedCount > 0
        ? `${totalInspectedBoxes} thùng cần xử lý hàng lỗi`
        : `${results.map((r: any) => r.skuCode).join(', ')} đã sẵn sàng xếp lên kệ`,
      tone: failedCount > 0 ? 'warning' : 'success',
    });
    return { success: true, results, ...warehouse };
  }

  async resolveInboundQcDefect(data: {
    teamId: string;
    roomId: string;
    skuCode: string;
    action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP';
    defectQty?: number;
    boxHadHiddenDefect?: boolean;
    userName: string;
  }) {
    const allUnassigned = await this.invRepo.find({
      where: { teamId: data.teamId, skuCode: data.skuCode, locationId: IsNull() },
    });
    const inv =
      allUnassigned.find((i) => i.inboundQcStatus === 'FAILED_QC' && Number(i.actualQty || 0) > 0) ||
      allUnassigned.find((i) => i.inboundQcStatus === 'PENDING_QC' && Number(i.actualQty || 0) > 0) ||
      allUnassigned.find((i) => Number(i.actualQty || 0) > 0);
    if (!inv) throw new NotFoundException('Không tìm thấy lô hàng tại Bãi Tập Kết Nhập');

    const team = await this.teamRepo.findOne({ where: { id: data.teamId } });
    const rawDefect = Number(data.defectQty || inv.inboundDefectQty || 1);
    const defectQty = Math.max(1, Math.min(Number(inv.actualQty || 1), rawDefect));

    const shouldConsumeHidden = data.boxHadHiddenDefect !== false && Number(inv.hiddenDefectQty || 0) > 0;
    const prevHiddenDetails = Array.isArray(inv.hiddenDefectDetails) ? [...inv.hiddenDefectDetails] : [];
    const consumedCount = shouldConsumeHidden ? Math.min(defectQty, Number(inv.hiddenDefectQty || 0)) : 0;
    const remainingHiddenDetails = prevHiddenDetails.slice(consumedCount);
    const nextHiddenQty = Math.max(0, Number(inv.hiddenDefectQty || 0) - consumedCount);
    const hadHiddenDefect = consumedCount > 0;

    let costImpact = 0;
    let note = '';
    const remainingInRow = Math.max(0, Number(inv.actualQty || 0) - defectQty);

    if (data.action === 'RETURN_SUPPLIER') {
      const unitRefund = Number(inv.costPrice || inv.unitPrice || 100000);
      const totalRefund = unitRefund * defectQty;

      if (remainingInRow > 0) {
        inv.actualQty = remainingInRow;
        inv.systemQty = Math.max(remainingInRow, Number(inv.systemQty || 0) - defectQty);
        inv.inboundDefectQty = Math.max(0, Number(inv.inboundDefectQty || 0) - defectQty);
        inv.hiddenDefectQty = nextHiddenQty;
        inv.hiddenDefectDetails = remainingHiddenDetails.length > 0 ? remainingHiddenDetails : null;
        if (nextHiddenQty === 0) inv.leakedThroughQuickApprove = false;
        inv.inboundQcStatus = inv.inboundDefectQty > 0 ? 'FAILED_QC' : 'PENDING_QC';
        await this.invRepo.save(inv);
      } else {
        await this.invRepo.remove(inv);
      }

      if (team) {
        team.budget = Number(team.budget) + totalRefund;
        team.totalCost = Math.max(0, Number(team.totalCost) - totalRefund);
        team.profit = Number(team.revenue) - Number(team.totalCost);
        await this.teamRepo.save(team);
      }
      costImpact = -totalRefund;
      note = `Hoàn trả (RTV) ${defectQty} thùng ${data.skuCode} lỗi đầu vào cho NCC (+${totalRefund.toLocaleString()}đ) — ${remainingInRow > 0 ? `Còn ${remainingInRow} thùng chưa kiểm tra vẫn giữ trạng thái Chờ KCS` : 'Đã xử lý thùng lỗi'}`;
    } else if (data.action === 'SCRAP') {
      const scrapFee = 15000 * defectQty;

      if (remainingInRow > 0) {
        inv.actualQty = remainingInRow;
        inv.systemQty = Math.max(remainingInRow, Number(inv.systemQty || 0) - defectQty);
        inv.inboundDefectQty = Math.max(0, Number(inv.inboundDefectQty || 0) - defectQty);
        inv.hiddenDefectQty = nextHiddenQty;
        inv.hiddenDefectDetails = remainingHiddenDetails.length > 0 ? remainingHiddenDetails : null;
        if (nextHiddenQty === 0) inv.leakedThroughQuickApprove = false;
        inv.inboundQcStatus = inv.inboundDefectQty > 0 ? 'FAILED_QC' : 'PENDING_QC';
        await this.invRepo.save(inv);
      } else {
        await this.invRepo.remove(inv);
      }

      if (team) {
        team.budget = Number(team.budget) - scrapFee;
        team.totalCost = Number(team.totalCost) + scrapFee;
        team.profit = Number(team.revenue) - Number(team.totalCost);
        await this.teamRepo.save(team);
      }
      costImpact = scrapFee;
      note = `Tiêu hủy ${defectQty} thùng ${data.skuCode} hư hỏng nặng (-${scrapFee.toLocaleString()}đ) — ${remainingInRow > 0 ? `Còn ${remainingInRow} thùng chưa kiểm tra vẫn giữ trạng thái Chờ KCS` : 'Đã xử lý thùng lỗi'}`;
    } else {
      const reworkFee = 25000 * defectQty;
      if (remainingInRow > 0) {
        inv.actualQty = remainingInRow;
        inv.systemQty = Math.max(remainingInRow, Number(inv.systemQty || 0) - defectQty);
        inv.inboundDefectQty = Math.max(0, Number(inv.inboundDefectQty || 0) - defectQty);
        inv.hiddenDefectQty = nextHiddenQty;
        inv.hiddenDefectDetails = remainingHiddenDetails.length > 0 ? remainingHiddenDetails : null;
        if (nextHiddenQty === 0) inv.leakedThroughQuickApprove = false;
        inv.inboundQcStatus = inv.inboundDefectQty > 0 ? 'FAILED_QC' : 'PENDING_QC';
        await this.invRepo.save(inv);
        await this.upsertUnassignedQcRow(inv, 'PASSED_QC', defectQty);
      } else {
        await this.upsertUnassignedQcRow(inv, 'PASSED_QC', defectQty);
        await this.invRepo.remove(inv);
      }

      if (team) {
        team.budget = Number(team.budget) - reworkFee;
        team.totalCost = Number(team.totalCost) + reworkFee;
        team.profit = Number(team.revenue) - Number(team.totalCost);
        await this.teamRepo.save(team);
      }
      costImpact = reworkFee;
      note = `Gia cố & bọc lại vỏ ${defectQty} thùng ${data.skuCode} (-${reworkFee.toLocaleString()}đ) — Chỉ ${defectQty} thùng này đạt KCS${remainingInRow > 0 ? `, còn ${remainingInRow} thùng vẫn chờ KCS` : ''}`;
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName,
      decisionType: 'INBOUND_QC_RESOLVE',
      beforeData: null,
      commandData: { skuCode: data.skuCode, action: data.action, defectQty },
      afterData: {
        status: remainingInRow > 0 ? 'PENDING_QC' : 'RESOLVED',
        remainingPendingQty: remainingInRow,
        caughtHiddenDefect: hadHiddenDefect,
        resolvedDefectQty: defectQty,
      },
      costImpact,
      timeImpactSeconds: 0,
      scoreImpact: {},
      note,
    });

    const warehouse = await this.getTeamWarehouse(data.teamId);
    if (team) this.gateway.broadcastTeamUpdate(data.teamId, 'team_budget_updated', team);
    this.gateway.broadcastTeamUpdate(data.teamId, 'warehouse_updated', { inventory: inv });
    this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
      title: `Đã xử lý hàng lỗi: ${data.skuCode}`,
      detail: note,
      tone: 'info',
    });
    return { success: true, note, team, ...warehouse };
  }

  async recordStagingHandover(data: {
    teamId: string;
    roomId: string;
    userName: string;
    skuCode: string;
    skuName?: string;
    orderCode?: string;
    deliveryZone?: string;
    priority?: string;
    lotExpDays?: number;
    slotCode: string;
    recommendedSlotCode?: string;
    isNearDockForUrgent?: boolean;
    isAdjacentSameRoute?: boolean;
    hasMixedOrderConflict?: boolean;
    handoverVerified?: boolean;
    cycleTimeSec?: number;
    outboundOccupancyPct?: number;
    missedHiddenDefect?: boolean;
    hiddenDefectReason?: string;
  }) {
    const isOptimalSlot =
      !data.hasMixedOrderConflict &&
      (data.isAdjacentSameRoute !== false) &&
      (data.priority !== 'URGENT' || data.isNearDockForUrgent !== false);

    const scoreDelta =
      (isOptimalSlot ? 1.5 : -1.0) +
      (data.handoverVerified !== false ? 0.5 : -1.5);

    const noteParts: string[] = [
      `Role 4 KCS băng chuyền & điều phối kiện ${data.skuCode} (${data.orderCode ? `#${data.orderCode}` : 'Lô xuất'}) vào ô bãi xuất ${data.slotCode}`,
    ];
    if (data.deliveryZone) noteParts.push(`Tuyến: ${data.deliveryZone}`);
    if (data.recommendedSlotCode && data.recommendedSlotCode !== data.slotCode) {
      noteParts.push(`(Gợi ý chuẩn: ${data.recommendedSlotCode})`);
    }
    if (data.handoverVerified !== false) {
      noteParts.push('Đã xác nhận đủ thông tin bàn giao (SKU • Lô/HSD • Đơn • Tuyến) cho Role 5');
    } else {
      noteParts.push('⚠️ Thiếu xác nhận phiếu bàn giao thông tin Lô/Đơn/Tuyến cho Role 5');
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: data.teamId,
      userName: data.userName || 'Role 4 - KCS & Bãi xuất',
      decisionType: 'BELT_KCS_STAGING_HANDOVER',
      simulationMinute: 0,
      beforeData: {
        recommendedSlotCode: data.recommendedSlotCode || data.slotCode,
        outboundOccupancyPct: data.outboundOccupancyPct ?? 0,
      },
      commandData: {
        skuCode: data.skuCode,
        skuName: data.skuName,
        orderCode: data.orderCode,
        deliveryZone: data.deliveryZone,
        priority: data.priority,
        lotExpDays: data.lotExpDays,
        slotCode: data.slotCode,
        handoverVerified: data.handoverVerified !== false,
        cycleTimeSec: data.cycleTimeSec ?? 12,
      },
      afterData: {
        slotCode: data.slotCode,
        isOptimalSlot,
        isNearDockForUrgent: data.isNearDockForUrgent ?? true,
        isAdjacentSameRoute: data.isAdjacentSameRoute ?? true,
        hasMixedOrderConflict: data.hasMixedOrderConflict ?? false,
        handoverVerified: data.handoverVerified !== false,
        missedHiddenDefect: Boolean(data.missedHiddenDefect),
        hiddenDefectReason: data.hiddenDefectReason || null,
      },
      costImpact: 0,
      timeImpactSeconds: Math.round(Number(data.cycleTimeSec || 12)),
      scoreImpact: { warehouse: scoreDelta },
      note:
        noteParts.join(' • ') +
        (data.missedHiddenDefect
          ? ` • ⚠️ BỎ LỌT HÀNG LỖI QUA BĂNG CHUYỀN (${data.hiddenDefectReason || 'Hàng lỗi'})`
          : ''),
    });

    this.gateway.broadcastTeamUpdate(data.teamId, 'team_notification', {
      title: `Đã kiểm tra & đóng gói xong: ${data.skuName || data.skuCode}`,
      detail: `${data.orderCode ? `Đơn ${data.orderCode} · ` : ''}Đưa ra ô tập kết ${data.slotCode}`,
      tone: 'success',
    });

    return { success: true, slotCode: data.slotCode, isOptimalSlot };
  }
}

