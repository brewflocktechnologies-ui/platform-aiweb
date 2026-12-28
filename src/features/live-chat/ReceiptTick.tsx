import { Check, CheckCheck } from 'lucide-react';
import type { Receipt } from './types.ts';

export const RECEIPT_LABEL: Record<Receipt, string> = { sent: 'Sent', delivered: 'Delivered', read: 'Read' };

/** The ticks under an agent message: one tick sent, two delivered, two bold ones read. */
export function ReceiptTick({ receipt = 'delivered' }: { readonly receipt?: Receipt }) {
  if (receipt === 'sent') return <Check size={12} className="opacity-70" aria-hidden />;
  return (
    <CheckCheck
      size={12}
      strokeWidth={receipt === 'read' ? 3 : 2}
      className={receipt === 'read' ? '' : 'opacity-70'}
      aria-hidden
    />
  );
}
