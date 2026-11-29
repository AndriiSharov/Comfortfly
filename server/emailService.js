import nodemailer from 'nodemailer';

function getGmailConfig() {
  const user = String(process.env.GMAIL_USER || '').trim();
  const pass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
  return { user, pass };
}

export function isEmailVerificationEnabled() {
  const { user, pass } = getGmailConfig();
  return Boolean(user && pass);
}

function isTlsCertOrConnectError(err) {
  const msg = String(err?.message || '').toLowerCase();
  const code = String(err?.code || '').toUpperCase();
  return (
    msg.includes('self-signed') ||
    msg.includes('certificate') ||
    msg.includes('unable to verify') ||
    code.includes('CERT') ||
    code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
    code === 'SELF_SIGNED_CERT_IN_CHAIN' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNREFUSED'
  );
}

async function runWithGmailTransport(user, pass, actionFn) {
  const configs = [
    { service: 'gmail', auth: { user, pass } },
    { service: 'gmail', auth: { user, pass }, tls: { rejectUnauthorized: false } },
    {
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: { user, pass },
      tls: { rejectUnauthorized: false }
    }
  ];

  let lastErr = null;
  for (let i = 0; i < configs.length; i++) {
    try {
      const transporter = nodemailer.createTransport(configs[i]);
      return await actionFn(transporter);
    } catch (err) {
      lastErr = err;
      if (i === configs.length - 1 || !isTlsCertOrConnectError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

export async function verifyGmailCredentials(user, pass) {
  const cleanUser = String(user || '').trim();
  const cleanPass = String(pass || '').replace(/\s+/g, '').trim();
  if (!cleanUser || !cleanPass) {
    throw new Error('Both Gmail address and 16-character App Password are required.');
  }
  await runWithGmailTransport(cleanUser, cleanPass, transporter => transporter.verify());
  return { user: cleanUser, pass: cleanPass };
}

export async function sendVerificationCodeEmail({ toEmail, name, code }) {
  const { user, pass } = getGmailConfig();
  if (!user || !pass) {
    throw new Error('Gmail SMTP is not configured on the server.');
  }

  const safeName = String(name || toEmail.split('@')[0]).replace(/[<>]/g, '');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#eef2f7; padding:28px 16px;">
      <div style="max-width:520px; margin:0 auto; background:#ffffff; border:1px solid #d5e0ec; overflow:hidden;">
        <div style="background:#10253a; padding:20px 24px; color:#ffffff; border-bottom:4px solid #dba33e;">
          <div style="font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#eab758; font-weight:700;">
            Comfortfly · Frankfurt Airport (EDDF)
          </div>
          <h1 style="margin:6px 0 0; font-size:20px; font-weight:800; color:#ffffff;">
            Confirm Your FRA-ID Profile
          </h1>
        </div>
        <div style="padding:24px; color:#1e293b;">
          <p style="margin:0 0 14px; font-size:14px; line-height:1.6;">
            Hello <strong>${safeName}</strong>,
          </p>
          <p style="margin:0 0 18px; font-size:14px; line-height:1.6; color:#475569;">
            Enter the 6-digit verification code below in the Comfortfly Passenger Cabinet to verify your email address and activate your FRA-ID profile:
          </p>
          <div style="background:#f1f5f9; border:1px dashed #94a3b8; padding:18px; text-align:center; margin:0 0 18px;">
            <div style="font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:32px; font-weight:800; letter-spacing:8px; color:#10253a;">
              ${code}
            </div>
            <div style="font-size:11px; color:#64748b; margin-top:6px;">
              Valid for 10 minutes
            </div>
          </div>
          <p style="margin:0; font-size:12px; color:#64748b; line-height:1.5;">
            If you did not request a Comfortfly FRA-ID account, you can safely ignore this email.
          </p>
        </div>
      </div>
    </div>
  `;

  const text = [
    `Comfortfly · Frankfurt Airport (EDDF)`,
    `Hello ${safeName},`,
    ``,
    `Your FRA-ID email confirmation code is: ${code}`,
    `This code expires in 10 minutes.`,
    ``,
    `If you did not create an account on Comfortfly, please ignore this message.`
  ].join('\n');

  return await runWithGmailTransport(user, pass, async transporter => {
    const info = await transporter.sendMail({
      from: `"Comfortfly Frankfurt Airport" <${user}>`,
      to: toEmail,
      subject: `${code} is your Comfortfly FRA-ID confirmation code`,
      text,
      html
    });
    return { messageId: info.messageId };
  });
}
