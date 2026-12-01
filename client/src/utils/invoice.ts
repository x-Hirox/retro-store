import {
  handoverReceiptKa,
  isShippingZone,
  shippingMeta,
  zoneFromCity,
  type ShippingZone,
} from "./shipping";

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

function orderCode(order: InvoiceOrder) {
  return String(order._id).slice(-8).toUpperCase();
}

function orderDate(order: InvoiceOrder) {
  return order.createdAt
    ? new Date(order.createdAt).toLocaleString("ka-GE")
    : "";
}

function resolveZone(order: InvoiceOrder): ShippingZone {
  if (isShippingZone(order.shippingZone)) return order.shippingZone;
  return zoneFromCity(order.shippingAddress?.city);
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

function shippingFeeOf(order: InvoiceOrder) {
  if (typeof order.shippingFee === "number" && Number.isFinite(order.shippingFee)) {
    return Number(order.shippingFee);
  }
  return shippingMeta(resolveZone(order)).fee;
}

function money(n: number) {
  return `${Number(n || 0).toFixed(2)} ₾`;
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
  setTimeout(() => {
    frame.print();
  }, 250);
}

export function shippingLabelHtml(order: InvoiceOrder) {
  const zone = resolveZone(order);
  const meta = shippingMeta(zone);
  const fee = shippingFeeOf(order);
  const ship = order.shippingAddress || {};

  return `<!DOCTYPE html>
<html lang="ka">
<head>
  <meta charset="utf-8" />
  <title>ეტიკეტი ${orderCode(order)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 12px;
      font-family: "Noto Sans Georgian", "DejaVu Sans", Arial, sans-serif;
      color: #111;
      background: #fff;
    }
    .label {
      width: 100mm;
      min-height: 70mm;
      border: 2px solid #111;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .brand {
      font-size: 20px;
      font-weight: 900;
      letter-spacing: 0.04em;
      line-height: 1.1;
    }
    .contact { font-size: 11px; color: #333; }
    .rule { border: 0; border-top: 1px solid #111; margin: 4px 0; }
    .row { font-size: 13px; line-height: 1.35; }
    .row strong { display: inline-block; min-width: 4.5em; }
    .eta {
      margin-top: auto;
      padding-top: 6px;
      border-top: 1px dashed #444;
      font-size: 12px;
      font-weight: 700;
    }
    @media print {
      @page { size: 100mm 70mm; margin: 0; }
      body { padding: 0; }
      .label { border-width: 1.5px; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="label">
    <div class="brand">RetroBit</div>
    <div class="contact">retrobit.ge · retrobit.support@gmail.com</div>
    <hr class="rule" />
    <div class="row"><strong>შეკვეთა:</strong> #${orderCode(order)}</div>
    <div class="row"><strong>თარიღი:</strong> ${orderDate(order)}</div>
    <div class="row"><strong>მიმღები:</strong> ${ship.fullName || ""}</div>
    <div class="row"><strong>ტელ:</strong> ${ship.phone || ""}</div>
    <div class="row"><strong>მისამართი:</strong> ${ship.city || ""}, ${ship.address || ""}</div>
    <div class="eta">
      ზონა: ${meta.label} · ტარიფი ${money(fee)} · ETA: ${meta.eta}
    </div>
  </div>
</body>
</html>`;
}

export function invoiceHtml(order: InvoiceOrder) {
  const zone = resolveZone(order);
  const meta = shippingMeta(zone);
  const fee = shippingFeeOf(order);
  const subtotal = itemsSubtotalOf(order);
  const total =
    typeof order.totalPrice === "number" && Number.isFinite(order.totalPrice)
      ? Number(order.totalPrice)
      : subtotal + fee;
  const ship = order.shippingAddress || {};

  const rows = (order.orderItems || [])
    .map((item) => {
      const qty = Number(item.quantity || 1);
      const price = itemPrice(item);
      return `<tr>
        <td>${itemTitle(item)}</td>
        <td>${itemPlatform(item)}</td>
        <td class="num">${qty}</td>
        <td class="num">${money(price)}</td>
        <td class="num">${money(price * qty)}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="ka">
<head>
  <meta charset="utf-8" />
  <title>ინვოისი ${orderCode(order)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #f3f4f6;
      color: #111;
      font-family: "Noto Sans Georgian", "DejaVu Sans", Arial, sans-serif;
    }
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
      max-width: 280px;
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
    .chrome { display: none; }
    @media print {
      @page { size: A4; margin: 8mm; }
      body { background: #fff; }
      .sheet {
        width: auto;
        min-height: auto;
        margin: 0;
        padding: 0;
        border: 0;
        box-shadow: none;
      }
      .chrome, .no-print { display: none !important; }
      .receipt, table, .head { page-break-inside: avoid; }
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
        <div>ინვოისი / მიღება-ჩაბარება</div>
        <div><strong>#${orderCode(order)}</strong></div>
        <div>${orderDate(order)}</div>
      </div>
    </div>

    <h1>შეკვეთის ინვოისი</h1>
    <p>მყიდველი: <strong>${ship.fullName || ""}</strong></p>
    <p>მისამართი: ${ship.city || ""}, ${ship.address || ""}</p>
    <p>ტელეფონი: ${ship.phone || ""}</p>
    <p>გადახდა: ${payLabel(order.paymentMethod)}${
      order.paymentProvider
        ? ` · ${String(order.paymentProvider).toUpperCase()}`
        : ""
    }</p>
    <p>გადახდის სტატუსი: ${payStatusLabel(order.paymentStatus)}</p>
    <p>სტატუსი: ${STATUS_KA[order.status || "Pending"] || order.status}</p>
    <p>მიწოდების ზონა: ${meta.label} · ${meta.eta}</p>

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
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <div><span>პროდუქტები</span><span>${money(subtotal)}</span></div>
      <div><span>მიტანის საფასური</span><span>${money(fee)}</span></div>
      <div class="grand"><span>სულ ჯამი</span><span>${money(total)}</span></div>
    </div>

    <div class="receipt">
      <h2>მიღება-ჩაბარების დასტური</h2>
      <p>${handoverReceiptKa(orderCode(order))}</p>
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
