import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StockReason } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIngredientDto, StockAdjustmentDto, UpdateIngredientDto } from './inventory.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    const ingredients = await this.prisma.ingredient.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
      include: {
        recipe: {
          select: { menuItemId: true, qty: true, menuItem: { select: { name: true } } },
        },
      },
    });

    return ingredients.map((ingredient) => ({
      ...ingredient,
      isLow: ingredient.stockQty <= ingredient.parLevel,
      parPercent:
        ingredient.parLevel > 0
          ? Math.min(100, Math.round((ingredient.stockQty / ingredient.parLevel) * 100))
          : 100,
      usedIn: ingredient.recipe.map((line) => ({ id: line.menuItemId, name: line.menuItem.name, qty: line.qty })),
      recipe: undefined,
    }));
  }

  async logs(tenantId: string, limit = 40) {
    return this.prisma.stockLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { ingredient: { select: { name: true, unit: true } } },
    });
  }

  async create(tenantId: string, dto: CreateIngredientDto) {
    const duplicate = await this.prisma.ingredient.findFirst({
      where: { tenantId, name: { equals: dto.name, mode: 'insensitive' } },
    });
    if (duplicate) throw new BadRequestException('That ingredient already exists');

    return this.prisma.ingredient.create({ data: { ...dto, tenantId } });
  }

  async update(tenantId: string, id: string, dto: UpdateIngredientDto) {
    await this.assertIngredient(tenantId, id);
    return this.prisma.ingredient.update({ where: { id }, data: dto });
  }

  async adjust(tenantId: string, id: string, dto: StockAdjustmentDto, userId?: string) {
    const ingredient = await this.assertIngredient(tenantId, id);
    const magnitude = Math.abs(dto.quantity);
    if (magnitude === 0) throw new BadRequestException('Quantity must be greater than zero');

    const signed =
      dto.reason === StockReason.WASTAGE || dto.reason === StockReason.CORRECTION
        ? dto.quantity
        : magnitude;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.ingredient.update({
        where: { id },
        data: { stockQty: { increment: signed } },
      });
      await tx.stockLog.create({
        data: {
          tenantId,
          ingredientId: id,
          delta: signed,
          reason: dto.reason,
          note: dto.note ?? `${ingredient.name} ${signed > 0 ? 'received' : 'written off'}`,
          userId,
        },
      });
      return updated;
    });
  }

  async remove(tenantId: string, id: string) {
    await this.assertIngredient(tenantId, id);
    await this.prisma.ingredient.delete({ where: { id } });
    return { ok: true };
  }

  private async assertIngredient(tenantId: string, id: string) {
    const ingredient = await this.prisma.ingredient.findFirst({ where: { id, tenantId } });
    if (!ingredient) throw new NotFoundException('Ingredient not found');
    return ingredient;
  }
}
