import nodemailer from 'nodemailer';

let cachedTransporter = null;
let cachedUser = null;
let cachedPass = null;

function getTransporter() {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS?.trim();

  if (!user || !pass) {
    throw new Error('EMAIL_USER and EMAIL_PASS must be set in backend/.env to send emails.');
  }

  if (!cachedTransporter || cachedUser !== user || cachedPass !== pass) {
    cachedTransporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass },
    });
    cachedUser = user;
    cachedPass = pass;
  }

  return { transporter: cachedTransporter, fromAddress: user };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const { transporter, fromAddress } = getTransporter();
  const appName = process.env.APP_NAME?.trim() || 'MyProject';
  const safeName = escapeHtml(name || 'there');
  const safeAppName = escapeHtml(appName);
  const safeResetUrl = escapeHtml(resetUrl);

  const subject = `Reset your ${appName} password`;

  const text = [
    `Hi ${name || 'there'},`,
    '',
    `We received a request to reset your ${appName} password.`,
    'Use the link below to choose a new password (this link expires in 15 minutes and can only be used once):',
    '',
    resetUrl,
    '',
    "If you didn't request a password reset, you can safely ignore this email.",
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6fb;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px 28px;">
            <tr>
              <td style="text-align:center;padding-bottom:20px;">
                <span style="display:inline-block;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#4338ca;">
                  ${safeAppName}
                </span>
                <h1 style="margin:10px 0 0;font-size:22px;font-weight:700;color:#0f172a;">
                  Reset your password
                </h1>
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.6;color:#334155;padding-bottom:24px;">
                <p style="margin:0 0 12px;">Hi ${safeName},</p>
                <p style="margin:0;">
                  We received a request to reset your password. Click the button below to choose a new one. This link expires in <strong>15 minutes</strong> and can only be used once.
                </p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding-bottom:24px;">
                <a href="${safeResetUrl}" style="display:inline-block;background-color:#4338ca;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 28px;border-radius:10px;">
                  Reset password
                </a>
              </td>
            </tr>
            <tr>
              <td style="font-size:13px;line-height:1.55;color:#64748b;border-top:1px solid #e2e8f0;padding-top:18px;">
                <p style="margin:0 0 8px;">If the button doesn&rsquo;t work, copy and paste this link into your browser:</p>
                <p style="margin:0 0 16px;word-break:break-all;">
                  <a href="${safeResetUrl}" style="color:#4338ca;text-decoration:underline;">${safeResetUrl}</a>
                </p>
                <p style="margin:0;">If you didn&rsquo;t request this reset, you can safely ignore this email.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  await transporter.sendMail({
    from: `"${appName.replaceAll('"', '')}" <${fromAddress}>`,
    to,
    subject,
    text,
    html,
  });
}
