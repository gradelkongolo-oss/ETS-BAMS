export const KINSHASA_TIMEZONE = 'Africa/Kinshasa';

export function getKinshasaDateParts(date: Date = new Date()): {
  year: number;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
  dateDisplay: string; // dd/MM/yyyy
  dateInput: string; // yyyy-MM-dd
  timeDisplay: string; // HH:mm
  fullTimeDisplay: string; // HH:mm:ss
  fullStamp: string; // dd/MM/yyyy à HH:mm (Africa/Kinshasa)
} {
  const formatter = new Intl.DateTimeFormat('fr-FR', {
    timeZone: KINSHASA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';

  const year = Number(pick('year'));
  const month = pick('month');
  const day = pick('day');
  const rawHour = pick('hour');
  const hour = rawHour === '24' ? '00' : rawHour;
  const minute = pick('minute');
  const second = pick('second');

  const dateDisplay = `${day}/${month}/${year}`;
  const dateInput = `${year}-${month}-${day}`;
  const timeDisplay = `${hour}:${minute}`;
  const fullTimeDisplay = `${hour}:${minute}:${second}`;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateDisplay,
    dateInput,
    timeDisplay,
    fullTimeDisplay,
    fullStamp: `${dateDisplay} à ${timeDisplay} (UTC+1)`,
  };
}

export function getKinshasaYear(date: Date = new Date()): number {
  return getKinshasaDateParts(date).year;
}

export function isoToKinshasaDateInput(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return getKinshasaDateParts().dateInput;
  return getKinshasaDateParts(d).dateInput;
}

export function formatKinshasaStamp(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return getKinshasaDateParts(d).fullStamp;
}

export function formatKinshasaLongDate(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: KINSHASA_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}
