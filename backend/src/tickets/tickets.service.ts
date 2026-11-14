import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TicketStatus } from '@prisma/client';

@Injectable()
export class TicketsService {
  constructor(private prisma: PrismaService) {}

  private generateAiSuggestion(userText: string): string {
    const text = userText.toLowerCase();

    if (text.includes('việc làm') || text.includes('bán thời gian') || text.includes('part-time') || text.includes('tuyển dụng') || text.includes('facebook')) {
      return '💼 [AI Gợi ý - Tuyển dụng & Việc làm]: Đã nhận diện nhu cầu tìm việc làm/part-time. Chuyên viên hãy mở kho tin tuyển dụng Facebook/TopCV ở cột phải, chọn ảnh tin tuyển dụng phù hợp khu vực và gửi kèm link ứng tuyển cho khách!';
    }
    if (text.includes('bệnh viện') || text.includes('bác sĩ') || text.includes('phòng khám') || text.includes('cấp cứu') || text.includes('đau')) {
      return '🏥 [AI Gợi ý - Y tế & Bệnh viện]: Khách đang tìm bệnh viện gần nhất / bác sĩ chuyên khoa uy tín. Hãy kiểm tra vị trí của khách, gửi bản đồ bệnh viện gần nhất, giờ khám và thông tin bác sĩ đánh giá cao.';
    }
    if (text.includes('quán ăn') || text.includes('nhà hàng') || text.includes('ăn gì') || text.includes('đặc sản') || text.includes('cafe')) {
      return '🍜 [AI Gợi ý - Ẩm thực & Quán ăn]: Gợi ý top 3 quán ăn ngon gần vị trí khách, kèm mức giá tham khảo, giờ mở cửa và gửi hình ảnh món ăn/địa chỉ bản đồ.';
    }
    if (text.includes('thú cưng') || text.includes('chó') || text.includes('mèo') || text.includes('spa') || text.includes('poodle') || text.includes('corgi')) {
      return '🐾 [AI Gợi ý - Dịch vụ Thú cưng]: Xác nhận giống, cân nặng và tình trạng của thú cưng để tư vấn đúng mục nhỏ (Spa / Khám thú y / Khách sạn thú cưng).';
    }

    return '💡 [AI Gợi ý - Tư vấn Tổng hợp]: Đã tiếp nhận câu hỏi tự do của khách hàng. Chuyên viên hãy giải đáp chi tiết từng ý và có thể gửi kèm hình ảnh minh họa hoặc liên kết tham khảo.';
  }

  async createTicket(customerId: string, title: string, description: string) {
    const aiSuggestion = this.generateAiSuggestion(`${title} ${description}`);

    const ticket = await this.prisma.ticket.create({
      data: {
        title,
        description,
        customerId,
        status: TicketStatus.OPEN,
        messages: {
          create: [
            { content: description, sender: 'USER' },
            { content: aiSuggestion, sender: 'BOT' },
          ],
        },
      },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        customer: true,
      },
    });

    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    if (webhookUrl) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: ticket.id,
          title: ticket.title,
          description: ticket.description,
          aiSuggestion,
        }),
      }).catch(() => {});
    }

    return ticket;
  }

  async getAllTickets() {
    return this.prisma.ticket.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        customer: true,
      },
    });
  }

  async findAll() {
    return this.getAllTickets();
  }

  async addMessage(ticketId: string, content: string, sender: string = 'AGENT') {
    const validSender = (['USER', 'BOT', 'AGENT'].includes(sender) ? sender : 'AGENT') as 'USER' | 'BOT' | 'AGENT';
    await this.prisma.message.create({
      data: {
        ticketId,
        content,
        sender: validSender,
      },
    });

    return this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        customer: true,
      },
    });
  }

  async updateStatus(ticketId: string, status: string) {
    const validStatus = (Object.values(TicketStatus).includes(status as TicketStatus)
      ? status
      : TicketStatus.OPEN) as TicketStatus;

    return this.prisma.ticket.update({
      where: { id: ticketId },
      data: { status: validStatus },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        customer: true,
      },
    });
  }
}
