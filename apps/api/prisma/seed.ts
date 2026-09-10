import { PrismaClient, FeeModel, UserRole } from '@prisma/client'
const prisma = new PrismaClient()
async function main() {
  const tenant = await prisma.tenant.upsert({ where: { slug: 'bean-theory' }, update: {}, create: { name: 'Bean Theory', slug: 'bean-theory' } })
  const outlet = await prisma.outlet.upsert({ where: { id: '00000000-0000-0000-0000-000000000001' }, update: {}, create: { id: '00000000-0000-0000-0000-000000000001', tenantId: tenant.id, name: 'Indiranagar', city: 'Bengaluru' } })
  await prisma.feeConfig.upsert({ where: { tenantId: tenant.id }, update: {}, create: { tenantId: tenant.id, feeAmount: 100, feeModel: FeeModel.CUSTOMER_FACED } })
  await prisma.user.upsert({ where: { phoneHash: 'seed-owner' }, update: {}, create: { tenantId: tenant.id, phoneHash: 'seed-owner', displayName: 'Arjun Mehta', role: UserRole.OWNER } })
  for (const item of [{ name: 'Iced Spanish Latte', category: 'Coffee', price: 240 }, { name: 'Avocado Toast', category: 'Food', price: 300 }, { name: 'Masala Chai', category: 'Coffee', price: 110 }]) await prisma.menuItem.create({ data: { tenantId: tenant.id, ...item } }).catch(() => undefined)
  console.log({ tenantId: tenant.id, outletId: outlet.id })
}
main().finally(() => prisma.$disconnect())
