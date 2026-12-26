import type { BookingStatus } from '@prisma/client';

/** One word per state, for lists. */
export const states: Record<BookingStatus, string> = {
  REQUESTED: 'Waiting',
  CONFIRMED: 'On',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Ran out',
  COMPLETED: 'Done',
  NO_SHOW: 'Missed',
};

/** What happened, for the history of one booking. `who` is the artist or the client. */
export const happened: Record<BookingStatus, (who: string) => string> = {
  REQUESTED: (who) => `${who} asked`,
  CONFIRMED: (who) => `${who} said yes`,
  DECLINED: (who) => `${who} said no`,
  CANCELLED: (who) => (who ? `${who} cancelled` : 'Cancelled, somebody has left Aetch'),
  EXPIRED: () => 'Nobody answered in time',
  COMPLETED: () => 'Finished',
  NO_SHOW: () => 'Nobody came',
};
