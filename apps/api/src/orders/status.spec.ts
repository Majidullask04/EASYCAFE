import { canTransition, STATUS_FLOW } from './orders.service';
import { OrderStatus } from '@prisma/client';

describe('KDS state machine', () => {
  it('walks the happy path one step at a time', () => {
    expect(canTransition(OrderStatus.PENDING, OrderStatus.ACCEPTED)).toBe(true);
    expect(canTransition(OrderStatus.ACCEPTED, OrderStatus.PREPARING)).toBe(true);
    expect(canTransition(OrderStatus.PREPARING, OrderStatus.READY)).toBe(true);
    expect(canTransition(OrderStatus.READY, OrderStatus.SERVED)).toBe(true);
  });

  it('refuses to skip the kitchen', () => {
    expect(canTransition(OrderStatus.PENDING, OrderStatus.SERVED)).toBe(false);
    expect(canTransition(OrderStatus.PENDING, OrderStatus.READY)).toBe(false);
    expect(canTransition(OrderStatus.PREPARING, OrderStatus.ACCEPTED)).toBe(false);
  });

  it('can cancel before it is plated, never after', () => {
    expect(canTransition(OrderStatus.PENDING, OrderStatus.CANCELLED)).toBe(true);
    expect(canTransition(OrderStatus.PREPARING, OrderStatus.CANCELLED)).toBe(true);
    expect(canTransition(OrderStatus.READY, OrderStatus.CANCELLED)).toBe(false);
  });

  it('treats served and cancelled as terminal', () => {
    expect(STATUS_FLOW[OrderStatus.SERVED]).toHaveLength(0);
    expect(STATUS_FLOW[OrderStatus.CANCELLED]).toHaveLength(0);
  });
});
