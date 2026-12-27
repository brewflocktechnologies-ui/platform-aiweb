import { Callout, ConfirmDialog } from '@brewflocktechnologies-ui/react-components';

export interface Confirmation {
  title: string;
  /** The line naming what the action applies to, e.g. "Tenant: Tesla · Organization: Tesla India". */
  scope: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/** The template's `confirmDanger`: a danger confirmation that names its target. `null` keeps it closed. */
export function ConfirmAction({
  confirmation,
  onClose,
}: Readonly<{ confirmation: Confirmation | null; onClose: () => void }>) {
  return (
    <ConfirmDialog
      open={confirmation !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      eyebrow="CONFIRM ACTION"
      title={confirmation?.title ?? ''}
      description={confirmation?.message ?? ''}
      confirmLabel={confirmation?.confirmLabel ?? ''}
      cancelLabel="Cancel"
      onConfirm={() => confirmation?.onConfirm()}
    >
      <Callout tone="danger">{confirmation?.scope}</Callout>
    </ConfirmDialog>
  );
}
