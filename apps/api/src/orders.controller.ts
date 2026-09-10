import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common'
import { IsEnum } from 'class-validator'
import { OrderStatus } from '@prisma/client'
import { PrismaService } from './prisma.service'
import { FeeService } from './fee.service'
import { TenantId } from './tenant.decorator'
import { CreateOrderDto } from './orders.dto'
class StatusDto { @IsEnum(OrderStatus) status!: OrderStatus }
@Controller('v1/orders')
export class OrdersController {
  constructor(private readonly prisma: PrismaService, private readonly fees: FeeService) {}
  @Get() list(@TenantId() tenantId: string) { return this.prisma.order.findMany({ where: { tenantId }, include: { items: { include: { menuItem: true } }, outlet: true }, orderBy: { createdAt: 'desc' }, take: 100 }) }
  @Get(':id') get(@TenantId() tenantId: string, @Param('id') id: string) { return this.prisma.order.findFirstOrThrow({ where: { id, tenantId }, include: { items: { include: { menuItem: true } } } }) }
  @Post() async create(@TenantId() tenantId: string, @Body() dto: CreateOrderDto) {
    const items = await this.prisma.menuItem.findMany({ where: { tenantId, id: { in: dto.items.map(i => i.menuItemId) }, isAvailable: true } })
    if (items.length !== new Set(dto.items.map(i => i.menuItemId)).size) throw new BadRequestException('One or more menu items are unavailable')
    const subtotal = dto.items.reduce((sum, line) => sum + (items.find(i => i.id === line.menuItemId)!.price * line.quantity), 0)
    const config = await this.prisma.feeConfig.findUnique({ where: { tenantId } })
    const totals = this.fees.calculate(subtotal, config?.feeAmount ?? 100, config?.feeModel ?? 'CUSTOMER_FACED', config?.isActive ?? true)
    const count = await this.prisma.order.count({ where: { tenantId } })
    return this.prisma.order.create({ data: { tenantId, outletId: dto.outletId, orderNumber: `CF-${String(count + 1).padStart(4, '0')}`, ...totals, items: { create: dto.items.map(line => ({ menuItemId: line.menuItemId, quantity: line.quantity, unitPrice: items.find(i => i.id === line.menuItemId)!.price })) } }, include: { items: true } })
  }
  @Patch(':id/status') async updateStatus(@TenantId() tenantId: string, @Param('id') id: string, @Body() dto: StatusDto) {
    const order = await this.prisma.order.findFirst({ where: { id, tenantId } })
    if (!order) throw new NotFoundException('Order not found')
    return this.prisma.order.update({ where: { id }, data: { status: dto.status } })
  }
}
