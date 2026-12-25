import { Icon } from './icons';

/** Somebody from the house checked that they are who they say they are. */
export function Verified() {
  return (
    <span className="ml-1.5 inline-block align-[-0.15em] text-violet" title="Checked by us">
      <Icon name="check" className="size-4" />
      <span className="sr-only">checked by us</span>
    </span>
  );
}
