import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private readonly prisma: PrismaService) {}

  private get keyId() {
    return process.env.RAZORPAY_KEY_ID ?? '';
  }

  private get keySecret() {
    return process.env.RAZORPAY_KEY_SECRET ?? '';
  }

  get configured() {
    return Boolean(this.keyId && this.keySecret);
  }

  async list(tenantId: string) {
    return this.prisma.payment.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: { order: { select: { orderNumber: true, total: true } } },
    });
  }

  /**
   * Creates a Razorpay order when keys exist. Without keys the endpoint returns
   * a clearly-labelled sandbox intent so the POS/QR demo flow still completes.
   */
  async createRazorpayOrder(tenantId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, tenantId } });
    if (!order) throw new NotFoundException('Order not found');

    const receipt = `EC-${String(order.orderNumber).padStart(4, '0')}`;

    if (!this.configured) {
      const payment = await this.prisma.payment.create({
        data: {
          tenantId,
          orderId: order.id,
          method: PaymentMethod.RAZORPAY,
          status: PaymentStatus.PENDING,
          amount: order.total,
          providerOrderId: `sandbox_${randomUUID()}`,
        },
      });
      return {
        sandbox: true,
        keyId: null,
        razorpayOrderId: payment.providerOrderId,
        amount: order.total,
        currency: 'INR',
        receipt,
      };
    }

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64')}`,
      },
      body: JSON.stringify({ amount: order.total, currency: 'INR', receipt, notes: { orderId } }),
    });

    if (!response.ok) {
      const text = await response.text();
      this.logger.error(`Razorpay order failed: ${response.status} ${text}`);
      throw new Error('Could not reach Razorpay');
    }

    const payload = (await response.json()) as { id: string; amount: number };

    await this.prisma.payment.create({
      data: {
        tenantId,
        orderId: order.id,
        method: PaymentMethod.RAZORPAY,
        status: PaymentStatus.PENDING,
        amount: order.total,
        providerOrderId: payload.id,
      },
    });

    return {
      sandbox: false,
      keyId: this.keyId,
      razorpayOrderId: payload.id,
      amount: payload.amount,
      currency: 'INR',
      receipt,
    };
  }

  /** HMAC-SHA256 verification of the raw webhook body. */
  verifyWebhook(rawBody: string, signature: string | undefined) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET ?? '';
    if (!secret || !signature) return false;

    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async handleWebhook(rawBody: string, signature: string | undefined) {
    if (!this.verifyWebhook(rawBody, signature)) {
      return { ok: false, reason: 'invalid-signature' };
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: { payment?: { entity?: { order_id?: string; id?: string; method?: string } } };
    };

    const entity = payload.payload?.payment?.entity;
    if (!entity?.order_id) return { ok: true, ignored: true };

    const payment = await this.prisma.payment.findFirst({
      where: { providerOrderId: entity.order_id },
    });
    if (!payment) return { ok: true, ignored: true };

    const paid = payload.event === 'payment.captured' || payload.event === 'order.paid';

    await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: paid ? PaymentStatus.PAID : PaymentStatus.FAILED,
          providerPaymentId: entity.id,
        },
      }),
      ...(paid && payment.orderId
        ? [
            this.prisma.order.update({
              where: { id: payment.orderId },
              data: { paymentStatus: PaymentStatus.PAID, paymentMethod: PaymentMethod.RAZORPAY },
            }),
          ]
        : []),
    ]);

    return { ok: true };
  }
}
