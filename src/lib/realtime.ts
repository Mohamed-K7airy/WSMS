import { EventEmitter } from "events";

export type SwmsEventType =
  | "SESSION_REQUESTED"
  | "SESSION_APPROVED"
  | "SESSION_REJECTED"
  | "SESSION_CHECKOUT_REQUESTED"
  | "SESSION_ENDED"
  | "ORDER_CREATED"
  | "ORDER_UPDATED"
  | "ORDER_CANCELLED"
  | "BILL_GENERATED"
  | "PAYMENT_CONFIRMED"
  | "PAYMENT_REJECTED"
  | "TABLE_UPDATED"
  | "PRODUCT_UPDATED";

export interface SwmsRealtimeEvent {
  type: SwmsEventType;
  timestamp: string;
  targetRole?: "ADMIN" | "CUSTOMER" | "ALL";
  targetCustomerId?: number;
  payload?: Record<string, unknown>;
}

const globalForEvents = globalThis as unknown as {
  swmsEmitter: EventEmitter | undefined;
};

function getEmitter(): EventEmitter {
  if (!globalForEvents.swmsEmitter) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForEvents.swmsEmitter = emitter;
  }
  return globalForEvents.swmsEmitter;
}

export const swmsEventBus = getEmitter();

export function emitSwmsEvent(
  event: Omit<SwmsRealtimeEvent, "timestamp">
): void {
  const fullEvent: SwmsRealtimeEvent = {
    ...event,
    timestamp: new Date().toISOString(),
  };
  swmsEventBus.emit("swms-event", fullEvent);
}
