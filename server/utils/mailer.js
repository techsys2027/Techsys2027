import nodemailer from 'nodemailer';
import { config } from '../config.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function getNotificationEmails(siteConfig) {
  const list = siteConfig?.registration?.notificationEmails;
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const raw of list) {
    const email = String(raw || '').trim();
    const key = email.toLowerCase();
    if (!email || !isValidEmail(email) || seen.has(key)) continue;
    seen.add(key);
    result.push(email);
    if (result.length >= 3) break;
  }
  return result;
}

let cachedTransporter = null;
let cachedTransportKey = '';

function getTransporter() {
  const { host, port, secure, user, pass } = config.smtp;
  if (!user || !pass) {
    return null;
  }
  const key = `${host}:${port}:${secure}:${user}`;
  if (cachedTransporter && cachedTransportKey === key) {
    return cachedTransporter;
  }
  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  cachedTransportKey = key;
  return cachedTransporter;
}

function buildParticipantsListHtml(registration) {
  const participants = Array.isArray(registration.participants)
    ? registration.participants
    : [];
  if (participants.length === 0) {
    return `<p style="margin:0;color:#b8c4be;">No participant list provided.</p>`;
  }
  const rows = participants
    .map((p, idx) => {
      const foodLabel =
        p.food === 'veg' ? 'Veg' : p.food === 'non_veg' ? 'Non-Veg' : '-';
      const phoneCell = p.phone ? ` &bull; ${escapeHtml(p.phone)}` : '';
      return `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #1f2e26;color:#98a69e;">${idx + 1}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #1f2e26;color:#ffffff;font-weight:600;">${escapeHtml(p.name)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #1f2e26;color:#cfd8d3;">${escapeHtml(p.class_name || '-')}${phoneCell}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #1f2e26;color:#10E86B;text-transform:uppercase;font-size:11px;">${escapeHtml(foodLabel)}</td>
        </tr>`;
    })
    .join('');

  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-top:8px;">
      <thead>
        <tr style="background:#0c1711;">
          <th align="left" style="padding:8px 10px;color:#98a69e;font-size:11px;text-transform:uppercase;">#</th>
          <th align="left" style="padding:8px 10px;color:#98a69e;font-size:11px;text-transform:uppercase;">Name</th>
          <th align="left" style="padding:8px 10px;color:#98a69e;font-size:11px;text-transform:uppercase;">Class / Contact</th>
          <th align="left" style="padding:8px 10px;color:#98a69e;font-size:11px;text-transform:uppercase;">Food</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function buildEventTeamsHtml(registration) {
  const teams = Array.isArray(registration.event_teams)
    ? registration.event_teams
    : [];
  if (teams.length === 0) {
    const selected = Array.isArray(registration.events_selected)
      ? registration.events_selected
      : [];
    return selected.length
      ? `<p style="margin:6px 0 0;color:#cfd8d3;">${selected.map(escapeHtml).join(', ')}</p>`
      : `<p style="margin:6px 0 0;color:#98a69e;">None</p>`;
  }
  return teams
    .map((t) => {
      const members = Array.isArray(t.members)
        ? t.members
            .map(
              (m) =>
                `${escapeHtml(m.name)}${
                  m.class_name ? ` (${escapeHtml(m.class_name)})` : ''
                }`
            )
            .join(', ')
        : '';
      return `
        <div style="margin-top:8px;padding:10px 12px;border:1px solid #1f2e26;border-radius:8px;background:#08110c;">
          <strong style="color:#10E86B;">${escapeHtml(t.event_title)}</strong>
          <div style="color:#dce5e0;font-size:13px;margin-top:3px;">${members || '-'}</div>
        </div>`;
    })
    .join('');
}

function buildParticipantsListText(registration) {
  const participants = Array.isArray(registration.participants)
    ? registration.participants
    : [];
  if (participants.length === 0) return 'None';
  return participants
    .map((p, i) => {
      const foodLabel =
        p.food === 'veg' ? 'Veg' : p.food === 'non_veg' ? 'Non-Veg' : '-';
      return `${i + 1}. ${p.name} (${p.class_name || '-'})${p.phone ? ` - ${p.phone}` : ''} [${foodLabel}]`;
    })
    .join('\n');
}

function buildEventTeamsText(registration) {
  const teams = Array.isArray(registration.event_teams)
    ? registration.event_teams
    : [];
  if (teams.length === 0) {
    return (registration.events_selected || []).join(', ') || 'None';
  }
  return teams
    .map((t) => {
      const members = (t.members || [])
        .map((m) => `${m.name}${m.class_name ? ` (${m.class_name})` : ''}`)
        .join(', ');
      return `- ${t.event_title}: ${members}`;
    })
    .join('\n');
}

function buildStaffLine(registration) {
  if (registration.staff_attending === false || !registration.staff_name) {
    return 'No staff accompanying';
  }
  const food =
    registration.staff_food === 'veg'
      ? 'Veg'
      : registration.staff_food === 'non_veg'
      ? 'Non-Veg'
      : 'None';
  return `${registration.staff_name} (${registration.staff_phone || registration.phone || '-'}) — Food: ${food}`;
}

function hasMailProvider() {
  return Boolean(
    config.googleScriptMail.url ||
      config.brevo.apiKey ||
      (config.smtp.user && config.smtp.pass)
  );
}

async function deliverEmail({
  fromName,
  fromEmail,
  toList,
  replyTo,
  subject,
  text,
  html,
}) {
  // 1. Google Apps Script Web App (Port 443, NO OTP / NO 2FA, sends directly from your Gmail)
  if (config.googleScriptMail.url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(config.googleScriptMail.url, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          secret: config.googleScriptMail.secret || '',
          to: toList.join(','),
          replyTo: isValidEmail(replyTo) ? replyTo : '',
          senderName: fromName,
          subject,
          text,
          html,
        }),
        signal: controller.signal,
      });

      const rawText = await res.text().catch(() => '');
      let parsed = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }

      if (!res.ok) {
        throw new Error(`Google Script HTTP ${res.status}`);
      }
      if (parsed && parsed.ok === false) {
        throw new Error(`Google Script error: ${parsed.error || 'send failed'}`);
      }
      if (!parsed || parsed.ok !== true) {
        throw new Error(
          'Google Script returned unexpected response (check Web App access is set to "Anyone").'
        );
      }
      return { provider: 'google_script', messageId: parsed.messageId || 'ok' };
    } finally {
      clearTimeout(timer);
    }
  }

  // 2. Brevo HTTPS API (Port 443) — works on Render Free Tier where SMTP ports 465/587 are blocked
  if (config.brevo.apiKey) {
    const senderEmail =
      config.brevo.senderEmail || fromEmail || config.smtp.from || config.smtp.user;
    if (!isValidEmail(senderEmail)) {
      throw new Error(
        'BREVO_SENDER_EMAIL is missing or invalid. Set it to your verified Brevo sender email.'
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': config.brevo.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: fromName, email: senderEmail },
          to: toList.map((email) => ({ email })),
          replyTo: isValidEmail(replyTo) ? { email: replyTo } : undefined,
          subject,
          htmlContent: html,
          textContent: text,
        }),
        signal: controller.signal,
      });

      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = body?.message || body?.code || `HTTP ${res.status}`;
        throw new Error(`Brevo API error (${res.status}): ${msg}`);
      }
      return { provider: 'brevo', messageId: body?.messageId || 'ok' };
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback to Nodemailer SMTP (local dev / paid servers with open SMTP ports)
  const transporter = getTransporter();
  if (!transporter) {
    throw new Error('Mail provider not configured');
  }

  const info = await transporter.sendMail({
    from: { name: fromName, address: fromEmail },
    to: toList.join(', '),
    replyTo,
    subject,
    text,
    html,
  });
  return { provider: 'smtp', messageId: info.messageId };
}

export async function sendAdminRegistrationNotification({
  registration,
  siteConfig,
}) {
  const recipients = getNotificationEmails(siteConfig);
  if (recipients.length === 0) {
    console.log(
      `[Mailer] Skipped admin notification for ${registration.pass_code}: no notification emails configured in Admin.`
    );
    return { sent: false, reason: 'no_recipients' };
  }

  if (!hasMailProvider()) {
    console.warn(
      `[Mailer] Skipped admin notification for ${registration.pass_code}: GOOGLE_SCRIPT_MAIL_URL, BREVO_API_KEY, or SMTP creds not configured.`
    );
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const brandTitle = siteConfig?.brand?.title || "TECHSYS'27";
  const fromAddress =
    config.brevo.senderEmail ||
    config.smtp.from ||
    config.smtp.user ||
    recipients[0];
  const studentCount =
    registration.total_participants ?? registration.participants?.length ?? 0;
  const food = registration.food_summary;
  const staffLine = buildStaffLine(registration);

  const subject = `[${brandTitle}] New Registration: ${registration.pass_code} — ${registration.college}`;

  const text = [
    `New registration received for ${brandTitle}`,
    '',
    `Registration ID: ${registration.pass_code}`,
    `College: ${registration.college}`,
    `Department: ${registration.department}`,
    `Contact Email: ${registration.email}`,
    `Staff: ${staffLine}`,
    `Total Students: ${studentCount}`,
    `Total Amount: ${registration.amount_label}`,
    `Transaction / UTR ID: ${registration.transaction_id}`,
    food ? `Food Summary: Veg ${food.total_veg} | Non-Veg ${food.total_non_veg}` : '',
    '',
    'Participants List:',
    buildParticipantsListText(registration),
    '',
    'Event Teams:',
    buildEventTeamsText(registration),
    '',
    'Please review and Verify or Reject in the Admin Dashboard.',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const html = `
  <div style="background:#050806;color:#eef4f0;font-family:Arial,Helvetica,sans-serif;padding:24px;">
    <div style="max-width:640px;margin:0 auto;background:#0a110d;border:1px solid #1d3226;border-radius:16px;padding:24px;">
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#10E86B;font-weight:700;">
        ${escapeHtml(brandTitle)} &bull; New Registration Alert
      </div>
      <h2 style="margin:8px 0 4px;font-size:22px;color:#ffffff;">${escapeHtml(registration.college)}</h2>
      <p style="margin:0 0 18px;color:#98a69e;font-size:13px;">Dept: ${escapeHtml(registration.department)}</p>

      <div style="display:inline-block;padding:8px 14px;border-radius:8px;background:#10E86B1f;border:1px solid #10E86B55;color:#10E86B;font-weight:700;font-size:15px;letter-spacing:1px;margin-bottom:18px;">
        ID: ${escapeHtml(registration.pass_code)}
      </div>

      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-bottom:18px;">
        <tr><td style="padding:6px 0;color:#98a69e;width:160px;">Contact Email</td><td style="padding:6px 0;color:#fff;">${escapeHtml(registration.email)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Staff Accompanying</td><td style="padding:6px 0;color:#fff;">${escapeHtml(staffLine)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Total Students</td><td style="padding:6px 0;color:#fff;">${escapeHtml(studentCount)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Total Amount</td><td style="padding:6px 0;color:#C9A44C;font-weight:700;">${escapeHtml(registration.amount_label)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Transaction / UTR ID</td><td style="padding:6px 0;color:#fff;font-family:monospace;">${escapeHtml(registration.transaction_id)}</td></tr>
        ${
          food
            ? `<tr><td style="padding:6px 0;color:#98a69e;">Food Summary</td><td style="padding:6px 0;color:#dce5e0;">Veg: ${escapeHtml(food.total_veg)} &bull; Non-Veg: ${escapeHtml(food.total_non_veg)}</td></tr>`
            : ''
        }
      </table>

      <h3 style="margin:18px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#C9A44C;">Participants List (${escapeHtml(studentCount)})</h3>
      ${buildParticipantsListHtml(registration)}

      <h3 style="margin:20px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#C9A44C;">Event-Wise Teams</h3>
      ${buildEventTeamsHtml(registration)}

      <p style="margin:22px 0 0;padding-top:14px;border-top:1px solid #1f2e26;font-size:12px;color:#98a69e;">
        Please log in to the ${escapeHtml(brandTitle)} Admin Dashboard to verify the payment screenshot and approve or reject this registration.
      </p>
    </div>
  </div>`;

  const info = await deliverEmail({
    fromName: brandTitle,
    fromEmail: fromAddress,
    toList: recipients,
    replyTo: registration.email,
    subject,
    text,
    html,
  });

  console.log(
    `[Mailer] Admin notification sent (${info.provider}) for ${registration.pass_code} to [${recipients.join(', ')}] (msgId=${info.messageId})`
  );
  return { sent: true, recipients, provider: info.provider };
}

export async function sendRegistrationStatusEmail({
  registration,
  siteConfig,
  status,
  adminNote = '',
}) {
  if (status !== 'verified' && status !== 'rejected') {
    return { sent: false, reason: 'status_no_email' };
  }

  const recipient = String(registration?.email || '').trim();
  if (!isValidEmail(recipient)) {
    return { sent: false, reason: 'invalid_recipient' };
  }

  if (!hasMailProvider()) {
    console.warn(
      `[Mailer] Skipped ${status} email for ${registration.pass_code}: GOOGLE_SCRIPT_MAIL_URL, BREVO_API_KEY, or SMTP creds not configured.`
    );
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const brandTitle = siteConfig?.brand?.title || "TECHSYS'27";
  const collegeHost = siteConfig?.brand?.college || "Rajapalayam Rajus' College";
  const eventDate = siteConfig?.brand?.eventDateLabel || '21 January 2027';

  // Use the FIRST email ID configured in Admin as primary sender display / replyTo
  const adminEmails = getNotificationEmails(siteConfig);
  const primaryAdminEmail =
    adminEmails[0] ||
    siteConfig?.contact?.email ||
    config.brevo.senderEmail ||
    config.smtp.user;

  let fromAddress;
  let fromName;
  if (config.googleScriptMail.url) {
    fromAddress = primaryAdminEmail;
    fromName = brandTitle;
  } else if (config.brevo.apiKey) {
    fromAddress = config.brevo.senderEmail || primaryAdminEmail;
    fromName =
      fromAddress.toLowerCase() === primaryAdminEmail.toLowerCase()
        ? brandTitle
        : `${brandTitle} (${primaryAdminEmail})`;
  } else {
    // Use primaryAdminEmail as SMTP envelope `from` only if it matches the authenticated SMTP account
    // or a custom SMTP_FROM is explicitly configured; otherwise show primaryAdminEmail in display name + replyTo
    // so Gmail SMTP accepts the mail reliably without rejecting unverified senders.
    const canSendDirectAsPrimary =
      primaryAdminEmail.toLowerCase() === String(config.smtp.user).toLowerCase() ||
      primaryAdminEmail.toLowerCase() === String(config.smtp.from || '').toLowerCase();

    fromAddress = canSendDirectAsPrimary
      ? primaryAdminEmail
      : config.smtp.from || config.smtp.user;
    fromName = canSendDirectAsPrimary
      ? brandTitle
      : `${brandTitle} (${primaryAdminEmail})`;
  }

  const isApproved = status === 'verified';
  const statusHeading = isApproved
    ? 'REGISTRATION CONFIRMED'
    : 'REGISTRATION REJECTED';
  const statusColor = isApproved ? '#10E86B' : '#e57373';
  const statusMessage = isApproved
    ? `Congratulations! Your payment and registration for ${brandTitle} have been verified and accepted. Please bring your College ID card and show this Registration ID at the help desk on ${eventDate}.`
    : `We are sorry to inform you that your registration for ${brandTitle} could not be approved at this time. Please contact the organizers by replying to this email if you need clarification regarding your payment or details.`;

  const studentCount =
    registration.total_participants ?? registration.participants?.length ?? 0;
  const food = registration.food_summary;
  const staffLine = buildStaffLine(registration);

  const subject = isApproved
    ? `[${brandTitle}] Registration Confirmed — ${registration.pass_code}`
    : `[${brandTitle}] Registration Update (${registration.pass_code}) — Rejected`;

  const text = [
    `${brandTitle} — ${statusHeading}`,
    '',
    statusMessage,
    adminNote ? `\nNote from Admin: ${adminNote}` : '',
    '',
    `Registration ID: ${registration.pass_code}`,
    `Status: ${isApproved ? 'ACCEPTED / CONFIRMED' : 'REJECTED'}`,
    `College: ${registration.college}`,
    `Department: ${registration.department}`,
    `Staff: ${staffLine}`,
    `Total Students: ${studentCount}`,
    `Total Amount: ${registration.amount_label}`,
    `Transaction / UTR ID: ${registration.transaction_id}`,
    food ? `Food Summary: Veg ${food.total_veg} | Non-Veg ${food.total_non_veg}` : '',
    '',
    'Registered Participants List:',
    buildParticipantsListText(registration),
    '',
    'Event-Wise Teams:',
    buildEventTeamsText(registration),
    '',
    `For queries, reply to: ${primaryAdminEmail}`,
    `${brandTitle} | ${collegeHost}`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const html = `
  <div style="background:#050806;color:#eef4f0;font-family:Arial,Helvetica,sans-serif;padding:24px;">
    <div style="max-width:640px;margin:0 auto;background:#0a110d;border:1px solid ${isApproved ? '#10E86B55' : '#e5737355'};border-radius:16px;padding:24px;">
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${statusColor};font-weight:700;">
        ${escapeHtml(brandTitle)} &bull; ${escapeHtml(statusHeading)}
      </div>

      <h2 style="margin:10px 0 8px;font-size:22px;color:#ffffff;">
        ${isApproved ? 'Your Spot is Confirmed!' : 'Registration Could Not Be Verified'}
      </h2>
      <p style="margin:0 0 18px;color:#cfd8d3;font-size:14px;line-height:1.55;">
        ${escapeHtml(statusMessage)}
      </p>

      ${
        adminNote
          ? `<div style="margin-bottom:18px;padding:12px 14px;border-left:3px solid #C9A44C;background:#14180f;border-radius:6px;font-size:13px;color:#f1e3b8;">
              <strong>Note from Organizers:</strong> ${escapeHtml(adminNote)}
            </div>`
          : ''
      }

      <div style="padding:14px 16px;border-radius:12px;background:#07100b;border:1px solid ${statusColor}66;margin-bottom:20px;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.6px;color:#98a69e;">
          Registration / Pass ID
        </div>
        <div style="margin-top:4px;font-size:24px;font-weight:800;letter-spacing:2px;color:${statusColor};font-family:monospace;">
          ${escapeHtml(registration.pass_code)}
        </div>
        <div style="margin-top:4px;font-size:12px;color:#dce5e0;">
          Status: <strong style="color:${statusColor};">${isApproved ? 'ACCEPTED / CONFIRMED' : 'REJECTED'}</strong>
        </div>
      </div>

      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-bottom:18px;">
        <tr><td style="padding:6px 0;color:#98a69e;width:160px;">College</td><td style="padding:6px 0;color:#fff;font-weight:600;">${escapeHtml(registration.college)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Department</td><td style="padding:6px 0;color:#fff;">${escapeHtml(registration.department)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Staff Accompanying</td><td style="padding:6px 0;color:#fff;">${escapeHtml(staffLine)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Total Students</td><td style="padding:6px 0;color:#fff;">${escapeHtml(studentCount)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Amount</td><td style="padding:6px 0;color:#C9A44C;font-weight:700;">${escapeHtml(registration.amount_label)}</td></tr>
        <tr><td style="padding:6px 0;color:#98a69e;">Transaction / UTR ID</td><td style="padding:6px 0;color:#fff;font-family:monospace;">${escapeHtml(registration.transaction_id)}</td></tr>
        ${
          food
            ? `<tr><td style="padding:6px 0;color:#98a69e;">Food Summary</td><td style="padding:6px 0;color:#dce5e0;">Veg: ${escapeHtml(food.total_veg)} &bull; Non-Veg: ${escapeHtml(food.total_non_veg)}</td></tr>`
            : ''
        }
      </table>

      <h3 style="margin:18px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#C9A44C;">Registered Participants List (${escapeHtml(studentCount)})</h3>
      ${buildParticipantsListHtml(registration)}

      <h3 style="margin:20px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#C9A44C;">Event-Wise Team Assignments</h3>
      ${buildEventTeamsHtml(registration)}

      <div style="margin-top:24px;padding-top:14px;border-top:1px solid #1f2e26;font-size:12px;color:#98a69e;line-height:1.5;">
        Sent from: <strong style="color:#dce5e0;">${escapeHtml(primaryAdminEmail)}</strong><br/>
        Event Date: ${escapeHtml(eventDate)} &bull; ${escapeHtml(collegeHost)}<br/>
        For any queries, simply reply to this email.
      </div>
    </div>
  </div>`;

  const info = await deliverEmail({
    fromName,
    fromEmail: fromAddress,
    toList: [recipient],
    replyTo: primaryAdminEmail,
    subject,
    text,
    html,
  });

  console.log(
    `[Mailer] Status email (${status}, ${info.provider}) sent for ${registration.pass_code} to ${recipient} (replyTo=${primaryAdminEmail}, msgId=${info.messageId})`
  );
  return { sent: true, to: recipient, from: primaryAdminEmail, provider: info.provider };
}
