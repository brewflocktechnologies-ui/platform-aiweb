import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { APP_NAME, pageTitle, usePageTitle } from './pageTitle.ts';

function Screen({ name }: Readonly<{ name: string }>) {
  usePageTitle(name);
  return null;
}

describe('page title', () => {
  it('puts the screen first and the product name after it', () => {
    expect(pageTitle('Tenants')).toBe(`Tenants | ${APP_NAME}`);
  });

  it('sets the document title and follows the screen when it changes', () => {
    const { rerender } = render(<Screen name="Chat" />);
    expect(document.title).toBe('Chat | Support Platform');
    rerender(<Screen name="Channels" />);
    expect(document.title).toBe('Channels | Support Platform');
  });
});
