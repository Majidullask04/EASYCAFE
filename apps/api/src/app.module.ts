import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { PrismaService } from './prisma.service'
import { HealthController } from './health.controller'
import { MenuController } from './menu.controller'
import { OrdersController } from './orders.controller'
import { FeeService } from './fee.service'
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true })], controllers: [HealthController, MenuController, OrdersController], providers: [PrismaService, FeeService] })
export class AppModule {}
