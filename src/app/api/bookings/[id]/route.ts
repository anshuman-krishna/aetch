import { bookingStep, byId } from '@/lib/schemas';
import { moveBooking } from '@/server/bookings';
import { route } from '@/server/route';

export const PATCH = route(
  { who: 'member', params: byId, body: bookingStep },
  ({ me, params, body }) => moveBooking(me, params.id, body),
);
