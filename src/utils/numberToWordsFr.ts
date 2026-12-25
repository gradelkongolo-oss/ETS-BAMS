import { Currency } from '../types';

const UNITS = [
  'zéro',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
  'treize',
  'quatorze',
  'quinze',
  'seize',
  'dix-sept',
  'dix-huit',
  'dix-neuf',
];

const TENS = [
  '',
  'dix',
  'vingt',
  'trente',
  'quarante',
  'cinquante',
  'soixante',
  'soixante',
  'quatre-vingt',
  'quatre-vingt',
];

function convertUnder100(n: number, isEndOfNumber: boolean): string {
  if (n < 20) return UNITS[n];

  const ten = Math.floor(n / 10);
  const unit = n % 10;

  if (ten === 7) {
    if (unit === 1) return 'soixante et onze';
    return `soixante-${UNITS[10 + unit]}`;
  }

  if (ten === 8) {
    if (unit === 0) return isEndOfNumber ? 'quatre-vingts' : 'quatre-vingt';
    return `quatre-vingt-${UNITS[unit]}`;
  }

  if (ten === 9) {
    return `quatre-vingt-${UNITS[10 + unit]}`;
  }

  if (unit === 0) return TENS[ten];
  if (unit === 1) return `${TENS[ten]} et un`;
  return `${TENS[ten]}-${UNITS[unit]}`;
}

function convertUnder1000(n: number, isEndOfNumber: boolean): string {
  if (n < 100) return convertUnder100(n, isEndOfNumber);

  const hundred = Math.floor(n / 100);
  const rest = n % 100;

  const hundredPart =
    hundred === 1
      ? 'cent'
      : rest === 0 && isEndOfNumber
        ? `${UNITS[hundred]} cents`
        : `${UNITS[hundred]} cent`;

  if (rest === 0) return hundredPart;
  return `${hundredPart} ${convertUnder100(rest, isEndOfNumber)}`;
}

export function integerToFrenchWords(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'zéro';

  const parts: string[] = [];

  const billions = Math.floor(n / 1_000_000_000);
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const remainder = n % 1_000;

  if (billions > 0) {
    parts.push(
      billions === 1
        ? 'un milliard'
        : `${convertUnder1000(billions, false)} milliards`
    );
  }

  if (millions > 0) {
    parts.push(
      millions === 1
        ? 'un million'
        : `${convertUnder1000(millions, false)} millions`
    );
  }

  if (thousands > 0) {
    parts.push(
      thousands === 1
        ? 'mille'
        : `${convertUnder1000(thousands, false)} mille`
    );
  }

  if (remainder > 0) {
    parts.push(convertUnder1000(remainder, true));
  }

  return parts.join(' ').trim();
}

export function amountToFrenchWords(amount: number, currency: Currency): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const rounded = Math.round(safeAmount * 100) / 100;
  const whole = Math.floor(rounded);
  const cents = Math.round((rounded - whole) * 100);

  const wholeWords = integerToFrenchWords(whole);

  const currencyLabel =
    currency === 'USD'
      ? whole <= 1
        ? 'dollar américain'
        : 'dollars américains'
      : whole <= 1
        ? 'franc congolais'
        : 'francs congolais';

  const centsLabel =
    currency === 'USD'
      ? cents === 1
        ? 'cent'
        : 'cents'
      : cents === 1
        ? 'centime'
        : 'centimes';

  let result = `${wholeWords} ${currencyLabel}`;
  if (cents > 0) {
    result += ` et ${integerToFrenchWords(cents)} ${centsLabel}`;
  }

  return result.charAt(0).toUpperCase() + result.slice(1);
}
