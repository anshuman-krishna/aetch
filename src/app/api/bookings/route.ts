import { bookingFields } from '@/lib/schemas';
import { book } from '@/server/bookings';
import { route } from '@/server/route';

export const POST = route(
  { who: 'member', limit: 'booking', body: bookingFields },
  async ({ me, body }) => ({ next: `/bookings/${await book(me, body)}` }),
);
