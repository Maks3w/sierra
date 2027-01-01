import {act, render} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import AutoRefresh from './AutoRefresh';

const {router} = vi.hoisted(() => ({router: {refresh: vi.fn()}}));
vi.mock('next/navigation', () => ({useRouter: () => router}));

describe('AutoRefresh', () => {
  let visibility: DocumentVisibilityState;

  beforeEach(() => {
    vi.useFakeTimers();
    router.refresh.mockReset();
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('refreshes on every interval while visible and stops on unmount', () => {
    const {unmount} = render(<AutoRefresh interval={60}/>);

    act(() => vi.advanceTimersByTime(120_000));
    expect(router.refresh).toHaveBeenCalledTimes(2);

    unmount();
    act(() => vi.advanceTimersByTime(120_000));
    expect(router.refresh).toHaveBeenCalledTimes(2);
  });

  it('waits while hidden and catches up when the page is visible again', () => {
    render(<AutoRefresh interval={60}/>);

    visibility = 'hidden';
    act(() => vi.advanceTimersByTime(90_000));
    expect(router.refresh).not.toHaveBeenCalled();

    visibility = 'visible';
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(router.refresh).toHaveBeenCalledOnce();
  });
});
