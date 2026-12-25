/** What to call somebody. */
export const nameOf = ({ name, username }: { name: string | null; username: string | null }) =>
  name ?? username ?? 'Somebody';
