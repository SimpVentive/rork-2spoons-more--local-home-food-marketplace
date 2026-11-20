import { Linking } from 'react-native';

const DEFAULT_COUNTRY_CODE = '91';

/** Digits only, with the India country code added to 10-digit numbers. */
export function toWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length === 10 ? `${DEFAULT_COUNTRY_CODE}${digits}` : digits;
}

export async function openOrderMessage(phone: string, line: string): Promise<void> {
  const number = toWhatsAppNumber(phone);
  try {
    await Linking.openURL(`https://wa.me/${number}?text=${encodeURIComponent(line)}`);
  } catch {
    await Linking.openURL(`sms:${phone}?body=${encodeURIComponent(line)}`);
  }
}
