import { Button, SearchField, SegmentedControl } from '@brewflocktechnologies-ui/react-components';
import { IconPlus } from '../../icons.tsx';

export type ListView = 'active' | 'archived';

interface ListToolbarProps {
  /** Singular, lower case: "organization". Names the search field and the view switch. */
  noun: string;
  search: string;
  onSearch: (value: string) => void;
  view: ListView;
  onView: (view: ListView) => void;
  activeCount: number;
  archivedCount: number;
  /** The "+ Add ..." button text. */
  addLabel: string;
  onAdd: () => void;
  /** Extra controls between the view switch and the add button. */
  children?: React.ReactNode;
}

const ClearGlyph = () => <span aria-hidden="true">×</span>;

/** The controls in the header of a list: search, Active / Archived, extra filters and the add button. */
export function ListToolbar({
  noun,
  search,
  onSearch,
  view,
  onView,
  activeCount,
  archivedCount,
  addLabel,
  onAdd,
  children,
}: Readonly<ListToolbarProps>) {
  return (
    <div className="flex flex-wrap items-end gap-s">
      <SearchField
        className="w-48"
        label={`Search ${noun}`}
        hideLabel
        placeholder={`Search ${noun}...`}
        value={search}
        onValueChange={onSearch}
        clearLabel="Clear search"
        clearIcon={<ClearGlyph />}
      />
      <SegmentedControl
        label={`${noun} view`}
        value={view}
        onValueChange={(next) => onView(next as ListView)}
        items={[
          { value: 'active', label: 'Active', count: activeCount },
          { value: 'archived', label: 'Archived', count: archivedCount },
        ]}
      />
      {children}
      <Button variant="primary" icon={<IconPlus />} onClick={onAdd}>
        {addLabel}
      </Button>
    </div>
  );
}
