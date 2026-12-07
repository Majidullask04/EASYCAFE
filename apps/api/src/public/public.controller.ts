import {
  Body,
  Controller,
  Get,
  MessageEvent,
  Param,
  Post,
  Sse,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { PublicService } from './public.service';
import { CreatePublicOrderDto } from '../orders/orders.dto';
import { Public } from '../common/decorators/public.decorator';
import { RealtimeService } from '../realtime/realtime.service';
import { Throttle } from '@nestjs/throttler';

@Public()
@Controller('public/:cafeSlug')
export class PublicController {
  constructor(
    private readonly publicService: PublicService,
    private readonly realtime: RealtimeService,
  ) {}

  @Get('tables/:tableToken/menu')
  menu(@Param('cafeSlug') cafeSlug: string, @Param('tableToken') tableToken: string) {
    return this.publicService.menu(cafeSlug, tableToken);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('tables/:tableToken/orders')
  placeOrder(
    @Param('cafeSlug') cafeSlug: string,
    @Param('tableToken') tableToken: string,
    @Body() dto: CreatePublicOrderDto,
  ) {
    return this.publicService.placeOrder(cafeSlug, tableToken, dto);
  }

  @Get('tables/:tableToken/orders/:orderId')
  order(
    @Param('cafeSlug') cafeSlug: string,
    @Param('tableToken') tableToken: string,
    @Param('orderId') orderId: string,
  ) {
    return this.publicService.order(cafeSlug, tableToken, orderId);
  }

  @Sse('orders/:orderId/stream')
  async stream(
    @Param('cafeSlug') cafeSlug: string,
    @Param('orderId') orderId: string,
  ): Promise<Observable<MessageEvent>> {
    const { tenantId } = await this.publicService.streamContext(cafeSlug, orderId);
    return this.realtime.orderStream(tenantId, orderId);
  }

  @Post('tables/:tableToken/bill-request')
  requestBill(@Param('cafeSlug') cafeSlug: string, @Param('tableToken') tableToken: string) {
    return this.publicService.requestBill(cafeSlug, tableToken);
  }
}
