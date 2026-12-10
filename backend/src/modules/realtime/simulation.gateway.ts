import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class SimulationGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger('SimulationGateway');

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join_room')
  handleJoinRoom(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    client.join(`room:${data.roomId}`);
    this.logger.log(`Socket ${client.id} joined room:${data.roomId}`);
    return { event: 'joined_room', roomId: data.roomId };
  }

  @SubscribeMessage('leave_room')
  handleLeaveRoom(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    if (data?.roomId) {
      client.leave(`room:${data.roomId}`);
      this.logger.log(`Socket ${client.id} left room:${data.roomId}`);
    }
    return { event: 'left_room', roomId: data?.roomId };
  }

  @SubscribeMessage('join_team')
  handleJoinTeam(@ConnectedSocket() client: Socket, @MessageBody() data: { teamId: string }) {
    client.join(`team:${data.teamId}`);
    this.logger.log(`Socket ${client.id} joined team:${data.teamId}`);
    return { event: 'joined_team', teamId: data.teamId };
  }

  @SubscribeMessage('leave_team')
  handleLeaveTeam(@ConnectedSocket() client: Socket, @MessageBody() data: { teamId: string }) {
    if (data?.teamId) {
      client.leave(`team:${data.teamId}`);
      this.logger.log(`Socket ${client.id} left team:${data.teamId}`);
    }
    return { event: 'left_team', teamId: data?.teamId };
  }

  @SubscribeMessage('sim_3d_action')
  handleSim3dAction(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { teamId: string; type: string; payload?: Record<string, any> },
  ) {
    if (!data?.teamId || !data?.type) return;
    client.to(`team:${data.teamId}`).emit('sim_3d_action', {
      type: data.type,
      payload: data.payload || {},
      senderSocketId: client.id,
      timestamp: Date.now(),
    });
  }

  broadcastClockTick(roomId: string, payload: { elapsedSeconds: number; remainingSeconds: number; simMinute: number }) {
    this.server.to(`room:${roomId}`).emit('clock_tick', { roomId, ...payload });
  }

  broadcastRoomStatus(roomId: string, status: string) {
    this.server.to(`room:${roomId}`).emit('room_status_changed', { roomId, status });
  }

  broadcastLobbyUpdated(roomId: string, teams: any[]) {
    this.server.to(`room:${roomId}`).emit('lobby_updated', { teams });
  }

  broadcastJoinRequestsUpdated(roomId: string, requests: any[]) {
    this.server.to(`room:${roomId}`).emit('join_requests_updated', { requests });
  }

  broadcastJoinRequestResolved(
    roomId: string,
    payload: {
      requestId?: string;
      userId?: string;
      studentName: string;
      action: 'APPROVED' | 'REJECTED';
      session?: any;
      reason?: string;
    },
  ) {
    this.server.to(`room:${roomId}`).emit('join_request_resolved', payload);
  }

  broadcastTeamUpdate(teamId: string, event: string, data: any) {
    this.server.to(`team:${teamId}`).emit(event, data);
  }

  broadcastIncidentTriggered(teamId: string, incident: any) {
    this.server.to(`team:${teamId}`).emit('incident_triggered', incident);
  }

  broadcastLeaderboard(roomId: string, leaderboard: any[]) {
    this.server.to(`room:${roomId}`).emit('leaderboard_updated', leaderboard);
  }

  broadcastIncident(teamId: string, incident: any) {
    this.server.to(`team:${teamId}`).emit('incident_triggered', incident);
  }

  broadcastTeamSubmitted(roomId: string, teamId: string, payload: any) {
    this.server.to(`team:${teamId}`).emit('team_submitted', payload);
    this.server.to(`room:${roomId}`).emit('team_submitted', payload);
  }
}

