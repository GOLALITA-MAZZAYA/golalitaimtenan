// date: 'yyyy-mm-dd', time: 'h:mm' (24h), both in the phone's local time.
// Without a time, only the day is compared.
export const isFutureBill = (date, time, now = new Date()) => {
  if (!date) return false;

  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes] = time ? time.split(':').map(Number) : [0, 0];

  return new Date(year, month - 1, day, hours, minutes) > now;
};
