import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { TableStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTableDto, UpdateTableDto, UpdateTableStatusDto } from './tables.dto';

@Injectable()
export class TablesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    const tables = await this.prisma.table.findMany({
      where: { tenantId },
      orderBy: [{ zone: 'asc' }, { name: 'asc' }],
    });

    const activeOrders = await this.prisma.order.findMany({
      where: {
        tenantId,
        tableId: { in: tables.map((table) => table.id) },
        status: { in: ['PENDING', 'ACCEPTED', 'PREPARING', 'READY'] },
      },
      select: { id: true, tableId: true, total: true, orderNumber: true, status: true },
    });

    return tables.map((table) => {
      const order = activeOrders.find((entry) => entry.tableId === table.id);
      return {
        ...table,
        activeOrder: order
          ? { id: order.id, total: order.total, code: `EC-${String(order.orderNumber).padStart(4, '0')}`, status: order.status }
          : null,
      };
    });
  }

  async create(tenantId: string, dto: CreateTableDto) {
    const duplicate = await this.prisma.table.findFirst({
      where: { tenantId, name: dto.name },
    });
    if (duplicate) throw new BadRequestException('A table with that name already exists');

    return this.prisma.table.create({
      data: {
        tenantId,
        name: dto.name,
        zone: dto.zone ?? 'Main',
        seats: dto.seats ?? 4,
        token: randomBytes(9).toString('base64url'),
      },
    });
  }

  async update(tenantId: string, id: string, dto: UpdateTableDto) {
    await this.assertTable(tenantId, id);
    return this.prisma.table.update({
      where: { id },
      data: { name: dto.name, zone: dto.zone, seats: dto.seats },
    });
  }

  async setStatus(tenantId: string, id: string, dto: UpdateTableStatusDto) {
    await this.assertTable(tenantId, id);
    return this.prisma.table.update({
      where: { id },
      data: { status: dto.status },
    });
  }

  async rotateToken(tenantId: string, id: string) {
    await this.assertTable(tenantId, id);
    return this.prisma.table.update({
      where: { id },
      data: { token: randomBytes(9).toString('base64url'), status: TableStatus.AVAILABLE, activeOrderId: null },
    });
  }

  async remove(tenantId: string, id: string) {
    const table = await this.assertTable(tenantId, id);
    if (table.status !== TableStatus.AVAILABLE) {
      throw new BadRequestException('Close the open bill before removing this table');
    }
    await this.prisma.table.delete({ where: { id } });
    return { ok: true };
  }

  private async assertTable(tenantId: string, id: string) {
    const table = await this.prisma.table.findFirst({ where: { id, tenantId } });
    if (!table) throw new NotFoundException('Table not found');
    return table;
  }
}
