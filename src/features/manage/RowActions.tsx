import { Button } from '@brewflocktechnologies-ui/react-components';
import { IconEdit, IconTrash } from '../../icons.tsx';

/** The edit and archive icon buttons at the end of a row. `noun` is lower case: "organization". */
export function RowActions({
  noun,
  onEdit,
  onArchive,
}: Readonly<{ noun: string; onEdit: () => void; onArchive: () => void }>) {
  return (
    <div className="flex items-center justify-end gap-xs">
      <Button
        variant="secondary"
        size="small"
        aria-label={`Edit ${noun}`}
        title={`Edit ${noun}`}
        icon={<IconEdit />}
        onClick={onEdit}
      />
      <Button
        variant="danger"
        size="small"
        aria-label={`Delete ${noun}`}
        title={`Delete ${noun}`}
        icon={<IconTrash />}
        onClick={onArchive}
      />
    </div>
  );
}

/** Restore and delete-permanently, at the end of a row of the Archived view. */
export function ArchivedActions({
  noun,
  onRestore,
  onDelete,
}: Readonly<{ noun: string; onRestore: () => void; onDelete: () => void }>) {
  return (
    <div className="flex items-center justify-end gap-s">
      <Button variant="secondary" size="small" onClick={onRestore}>
        Restore
      </Button>
      <Button
        variant="danger"
        size="small"
        aria-label={`Delete ${noun} permanently`}
        title="Delete permanently"
        icon={<IconTrash />}
        onClick={onDelete}
      />
    </div>
  );
}

/** A table cell with a name and a smaller line under it. */
export function TwoLine({ main, sub }: Readonly<{ main: React.ReactNode; sub?: React.ReactNode }>) {
  return (
    <div>
      <div className="font-semibold">{main}</div>
      {sub ? <div className="text-200 text-foreground-3">{sub}</div> : null}
    </div>
  );
}
