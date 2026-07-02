import nodemailer from 'nodemailer';

/**
 * Send email via Gmail SMTP
 * @param {Object} options - { to, subject, html, text }
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    tls: {
      rejectUnauthorized: false
    }
  });

  const info = await transporter.sendMail({
    from: `"MAMAIS01" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
    text,
  });
  
  console.log(`Email successfully sent to ${to}. Message ID: ${info.messageId}`);
};

export default sendEmail;
