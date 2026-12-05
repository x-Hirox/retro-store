import { handoverReceiptKa, resolvedShippingFee } from "./shipping";

export type InvoiceOrder = {
  _id: string;
  createdAt?: string;
  totalPrice?: number;
  itemsSubtotal?: number;
  shippingFee?: number;
  shippingZone?: string;
  status?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentProvider?: string;
  user?: {
    email?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  };
  shippingAddress?: {
    fullName?: string;
    address?: string;
    city?: string;
    phone?: string;
  };
  orderItems?: Array<{
    title?: string;
    quantity?: number;
    price?: number;
    color?: string;
    platform?: string;
    product?: {
      title?: string;
      price?: number;
      platform?: string;
      platforms?: string[];
    };
  }>;
};

const PAY: Record<string, string> = {
  card: "ბარათი (Visa / Mastercard)",
  apple_pay: "Apple Pay",
  google_pay: "Google Pay",
  cash: "კურიერთან გადახდა",
};

const STATUS_KA: Record<string, string> = {
  PendingConfirmation: "დასადასტურებელი",
  Pending: "მიღებულია",
  Processing: "მუშავდება",
  Preparing: "მზადდება",
  Shipped: "კურიერს გადაეცა",
  Delivered: "ჩაბარდა",
  Cancelled: "გაუქმდა",
};

const PRINT_FONT_LINK =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+Georgian:wght@400;600;700;900&display=swap";

export function payLabel(method?: string) {
  return PAY[method || ""] || method || "ბარათი";
}

export function payStatusLabel(status?: string) {
  if (status === "paid") return "გადახდილია";
  if (status === "pending") return "ბანკში მოლოდინში";
  if (status === "failed") return "გადახდა ვერ მოხერხდა";
  return "გადაუხდელი";
}

export function itemTitle(item: NonNullable<InvoiceOrder["orderItems"]>[number]) {
  const title = item.title || item.product?.title || "პროდუქტი";
  return item.color ? `${title} — ${item.color}` : title;
}

export function itemPrice(item: NonNullable<InvoiceOrder["orderItems"]>[number]) {
  return Number(item.price ?? item.product?.price ?? 0);
}

export function itemPlatform(
  item: NonNullable<InvoiceOrder["orderItems"]>[number],
) {
  if (item.platform) return item.platform;
  const platforms = item.product?.platforms?.filter(Boolean) || [];
  return platforms[0] || item.product?.platform || "—";
}

export function orderCode(order: InvoiceOrder) {
  return String(order._id).slice(-8).toUpperCase();
}

export function orderDate(order: InvoiceOrder) {
  return order.createdAt
    ? new Date(order.createdAt).toLocaleString("ka-GE")
    : "";
}

function shippingOf(order: InvoiceOrder) {
  return resolvedShippingFee({
    shippingFee: order.shippingFee,
    shippingZone: order.shippingZone,
    city: order.shippingAddress?.city,
  });
}

function itemsSubtotalOf(order: InvoiceOrder) {
  if (typeof order.itemsSubtotal === "number" && Number.isFinite(order.itemsSubtotal)) {
    return Number(order.itemsSubtotal);
  }
  return (order.orderItems || []).reduce(
    (sum, item) => sum + itemPrice(item) * Number(item.quantity || 1),
    0,
  );
}

/** Shared totals for modal preview and HTML invoice. */
export function invoiceMoneySummary(order: InvoiceOrder) {
  const { fee, meta } = shippingOf(order);
  const subtotal = itemsSubtotalOf(order);
  const total =
    typeof order.totalPrice === "number" && Number.isFinite(order.totalPrice)
      ? Number(order.totalPrice)
      : subtotal + fee;
  return {
    fee,
    meta,
    subtotal,
    total,
    code: orderCode(order),
    date: orderDate(order),
  };
}

function money(n: number) {
  return `${Number(n || 0).toFixed(2)} ₾`;
}

function esc(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isEmailLikeName(value: unknown, email?: string): boolean {
  const text = String(value || "").trim();
  if (!text) return true;
  const lower = text.toLowerCase();
  const mail = String(email || "")
    .trim()
    .toLowerCase();
  if (mail && lower === mail) return true;
  if (text.includes("@")) return true;
  if (/gmail|google/i.test(text)) return true;
  return false;
}

/** Buyer display for invoice „მყიდველი“: name first, email only if names missing. */
export function buyerPartyLines(order: InvoiceOrder) {
  const ship = order.shippingAddress || {};
  const user = order.user || {};
  const email = String(user.email || "").trim();
  const first = String(user.firstName || "").trim();
  const last = String(user.lastName || "").trim();
  const joined = [first, last]
    .filter((part) => part && !isEmailLikeName(part, email))
    .join(" ")
    .trim();
  const shipName = String(ship.fullName || "").trim();
  const profileName = String(user.name || "").trim();
  const buyerName =
    joined ||
    (!isEmailLikeName(shipName, email) ? shipName : "") ||
    (!isEmailLikeName(profileName, email) ? profileName : "");
  const phone = String(ship.phone || user.phone || "").trim();
  const address = [ship.city, ship.address].filter(Boolean).join(", ").trim();

  // First line: first+last (or order/profile name). Email only when both names missing.
  const headline = buyerName || email;
  const showEmailBelow = Boolean(email && buyerName);

  return { headline, email, showEmailBelow, address, phone };
}

function paymentLine(order: InvoiceOrder) {
  const method = payLabel(order.paymentMethod);
  const status = payStatusLabel(order.paymentStatus);
  const provider = order.paymentProvider
    ? ` · ${String(order.paymentProvider).toUpperCase()}`
    : "";
  return `${method}${provider} · ${status}`;
}

function shortProductList(order: InvoiceOrder, limit = 6) {
  const items = order.orderItems || [];
  if (!items.length) return "<li>პროდუქტები არ არის</li>";
  const shown = items.slice(0, limit).map((item) => {
    const qty = Number(item.quantity || 1);
    const platform = itemPlatform(item);
    const plat = platform && platform !== "—" ? ` (${esc(platform)})` : "";
    return `<li>${esc(itemTitle(item))}${plat} × ${qty}</li>`;
  });
  if (items.length > limit) {
    shown.push(`<li>… +${items.length - limit} სხვა</li>`);
  }
  return shown.join("");
}

function openPrintWindow(html: string, fallbackName: string) {
  const frame = window.open("", "_blank", "noopener,width=900,height=1100");
  if (!frame) {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fallbackName;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  frame.document.write(html);
  frame.document.close();
  frame.focus();
  const trigger = () => {
    try {
      frame.print();
    } catch {
      /* ignore */
    }
  };
  // Wait for Georgian font / layout, then print only this document window.
  if (frame.document.fonts?.ready) {
    frame.document.fonts.ready.then(() => setTimeout(trigger, 50)).catch(() => {
      setTimeout(trigger, 300);
    });
  } else {
    setTimeout(trigger, 350);
  }
}

/** Compact shipping-label sticker for courier / package. */
export function shippingLabelHtml(order: InvoiceOrder) {
  const { fee, meta } = shippingOf(order);
  const ship = order.shippingAddress || {};

  return `<!DOCTYPE html>
<html lang="ka">
<head>
  <meta charset="utf-8" />
  <title>ეტიკეტი ${esc(orderCode(order))}</title>
  <link rel="stylesheet" href="${PRINT_FONT_LINK}" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #111;
      font-family: "Noto Sans Georgian", "DejaVu Sans", Arial, sans-serif;
    }
    body { padding: 8px; }
    .label {
      width: 100mm;
      min-height: 70mm;
      max-width: 100%;
      border: 2px solid #111;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .brand {
      font-size: 18px;
      font-weight: 900;
      letter-spacing: 0.04em;
      line-height: 1.1;
    }
    .contact { font-size: 10px; color: #333; }
    .rule { border: 0; border-top: 1px solid #111; margin: 3px 0; }
    .row { font-size: 12px; line-height: 1.3; }
    .row strong { display: inline-block; min-width: 5.2em; }
    .products {
      margin: 2px 0 0;
      padding-left: 1.1em;
      font-size: 11px;
      line-height: 1.3;
    }
    .products li { margin: 0; }
    .foot {
      margin-top: auto;
      padding-top: 4px;
      border-top: 1px dashed #444;
      font-size: 11px;
      font-weight: 700;
      line-height: 1.3;
    }
    @media print {
      @page { size: 100mm 70mm; margin: 0; }
      html, body {
        width: 100mm;
        height: 70mm;
        margin: 0 !important;
        padding: 0 !important;
        background: #fff !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      body * { visibility: hidden; }
      .label, .label * { visibility: visible; }
      .label {
        position: absolute;
        left: 0;
        top: 0;
        border-width: 1.5px;
        page-break-inside: avoid;
        page-break-after: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="label">
    <div class="brand">RetroBit</div>
    <div class="contact">retrobit.ge · retrobit.support@gmail.com</div>
    <hr class="rule" />
    <div class="row"><strong>შეკვეთა:</strong> #${esc(orderCode(order))}</div>
    <div class="row"><strong>თარიღი:</strong> ${esc(orderDate(order))}</div>
    <div class="row"><strong>სახელი:</strong> ${esc(ship.fullName || "")}</div>
    <div class="row"><strong>ტელ:</strong> ${esc(ship.phone || "")}</div>
    <div class="row"><strong>ზონა:</strong> ${esc(meta.label)} · ტარიფი ${esc(money(fee))}</div>
    <div class="row"><strong>მისამართი:</strong> ${esc(ship.city || "")}, ${esc(ship.address || "")}</div>
    <div class="row"><strong>გადახდა:</strong> ${esc(paymentLine(order))}</div>
    <div class="row"><strong>პროდუქტები:</strong></div>
    <ul class="products">${shortProductList(order)}</ul>
    <div class="foot">ETA: ${esc(meta.eta)}</div>
  </div>
</body>
</html>`;
}

/** A4 invoice + მიღება-ჩაბარების აქტი (browser print / @media print). */
export function invoiceHtml(order: InvoiceOrder) {
  const { fee, meta, subtotal, total, code, date } = invoiceMoneySummary(order);
  const buyer = buyerPartyLines(order);
  const buyerBlock = [
    buyer.headline ? `<p><strong>${esc(buyer.headline)}</strong></p>` : "",
    buyer.showEmailBelow ? `<p>${esc(buyer.email)}</p>` : "",
    buyer.address ? `<p>${esc(buyer.address)}</p>` : "",
    buyer.phone ? `<p>ტელ: ${esc(buyer.phone)}</p>` : "",
    `<p>გადახდა: ${esc(paymentLine(order))}</p>`,
    `<p>სტატუსი: ${esc(STATUS_KA[order.status || "Pending"] || order.status || "")}</p>`,
  ]
    .filter(Boolean)
    .join("\n        ");

  const rows = (order.orderItems || [])
    .map((item) => {
      const qty = Number(item.quantity || 1);
      const price = itemPrice(item);
      return `<tr>
        <td>${esc(itemTitle(item))}</td>
        <td>${esc(itemPlatform(item))}</td>
        <td class="num">${qty}</td>
        <td class="num">${esc(money(price))}</td>
        <td class="num">${esc(money(price * qty))}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="ka">
<head>
  <meta charset="utf-8" />
  <title>ინვოისი ${esc(code)}</title>
  <link rel="stylesheet" href="${PRINT_FONT_LINK}" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #111;
      font-family: "Noto Sans Georgian", "DejaVu Sans", Arial, sans-serif;
    }
    body { background: #f3f4f6; }
    .sheet {
      width: 210mm;
      min-height: 297mm;
      margin: 12px auto;
      background: #fff;
      padding: 12mm 14mm;
      border: 1px solid #d1d5db;
    }
    .head {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      border-bottom: 2px solid #111;
      padding-bottom: 8px;
      margin-bottom: 10px;
    }
    .brand { font-size: 24px; font-weight: 900; letter-spacing: 0.03em; }
    .meta { text-align: right; font-size: 12px; line-height: 1.4; }
    .parties {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin: 8px 0 10px;
    }
    .party {
      border: 1px solid #ccc;
      padding: 8px 10px;
      font-size: 12px;
      line-height: 1.4;
    }
    .party h3 {
      margin: 0 0 4px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    h1 { font-size: 16px; margin: 0 0 8px; }
    h2 {
      font-size: 13px;
      margin: 14px 0 6px;
      border-bottom: 1px solid #ccc;
      padding-bottom: 3px;
    }
    p { margin: 3px 0; font-size: 12px; line-height: 1.4; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td {
      border: 1px solid #ccc;
      padding: 5px 6px;
      font-size: 11px;
      vertical-align: top;
    }
    th { background: #111; color: #fff; text-align: left; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    .totals {
      margin-top: 8px;
      width: 100%;
      max-width: 300px;
      margin-left: auto;
      font-size: 12px;
    }
    .totals div {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 2px 0;
    }
    .totals .grand { font-size: 14px; font-weight: 800; margin-top: 4px; }
    .receipt {
      margin-top: 14px;
      border: 1px solid #111;
      padding: 10px 12px;
    }
    .receipt p { font-size: 11px; white-space: pre-line; }
    .signs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      margin-top: 16px;
    }
    .sign-box {
      border-top: 1px solid #111;
      padding-top: 6px;
      min-height: 48px;
      font-size: 11px;
    }
    .chrome, .no-print { display: none; }
    @media print {
      @page { size: A4; margin: 8mm; }
      html, body {
        background: #fff !important;
        margin: 0 !important;
        padding: 0 !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      body * { visibility: hidden; }
      .sheet, .sheet * { visibility: visible; }
      .sheet {
        position: absolute;
        left: 0;
        top: 0;
        width: auto;
        min-height: auto;
        margin: 0;
        padding: 0;
        border: 0;
        box-shadow: none;
      }
      .chrome, .no-print { display: none !important; }
      .receipt, table, .head, .parties { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">RetroBit</div>
        <p>retrobit.ge · retrobit.support@gmail.com</p>
        <p>+995 595 95 00 39</p>
      </div>
      <div class="meta">
        <div>ინვოისი + მიღება-ჩაბარების აქტი</div>
        <div><strong>#${esc(code)}</strong></div>
        <div>${esc(date)}</div>
      </div>
    </div>

    <h1>შეკვეთის ინვოისი</h1>

    <div class="parties">
      <div class="party">
        <h3>გამყიდველი</h3>
        <p><strong>RetroBit</strong></p>
        <p>retrobit.ge</p>
        <p>retrobit.support@gmail.com</p>
        <p>+995 595 95 00 39</p>
      </div>
      <div class="party">
        <h3>მყიდველი</h3>
        ${buyerBlock}
      </div>
    </div>

    <p>მიწოდების ზონა: <strong>${esc(meta.label)}</strong> · ტარიფი <strong>${esc(money(fee))}</strong> (თბილისი 10 ₾ / სხვა ზონები 15 ₾) · ${esc(meta.eta)}</p>

    <table>
      <thead>
        <tr>
          <th>დასახელება</th>
          <th>პლატფორმა</th>
          <th class="num">რაოდ.</th>
          <th class="num">ფასი</th>
          <th class="num">ჯამი</th>
        </tr>
      </thead>
      <tbody>${rows || `<tr><td colspan="5">პროდუქტები არ არის</td></tr>`}</tbody>
    </table>

    <div class="totals">
      <div><span>პროდუქტები</span><span>${esc(money(subtotal))}</span></div>
      <div><span>მიტანის საფასური (${esc(meta.label)})</span><span>${esc(money(fee))}</span></div>
      <div class="grand"><span>სულ ჯამი</span><span>${esc(money(total))}</span></div>
    </div>

    <div class="receipt">
      <h2>მიღება-ჩაბარების აქტი</h2>
      <p>${esc(handoverReceiptKa(code))}</p>
      <div class="signs">
        <div class="sign-box">
          <div>მიმღების სახელი / ხელმოწერა</div>
          <div style="margin-top:28px">თარიღი: _______________</div>
        </div>
        <div class="sign-box">
          <div>გამცემის / კურიერის სახელი / ხელმოწერა</div>
          <div style="margin-top:28px">თარიღი: _______________</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadInvoice(order: InvoiceOrder) {
  const blob = new Blob([invoiceHtml(order)], {
    type: "text/html;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `retrobit-invoice-${order._id}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function printInvoice(order: InvoiceOrder) {
  openPrintWindow(invoiceHtml(order), `retrobit-invoice-${order._id}.html`);
}

export function printShippingLabel(order: InvoiceOrder) {
  openPrintWindow(
    shippingLabelHtml(order),
    `retrobit-label-${order._id}.html`,
  );
}
