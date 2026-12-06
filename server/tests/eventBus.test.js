const { EventBus } = require('../src/events/eventBus');

describe('EventBus (Observer pattern)', () => {
  test('delivers the payload to a subscriber', async () => {
    const bus = new EventBus();
    const listener = jest.fn();
    bus.subscribe('thing.happened', listener);

    await bus.publish('thing.happened', { userId: 7 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ userId: 7 });
  });

  test('delivers to every subscriber of an event', async () => {
    const bus = new EventBus();
    const a = jest.fn();
    const b = jest.fn();
    bus.subscribe('thing.happened', a);
    bus.subscribe('thing.happened', b);

    await bus.publish('thing.happened', {});
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });

  test('does not call subscribers of other events', async () => {
    const bus = new EventBus();
    const other = jest.fn();
    bus.subscribe('other.event', other);

    await bus.publish('thing.happened', {});
    expect(other).not.toHaveBeenCalled();
  });

  test('publishing with no subscribers does nothing', async () => {
    const bus = new EventBus();
    await expect(bus.publish('nobody.listens', {})).resolves.toBeUndefined();
  });

  test('unsubscribe stops further deliveries', async () => {
    const bus = new EventBus();
    const listener = jest.fn();
    const unsubscribe = bus.subscribe('thing.happened', listener);

    await bus.publish('thing.happened', {});
    unsubscribe();
    await bus.publish('thing.happened', {});
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('waits for asynchronous subscribers to finish', async () => {
    const bus = new EventBus();
    let done = false;
    bus.subscribe('thing.happened', async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      done = true;
    });

    await bus.publish('thing.happened', {});
    expect(done).toBe(true);
  });

  test('a failing subscriber does not throw or block the others', async () => {
    const bus = new EventBus();
    const healthy = jest.fn();
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    bus.subscribe('thing.happened', () => {
      throw new Error('boom');
    });
    bus.subscribe('thing.happened', healthy);

    await expect(bus.publish('thing.happened', {})).resolves.toBeUndefined();
    expect(healthy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  test('rejects a listener that is not a function', () => {
    const bus = new EventBus();
    expect(() => bus.subscribe('thing.happened', 'nope')).toThrow(TypeError);
  });
});
