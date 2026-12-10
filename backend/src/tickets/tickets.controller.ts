import { Controller, Get, Post, Patch, Body, Param, Headers } from '@nestjs/common';
import { TicketsService } from './tickets.service';

@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Get()
  findAll() {
    return this.ticketsService.findAll();
  }

  @Post()
  create(@Body() dto: any, @Headers('authorization') authHeader?: string) {
    let tokenUserId = dto?.customerId || '';
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const payloadPart = authHeader.split('.')[1];
        const decoded = JSON.parse(Buffer.from(payloadPart, 'base64').toString('utf8'));
        if (decoded?.sub) tokenUserId = decoded.sub;
      } catch {}
    }
    return this.ticketsService.create({ ...dto, customerId: tokenUserId });
  }

  @Post(':id/messages')
  addMessage(@Param('id') id: string, @Body() dto: any) {
    return this.ticketsService.addMessage(id, dto);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body('status') status: any) {
    return this.ticketsService.updateStatus(id, status);
  }
}