import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStaffDto, UpdateSettingsDto, UpdateStaffDto } from './settings.dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { settings: true },
    });
    if (!tenant) throw new NotFoundException('Cafe not found');

    const settings =
      tenant.settings ??
      (await this.prisma.settings.create({
        data: { tenantId, cafeName: tenant.name },
      }));

    return {
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
      settings,
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    };
  }

  async update(tenantId: string, dto: UpdateSettingsDto) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Cafe not found');

    const { cafeName, ...rest } = dto;
    if (cafeName) {
      await this.prisma.tenant.update({ where: { id: tenantId }, data: { name: cafeName } });
    }

    return this.prisma.settings.upsert({
      where: { tenantId },
      create: { tenantId, cafeName: cafeName ?? tenant.name, ...rest },
      update: { ...(cafeName ? { cafeName } : {}), ...rest },
    });
  }

  async staff(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
  }

  async createStaff(tenantId: string, dto: CreateStaffDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (existing) throw new BadRequestException('That email is already in use');

    return this.prisma.user.create({
      data: {
        tenantId,
        email: dto.email.toLowerCase(),
        name: dto.name,
        role: dto.role,
        passwordHash: await bcrypt.hash(dto.password, 11),
      },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
    });
  }

  async updateStaff(tenantId: string, id: string, dto: UpdateStaffDto, actingUserId: string) {
    const user = await this.prisma.user.findFirst({ where: { id, tenantId } });
    if (!user) throw new NotFoundException('Staff member not found');

    if (actingUserId === id && dto.role && dto.role !== UserRole.OWNER && user.role === UserRole.OWNER) {
      throw new BadRequestException('You cannot remove your own owner access');
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name,
        role: dto.role,
        isActive: dto.isActive,
        ...(dto.password ? { passwordHash: await bcrypt.hash(dto.password, 11) } : {}),
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
  }
}
