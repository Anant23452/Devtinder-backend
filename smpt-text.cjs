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


  const info = await transporter.sendMail({
  from: 'no-reply@newbert.in', // use your verified sending address or domain
  to: 'imagine231216@gmail.com', // replace with your own verified address
  subject: 'DevTinder SMTP test',
  text: 'This is a test email from my local DevTinder backend.',
});
console.log('SMTP accepted the test message:', info.messageId);
}

main().catch((err) => {
  console.error(err.code || 'SMTP test failed', err.message);
  process.exitCode = 1;
});
