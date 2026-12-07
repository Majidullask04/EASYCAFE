import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, search?: string) {
    const customers = await this.prisma.customer.findMany({
      where: {
        tenantId,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { phone: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: [{ totalSpent: 'desc' }],
      take: 200,
    });

    return customers.map((customer) => ({ ...customer, tier: this.tier(customer.totalSpent, customer.visits) }));
  }

  async history(tenantId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id, tenantId } });
    if (!customer) return { customer: null, orders: [], favourites: [] };

    const orders = await this.prisma.order.findMany({
      where: { tenantId, customerPhone: customer.phone },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: { items: true },
    });

    const tally = new Map<string, number>();
    orders.forEach((order) =>
      order.items.forEach((item) =>
        tally.set(item.nameSnapshot, (tally.get(item.nameSnapshot) ?? 0) + item.quantity),
      ),
    );

    const favourites = [...tally.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => ({ name, count }));

    return { customer, orders, favourites };
  }

  private tier(totalSpent: number, visits: number) {
    if (totalSpent >= 2_000_000 || visits >= 25) return 'Gold';
    if (totalSpent >= 800_000 || visits >= 10) return 'Silver';
    return 'Regular';
  }
}
