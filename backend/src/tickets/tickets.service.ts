import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.ticket.findMany({
      include: {
        customer: { select: { id: true, name: true, email: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: { title: string; description: string; customerId?: string }) {
    let validCustomerId = dto.customerId || '';

    if (validCustomerId) {
      const exists = await this.prisma.user.findUnique({ where: { id: validCustomerId } });
      if (!exists) validCustomerId = '';
    }

    if (!validCustomerId) {
      let guestUser = await this.prisma.user.findFirst({ where: { role: 'CUSTOMER' } });
      if (!guestUser) {
        guestUser = await this.prisma.user.create({
          data: {
            email: `customer_${Date.now()}@omnicare.local`,
            name: 'Khách hàng Trực tuyến',
            password: 'CUSTOMER_AUTO_USER',
            role: 'CUSTOMER',
          },
        });
      }
      validCustomerId = guestUser.id;
    }

    const ticket = await this.prisma.ticket.create({
      data: {
        title: dto.title || 'Yêu cầu tư vấn',
        description: dto.description || '',
        customerId: validCustomerId,
        messages: {
          create: {
            sender: 'USER',
            content: dto.description || dto.title || 'Cần hỗ trợ tư vấn',
          },
        },
      },
      include: {
        customer: { select: { id: true, name: true, email: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    // Gửi sang n8n trong try/catch để không bao giờ làm lỗi luồng tạo Ticket của khách
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    if (webhookUrl) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: ticket.id,
          id: ticket.id,
          title: ticket.title,
          description: ticket.description,
        }),
      }).catch((err) => console.error('n8n webhook warning:', err?.message));
    }

    return ticket;
  }

  async addMessage(ticketId: string, dto: { content: string; sender?: string }) {
    return this.prisma.message.create({
      data: {
        ticketId,
        sender: dto.sender || 'USER',
        content: dto.content,
      },
    });
  }

  async updateStatus(ticketId: string, status: any) {
    return this.prisma.ticket.update({
      where: { id: ticketId },
      data: { status },
    });
  }
}