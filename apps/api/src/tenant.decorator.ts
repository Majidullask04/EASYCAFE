import { BadRequestException, createParamDecorator, ExecutionContext } from '@nestjs/common'
export const TenantId = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const id = ctx.switchToHttp().getRequest().header('x-tenant-id')
  if (!id) throw new BadRequestException('X-Tenant-ID header is required')
  return id
})
