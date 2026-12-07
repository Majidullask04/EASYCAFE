import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderChannel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from '../orders/orders.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CreatePublicOrderDto } from '../orders/orders.dto';

@Injectable()
export class PublicService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly realtime: RealtimeService,
  ) {}

  /**
   * Tenant resolution for customers: a cafe slug plus the unguessable per-table
   * token. No tenant header is trusted anywhere in this flow.
   */
  async context(cafeSlug: string, tableToken: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: cafeSlug },
      include: { settings: true },
    });
    if (!tenant) throw new NotFoundException('This QR is not linked to a cafe');

    const table = await this.prisma.table.findFirst({
      where: { tenantId: tenant.id, token: tableToken },
    });
    if (!table) throw new NotFoundException('This table QR has been rotated — ask staff for a new one');

    return { tenant, table };
  }

  async menu(cafeSlug: string, tableToken: string) {
    const { tenant, table } = await this.context(cafeSlug, tableToken);
    const now = new Date();
    const [categories, items] = await Promise.all([
      this.prisma.category.findMany({
        where: { tenantId: tenant.id },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.menuItem.findMany({
        where: { tenantId: tenant.id },
        include: { groups: { include: { options: true } } },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
    ]);

    return {
      cafe: {
        name: tenant.settings?.cafeName ?? tenant.name,
        slug: tenant.slug,
        city: tenant.settings?.city ?? null,
        openTime: tenant.settings?.openTime ?? '08:00',
        closeTime: tenant.settings?.closeTime ?? '23:00',
        serverTime: now.toISOString(),
      },
      table: { id: table.id, name: table.name, seats: table.seats, zone: table.zone },
      categories,
      items,
    };
  }

  async placeOrder(cafeSlug: string, tableToken: string, dto: CreatePublicOrderDto) {
    const { tenant, table } = await this.context(cafeSlug, tableToken);
    const order = await this.orders.create(
      tenant.id,
      {
        ...dto,
        channel: OrderChannel.QR,
        tableId: table.id,
      },
      { channel: OrderChannel.QR, tableId: table.id },
    );

    this.realtime.publish(tenant.id, { type: 'order.created', order }, order.id);
    return this.publicView(order);
  }

  async order(cafeSlug: string, tableToken: string, orderId: string) {
    const { tenant } = await this.context(cafeSlug, tableToken);
    const order = await this.orders.get(tenant.id, orderId);
    return this.publicView(order);
  }

  async requestBill(cafeSlug: string, tableToken: string) {
    const { tenant, table } = await this.context(cafeSlug, tableToken);
    await this.prisma.table.update({
      where: { id: table.id },
      data: { status: 'BILL_REQUESTED' },
    });
    this.realtime.publish(tenant.id, { type: 'tables.updated' });
    return { ok: true };
  }

  async streamContext(cafeSlug: string, orderId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug: cafeSlug } });
    if (!tenant) throw new NotFoundException('Unknown cafe');
    return { tenantId: tenant.id, orderId };
  }

  private publicView(order: ReturnType<OrdersService['view']>) {
    return {
      id: order.id,
      code: `EC-${String(order.orderNumber).padStart(4, '0')}`,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      tableName: order.tableName,
      customerName: order.customerName,
      subtotal: order.subtotal,
      cgst: order.cgst,
      sgst: order.sgst,
      serviceFee: order.serviceFee,
      discount: order.discount,
      total: order.total,
      notes: order.notes,
      createdAt: order.createdAt,
      acceptedAt: order.acceptedAt,
      readyAt: order.readyAt,
      servedAt: order.servedAt,
      elapsedSeconds: order.elapsedSeconds,
      items: order.items.map((item) => ({
        id: item.id,
        name: item.nameSnapshot,
        diet: item.diet,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
        notes: item.notes,
        modifiers: item.modifiers,
      })),
    };
  }
}
