import { Controller, Get, Post, Patch, Body, Param, Headers, UnauthorizedException } from '@nestjs/common';
import { TicketsService } from './tickets.service';
import { JwtService } from '@nestjs/jwt';

@Controller('tickets')
export class TicketsController {
  constructor(
    private readonly ticketsService: TicketsService,
    private readonly jwtService: JwtService,
  ) {}

  private getCustomerIdFromHeader(authHeader?: string): string {
    if (!authHeader) throw new UnauthorizedException('Thiếu token xác thực');
    const token = authHeader.replace('Bearer ', '');
    const decoded = this.jwtService.decode(token) as { sub?: string; id?: string };
    const customerId = decoded?.sub || decoded?.id;
    if (!customerId) throw new UnauthorizedException('Token không hợp lệ');
    return customerId;
  }

  @Post()
  create(
    @Headers('authorization') authHeader: string,
    @Body() body: { title: string; description: string },
  ) {
    const customerId = this.getCustomerIdFromHeader(authHeader);
    return this.ticketsService.createTicket(customerId, body.title, body.description);
  }

  @Get()
  findAll() {
    return this.ticketsService.getAllTickets();
  }

  @Post(':id/messages')
  reply(
    @Param('id') id: string,
    @Body() body: { content: string; sender?: string },
  ) {
    return this.ticketsService.addMessage(id, body.content, body.sender || 'AGENT');
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.ticketsService.updateStatus(id, body.status);
  }
}