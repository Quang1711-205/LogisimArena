import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { WarehouseService } from './warehouse.service';

@Controller('teams/:teamId/warehouse')
export class WarehouseController {
  constructor(private warehouseService: WarehouseService) {}

  @Get()
  async getWarehouse(@Param('teamId') teamId: string) {
    return await this.warehouseService.getTeamWarehouse(teamId);
  }

  @Post('assign')
  async assignLocation(
    @Param('teamId') teamId: string,
    @Body()
    body: {
      roomId: string;
      locationId: string;
      skuCode: string;
      userName: string;
      simulationMinute?: number;
      tier?: number;
      quantity?: number;
    },
  ) {
    return await this.warehouseService.assignSkuToLocation({
      roomId: body.roomId,
      teamId,
      locationId: body.locationId,
      skuCode: body.skuCode,
      userName: body.userName,
      simulationMinute: body.simulationMinute,
      tier: body.tier,
      quantity: body.quantity,
    });
  }

  @Post('assign-batch')
  async assignBatchLocations(
    @Param('teamId') teamId: string,
    @Body()
    body: {
      roomId: string;
      userName: string;
      simulationMinute?: number;
      assignments: { locationId: string; skuCode: string; tier?: number; quantity?: number }[];
    },
  ) {
    return await this.warehouseService.assignBatchSkusToLocations({
      roomId: body.roomId,
      teamId,
      userName: body.userName,
      simulationMinute: body.simulationMinute,
      assignments: body.assignments || [],
    });
  }

  @Post('purchase-orders')
  async createPurchaseOrder(@Param('teamId') teamId: string, @Body() body: any) {
    return await this.warehouseService.createPurchaseOrder({
      teamId,
      ...body,
    });
  }

  @Get('purchase-orders')
  async getPurchaseOrders(@Param('teamId') teamId: string) {
    return await this.warehouseService.getTeamPurchaseOrders(teamId);
  }

  @Post('purchase-orders/:id/respond')
  async respondPurchaseOrder(
    @Param('id') id: string,
    @Body() body: { action: 'APPROVE' | 'REJECT'; userName: string; roomId: string },
  ) {
    return await this.warehouseService.respondPurchaseOrder(id, body.action, body.userName, body.roomId);
  }

  @Post('inbound-direct')
  async createDirectInboundPurchase(@Param('teamId') teamId: string, @Body() body: any) {
    return await this.warehouseService.createDirectInboundPurchase({
      teamId,
      ...body,
    });
  }

  @Post('inbound-qc/inspect')
  async inspectInboundQc(
    @Param('teamId') teamId: string,
    @Body()
    body: {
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
    },
  ) {
    return await this.warehouseService.inspectInboundQc({
      teamId,
      roomId: body.roomId,
      skuCodes: body.skuCodes,
      userName: body.userName,
      manualOutcome: body.manualOutcome,
    });
  }

  @Post('inbound-qc/resolve')
  async resolveInboundQcDefect(
    @Param('teamId') teamId: string,
    @Body()
    body: {
      roomId: string;
      skuCode: string;
      action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP';
      defectQty?: number;
      boxHadHiddenDefect?: boolean;
      userName: string;
    },
  ) {
    return await this.warehouseService.resolveInboundQcDefect({
      teamId,
      roomId: body.roomId,
      skuCode: body.skuCode,
      action: body.action,
      defectQty: body.defectQty,
      boxHadHiddenDefect: body.boxHadHiddenDefect,
      userName: body.userName,
    });
  }

  @Post('inventory/audit')
  async auditInventory(@Param('teamId') teamId: string, @Body() body: any) {
    return await this.warehouseService.auditInventory({
      teamId,
      ...body,
    });
  }

  @Post('inventory/expiry-action')
  async handleExpiryItem(@Param('teamId') teamId: string, @Body() body: any) {
    return await this.warehouseService.handleExpiryItem({
      teamId,
      ...body,
    });
  }

  @Post('operations/unstick-amr')
  async unstickAmr(@Param('teamId') teamId: string, @Body() body: any) {
    return await this.warehouseService.unstickAmr({
      teamId,
      ...body,
    });
  }

  @Post('operations/repack')
  async handleDefectCargo(@Param('teamId') teamId: string, @Body() body: any) {
    return await this.warehouseService.handleDefectCargo({
      teamId,
      ...body,
    });
  }

  @Post('operations/create-picking-order')
  async createPickingOrder(@Param('teamId') teamId: string, @Body() body: any) {
    return await this.warehouseService.createPickingOrder({
      teamId,
      ...body,
    });
  }

  @Post('operations/staging-handover')
  async recordStagingHandover(@Param('teamId') teamId: string, @Body() body: any) {
    return await this.warehouseService.recordStagingHandover({
      teamId,
      ...body,
    });
  }

  @Get('financial-report')
  async getFinancialReport(@Param('teamId') teamId: string) {
    return await this.warehouseService.getTeamFinancialReport(teamId);
  }

  @Post('customer-orders/:id/respond')
  async respondCustomerOrder(
    @Param('id') id: string,
    @Body() body: { action: 'ACCEPT' | 'REJECT'; userName: string; roomId: string },
  ) {
    return await this.warehouseService.respondCustomerOrder(id, body.action, body.userName, body.roomId);
  }
}

