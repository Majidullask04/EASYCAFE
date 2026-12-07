import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Order,
  OrderChannel,
  OrderStatus,
  PaymentStatus,
  Prisma,
  StockReason,
  TableStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { priceOrder, PriceLineInput } from './fee.service';
import { CreateOrderDto, ListOrdersQuery } from './orders.dto';

export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: [OrderStatus.ACCEPTED, OrderStatus.CANCELLED],
  ACCEPTED: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  PREPARING: [OrderStatus.READY, OrderStatus.CANCELLED],
  READY: [OrderStatus.SERVED],
  SERVED: [],
  CANCELLED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus) {
  return STATUS_FLOW[from].includes(to);
}

const TIMESTAMP_FIELD: Partial<Record<OrderStatus, keyof Prisma.OrderUpdateInput>> = {
  ACCEPTED: 'acceptedAt',
  PREPARING: 'preparingAt',
  READY: 'readyAt',
  SERVED: 'servedAt',
  CANCELLED: 'cancelledAt',
};

const orderInclude = {
  items: true,
  createdBy: { select: { id: true, name: true, role: true } },
} satisfies Prisma.OrderInclude;

export type OrderView = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private include = orderInclude;

  /** Attaches a stable display code and KDS elapsed seconds for the UI. */
  view(order: OrderView) {
    return {
      ...order,
      code: `${'EC'}-${String(order.orderNumber).padStart(4, '0')}`,
      elapsedSeconds: Math.max(0, Math.floor((Date.now() - order.createdAt.getTime()) / 1000)),
    };
  }

  private async nextOrderNumber(tx: Prisma.TransactionClient, tenantId: string) {
    const result = await tx.order.aggregate({
      where: { tenantId },
      _max: { orderNumber: true },
    });
    return (result._max.orderNumber ?? 1000) + 1;
  }

  private async resolveLines(
    tenantId: string,
    items: CreateOrderDto['items'],
  ): Promise<PriceLineInput[]> {
    const ids = [...new Set(items.map((item) => item.menuItemId))];
    const menu = await this.prisma.menuItem.findMany({
      where: { id: { in: ids }, tenantId },
      include: { groups: { include: { options: true } } },
    });

    if (menu.length !== ids.length) {
      throw new BadRequestException('One or more dishes are not on this cafe’s menu');
    }

    return items.map((item) => {
      const dish = menu.find((entry) => entry.id === item.menuItemId);
      if (!dish) throw new BadRequestException('Unknown menu item');
      if (!dish.isAvailable) {
        throw new BadRequestException(`“${dish.name}” is sold out right now`);
      }

      const optionIds = item.modifierOptionIds ?? [];
      const options = dish.groups.flatMap((group) => group.options);
      const chosen = optionIds.map((id) => {
        const option = options.find((entry) => entry.id === id);
        if (!option) throw new BadRequestException('That add-on is not available for this dish');
        return option;
      });

      return {
        menuItemId: dish.id,
        nameSnapshot: dish.name,
        diet: dish.diet,
        quantity: item.quantity,
        unitPrice: dish.price + chosen.reduce((sum, option) => sum + option.priceDelta, 0),
        gstRate: dish.gstRate,
        notes: item.notes ?? null,
        modifiers: chosen.length
          ? chosen.map((option) => ({ name: option.name, priceDelta: option.priceDelta }))
          : undefined,
      } satisfies PriceLineInput;
    });
  }

  private async tenantSettings(tenantId: string) {
    const settings = await this.prisma.settings.findUnique({ where: { tenantId } });
    if (settings) return settings;
    return {
      cgstRate: 250,
      sgstRate: 250,
      serviceFee: 0,
      feeModel: 'CUSTOMER_FACED' as const,
      invoicePrefix: 'EC',
    };
  }

  async create(
    tenantId: string,
    dto: CreateOrderDto,
    options: { createdById?: string; channel?: OrderChannel; tableId?: string } = {},
  ) {
    const settings = await this.tenantSettings(tenantId);
    const lines = await this.resolveLines(tenantId, dto.items);
    const priced = priceOrder({
      lines,
      discount: dto.discount,
      cgstRate: settings.cgstRate,
      sgstRate: settings.sgstRate,
      serviceFee: settings.serviceFee,
      feeModel: settings.feeModel as 'CUSTOMER_FACED' | 'CAFE_FACED',
    });

    const tableId = options.tableId ?? dto.tableId;
    const table = tableId
      ? await this.prisma.table.findFirst({ where: { id: tableId, tenantId } })
      : null;
    if (tableId && !table) throw new BadRequestException('Unknown table');

    const channel = options.channel ?? dto.channel ?? OrderChannel.POS;
    const initialStatus = dto.status ?? OrderStatus.PENDING;
    if (initialStatus !== OrderStatus.PENDING) {
      throw new BadRequestException('New orders always start as PENDING');
    }

    const order = await this.prisma.$transaction(async (tx) => {
      const orderNumber = await this.nextOrderNumber(tx, tenantId);
      const created = await tx.order.create({
        data: {
          tenantId,
          orderNumber,
          channel,
          status: OrderStatus.PENDING,
          paymentMethod: dto.paymentMethod,
          paymentStatus:
            dto.paymentMethod && channel !== OrderChannel.QR
              ? PaymentStatus.PAID
              : PaymentStatus.PENDING,
          tableId: table?.id,
          tableName: table?.name ?? dto.tableLabel ?? null,
          customerName: dto.customerName,
          customerPhone: dto.customerPhone,
          notes: dto.notes,
          createdById: options.createdById,
          subtotal: priced.subtotal,
          discount: priced.discount,
          cgst: priced.cgst,
          sgst: priced.sgst,
          serviceFee: priced.serviceFee,
          total: priced.total,
          items: {
            create: priced.lines.map((line) => ({
              menuItemId: line.menuItemId,
              nameSnapshot: line.nameSnapshot,
              diet: line.diet,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              lineTotal: line.lineTotal + line.cgst + line.sgst,
              notes: line.notes ?? null,
              modifiers: line.modifiers
                ? (line.modifiers as unknown as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            })),
          },
        },
        include: this.include,
      });

      if (table) {
        await tx.table.update({
          where: { id: table.id },
          data: { status: TableStatus.OCCUPIED, activeOrderId: created.id },
        });
      }

      return created;
    });

    return this.view(order);
  }

  async list(tenantId: string, query: ListOrdersQuery) {
    const where: Prisma.OrderWhereInput = { tenantId };

    if (query.status) {
      const statuses = query.status
        .split(',')
        .map((value) => value.trim().toUpperCase())
        .filter((value): value is OrderStatus => value in OrderStatus);
      if (statuses.length) where.status = { in: statuses };
    }
    if (query.channel) {
      const channels = query.channel
        .split(',')
        .map((value) => value.trim().toUpperCase())
        .filter((value): value is OrderChannel => value in OrderChannel);
      if (channels.length) where.channel = { in: channels };
    }
    if (query.date) {
      const start = new Date(`${query.date}T00:00:00.000Z`);
      if (!Number.isNaN(start.getTime())) {
        const end = new Date(start);
        end.setUTCDate(end.getUTCDate() + 1);
        where.createdAt = { gte: start, lt: end };
      }
    }
    if (query.search) {
      const numeric = Number(query.search.replace(/\D/g, ''));
      where.OR = [
        ...(Number.isFinite(numeric) && numeric > 0 ? [{ orderNumber: numeric }] : []),
        { customerName: { contains: query.search, mode: 'insensitive' } },
        { customerPhone: { contains: query.search } },
        { tableName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const orders = await this.prisma.order.findMany({
      where,
      include: this.include,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return orders.map((order) => this.view(order));
  }

  async get(tenantId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, tenantId },
      include: this.include,
    });
    if (!order) throw new NotFoundException('Order not found');
    return this.view(order);
  }

  async updateStatus(tenantId: string, id: string, status: OrderStatus) {
    const order = await this.prisma.order.findFirst({ where: { id, tenantId } });
    if (!order) throw new NotFoundException('Order not found');

    const allowed = STATUS_FLOW[order.status];
    if (order.status === status) return this.view(await this.getRaw(tenantId, id));
    if (!canTransition(order.status, status)) {
      throw new ForbiddenException(
        `Cannot move an order from ${order.status} to ${status} — allowed: ${allowed.join(', ') || 'none'}`,
      );
    }

    const timestampField = TIMESTAMP_FIELD[status];
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.order.update({
        where: { id: order.id },
        data: {
          status,
          ...(timestampField ? { [timestampField]: new Date() } : {}),
        },
        include: this.include,
      });

      if (status === OrderStatus.ACCEPTED) {
        await this.deductStock(tx, tenantId, order.id);
      }

      if (status === OrderStatus.SERVED || status === OrderStatus.CANCELLED) {
        if (order.tableId) {
          await tx.table.update({
            where: { id: order.tableId },
            data: { status: TableStatus.AVAILABLE, activeOrderId: null },
          });
        }
        if (status === OrderStatus.SERVED) {
          await this.creditCustomer(tx, tenantId, next);
        }
      }

      return next;
    });

    return this.view(updated);
  }

  private async getRaw(tenantId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, tenantId },
      include: this.include,
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async markPaid(tenantId: string, id: string, method: string) {
    const order = await this.prisma.order.findFirst({ where: { id, tenantId } });
    if (!order) throw new NotFoundException('Order not found');

    await this.prisma.$transaction([
      this.prisma.order.update({
        where: { id },
        data: {
          paymentStatus: PaymentStatus.PAID,
          paymentMethod: method as never,
        },
      }),
      this.prisma.payment.create({
        data: {
          tenantId,
          orderId: id,
          method: method as never,
          status: PaymentStatus.PAID,
          amount: order.total,
        },
      }),
    ]);

    return this.view(await this.getRaw(tenantId, id));
  }

  async requestBill(tenantId: string, tableId: string) {
    const table = await this.prisma.table.findFirst({ where: { id: tableId, tenantId } });
    if (!table) throw new NotFoundException('Table not found');
    return this.prisma.table.update({
      where: { id: tableId },
      data: { status: TableStatus.BILL_REQUESTED },
    });
  }

  /**
   * Deducts recipe ingredients and auto-86s any dish whose stock has run out.
   * Runs inside the accept-order transaction so KDS never shows accepted work
   * against stock that does not exist.
   */
  private async deductStock(tx: Prisma.TransactionClient, tenantId: string, orderId: string) {
    const items = await tx.orderItem.findMany({ where: { orderId } });
    const menuItemIds = [...new Set(items.map((item) => item.menuItemId))];
    const recipes = await tx.recipeItem.findMany({
      where: { menuItemId: { in: menuItemIds } },
    });

    for (const item of items) {
      const lines = recipes.filter((recipe) => recipe.menuItemId === item.menuItemId);
      for (const line of lines) {
        const delta = -(line.qty * item.quantity);
        const ingredient = await tx.ingredient.update({
          where: { id: line.ingredientId },
          data: { stockQty: { increment: delta } },
        });
        await tx.stockLog.create({
          data: {
            tenantId,
            ingredientId: line.ingredientId,
            delta,
            reason: StockReason.ORDER_DEDUCTION,
            note: `Order ${orderId.slice(0, 8)}`,
          },
        });
        if (ingredient.stockQty <= 0) {
          const siblings = await tx.recipeItem.findMany({
            where: { ingredientId: line.ingredientId },
            select: { menuItemId: true },
          });
          await tx.menuItem.updateMany({
            where: { id: { in: siblings.map((sibling) => sibling.menuItemId) }, tenantId },
            data: { isAvailable: false },
          });
        }
      }
    }
  }

  private async creditCustomer(tx: Prisma.TransactionClient, tenantId: string, order: Order) {
    if (!order.customerPhone) return;

    const orderCount = await tx.order.count({
      where: { tenantId, customerPhone: order.customerPhone, status: OrderStatus.SERVED },
    });
    if (orderCount > 1) {
      const existing = await tx.customer.findUnique({
        where: { tenantId_phone: { tenantId, phone: order.customerPhone } },
      });
      if (existing) return;
    }

    await tx.customer.upsert({
      where: { tenantId_phone: { tenantId, phone: order.customerPhone } },
      create: {
        tenantId,
        name: order.customerName ?? 'Guest',
        phone: order.customerPhone,
        visits: 1,
        totalSpent: order.total,
        loyaltyPoints: Math.floor(order.total / 10_000),
        lastVisitAt: new Date(),
      },
      update: {
        name: order.customerName ?? undefined,
        visits: { increment: 1 },
        totalSpent: { increment: order.total },
        loyaltyPoints: { increment: Math.floor(order.total / 10_000) },
        lastVisitAt: new Date(),
      },
    });
  }
}
