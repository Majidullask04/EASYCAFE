import { Controller, Get, Query } from '@nestjs/common'
import { PrismaService } from './prisma.service'
import { TenantId } from './tenant.decorator'
@Controller('v1/menu')
export class MenuController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  list(@TenantId() tenantId: string, @Query('category') category?: string) {
    return this.prisma.menuItem.findMany({ where: { tenantId, isAvailable: true, ...(category ? { category } : {}) }, orderBy: [{ category: 'asc' }, { name: 'asc' }] })
  }
}
