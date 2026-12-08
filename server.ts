import express, { type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface OrderNotificationItem {
  name: string;
  size: number;
  qty: number;
  price: number;
}

interface OrderNotificationPayload {
  orderNumber: string;
  customerName: string;
  phone: string;
  address: string;
  deliveryNote: string;
  paymentMethod: 'M-Pesa' | 'Card';
  items: OrderNotificationItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 12;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    if (ipHits.size > 500) {
      for (const [key, val] of ipHits.entries()) {
        if (val.resetAt <= now) ipHits.delete(key);
      }
    }
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatKsh(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString('en-KE')}`;
}

function validateOrderPayload(body: unknown): OrderNotificationPayload | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;

  if (typeof b.orderNumber !== 'string' || !/^HF-[0-9]{4,8}$/.test(b.orderNumber)) {
    return null;
  }
  if (typeof b.customerName !== 'string' || b.customerName.trim().length < 2 || b.customerName.trim().length > 80) {
    return null;
  }
  if (typeof b.phone !== 'string' || b.phone.trim().length < 6 || b.phone.trim().length > 32) {
    return null;
  }
  if (typeof b.address !== 'string' || b.address.trim().length < 3 || b.address.trim().length > 180) {
    return null;
  }
  const deliveryNote = typeof b.deliveryNote === 'string' ? b.deliveryNote.trim().slice(0, 200) : '';
  if (b.paymentMethod !== 'M-Pesa' && b.paymentMethod !== 'Card') {
    return null;
  }
  if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 20) {
    return null;
  }

  const items: OrderNotificationItem[] = [];
  for (const raw of b.items) {
    if (!raw || typeof raw !== 'object') return null;
    const item = raw as Record<string, unknown>;
    if (typeof item.name !== 'string' || item.name.trim().length < 1 || item.name.trim().length > 80) {
      return null;
    }
    const size = Number(item.size);
    const qty = Number(item.qty);
    const price = Number(item.price);
    if (
      !Number.isFinite(size) || size < 1 || size > 20 ||
      !Number.isFinite(qty) || qty < 1 || qty > 50 ||
      !Number.isFinite(price) || price < 500 || price > 500000
    ) {
      return null;
    }
    items.push({
      name: item.name.trim(),
      size: Math.round(size),
      qty: Math.round(qty),
      price: Math.round(price),
    });
  }

  const computedSubtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shippingFee = Number(b.shippingFee);
  if (!Number.isFinite(shippingFee) || shippingFee < 0 || shippingFee > 50000) {
    return null;
  }
  const roundedShipping = Math.round(shippingFee);
  const computedTotal = computedSubtotal + roundedShipping;

  return {
    orderNumber: b.orderNumber,
    customerName: b.customerName.trim(),
    phone: b.phone.trim(),
    address: b.address.trim(),
    deliveryNote,
    paymentMethod: b.paymentMethod,
    items,
    subtotal: computedSubtotal,
    shippingFee: roundedShipping,
    total: computedTotal,
  };
}

function formatPlainTextOrder(order: OrderNotificationPayload): string {
  const lines = order.items.map(
    (item) => `- ${item.qty}x ${item.name} (US ${item.size}) — ${formatKsh(item.price * item.qty)}`
  );
  return [
    `New HavenFits254 Order: ${order.orderNumber}`,
    `Customer: ${order.customerName}`,
    `Phone: ${order.phone}`,
    `Delivery Address: ${order.address}`,
    order.deliveryNote ? `Note: ${order.deliveryNote}` : null,
    `Payment: ${order.paymentMethod}`,
    '',
    'Items:',
    ...lines,
    '',
    `Subtotal: ${formatKsh(order.subtotal)}`,
    `Delivery: ${order.shippingFee === 0 ? 'Free' : formatKsh(order.shippingFee)}`,
    `Total: ${formatKsh(order.total)}`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');
}

function formatHtmlOrder(order: OrderNotificationPayload): string {
  const rows = order.items
    .map(
      (item) =>
        `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #f3e3ea;">${escapeHtml(String(item.qty))}&times; ${escapeHtml(item.name)} (US ${escapeHtml(String(item.size))})</td>
          <td style="padding:8px 0;border-bottom:1px solid #f3e3ea;text-align:right;font-weight:600;">${escapeHtml(formatKsh(item.price * item.qty))}</td>
        </tr>`
    )
    .join('');

  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1E1318;">
      <div style="background:#BE185D;color:#FFFFFF;padding:18px 22px;border-radius:12px 12px 0 0;">
        <h2 style="margin:0;font-size:18px;">New Order ${escapeHtml(order.orderNumber)}</h2>
      </div>
      <div style="border:1px solid #F0D5DF;border-top:0;padding:20px 22px;border-radius:0 0 12px 12px;background:#FFF9FB;">
        <p style="margin:0 0 12px;font-size:14px;"><strong>Customer:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.phone)})</p>
        <p style="margin:0 0 12px;font-size:14px;"><strong>Delivery:</strong> ${escapeHtml(order.address)}</p>
        ${order.deliveryNote ? `<p style="margin:0 0 12px;font-size:14px;"><strong>Note:</strong> ${escapeHtml(order.deliveryNote)}</p>` : ''}
        <p style="margin:0 0 16px;font-size:14px;"><strong>Payment:</strong> ${escapeHtml(order.paymentMethod)}</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">${rows}</table>
        <p style="margin:16px 0 0;font-size:16px;font-weight:700;color:#BE185D;">Total: ${escapeHtml(formatKsh(order.total))}</p>
      </div>
    </div>
  `;
}

async function sendAdminEmail(order: OrderNotificationPayload): Promise<boolean> {
  const adminEmail = (process.env.ADMIN_NOTIFY_EMAIL || 'ruthmargaret371@gmail.com').trim();
  if (!adminEmail) return false;

  const subject = `New Order ${order.orderNumber} — ${formatKsh(order.total)} (${order.customerName})`;
  const text = formatPlainTextOrder(order);
  const html = formatHtmlOrder(order);

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL?.trim() || 'HavenFits254 <onboarding@resend.dev>',
        to: [adminEmail],
        subject,
        text,
        html,
      }),
    });
    return res.ok;
  }

  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpUser && smtpPass) {
    const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
    await transporter.sendMail({
      from: `"HavenFits254 Orders" <${smtpUser}>`,
      to: adminEmail,
      subject,
      text,
      html,
    });
    return true;
  }

  return false;
}

async function sendAdminWhatsApp(order: OrderNotificationPayload): Promise<boolean> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const recipient = (process.env.ADMIN_NOTIFY_WHATSAPP || '254711419729').replace(/\D/g, '');
  if (!token || !phoneNumberId || !recipient) return false;

  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  const itemsSummary = order.items
    .map((i) => `${i.qty}x ${i.name} (US ${i.size})`)
    .join(', ')
    .slice(0, 240);

  const bodyPayload = templateName
    ? {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: order.orderNumber },
                { type: 'text', text: `${order.customerName} (${order.phone})` },
                { type: 'text', text: itemsSummary },
                { type: 'text', text: `${formatKsh(order.total)} · ${order.address}`.slice(0, 180) },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: {
          body: formatPlainTextOrder(order),
        },
      };

  const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyPayload),
  });
  return res.ok;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  app.post('/api/notify-order', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many order notification requests.' });
      return;
    }

    const order = validateOrderPayload(req.body);
    if (!order) {
      res.status(400).json({ error: 'Invalid order notification payload.' });
      return;
    }

    let emailSent = false;
    let whatsappSent = false;

    try {
      emailSent = await sendAdminEmail(order);
    } catch (err) {
      console.error('Admin email notification failed:', err instanceof Error ? err.message : 'error');
    }

    try {
      whatsappSent = await sendAdminWhatsApp(order);
    } catch (err) {
      console.error('Admin WhatsApp notification failed:', err instanceof Error ? err.message : 'error');
    }

    res.status(200).json({
      emailSent,
      whatsappSent,
    });
  });

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`HavenFits254 server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
