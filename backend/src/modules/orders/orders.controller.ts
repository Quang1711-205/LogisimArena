import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { BoxSize } from '../../entities/order.entity';

@Controller('orders')
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Get('team/:teamId')
  async getOrders(@Param('teamId') teamId: string) {
    return await this.ordersService.getTeamOrders(teamId);
  }

  @Post(':id/pick')
  async pickOrder(
    @Param('id') id: string,
    @Body()
    body: {
      userName: string;
      roomId: string;
      skuCode?: string;
      qty?: number;
      locationCode?: string;
      locationId?: string;
      tier?: number;
      inventoryId?: string;
    },
  ) {
    return await this.ordersService.startPicking(
      id,
      body.userName,
      body.roomId,
      body.skuCode,
      body.qty,
      body.locationCode,
      body.tier,
      body.locationId,
      body.inventoryId,
    );
  }

  @Post(':id/pack')
  async packOrder(
    @Param('id') id: string,
    @Body() body: { chosenBoxSize: BoxSize; userName: string; roomId: string },
  ) {
    return await this.ordersService.packOrder(id, body.chosenBoxSize, body.userName, body.roomId);
  }
}

