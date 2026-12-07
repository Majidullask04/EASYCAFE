import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { SignOptions } from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import type { JwtPayload } from './jwt.strategy';

const REFRESH_TTL_DAYS = 30;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private hashRefresh(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private slugify(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'cafe';
  }

  private async issueTokens(user: {
    id: string;
    tenantId: string;
    role: UserRole;
    email: string;
    name: string;
  }) {
    const payload: JwtPayload = {
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role,
      email: user.email,
      name: user.name,
    };

    const accessToken = await this.jwt.signAsync(payload, {
      secret: process.env.JWT_SECRET ?? 'dev-only-insecure-secret',
      expiresIn: (process.env.JWT_ACCESS_TTL ?? '900s') as SignOptions['expiresIn'],
    });

    const refreshToken = randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashRefresh(refreshToken),
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 900,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId },
    };
  }

  private async uniqueSlug(base: string) {
    let candidate = this.slugify(base);
    let suffix = 1;
    while (await this.prisma.tenant.findUnique({ where: { slug: candidate } })) {
      suffix += 1;
      candidate = `${this.slugify(base)}-${suffix}`;
    }
    return candidate;
  }

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (existing) throw new ConflictException('An account with this email already exists');

    const slug = await this.uniqueSlug(dto.cafeName);
    const passwordHash = await bcrypt.hash(dto.password, 11);

    const tenant = await this.prisma.tenant.create({
      data: {
        name: dto.cafeName,
        slug,
        settings: {
          create: {
            cafeName: dto.cafeName,
            city: dto.city ?? null,
            gstin: null,
          },
        },
        users: {
          create: {
            email: dto.email.toLowerCase(),
            passwordHash,
            name: dto.ownerName,
            role: UserRole.OWNER,
          },
        },
        categories: {
          createMany: {
            data: [
              { name: 'Coffee', sortOrder: 1 },
              { name: 'Food', sortOrder: 2 },
              { name: 'Bakery', sortOrder: 3 },
              { name: 'Beverages', sortOrder: 4 },
            ],
          },
        },
        tables: {
          createMany: {
            data: Array.from({ length: 6 }).map((_, index) => ({
              name: `T${String(index + 1).padStart(2, '0')}`,
              seats: index % 2 === 0 ? 2 : 4,
              zone: 'Main',
              token: randomBytes(9).toString('base64url'),
            })),
          },
        },
      },
      include: { users: true },
    });

    const owner = tenant.users[0];
    return this.issueTokens(owner);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!user || !user.isActive) throw new UnauthorizedException('Invalid email or password');

    const matches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matches) throw new UnauthorizedException('Invalid email or password');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.issueTokens(user);
  }

  async refresh(refreshToken: string) {
    const tokenHash = this.hashRefresh(refreshToken);
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.revokedAt || record.expiresAt < new Date() || !record.user.isActive) {
      throw new UnauthorizedException('Session expired — please sign in again');
    }

    // Rotate: the presented refresh token is single-use.
    await this.prisma.refreshToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(record.user);
  }

  async logout(refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: this.hashRefresh(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  async me(userId: string, tenantId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId },
      include: { tenant: { include: { settings: true } } },
    });
    if (!user) throw new UnauthorizedException('Staff account not found');

    const { passwordHash: _passwordHash, tenant, ...safeUser } = user;
    return { user: safeUser, tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug }, settings: tenant.settings };
  }
}
