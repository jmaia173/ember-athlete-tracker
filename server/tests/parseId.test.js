const { parseId } = require('../src/services/parseId');

describe('parseId', () => {
  test.each([
    ['1', 1],
    ['42', 42],
    ['007', 7],
  ])('accepts %s', (input, expected) => {
    expect(parseId(input)).toBe(expected);
  });

  test.each([['0'], ['-1'], ['1.5'], ['abc'], ['1abc'], [''], [' 1'], [undefined], [null], [5]])(
    'rejects %p',
    (input) => {
      expect(parseId(input)).toBeNull();
    }
  );

  test('rejects numbers too large to be safe integers', () => {
    expect(parseId('99999999999999999999')).toBeNull();
  });
});
