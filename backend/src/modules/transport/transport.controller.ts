import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { TransportService } from './transport.service';

@Controller('teams/:teamId/transport')
export class TransportController {
  constructor(private transportService: TransportService) {}

  @Get('vehicles')
  async getVehicles(@Param('teamId') teamId: string) {
    return await this.transportService.getTeamVehicles(teamId);
  }

  @Get('trips')
  async getTrips(@Param('teamId') teamId: string) {
    return await this.transportService.getTeamTrips(teamId);
  }

  @Post('dispatch')
  async dispatchTrip(
    @Param('teamId') teamId: string,
    @Body() body: { roomId: string; vehicleId: string; orderIds: string[]; userName: string },
  ) {
    return await this.transportService.dispatchTrip({
      roomId: body.roomId,
      teamId,
      vehicleId: body.vehicleId,
      orderIds: body.orderIds,
      userName: body.userName,
    });
  }

  @Post('call-vehicle')
  async callVehicleToDock(
    @Param('teamId') teamId: string,
    @Body() body: { roomId: string; vehicleId: string; userName: string },
  ) {
    return await this.transportService.callVehicleToDock({
      roomId: body.roomId,
      teamId,
      vehicleId: body.vehicleId,
      userName: body.userName,
    });
  }

  @Post('recall-vehicle')
  async recallVehicleFromDock(
    @Param('teamId') teamId: string,
    @Body() body: { roomId: string; vehicleId: string; userName: string },
  ) {
    return await this.transportService.recallVehicleFromDock({
      roomId: body.roomId,
      teamId,
      vehicleId: body.vehicleId,
      userName: body.userName,
    });
  }

  @Post('assign-orders')
  async assignOrdersToTrip(
    @Param('teamId') teamId: string,
    @Body() body: { roomId: string; tripId?: string; vehicleId: string; orderIds: string[]; userName: string },
  ) {
    return await this.transportService.assignOrdersToTrip({
      roomId: body.roomId,
      teamId,
      tripId: body.tripId,
      vehicleId: body.vehicleId,
      orderIds: body.orderIds || [],
      userName: body.userName,
    });
  }

  @Post('depart')
  async departTrip(
    @Param('teamId') teamId: string,
    @Body() body: { roomId: string; tripId?: string; vehicleId?: string; userName: string },
  ) {
    return await this.transportService.departTrip({
      roomId: body.roomId,
      teamId,
      tripId: body.tripId,
      vehicleId: body.vehicleId,
      userName: body.userName,
    });
  }

  @Post('complete-delivery')
  async completeTripDelivery(
    @Param('teamId') teamId: string,
    @Body() body: { roomId: string; tripId: string; userName: string },
  ) {
    return await this.transportService.completeTripDelivery({
      roomId: body.roomId,
      teamId,
      tripId: body.tripId,
      userName: body.userName,
    });
  }
}

