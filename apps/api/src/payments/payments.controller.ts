import { Body, Controller, Get, Headers, Post, RawBodyRequest, Req } from '@nestjs/common';
import type { Request } from 'express';
import { UserRole } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.payments.list(user.tenantId);
  }

  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @Post('razorpay/order')
  createRazorpayOrder(@CurrentUser() user: AuthUser, @Body('orderId') orderId: string) {
    return this.payments.createRazorpayOrder(user.tenantId, orderId);
  }

  @Public()
  @Post('razorpay/webhook')
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string | undefined,
  ) {
    const raw = request.rawBody?.toString('utf8') ?? JSON.stringify(request.body ?? {});
    return this.payments.handleWebhook(raw, signature);
  }
}
