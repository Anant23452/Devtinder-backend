const nodemailer = require('nodemailer');

async function main() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    throw new Error('Missing SMTP_HOST, SMTP_USER, or SMTP_PASS in .env');
  }

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: 587,
    secure: false,
    requireTLS: true,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  await transport.verify();
  console.log('SMTP connection and login OK. No email sent.');
}

main().catch((err) => {
  console.error(err.code || 'SMTP test failed', err.message);
  process.exitCode = 1;
});