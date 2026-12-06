// Observer pattern: a tiny publish/subscribe event bus.
// Routes PUBLISH events ("a session was saved") and know nothing about who listens.
// Subscribers (for example the alert service) react without the routes importing them,
// so new behaviour can be added by subscribing, with no change to the routes.

const EVENTS = {
  SESSION_SAVED: 'session.saved',
  SESSION_DELETED: 'session.deleted',
  CHECKIN_SAVED: 'checkin.saved',
  CHECKIN_DELETED: 'checkin.deleted',
};

class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  // Registers a listener and returns a function that removes it again.
  subscribe(event, listener) {
    if (typeof listener !== 'function') {
      throw new TypeError('Listener must be a function');
    }
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(listener);
    return () => this.unsubscribe(event, listener);
  }

  unsubscribe(event, listener) {
    const set = this.listeners.get(event);
    if (set) set.delete(listener);
  }

  // Calls every listener and waits for all of them to finish.
  // A failing listener is logged but never throws, so one broken subscriber
  // cannot make the request that published the event fail.
  async publish(event, payload) {
    const listeners = [...(this.listeners.get(event) || [])];
    const results = await Promise.allSettled(
      listeners.map(async (listener) => listener(payload))
    );
    for (const result of results) {
      if (result.status === 'rejected') {
        console.error(`Listener for "${event}" failed:`, result.reason);
      }
    }
  }
}

// Shared instance used by the app.
const bus = new EventBus();

module.exports = { EventBus, bus, EVENTS };
