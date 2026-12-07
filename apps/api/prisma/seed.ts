/**
 * Seeds a realistic demo cafe: Bean Theory, Indiranagar.
 * Safe to re-run — the tenant is dropped (cascade) and rebuilt each time.
 *
 * Staff logins (password for every demo account: EasyCafe@123)
 *   owner@easycafe.in   OWNER
 *   manager@easycafe.in MANAGER
 *   cashier@easycafe.in CASHIER
 *   kitchen@easycafe.in KITCHEN
 */
import { PrismaClient, Diet, OrderStatus, PaymentMethod, PaymentStatus, UserRole, OrderChannel, StockReason } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { priceOrder } from '../src/orders/fee.service';

const prisma = new PrismaClient();

const SLUG = 'bean-theory';
const DEMO_TABLE_TOKENS: Record<string, string> = {
  T01: 'bt-t01-2f7a9c',
  T02: 'bt-t02-8d1b4e',
  T03: 'bt-t03-5c3e7a',
  T04: 'bt-t04-9a6f2d',
  T05: 'bt-t05-4b8d1f',
  T06: 'bt-t06-7e2c5b',
  T07: 'bt-t07-1f9a3c',
  T08: 'bt-t08-6d4b8e',
};

type SeedItem = {
  name: string;
  category: string;
  price: number;
  diet: Diet;
  description: string;
  bestseller?: boolean;
  spice?: number;
  prep?: number;
  groups?: { name: string; min: number; max: number; options: { name: string; delta: number }[] }[];
};

const MENU: SeedItem[] = [
  { name: 'Iced Spanish Latte', category: 'Coffee', price: 24000, diet: Diet.VEG, bestseller: true, description: 'Double shot espresso shaken with sweetened condensed milk and cold dairy.', groups: [{ name: 'Milk', min: 1, max: 1, options: [{ name: 'Whole milk', delta: 0 }, { name: 'Oat milk', delta: 4000 }, { name: 'Almond milk', delta: 4000 }] }, { name: 'Extras', min: 0, max: 2, options: [{ name: 'Extra shot', delta: 5000 }, { name: 'Vanilla syrup', delta: 3000 }] }] },
  { name: 'Kyoto Cold Brew', category: 'Coffee', price: 21000, diet: Diet.VEG, bestseller: true, description: '18-hour single-origin slow drip cold brew over clear ice.' },
  { name: 'Cappuccino', category: 'Coffee', price: 18000, diet: Diet.VEG, description: 'Velvet microfoam over a 25-second ristretto extraction.', groups: [{ name: 'Size', min: 1, max: 1, options: [{ name: 'Regular 180 ml', delta: 0 }, { name: 'Large 240 ml', delta: 3000 }] }] },
  { name: 'Filter Kaapi', category: 'Coffee', price: 12000, diet: Diet.VEG, description: 'Chicory blend decoction, hot milk, served in a steel dabara.' },
  { name: 'Avocado Sourdough Toast', category: 'Food', price: 30000, diet: Diet.VEG, bestseller: true, description: 'Hass avocado, cherry tomato, feta crumble and chilli flakes on sourdough.', prep: 10 },
  { name: 'Crispy Samosa Chaat', category: 'Food', price: 16000, diet: Diet.VEG, spice: 2, description: 'Crushed samosas, spiced chickpeas, mint chutney, tamarind and sev.' },
  { name: 'Paneer Tikka Sandwich', category: 'Food', price: 26000, diet: Diet.VEG, spice: 2, description: 'Charred paneer tikka, mint mayo and pickled onion in a milk bun.' },
  { name: 'Chicken Pesto Panini', category: 'Food', price: 32000, diet: Diet.NON_VEG, description: 'Herb chicken, basil pesto and mozzarella pressed in ciabatta.' },
  { name: 'Masala Omelette Bun', category: 'Food', price: 18000, diet: Diet.EGG, spice: 1, description: 'Two-egg masala omelette, green chutney, buttered bun.' },
  { name: 'Blueberry Cheesecake Muffin', category: 'Bakery', price: 19000, diet: Diet.VEG, description: 'Cream cheese swirl and wild blueberry reduction.' },
  { name: 'Butter Croissant', category: 'Bakery', price: 14000, diet: Diet.VEG, description: '72-hour laminated dough, cultured butter, crisp shell.' },
  { name: 'Almond Biscotti', category: 'Bakery', price: 9000, diet: Diet.VEG, description: 'Twice-baked almond biscotti — built for dipping.' },
  { name: 'Artisan Masala Chai', category: 'Beverages', price: 11000, diet: Diet.VEG, description: 'Assam leaf, lemongrass, cardamom and ginger slow-brewed.', groups: [{ name: 'Sweetness', min: 1, max: 1, options: [{ name: 'Regular', delta: 0 }, { name: 'Less sugar', delta: 0 }] }] },
  { name: 'Cold Pressed Orange', category: 'Beverages', price: 16000, diet: Diet.VEG, description: 'Four Nagpur oranges, pressed to order, no sugar.' },
  { name: 'Iced Matcha', category: 'Beverages', price: 22000, diet: Diet.VEG, description: 'Ceremonial matcha whisked with chilled oat milk.' },
];

const INGREDIENTS: { name: string; unit: string; stock: number; par: number; cost: number }[] = [
  { name: 'Espresso beans', unit: 'g', stock: 4200, par: 1500, cost: 180 },
  { name: 'Cold brew concentrate', unit: 'ml', stock: 3200, par: 1200, cost: 90 },
  { name: 'Whole milk', unit: 'ml', stock: 18000, par: 6000, cost: 7 },
  { name: 'Oat milk', unit: 'ml', stock: 2600, par: 3000, cost: 22 },
  { name: 'Condensed milk', unit: 'ml', stock: 1100, par: 800, cost: 30 },
  { name: 'Sourdough loaf', unit: 'pcs', stock: 9, par: 6, cost: 16000 },
  { name: 'Avocado', unit: 'pcs', stock: 14, par: 10, cost: 9000 },
  { name: 'Paneer', unit: 'g', stock: 2600, par: 1200, cost: 40 },
  { name: 'Chicken thigh', unit: 'g', stock: 3100, par: 1500, cost: 55 },
  { name: 'Ciabatta', unit: 'pcs', stock: 12, par: 8, cost: 6000 },
  { name: 'Milk bun', unit: 'pcs', stock: 18, par: 10, cost: 2500 },
  { name: 'Potato', unit: 'pcs', stock: 26, par: 12, cost: 2000 },
  { name: 'Refined flour', unit: 'g', stock: 8400, par: 3000, cost: 6 },
  { name: 'Cultured butter', unit: 'g', stock: 2100, par: 1000, cost: 70 },
  { name: 'Blueberries', unit: 'g', stock: 780, par: 900, cost: 90 },
  { name: 'Matcha powder', unit: 'g', stock: 320, par: 250, cost: 420 },
  { name: 'Assam tea leaf', unit: 'g', stock: 1400, par: 600, cost: 60 },
  { name: 'Nagpur orange', unit: 'pcs', stock: 38, par: 24, cost: 2500 },
];

const RECIPES: Record<string, { ingredient: string; qty: number }[]> = {
  'Iced Spanish Latte': [{ ingredient: 'Espresso beans', qty: 18 }, { ingredient: 'Whole milk', qty: 150 }, { ingredient: 'Condensed milk', qty: 30 }],
  'Kyoto Cold Brew': [{ ingredient: 'Cold brew concentrate', qty: 180 }],
  Cappuccino: [{ ingredient: 'Espresso beans', qty: 16 }, { ingredient: 'Whole milk', qty: 160 }],
  'Filter Kaapi': [{ ingredient: 'Espresso beans', qty: 14 }, { ingredient: 'Whole milk', qty: 140 }],
  'Avocado Sourdough Toast': [{ ingredient: 'Sourdough loaf', qty: 2 }, { ingredient: 'Avocado', qty: 1 }],
  'Crispy Samosa Chaat': [{ ingredient: 'Potato', qty: 2 }],
  'Paneer Tikka Sandwich': [{ ingredient: 'Paneer', qty: 90 }, { ingredient: 'Milk bun', qty: 1 }],
  'Chicken Pesto Panini': [{ ingredient: 'Chicken thigh', qty: 120 }, { ingredient: 'Ciabatta', qty: 1 }],
  'Masala Omelette Bun': [{ ingredient: 'Milk bun', qty: 1 }],
  'Blueberry Cheesecake Muffin': [{ ingredient: 'Refined flour', qty: 60 }, { ingredient: 'Cultured butter', qty: 30 }, { ingredient: 'Blueberries', qty: 40 }],
  'Butter Croissant': [{ ingredient: 'Refined flour', qty: 70 }, { ingredient: 'Cultured butter', qty: 45 }],
  'Artisan Masala Chai': [{ ingredient: 'Assam tea leaf', qty: 8 }, { ingredient: 'Whole milk', qty: 120 }],
  'Cold Pressed Orange': [{ ingredient: 'Nagpur orange', qty: 4 }],
  'Iced Matcha': [{ ingredient: 'Matcha powder', qty: 6 }, { ingredient: 'Oat milk', qty: 180 }],
};

async function main() {
  const existing = await prisma.tenant.findUnique({ where: { slug: SLUG } });
  if (existing) {
    // Orders hold restrictive FKs to menu items, so clear them before the tenant cascade.
    await prisma.orderItem.deleteMany({ where: { order: { tenantId: existing.id } } });
    await prisma.payment.deleteMany({ where: { tenantId: existing.id } });
    await prisma.order.deleteMany({ where: { tenantId: existing.id } });
    await prisma.tenant.delete({ where: { id: existing.id } });
  }

  const passwordHash = await bcrypt.hash('EasyCafe@123', 11);

  const tenant = await prisma.tenant.create({
    data: {
      name: 'Bean Theory',
      slug: SLUG,
      settings: {
        create: {
          cafeName: 'Bean Theory',
          legalName: 'Bean Theory Hospitality LLP',
          gstin: '29ABCDE1234F1Z5',
          fssai: '11223344556677',
          address: '12, 100 Feet Road, Indiranagar',
          city: 'Bengaluru',
          phone: '+91 80 4123 8890',
          invoicePrefix: 'BT',
          cgstRate: 250,
          sgstRate: 250,
          serviceFee: 100,
          feeModel: 'CUSTOMER_FACED',
          kotHeader: 'BEAN THEORY — KITCHEN ORDER',
          kotFooter: 'Serve within 12 minutes. Ask for a re-fire if delayed.',
          openTime: '08:00',
          closeTime: '23:00',
        },
      },
      users: {
        create: [
          { email: 'owner@easycafe.in', name: 'Majid Ullas', role: UserRole.OWNER, passwordHash },
          { email: 'manager@easycafe.in', name: 'Ritika Menon', role: UserRole.MANAGER, passwordHash },
          { email: 'cashier@easycafe.in', name: 'Arun Prasad', role: UserRole.CASHIER, passwordHash },
          { email: 'kitchen@easycafe.in', name: 'Chef Yusuf', role: UserRole.KITCHEN, passwordHash },
        ],
      },
    },
    include: { users: true },
  });

  const userByRole = Object.fromEntries(tenant.users.map((user) => [user.role, user]));

  const categories = await Promise.all(
    ['Coffee', 'Food', 'Bakery', 'Beverages'].map(async (name, index) =>
      prisma.category.create({
        data: { tenantId: tenant.id, name, sortOrder: index },
      }),
    ),
  );

  const ingredientByName = new Map<string, string>();
  for (const ingredient of INGREDIENTS) {
    const created = await prisma.ingredient.create({
      data: {
        tenantId: tenant.id,
        name: ingredient.name,
        unit: ingredient.unit,
        stockQty: ingredient.stock,
        parLevel: ingredient.par,
        costPerUnit: ingredient.cost,
      },
    });
    ingredientByName.set(ingredient.name, created.id);
  }

  const menuByName = new Map<string, { id: string; price: number; gstRate: number; diet: Diet; name: string }>();

  for (const [index, item] of MENU.entries()) {
    const category = categories.find((entry) => entry.name === item.category);
    const created = await prisma.menuItem.create({
      data: {
        tenantId: tenant.id,
        categoryId: category!.id,
        name: item.name,
        description: item.description,
        price: item.price,
        diet: item.diet,
        isBestseller: item.bestseller ?? false,
        spiceLevel: item.spice ?? 0,
        prepMinutes: item.prep ?? 6,
        gstRate: 500,
        sortOrder: index,
        groups: item.groups
          ? {
              create: item.groups.map((group) => ({
                name: group.name,
                minSelect: group.min,
                maxSelect: group.max,
                options: { create: group.options.map((option) => ({ name: option.name, priceDelta: option.delta })) },
              })),
            }
          : undefined,
      },
    });
    menuByName.set(created.name, created);

    for (const line of RECIPES[item.name] ?? []) {
      await prisma.recipeItem.create({
        data: {
          menuItemId: created.id,
          ingredientId: ingredientByName.get(line.ingredient)!,
          qty: line.qty,
        },
      });
    }
  }

  const tables = await Promise.all(
    Object.entries(DEMO_TABLE_TOKENS).map(async ([name, token], index) =>
      prisma.table.create({
        data: {
          tenantId: tenant.id,
          name,
          token,
          seats: index % 2 === 0 ? 2 : 4,
          zone: index < 4 ? 'Window' : 'Main',
        },
      }),
    ),
  );

  await prisma.stockLog.createMany({
    data: [
      { tenantId: tenant.id, ingredientId: ingredientByName.get('Blueberries')!, delta: -120, reason: StockReason.WASTAGE, note: 'Spoiled overnight in chiller' },
      { tenantId: tenant.id, ingredientId: ingredientByName.get('Whole milk')!, delta: 6000, reason: StockReason.RESTOCK, note: 'Morning dairy delivery' },
      { tenantId: tenant.id, ingredientId: ingredientByName.get('Oat milk')!, delta: -400, reason: StockReason.ORDER_DEDUCTION, note: 'Service deduction' },
    ],
  });

  const customers = await Promise.all(
    [
      { name: 'Ananya Rao', phone: '9845012345', visits: 14, totalSpent: 1264000, points: 126 },
      { name: 'Kabir Shah', phone: '9845054321', visits: 9, totalSpent: 742000, points: 74 },
      { name: 'Meera Iyer', phone: '9900011223', visits: 22, totalSpent: 2189000, points: 218 },
      { name: 'Rohit Nair', phone: '9945566778', visits: 3, totalSpent: 186000, points: 18 },
    ].map(async (customer) =>
      prisma.customer.create({
        data: {
          tenantId: tenant.id,
          name: customer.name,
          phone: customer.phone,
          visits: customer.visits,
          totalSpent: customer.totalSpent,
          loyaltyPoints: customer.points,
          lastVisitAt: new Date(Date.now() - 1000 * 60 * 60 * 26),
        },
      }),
    ),
  );

  // Live KDS queue + history, priced through the same engine the API uses.
  const plan: { items: [string, number][]; status: OrderStatus; minutesAgo: number; channel: OrderChannel; table: number; customer?: number }[] = [
    { items: [['Iced Spanish Latte', 2], ['Avocado Sourdough Toast', 1]], status: OrderStatus.PENDING, minutesAgo: 2, channel: OrderChannel.QR, table: 1, customer: 0 },
    { items: [['Cappuccino', 1], ['Butter Croissant', 2]], status: OrderStatus.PENDING, minutesAgo: 5, channel: OrderChannel.QR, table: 3 },
    { items: [['Chicken Pesto Panini', 1], ['Kyoto Cold Brew', 1]], status: OrderStatus.PREPARING, minutesAgo: 9, channel: OrderChannel.QR, table: 2, customer: 1 },
    { items: [['Paneer Tikka Sandwich', 2], ['Artisan Masala Chai', 2]], status: OrderStatus.PREPARING, minutesAgo: 14, channel: OrderChannel.POS, table: 5, customer: 2 },
    { items: [['Blueberry Cheesecake Muffin', 3]], status: OrderStatus.READY, minutesAgo: 17, channel: OrderChannel.QR, table: 4 },
    { items: [['Masala Omelette Bun', 1], ['Filter Kaapi', 2]], status: OrderStatus.SERVED, minutesAgo: 63, channel: OrderChannel.QR, table: 6, customer: 3 },
    { items: [['Iced Matcha', 1], ['Almond Biscotti', 2]], status: OrderStatus.SERVED, minutesAgo: 95, channel: OrderChannel.POS, table: 7 },
    { items: [['Avocado Sourdough Toast', 2], ['Cold Pressed Orange', 2]], status: OrderStatus.SERVED, minutesAgo: 140, channel: OrderChannel.QR, table: 8, customer: 0 },
    { items: [['Crispy Samosa Chaat', 1], ['Artisan Masala Chai', 1]], status: OrderStatus.SERVED, minutesAgo: 190, channel: OrderChannel.TAKEAWAY, table: 0 },
  ];

  let orderNumber = 1040;
  for (const entry of plan) {
    const createdAt = new Date(Date.now() - entry.minutesAgo * 60_000);
    const lines = entry.items.map(([name, quantity]) => {
      const dish = menuByName.get(name)!;
      return {
        menuItemId: dish.id,
        nameSnapshot: dish.name,
        diet: dish.diet,
        quantity,
        unitPrice: dish.price,
        gstRate: dish.gstRate,
      };
    });
    const priced = priceOrder({
      lines,
      cgstRate: 250,
      sgstRate: 250,
      serviceFee: 100,
      feeModel: 'CUSTOMER_FACED',
    });
    orderNumber += 1;
    const table = entry.table > 0 ? tables[entry.table - 1] : null;
    const customer = entry.customer !== undefined ? customers[entry.customer] : null;

    const order = await prisma.order.create({
      data: {
        tenantId: tenant.id,
        orderNumber,
        channel: entry.channel,
        status: entry.status,
        paymentStatus: entry.status === OrderStatus.SERVED ? PaymentStatus.PAID : PaymentStatus.PENDING,
        paymentMethod: entry.channel === OrderChannel.QR ? PaymentMethod.UPI : PaymentMethod.CASH,
        tableId: table?.id ?? null,
        tableName: table?.name ?? null,
        customerId: customer?.id ?? null,
        customerName: customer?.name ?? null,
        customerPhone: customer?.phone ?? null,
        createdById: entry.channel === OrderChannel.POS ? userByRole[UserRole.CASHIER]?.id : null,
        subtotal: priced.subtotal,
        discount: priced.discount,
        cgst: priced.cgst,
        sgst: priced.sgst,
        serviceFee: priced.serviceFee,
        total: priced.total,
        createdAt,
        updatedAt: createdAt,
        acceptedAt:
          entry.status === OrderStatus.PENDING ? null : new Date(createdAt.getTime() + 45_000),
        preparingAt: ([OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.SERVED] as OrderStatus[]).includes(entry.status)
          ? new Date(createdAt.getTime() + 120_000)
          : null,
        readyAt: ([OrderStatus.READY, OrderStatus.SERVED] as OrderStatus[]).includes(entry.status)
          ? new Date(createdAt.getTime() + 420_000)
          : null,
        servedAt: entry.status === OrderStatus.SERVED ? new Date(createdAt.getTime() + 540_000) : null,
        items: {
          create: priced.lines.map((line) => ({
            menuItemId: line.menuItemId,
            nameSnapshot: line.nameSnapshot,
            diet: line.diet,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            lineTotal: line.lineTotal + line.cgst + line.sgst,
          })),
        },
      },
    });

    if (table && ([OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY] as OrderStatus[]).includes(entry.status)) {
      await prisma.table.update({
        where: { id: table.id },
        data: { status: 'OCCUPIED', activeOrderId: order.id },
      });
    }
  }

  console.log(`Seeded ${SLUG}: ${MENU.length} dishes, ${INGREDIENTS.length} ingredients, ${tables.length} tables.`);
  console.log('Staff login: owner@easycafe.in / EasyCafe@123');
  console.log(`Customer QR: http://localhost:5173/t/${SLUG}/${DEMO_TABLE_TOKENS.T01}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
