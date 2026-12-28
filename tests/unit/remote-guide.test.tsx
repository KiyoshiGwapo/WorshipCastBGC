// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it } from 'vitest';
import { RemoteControlPage } from '@/features/remote-control';
import { useSettingsStore } from '@/stores/settings-store';

afterEach(cleanup);

it('explains every button of the phone remote on the Remote control page', () => {
  useSettingsStore.setState({ load: async () => {} });
  render(<RemoteControlPage />);

  const page = readFileSync('public/remote/remote.html', 'utf8');
  const buttons = [...page.matchAll(/class="remote-chip[^"]*" type="button">([^<]+)</g)].map(
    (match) => match[1],
  );
  expect(buttons).toHaveLength(5);

  const guide = screen.getByRole('region', { name: 'Phone remote guide' });
  for (const label of ['Back', 'Next slide', ...buttons]) {
    expect(guide.textContent).toContain(label);
  }
  expect(guide.textContent).toContain('cannot connect');
});
