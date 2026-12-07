import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCategoryDto,
  CreateMenuItemDto,
  UpdateCategoryDto,
  UpdateMenuItemDto,
} from './menu.dto';

const itemInclude = {
  groups: { include: { options: true }, orderBy: { name: 'asc' } },
  category: true,
} satisfies Prisma.MenuItemInclude;

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  async catalogue(tenantId: string) {
    const [categories, items] = await Promise.all([
      this.prisma.category.findMany({
        where: { tenantId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: { _count: { select: { items: true } } },
      }),
      this.prisma.menuItem.findMany({
        where: { tenantId },
        include: itemInclude,
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
    ]);

    return {
      categories: categories.map(({ _count, ...category }) => ({
        ...category,
        itemCount: _count.items,
      })),
      items,
    };
  }

  async createItem(tenantId: string, dto: CreateMenuItemDto) {
    await this.assertCategory(tenantId, dto.categoryId);
    const { modifierGroups, ...data } = dto;

    return this.prisma.menuItem.create({
      data: {
        ...data,
        tenantId,
        groups: modifierGroups?.length
          ? {
              create: modifierGroups.map((group) => ({
                name: group.name,
                minSelect: group.minSelect ?? 0,
                maxSelect: group.maxSelect ?? 1,
                options: {
                  create: group.options.map((option) => ({
                    name: option.name,
                    priceDelta: option.priceDelta ?? 0,
                  })),
                },
              })),
            }
          : undefined,
      },
      include: itemInclude,
    });
  }

  async updateItem(tenantId: string, id: string, dto: UpdateMenuItemDto) {
    const existing = await this.prisma.menuItem.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Menu item not found');
    if (dto.categoryId) await this.assertCategory(tenantId, dto.categoryId);

    const { modifierGroups, ...data } = dto;

    return this.prisma.$transaction(async (tx) => {
      if (modifierGroups) {
        await tx.modifierGroup.deleteMany({ where: { menuItemId: id } });
      }
      return tx.menuItem.update({
        where: { id },
        data: {
          ...data,
          groups: modifierGroups?.length
            ? {
                create: modifierGroups.map((group) => ({
                  name: group.name,
                  minSelect: group.minSelect ?? 0,
                  maxSelect: group.maxSelect ?? 1,
                  options: {
                    create: group.options.map((option) => ({
                      name: option.name,
                      priceDelta: option.priceDelta ?? 0,
                    })),
                  },
                })),
              }
            : undefined,
        },
        include: itemInclude,
      });
    });
  }

  async setAvailability(tenantId: string, id: string, isAvailable: boolean) {
    const existing = await this.prisma.menuItem.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Menu item not found');
    return this.prisma.menuItem.update({
      where: { id },
      data: { isAvailable },
      include: itemInclude,
    });
  }

  async deleteItem(tenantId: string, id: string) {
    const existing = await this.prisma.menuItem.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { orderItems: true } } },
    });
    if (!existing) throw new NotFoundException('Menu item not found');
    if (existing._count.orderItems > 0) {
      throw new BadRequestException(
        'This dish has order history — mark it 86’d (unavailable) instead of deleting it',
      );
    }
    await this.prisma.menuItem.delete({ where: { id } });
    return { ok: true };
  }

  async createCategory(tenantId: string, dto: CreateCategoryDto) {
    const duplicate = await this.prisma.category.findFirst({
      where: { tenantId, name: { equals: dto.name, mode: 'insensitive' } },
    });
    if (duplicate) throw new BadRequestException('A category with that name already exists');

    return this.prisma.category.create({
      data: { tenantId, name: dto.name, sortOrder: dto.sortOrder ?? 0 },
    });
  }

  async updateCategory(tenantId: string, id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Category not found');
    return this.prisma.category.update({
      where: { id },
      data: { name: dto.name, sortOrder: dto.sortOrder ?? existing.sortOrder },
    });
  }

  async deleteCategory(tenantId: string, id: string) {
    const existing = await this.prisma.category.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { items: true } } },
    });
    if (!existing) throw new NotFoundException('Category not found');
    if (existing._count.items > 0) {
      throw new BadRequestException('Move the dishes to another category before deleting it');
    }
    await this.prisma.category.delete({ where: { id } });
    return { ok: true };
  }

  private async assertCategory(tenantId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, tenantId },
    });
    if (!category) throw new BadRequestException('Unknown category for this cafe');
    return category;
  }
}
