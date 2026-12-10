import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { WmsService } from './wms.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../entities/user.entity';

@Roles(UserRole.TEACHER, UserRole.ADMIN)
@Controller('wms')
export class WmsController {
  constructor(private readonly wmsService: WmsService) {}

  @Get('bootstrap')
  async getBootstrap() {
    return await this.wmsService.getBootstrap();
  }

  @Post('warehouses')
  async createWarehouse(@Body() body: any) {
    return await this.wmsService.createWarehouse(body);
  }

  @Delete('warehouses/:id')
  async deleteWarehouse(@Param('id') id: string) {
    return await this.wmsService.deleteWarehouse(id);
  }

  @Post('units')
  async createUnit(@Body() body: any) {
    return await this.wmsService.createUnit(body);
  }

  @Delete('units/:id')
  async deleteUnit(@Param('id') id: string) {
    return await this.wmsService.deleteUnit(id);
  }

  @Post('categories')
  async createCategory(@Body() body: any) {
    return await this.wmsService.createCategory(body);
  }

  @Delete('categories/:id')
  async deleteCategory(@Param('id') id: string) {
    return await this.wmsService.deleteCategory(id);
  }

  @Post('products')
  async createProduct(@Body() body: any) {
    return await this.wmsService.createProduct(body);
  }

  @Put('products/:id')
  async updateProduct(@Param('id') id: string, @Body() body: any) {
    return await this.wmsService.updateProduct(id, body);
  }

  @Delete('products/:id')
  async deleteProduct(@Param('id') id: string) {
    return await this.wmsService.deleteProduct(id);
  }

  @Post('racks')
  async createRack(@Body() body: any) {
    return await this.wmsService.createRack(body);
  }

  @Put('racks/:id')
  async updateRack(@Param('id') id: string, @Body() body: any) {
    return await this.wmsService.updateRack(id, body);
  }

  @Delete('racks/:id')
  async deleteRack(@Param('id') id: string) {
    return await this.wmsService.deleteRack(id);
  }

  @Put('bins')
  async upsertBin(@Body() body: any) {
    return await this.wmsService.upsertBin(body);
  }

  @Post('bins/move')
  async moveBin(@Body() body: any) {
    return await this.wmsService.moveBin(body);
  }

  @Delete('bins/:warehouseId/:binCode')
  async removeBin(
    @Param('warehouseId') warehouseId: string,
    @Param('binCode') binCode: string,
  ) {
    return await this.wmsService.removeBin(warehouseId, binCode);
  }

  @Post('partners')
  async createPartner(@Body() body: any) {
    return await this.wmsService.createPartner(body);
  }

  @Put('partners/:code')
  async updatePartner(@Param('code') code: string, @Body() body: any) {
    return await this.wmsService.updatePartner(code, body);
  }

  @Delete('partners/:code')
  async deletePartner(@Param('code') code: string) {
    return await this.wmsService.deletePartner(code);
  }

  @Post('staff')
  async createStaff(@Body() body: any) {
    return await this.wmsService.createStaff(body);
  }

  @Delete('staff/:id')
  async deleteStaff(@Param('id') id: string) {
    return await this.wmsService.deleteStaff(id);
  }

  @Post('vouchers')
  async createVoucher(@Body() body: any) {
    return await this.wmsService.createVoucher(body);
  }

  @Put('vouchers/:id')
  async updateVoucher(@Param('id') id: string, @Body() body: any) {
    return await this.wmsService.updateVoucher(id, body);
  }

  @Post('vouchers/:id/toggle-status')
  async toggleVoucherStatus(@Param('id') id: string) {
    return await this.wmsService.toggleVoucherStatus(id);
  }

  @Post('vouchers/bulk-delete')
  async bulkDeleteVouchers(@Body() body: { ids: string[] }) {
    return await this.wmsService.bulkDeleteVouchers(body?.ids || []);
  }

  @Post('transfer-audits')
  async createTransferAudit(@Body() body: any) {
    return await this.wmsService.createTransferAudit(body);
  }
}

