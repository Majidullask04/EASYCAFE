import { formatOrderNumber, priceOrder } from './fee.service';

describe('priceOrder', () => {
  it('prices a simple 5% GST ticket without drift', () => {
    const result = priceOrder({
      lines: [
        { menuItemId: 'a', nameSnapshot: 'Latte', diet: 'VEG', quantity: 2, unitPrice: 24000, gstRate: 500 },
        { menuItemId: 'b', nameSnapshot: 'Toast', diet: 'VEG', quantity: 1, unitPrice: 30000, gstRate: 500 },
      ],
      cgstRate: 250,
      sgstRate: 250,
    });

    expect(result.subtotal).toBe(78000);
    expect(result.cgst).toBe(1950);
    expect(result.sgst).toBe(1950);
    expect(result.total).toBe(81900);
  });

  it('splits a discount across lines and taxes the discounted base', () => {
    const result = priceOrder({
      lines: [
        { menuItemId: 'a', nameSnapshot: 'Latte', diet: 'VEG', quantity: 1, unitPrice: 20000, gstRate: 500 },
        { menuItemId: 'b', nameSnapshot: 'Cake', diet: 'VEG', quantity: 1, unitPrice: 10000, gstRate: 1800 },
      ],
      discount: 3000,
      cgstRate: 250,
      sgstRate: 250,
    });

    expect(result.discount).toBe(3000);
    expect(result.subtotal).toBe(30000);
    // Discount is allocated pro-rata: Latte 18000 @2.5% = 450, Cake 9000 @9% = 810.
    expect(result.cgst).toBe(450 + 810);
    expect(result.sgst).toBe(450 + 810);
    expect(result.total).toBe(27000 + 1260 + 1260);
  });

  it('absorbs the platform fee when the cafe pays', () => {
    const result = priceOrder({
      lines: [{ menuItemId: 'a', nameSnapshot: 'Chai', diet: 'VEG', quantity: 1, unitPrice: 11000, gstRate: 500 }],
      cgstRate: 250,
      sgstRate: 250,
      serviceFee: 500,
      feeModel: 'CAFE_FACED',
    });
    expect(result.serviceFee).toBe(0);
    expect(result.total).toBe(11000 + 275 + 275);
  });

  it('never lets a discount exceed the subtotal or go negative', () => {
    const result = priceOrder({
      lines: [{ menuItemId: 'a', nameSnapshot: 'Cake', diet: 'VEG', quantity: 1, unitPrice: 5000, gstRate: 1800 }],
      discount: 90000,
      cgstRate: 250,
      sgstRate: 250,
    });
    expect(result.discount).toBe(5000);
    expect(result.total).toBe(0);
  });

  it('formats thermal-printer friendly order numbers', () => {
    expect(formatOrderNumber('ec', 1042)).toBe('EC-1042');
  });
});
