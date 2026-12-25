import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { config } from '../config.js';

let cachedEmailLogos = null;

function loadEmailLogos() {
  if (cachedEmailLogos) return cachedEmailLogos;
  const resolveAsset = (filename) => {
    const candidates = [
      path.join(config.rootDir, 'public', 'img', filename),
      path.join(config.distDir, 'img', filename),
    ];
    for (const filePath of candidates) {
      try {
        if (fs.existsSync(filePath)) {
          return fs.readFileSync(filePath);
        }
      } catch {
        // ignore read errors and fall back to next candidate
      }
    }
    return null;
  };
  const collegeBuf = resolveAsset('email-college-logo.png');
  const deptBuf = resolveAsset('email-dept-logo.png');
  cachedEmailLogos = {
    collegeBuf,
    deptBuf,
    collegeBase64: collegeBuf ? collegeBuf.toString('base64') : null,
    deptBase64: deptBuf ? deptBuf.toString('base64') : null,
  };
  return cachedEmailLogos;
}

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
    return `<p style="margin:6px 0 0;color:#4b5563;font-size:14px;">No participant list provided.</p>`;
  }
  const rows = participants
    .map((p, idx) => {
      const foodLabel =
        p.food === 'veg' ? 'Veg' : p.food === 'non_veg' ? 'Non-Veg' : '-';
      const phoneCell = p.phone ? ` | ${escapeHtml(p.phone)}` : '';
      return `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;color:#6b7280;">${idx + 1}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;color:#111827;font-weight:600;">${escapeHtml(p.name)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;color:#374151;">${escapeHtml(p.class_name || '-')}${phoneCell}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;color:#374151;">${escapeHtml(foodLabel)}</td>
        </tr>`;
    })
    .join('');

  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-top:8px;border:1px solid #e5e7eb;">
      <thead>
        <tr style="background:#f3f4f6;">
          <th align="left" style="padding:8px 10px;color:#374151;font-size:12px;border-bottom:1px solid #e5e7eb;">#</th>
          <th align="left" style="padding:8px 10px;color:#374151;font-size:12px;border-bottom:1px solid #e5e7eb;">Name</th>
          <th align="left" style="padding:8px 10px;color:#374151;font-size:12px;border-bottom:1px solid #e5e7eb;">Class / Contact</th>
          <th align="left" style="padding:8px 10px;color:#374151;font-size:12px;border-bottom:1px solid #e5e7eb;">Food</th>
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
      ? `<p style="margin:6px 0 0;color:#374151;font-size:14px;">${selected.map(escapeHtml).join(', ')}</p>`
      : `<p style="margin:6px 0 0;color:#6b7280;font-size:14px;">None</p>`;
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
        <div style="margin-top:8px;padding:10px 12px;border:1px solid #e5e7eb;border-radius:6px;background:#f9fafb;">
          <strong style="color:#0f7a3d;font-size:13px;">${escapeHtml(t.event_title)}</strong>
          <div style="color:#1f2937;font-size:13px;margin-top:3px;">${members || '-'}</div>
        </div>`;
    })
    .join('');
}

function getPublicSiteUrl() {
  const explicit = String(process.env.PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (explicit) return explicit;
  return 'https://techsys2027.onrender.com';
}

function getBrandLogoUrls() {
  const siteUrl = getPublicSiteUrl();
  return {
    collegeLogoUrl: `${siteUrl}/img/email-college-logo.png`,
    deptLogoUrl: `${siteUrl}/img/email-dept-logo.png`,
  };
}

function buildBrandHeaderHtml({ brandTitle, collegeHost, departmentName }) {
  const { collegeLogoUrl, deptLogoUrl } = getBrandLogoUrls();
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-bottom:1px solid #e5e7eb;margin-bottom:18px;padding-bottom:14px;">
      <tr>
        <td width="82" valign="middle" style="padding-bottom:14px;">
          <img src="${escapeHtml(collegeLogoUrl)}" alt="Rajapalayam Rajus' College Logo" width="76" style="display:block;width:76px;height:auto;max-height:60px;object-fit:contain;" />
        </td>
        <td align="center" valign="middle" style="padding:0 10px 14px;">
          <div style="font-size:18px;font-weight:800;letter-spacing:1px;color:#0f7a3d;line-height:1.2;">
            ${escapeHtml(brandTitle)}
          </div>
          <div style="font-size:14px;font-weight:700;color:#111827;margin-top:2px;line-height:1.25;">
            ${escapeHtml(collegeHost)}
          </div>
          <div style="font-size:11px;color:#4b5563;margin-top:2px;line-height:1.25;">
            ${escapeHtml(departmentName)}
          </div>
        </td>
        <td width="72" align="right" valign="middle" style="padding-bottom:14px;">
          <img src="${escapeHtml(deptLogoUrl)}" alt="TECHSYS CS Family Department Logo" width="60" height="60" style="display:block;width:60px;height:60px;object-fit:contain;" />
        </td>
      </tr>
    </table>`;
}

function formatBillDate(dateStr) {
  const d = dateStr ? new Date(String(dateStr).replace(' ', 'T') + (String(dateStr).includes('Z') || String(dateStr).includes('+') ? '' : 'Z')) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toLocaleDateString('en-IN');
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function buildPaymentReceiptHtml({ registration, studentCount, feePerParticipant, totalAmount, isApproved }) {
  const billNo = `BILL-${registration.pass_code}`;
  const billDate = formatBillDate(registration.created_at);
  const staffAttending =
    registration.staff_attending !== false && Boolean(registration.staff_name);

  return `
    <div style="margin:20px 0;border:1px solid #d1d5db;border-radius:8px;overflow:hidden;">
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f9fafb;border-bottom:1px solid #d1d5db;">
        <tr>
          <td style="padding:10px 14px;">
            <strong style="font-size:13px;color:#111827;">Payment Receipt / Bill</strong>
            <div style="font-size:11px;color:#6b7280;margin-top:2px;">
              Bill No: ${escapeHtml(billNo)} | Date: ${escapeHtml(billDate)}
            </div>
          </td>
          <td align="right" style="padding:10px 14px;">
            <span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;background:${isApproved ? '#dcfce7' : '#fee2e2'};color:${isApproved ? '#166534' : '#991b1b'};border:1px solid ${isApproved ? '#86efac' : '#fca5a5'};">
              ${isApproved ? 'PAID &amp; VERIFIED' : 'NOT APPROVED'}
            </span>
          </td>
        </tr>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#f3f4f6;">
            <th align="left" style="padding:8px 14px;color:#374151;font-size:11px;border-bottom:1px solid #e5e7eb;">Description</th>
            <th align="center" style="padding:8px 10px;color:#374151;font-size:11px;border-bottom:1px solid #e5e7eb;">Qty</th>
            <th align="right" style="padding:8px 10px;color:#374151;font-size:11px;border-bottom:1px solid #e5e7eb;">Rate</th>
            <th align="right" style="padding:8px 14px;color:#374151;font-size:11px;border-bottom:1px solid #e5e7eb;">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:9px 14px;border-bottom:1px solid #e5e7eb;color:#111827;">
              Registration Fee (${escapeHtml(registration.college)})
            </td>
            <td align="center" style="padding:9px 10px;border-bottom:1px solid #e5e7eb;color:#374151;">${escapeHtml(studentCount)}</td>
            <td align="right" style="padding:9px 10px;border-bottom:1px solid #e5e7eb;color:#374151;">&#8377;${escapeHtml(feePerParticipant)}</td>
            <td align="right" style="padding:9px 14px;border-bottom:1px solid #e5e7eb;color:#111827;font-weight:600;">&#8377;${escapeHtml(totalAmount)}</td>
          </tr>
          ${
            staffAttending
              ? `<tr>
                  <td style="padding:9px 14px;border-bottom:1px solid #e5e7eb;color:#374151;">
                    Accompanying Staff (${escapeHtml(registration.staff_name)}) - Entry &amp; Food
                  </td>
                  <td align="center" style="padding:9px 10px;border-bottom:1px solid #e5e7eb;color:#374151;">1</td>
                  <td align="right" style="padding:9px 10px;border-bottom:1px solid #e5e7eb;color:#0f7a3d;">Free</td>
                  <td align="right" style="padding:9px 14px;border-bottom:1px solid #e5e7eb;color:#0f7a3d;font-weight:600;">&#8377;0</td>
                </tr>`
              : ''
          }
          <tr style="background:#f9fafb;">
            <td colspan="3" align="right" style="padding:10px 10px;color:#111827;font-weight:700;font-size:13px;">
              Total Amount Paid (UTR: ${escapeHtml(registration.transaction_id)})
            </td>
            <td align="right" style="padding:10px 14px;color:#0f7a3d;font-weight:800;font-size:15px;">
              &#8377;${escapeHtml(totalAmount)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>`;
}

function wrapEmailDocument({ title, accentColor, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f8;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #e5e7eb;border-top:4px solid ${accentColor};border-radius:8px;">
          <tr>
            <td style="padding:24px;">
              ${bodyHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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
    const logos = loadEmailLogos();
    const { collegeLogoUrl, deptLogoUrl } = getBrandLogoUrls();
    const inlineImages = [];
    if (logos.collegeBase64 && html.includes(collegeLogoUrl)) {
      inlineImages.push({
        cid: 'collegeLogo',
        filename: 'college-logo.png',
        contentType: 'image/png',
        base64: logos.collegeBase64,
        replaceUrl: collegeLogoUrl,
      });
    }
    if (logos.deptBase64 && html.includes(deptLogoUrl)) {
      inlineImages.push({
        cid: 'deptLogo',
        filename: 'dept-logo.png',
        contentType: 'image/png',
        base64: logos.deptBase64,
        replaceUrl: deptLogoUrl,
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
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
          inlineImages,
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

  const logos = loadEmailLogos();
  const { collegeLogoUrl, deptLogoUrl } = getBrandLogoUrls();
  const attachments = [];
  let finalHtml = html;
  if (logos.collegeBuf && finalHtml.includes(collegeLogoUrl)) {
    finalHtml = finalHtml.replaceAll(collegeLogoUrl, 'cid:collegeLogo');
    attachments.push({
      filename: 'college-logo.png',
      content: logos.collegeBuf,
      cid: 'collegeLogo',
    });
  }
  if (logos.deptBuf && finalHtml.includes(deptLogoUrl)) {
    finalHtml = finalHtml.replaceAll(deptLogoUrl, 'cid:deptLogo');
    attachments.push({
      filename: 'dept-logo.png',
      content: logos.deptBuf,
      cid: 'deptLogo',
    });
  }

  const info = await transporter.sendMail({
    from: { name: fromName, address: fromEmail },
    to: toList.join(', '),
    replyTo,
    subject,
    text,
    html: finalHtml,
    ...(attachments.length > 0 ? { attachments } : {}),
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

  const subject = `${brandTitle} New Registration - ${registration.pass_code} (${registration.college})`;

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
    'Please review and verify or reject this registration in the Admin Dashboard.',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const html = wrapEmailDocument({
    title: subject,
    accentColor: '#0f7a3d',
    bodyHtml: `
      <p style="margin:0;font-size:12px;color:#0f7a3d;font-weight:700;">
        ${escapeHtml(brandTitle)} - New Registration
      </p>
      <h2 style="margin:6px 0 4px;font-size:20px;color:#111827;">${escapeHtml(registration.college)}</h2>
      <p style="margin:0 0 16px;color:#4b5563;font-size:13px;">Department: ${escapeHtml(registration.department)}</p>

      <div style="padding:10px 14px;border-radius:6px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-weight:700;font-size:14px;margin-bottom:16px;">
        Registration ID: ${escapeHtml(registration.pass_code)}
      </div>

      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-bottom:16px;">
        <tr><td style="padding:6px 0;color:#6b7280;width:160px;">Contact Email</td><td style="padding:6px 0;color:#111827;">${escapeHtml(registration.email)}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280;">Staff Accompanying</td><td style="padding:6px 0;color:#111827;">${escapeHtml(staffLine)}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280;">Total Students</td><td style="padding:6px 0;color:#111827;">${escapeHtml(studentCount)}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280;">Total Amount</td><td style="padding:6px 0;color:#111827;font-weight:700;">${escapeHtml(registration.amount_label)}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280;">Transaction / UTR ID</td><td style="padding:6px 0;color:#111827;">${escapeHtml(registration.transaction_id)}</td></tr>
        ${
          food
            ? `<tr><td style="padding:6px 0;color:#6b7280;">Food Summary</td><td style="padding:6px 0;color:#111827;">Veg: ${escapeHtml(food.total_veg)} | Non-Veg: ${escapeHtml(food.total_non_veg)}</td></tr>`
            : ''
        }
      </table>

      <h3 style="margin:18px 0 6px;font-size:14px;color:#111827;">Participants List (${escapeHtml(studentCount)})</h3>
      ${buildParticipantsListHtml(registration)}

      <h3 style="margin:18px 0 6px;font-size:14px;color:#111827;">Event-Wise Teams</h3>
      ${buildEventTeamsHtml(registration)}

      <p style="margin:20px 0 0;padding-top:14px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;line-height:1.5;">
        Please log in to the ${escapeHtml(brandTitle)} Admin Dashboard to verify the payment screenshot and approve or reject this registration.
      </p>`,
  });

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
  const departmentName =
    siteConfig?.brand?.department || 'Department of Computer Science (UG & PG)';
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
    ? 'Registration Confirmed'
    : 'Registration Status Update';
  const statusColor = isApproved ? '#0f7a3d' : '#b91c1c';
  const statusBg = isApproved ? '#ecfdf5' : '#fef2f2';
  const statusBorder = isApproved ? '#a7f3d0' : '#fecaca';
  const statusMessage = isApproved
    ? `Your payment and registration for ${brandTitle} have been verified and accepted. Please bring your College ID card and show the Registration ID below at the help desk on ${eventDate}.`
    : `Your registration for ${brandTitle} could not be approved at this time. Please reply to this email if you need clarification regarding your payment or registration details.`;

  const studentCount =
    registration.total_participants ?? registration.participants?.length ?? 0;
  const totalAmount = Number(registration.total_amount || 0) ||
    Number(String(registration.amount_label || '').replace(/[^\d]/g, '')) || 0;
  const feePerParticipant =
    Number(registration.fee_per_participant || 0) ||
    (studentCount > 0 ? Math.round(totalAmount / studentCount) : 250);
  const billNo = `BILL-${registration.pass_code}`;
  const billDate = formatBillDate(registration.created_at);
  const food = registration.food_summary;
  const staffLine = buildStaffLine(registration);

  const subject = isApproved
    ? `${brandTitle} Registration Confirmation & Receipt (${registration.pass_code})`
    : `${brandTitle} Registration Status Update (${registration.pass_code})`;

  const text = [
    `${brandTitle}`,
    `${collegeHost}`,
    `${departmentName}`,
    '----------------------------------------',
    `Hello ${registration.college} team,`,
    '',
    `${brandTitle} - ${statusHeading}`,
    '',
    statusMessage,
    adminNote ? `\nNote from Organizers: ${adminNote}` : '',
    '',
    `Registration ID: ${registration.pass_code}`,
    `Status: ${isApproved ? 'Confirmed' : 'Rejected'}`,
    '',
    'Payment Receipt / Bill',
    `Bill No: ${billNo}`,
    `Bill Date: ${billDate}`,
    `Registration Fee: ${studentCount} student(s) x Rs.${feePerParticipant} = Rs.${totalAmount}`,
    `Transaction / UTR ID: ${registration.transaction_id}`,
    `Total Amount Paid: Rs.${totalAmount}`,
    `Payment Status: ${isApproved ? 'PAID & VERIFIED' : 'NOT APPROVED'}`,
    '',
    `College: ${registration.college}`,
    `Department: ${registration.department}`,
    `Staff: ${staffLine}`,
    `Total Students: ${studentCount}`,
    food ? `Food Summary: Veg ${food.total_veg} | Non-Veg ${food.total_non_veg}` : '',
    '',
    'Registered Participants List:',
    buildParticipantsListText(registration),
    '',
    'Event-Wise Teams:',
    buildEventTeamsText(registration),
    '',
    `Event Date: ${eventDate}`,
    `${collegeHost}`,
    `${brandTitle} | ${departmentName}`,
    `For queries, reply to this email (${primaryAdminEmail}).`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const html = wrapEmailDocument({
    title: subject,
    accentColor: statusColor,
    bodyHtml: `
      ${buildBrandHeaderHtml({ brandTitle, collegeHost, departmentName })}

      <p style="margin:0;font-size:12px;color:${statusColor};font-weight:700;">
        ${escapeHtml(statusHeading)}
      </p>

      <h2 style="margin:6px 0 10px;font-size:20px;color:#111827;">
        Hello ${escapeHtml(registration.college)} team,
      </h2>
      <p style="margin:0 0 16px;color:#374151;font-size:14px;line-height:1.6;">
        ${escapeHtml(statusMessage)}
      </p>

      ${
        adminNote
          ? `<div style="margin-bottom:16px;padding:12px 14px;border-left:3px solid #b45309;background:#fffbeb;border-radius:4px;font-size:13px;color:#78350f;">
              <strong>Note from Organizers:</strong> ${escapeHtml(adminNote)}
            </div>`
          : ''
      }

      <div style="padding:14px 16px;border-radius:6px;background:${statusBg};border:1px solid ${statusBorder};margin-bottom:18px;">
        <div style="font-size:11px;color:#4b5563;">
          Registration / Pass ID
        </div>
        <div style="margin-top:4px;font-size:22px;font-weight:700;letter-spacing:1px;color:${statusColor};font-family:monospace;">
          ${escapeHtml(registration.pass_code)}
        </div>
        <div style="margin-top:4px;font-size:13px;color:#1f2937;">
          Status: <strong style="color:${statusColor};">${isApproved ? 'Confirmed' : 'Rejected'}</strong>
        </div>
      </div>

      ${buildPaymentReceiptHtml({
        registration,
        studentCount,
        feePerParticipant,
        totalAmount,
        isApproved,
      })}

      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-bottom:16px;">
        <tr><td style="padding:6px 0;color:#6b7280;width:160px;">College</td><td style="padding:6px 0;color:#111827;font-weight:600;">${escapeHtml(registration.college)}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280;">Department</td><td style="padding:6px 0;color:#111827;">${escapeHtml(registration.department)}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280;">Staff Accompanying</td><td style="padding:6px 0;color:#111827;">${escapeHtml(staffLine)}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280;">Total Students</td><td style="padding:6px 0;color:#111827;">${escapeHtml(studentCount)}</td></tr>
        ${
          food
            ? `<tr><td style="padding:6px 0;color:#6b7280;">Food Summary</td><td style="padding:6px 0;color:#111827;">Veg: ${escapeHtml(food.total_veg)} | Non-Veg: ${escapeHtml(food.total_non_veg)}</td></tr>`
            : ''
        }
      </table>

      <h3 style="margin:18px 0 6px;font-size:14px;color:#111827;">Registered Participants List (${escapeHtml(studentCount)})</h3>
      ${buildParticipantsListHtml(registration)}

      <h3 style="margin:18px 0 6px;font-size:14px;color:#111827;">Event-Wise Team Assignments</h3>
      ${buildEventTeamsHtml(registration)}

      <div style="margin-top:22px;padding-top:14px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;line-height:1.6;">
        Event Date: ${escapeHtml(eventDate)}<br/>
        <strong style="color:#111827;white-space:nowrap;">${escapeHtml(collegeHost)}</strong><br/>
        ${escapeHtml(brandTitle)} &bull; ${escapeHtml(departmentName)}<br/>
        For any queries, please reply to this email (${escapeHtml(primaryAdminEmail)}).
      </div>`,
  });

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
