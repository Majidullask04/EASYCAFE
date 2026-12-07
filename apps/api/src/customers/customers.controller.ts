import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query('search') search?: string) {
    return this.customers.list(user.tenantId, search);
  }

  @Get(':id')
  history(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.customers.history(user.tenantId, id);
  }
}
