import {
  Body,
  Controller,
  Get,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Sse,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { Observable } from 'rxjs';
import { OrdersService } from './orders.service';
import { CreateOrderDto, ListOrdersQuery, UpdateOrderStatusDto } from './orders.dto';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RealtimeService } from '../realtime/realtime.service';
import type { JwtPayload } from '../auth/jwt.strategy';

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly realtime: RealtimeService,
    private readonly jwt: JwtService,
  ) {}

  /**
   * EventSource cannot send headers, so the KDS stream carries a short-lived
   * access token as a query parameter and is verified here before streaming.
   */
  @Public()
  @Sse('stream')
  stream(@Query('token') token: string): Observable<MessageEvent> {
    const payload = this.jwt.verify<JwtPayload>(token, {
      secret: process.env.JWT_SECRET ?? 'dev-only-insecure-secret',
    });
    return this.realtime.tenantStream(payload.tenantId);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListOrdersQuery) {
    return this.orders.list(user.tenantId, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.get(user.tenantId, id);
  }

  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    const order = await this.orders.create(user.tenantId, dto, { createdById: user.sub });
    this.realtime.publish(user.tenantId, { type: 'order.created', order }, order.id);
    return order;
  }

  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER, UserRole.KITCHEN)
  @Patch(':id/status')
  async updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    const order = await this.orders.updateStatus(user.tenantId, id, dto.status);
    this.realtime.publish(user.tenantId, { type: 'order.updated', order }, order.id);
    return order;
  }

  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @Post(':id/pay')
  async pay(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('method') method: string,
  ) {
    const order = await this.orders.markPaid(user.tenantId, id, method ?? 'CASH');
    this.realtime.publish(user.tenantId, { type: 'order.updated', order }, order.id);
    return order;
  }
}
