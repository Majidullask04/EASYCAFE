import { Injectable } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(tenantId: string) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWindow = new Date(startOfToday);
    startOfWindow.setDate(startOfWindow.getDate() - 6);

    const [orders, lowStock, tables, servedOrders] = await Promise.all([
      this.prisma.order.findMany({
        where: { tenantId, createdAt: { gte: startOfWindow } },
        include: { items: true },
      }),
      this.prisma.ingredient.findMany({ where: { tenantId } }),
      this.prisma.table.findMany({ where: { tenantId } }),
      this.prisma.order.findMany({
        where: { tenantId, status: OrderStatus.SERVED, readyAt: { not: null } },
        select: { acceptedAt: true, readyAt: true },
        take: 200,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const todays = orders.filter((order) => order.createdAt >= startOfToday);
    const live = orders.filter((order) =>
      ['PENDING', 'ACCEPTED', 'PREPARING', 'READY'].includes(order.status),
    );
    const billed = todays.filter((order) => order.status !== OrderStatus.CANCELLED);

    const revenue = billed.reduce((sum, order) => sum + order.total, 0);
    const covers = billed.reduce(
      (sum, order) => sum + order.items.reduce((qty, item) => qty + item.quantity, 0),
      0,
    );

    const prepTimes = servedOrders
      .filter((order) => order.acceptedAt && order.readyAt)
      .map((order) => (order.readyAt!.getTime() - order.acceptedAt!.getTime()) / 60000);
    const avgPrepMinutes =
      prepTimes.length > 0 ? Math.round((prepTimes.reduce((a, b) => a + b, 0) / prepTimes.length) * 10) / 10 : 0;

    const peakHours = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      orders: billed.filter((order) => order.createdAt.getHours() === hour).length,
      revenue: billed
        .filter((order) => order.createdAt.getHours() === hour)
        .reduce((sum, order) => sum + order.total, 0),
    })).filter((bucket) => bucket.orders > 0);

    const itemTally = new Map<string, { name: string; quantity: number; revenue: number }>();
    billed.forEach((order) =>
      order.items.forEach((item) => {
        const current = itemTally.get(item.nameSnapshot) ?? {
          name: item.nameSnapshot,
          quantity: 0,
          revenue: 0,
        };
        current.quantity += item.quantity;
        current.revenue += item.lineTotal;
        itemTally.set(item.nameSnapshot, current);
      }),
    );

    const trend = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(startOfWindow);
      day.setDate(day.getDate() + index);
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      const dayOrders = orders.filter(
        (order) =>
          order.createdAt >= day &&
          order.createdAt < next &&
          order.status !== OrderStatus.CANCELLED,
      );
      return {
        date: day.toISOString().slice(0, 10),
        revenue: dayOrders.reduce((sum, order) => sum + order.total, 0),
        orders: dayOrders.length,
      };
    });

    return {
      today: {
        revenue,
        orders: billed.length,
        covers,
        averageOrderValue: billed.length ? Math.round(revenue / billed.length) : 0,
        liveOrders: live.length,
        avgPrepMinutes,
      },
      channels: {
        qr: billed.filter((order) => order.channel === 'QR').length,
        pos: billed.filter((order) => order.channel === 'POS').length,
        takeaway: billed.filter((order) => order.channel === 'TAKEAWAY').length,
      },
      statusCounts: {
        pending: live.filter((order) => order.status === 'PENDING').length,
        preparing: live.filter((order) => ['ACCEPTED', 'PREPARING'].includes(order.status)).length,
        ready: live.filter((order) => order.status === 'READY').length,
      },
      lowStock: lowStock
        .filter((ingredient) => ingredient.stockQty <= ingredient.parLevel)
        .map((ingredient) => ({
          id: ingredient.id,
          name: ingredient.name,
          stockQty: ingredient.stockQty,
          parLevel: ingredient.parLevel,
          unit: ingredient.unit,
        })),
      tables: {
        total: tables.length,
        occupied: tables.filter((table) => table.status === 'OCCUPIED').length,
        billRequested: tables.filter((table) => table.status === 'BILL_REQUESTED').length,
      },
      peakHours,
      trend,
      topItems: [...itemTally.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5),
      liveOrders: live.slice(0, 6).map((order) => ({
        id: order.id,
        code: `EC-${String(order.orderNumber).padStart(4, '0')}`,
        tableName: order.tableName,
        status: order.status,
        total: order.total,
        createdAt: order.createdAt,
        itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      })),
    };
  }
}
