import { createTransport } from 'nodemailer';
import type { Config } from '../config';

export type SendMail = (mail: { to: string; subject: string; text: string }) => Promise<void>;

/** Null until SMTP is set up. Everything that needs mail is then hidden, like a sign-in provider without keys. */
export function createMailer(config: Config): SendMail | null {
  if (!config.SMTP_URL || !config.MAIL_FROM) return null;
  const transport = createTransport({ url: config.SMTP_URL, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
  return async (mail) => {
    await transport.sendMail({ from: config.MAIL_FROM, ...mail });
  };
}
