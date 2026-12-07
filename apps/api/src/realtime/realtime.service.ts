import { Injectable, MessageEvent } from '@nestjs/common';
import { Subject, Observable } from 'rxjs';
import { filter, map } from 'rxjs/operators';

export type RealtimeEvent =
  | { type: 'order.created'; order: unknown }
  | { type: 'order.updated'; order: unknown }
  | { type: 'order.deleted'; orderId: string }
  | { type: 'menu.updated' }
  | { type: 'inventory.updated' }
  | { type: 'tables.updated' }
  | { type: 'settings.updated' };

interface Envelope {
  tenantId: string;
  orderId?: string;
  event: RealtimeEvent;
}

@Injectable()
export class RealtimeService {
  private readonly bus = new Subject<Envelope>();

  publish(tenantId: string, event: RealtimeEvent, orderId?: string) {
    this.bus.next({ tenantId, event, orderId });
  }

  tenantStream(tenantId: string): Observable<MessageEvent> {
    return this.bus.asObservable().pipe(
      filter((envelope) => envelope.tenantId === tenantId),
      map((envelope) => ({
        type: envelope.event.type,
        data: JSON.stringify(envelope.event),
      })),
    );
  }

  orderStream(tenantId: string, orderId: string): Observable<MessageEvent> {
    return this.bus.asObservable().pipe(
      filter(
        (envelope) =>
          envelope.tenantId === tenantId &&
          (envelope.orderId === orderId || envelope.event.type === 'order.updated'),
      ),
      filter((envelope) => envelope.orderId === orderId),
      map((envelope) => ({
        type: envelope.event.type,
        data: JSON.stringify(envelope.event),
      })),
    );
  }
}
