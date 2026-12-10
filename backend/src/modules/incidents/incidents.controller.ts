import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { IncidentsService } from './incidents.service';

@Controller('incidents')
export class IncidentsController {
  constructor(private incidentsService: IncidentsService) {}

  @Get('team/:teamId')
  async getIncidents(@Param('teamId') teamId: string) {
    return await this.incidentsService.getTeamIncidents(teamId);
  }

  @Post(':id/respond')
  async respondIncident(
    @Param('id') id: string,
    @Body() body: { optionCode: string; userName: string; userRole: string; roomId: string },
  ) {
    return await this.incidentsService.respondToIncident({
      incidentId: id,
      optionCode: body.optionCode,
      userName: body.userName,
      userRole: body.userRole,
      roomId: body.roomId,
    });
  }

  @Post(':id/action')
  async handleIncidentAction(
    @Param('id') id: string,
    @Body()
    body: {
      action:
        | 'INSPECT'
        | 'START_REPAIR'
        | 'COMPLETE_REPAIR'
        | 'DISPATCH_SUBSTITUTE'
        | 'START_SUBSTITUTE_DEPARTURE'
        | 'DISPATCH_RESCUE'
        | 'COMPLETE_VEHICLE_INCIDENT';
      userName: string;
      userRole: string;
      roomId: string;
      simulationMinute?: number;
      vehicleCode?: string;
      targetLabel?: string;
    },
  ) {
    return await this.incidentsService.performOperationalAction({
      incidentId: id,
      ...body,
    });
  }
}

