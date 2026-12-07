import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({ log: ['warn', 'error'] });
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Prisma connected');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

/**
 * Tenant isolation is enforced in three layers:
 *  1. Every service derives `tenantId` from the verified JWT principal (or a
 *     slug + table-token lookup for public QR routes) and filters on it.
 *  2. `scripts/rls.sql` adds PostgreSQL Row Level Security as defence in depth.
 *  3. Integration tests assert cross-tenant reads return 404, not data.
 */
