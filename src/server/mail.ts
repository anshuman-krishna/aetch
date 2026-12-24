import { createTransport } from 'nodemailer';
import { env } from './env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export async function sendMail(mail: Mail) {
  const { SMTP_URL, MAIL_FROM, NODE_ENV } = env();
  if (SMTP_URL) {
    await createTransport(SMTP_URL).sendMail({ from: MAIL_FROM, ...mail });
    return;
  }
  if (NODE_ENV === 'production') throw new Error('there is no SMTP_URL to send mail with');
  // no mail server on a laptop: the terminal is the inbox
  console.info(`\nmail to ${mail.to}: ${mail.subject}\n\n${mail.text}\n`);
}
