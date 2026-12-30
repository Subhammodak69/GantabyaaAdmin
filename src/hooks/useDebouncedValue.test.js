import { act, renderHook } from '@testing-library/react';
import useDebouncedValue from './useDebouncedValue';

describe('useDebouncedValue', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('updates only after the value remains unchanged for the delay', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 350), {
      initialProps: { value: '' },
    });

    rerender({ value: 'coo' });
    act(() => jest.advanceTimersByTime(200));
    rerender({ value: 'cooch' });
    act(() => jest.advanceTimersByTime(349));
    expect(result.current).toBe('');

    act(() => jest.advanceTimersByTime(1));
    expect(result.current).toBe('cooch');
  });
});
