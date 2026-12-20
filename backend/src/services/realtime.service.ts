import { EventEmitter } from "events";

export interface RealtimePayload {
  event: string;
  order_id?: string;
  status?: string;
  updated_at: string;
}

export class RealtimeService extends EventEmitter {
  private subscribers = new Map<string, number>();

  subscribe(key: string, listener: (payload: RealtimePayload) => void) {
    this.on(key, listener);
    this.subscribers.set(key, (this.subscribers.get(key) ?? 0) + 1);
  }

  unsubscribe(key: string, listener: (payload: RealtimePayload) => void) {
    this.off(key, listener);
    const count = Math.max(0, (this.subscribers.get(key) ?? 1) - 1);
    if (count === 0) this.subscribers.delete(key);
    else this.subscribers.set(key, count);
  }

  emitToUser(id: bigint, payload: RealtimePayload) {
    this.emit(`USER:${id.toString()}`, payload);
  }

  emitToMerchant(id: bigint, payload: RealtimePayload) {
    this.emit(`MERCHANT:${id.toString()}`, payload);
  }

  emitToAdmin(payload: RealtimePayload) {
    this.emit("ADMIN:all", payload);
  }

  listenerCountFor(key: string) {
    return this.listenerCount(key);
  }
}
