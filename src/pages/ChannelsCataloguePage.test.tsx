import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderScreen } from '../test/render.tsx';
import { ChannelsCataloguePage } from './ChannelsCataloguePage.tsx';

describe('ChannelsCataloguePage', () => {
  it('shows the channel types as cards', () => {
    renderScreen('/channels', <ChannelsCataloguePage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Channels' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThanOrEqual(4);
  });
});
