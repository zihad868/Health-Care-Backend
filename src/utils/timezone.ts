import { DayOfWeek } from '@prisma/client';

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

export const toDhakaTime = (utcDate: Date): Date => {
  return new Date(utcDate.getTime() + DHAKA_OFFSET_MS);
};

export const getDhakaDayOfWeek = (utcDate: Date): DayOfWeek => {
  const dhaka = toDhakaTime(utcDate);
  const days: DayOfWeek[] = [
    DayOfWeek.SUNDAY,
    DayOfWeek.MONDAY,
    DayOfWeek.TUESDAY,
    DayOfWeek.WEDNESDAY,
    DayOfWeek.THURSDAY,
    DayOfWeek.FRIDAY,
    DayOfWeek.SATURDAY,
  ];
  return days[dhaka.getUTCDay()];
};

export const getDhakaHHmm = (utcDate: Date): string => {
  const dhaka = toDhakaTime(utcDate);
  const hh = String(dhaka.getUTCHours()).padStart(2, '0');
  const mm = String(dhaka.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export const getDhakaDateOnly = (utcDate: Date): Date => {
  const dhaka = toDhakaTime(utcDate);
  return new Date(Date.UTC(dhaka.getUTCFullYear(), dhaka.getUTCMonth(), dhaka.getUTCDate()));
};

