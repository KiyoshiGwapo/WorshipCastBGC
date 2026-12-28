// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LogoSetting } from '@/features/settings/LogoSetting';
import { EMPTY_LIVE_STATE, useLiveStore } from '@/stores/presentation-store';

afterEach(cleanup);

it('lets the operator remove the chosen logo', async () => {
  const onChange = vi.fn();
  useLiveStore.setState({ live: { ...EMPTY_LIVE_STATE, logoUrl: 'wcmedia://file/a.png' } });
  render(<LogoSetting fileName="a.png" onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Remove logo' }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(null));
});

it('offers to choose a logo when there is none', () => {
  useLiveStore.setState({ live: EMPTY_LIVE_STATE });
  render(<LogoSetting fileName={null} onChange={() => {}} />);
  expect(screen.getByRole('button', { name: 'Choose logo' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Remove logo' })).toBeNull();
});
