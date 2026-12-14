import type { AdminInvoice } from "../services/invoiceService";
import { payStatusLabel } from "./invoice";

const PRINT_FONT_LINK =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+Georgian:wght@400;600;700;900&display=swap";

function esc(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(n: number) {
  return `${Number(n || 0).toFixed(2)} ₾`;
}

export function adminInvoiceHtml(inv: AdminInvoice) {
  const date = inv.createdAt
    ? new Date(inv.createdAt).toLocaleString("ka-GE")
    : "";
  const rows = (inv.lineItems || [])
    .map((item) => {
      const qty = Number(item.quantity || 1);
      const price = Number(item.unitPrice || 0);
      return `<tr>
        <td>${esc(item.name)}</td>
        <td class="num">${qty}</td>
        <td class="num">${esc(money(price))}</td>
        <td class="num">${esc(money(price * qty))}</td>
      </tr>`;
    })
    .join("");

  const buyerBits = [
    inv.customerName ? `<p><strong>${esc(inv.customerName)}</strong></p>` : "",
    inv.taxId ? `<p>პირადი ნომერი / საიდენტ. კოდი: ${esc(inv.taxId)}</p>` : "",
    inv.email ? `<p>${esc(inv.email)}</p>` : "",
    inv.phone ? `<p>ტელ: ${esc(inv.phone)}</p>` : "",
  ]
    .filter(Boolean)
    .join("\n        ");

  return `<!DOCTYPE html>
<html lang="ka">
<head>
  <meta charset="utf-8" />
  <title>ინვოისი ${esc(inv.invoiceNumber)}</title>
  <link rel="stylesheet" href="${PRINT_FONT_LINK}" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; background: #f3f4f6; color: #111;
      font-family: "Noto Sans Georgian", "DejaVu Sans", Arial, sans-serif;
    }
    .sheet {
      width: 210mm; min-height: 297mm; margin: 12px auto; background: #fff;
      padding: 12mm 14mm; border: 1px solid #d1d5db;
    }
    .head {
      display: flex; justify-content: space-between; gap: 16px;
      border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 10px;
    }
    .brand { font-size: 24px; font-weight: 900; letter-spacing: 0.03em; }
    .meta { text-align: right; font-size: 12px; line-height: 1.4; }
    .parties {
      display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 8px 0 10px;
    }
    .party {
      border: 1px solid #ccc; padding: 8px 10px; font-size: 12px; line-height: 1.4;
    }
    .party h3 {
      margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em;
    }
    h1 { font-size: 16px; margin: 0 0 8px; }
    p { margin: 3px 0; font-size: 12px; line-height: 1.4; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td {
      border: 1px solid #ccc; padding: 5px 6px; font-size: 11px; vertical-align: top;
    }
    th { background: #111; color: #fff; text-align: left; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    .totals {
      margin-top: 8px; width: 100%; max-width: 300px; margin-left: auto; font-size: 12px;
    }
    .totals div {
      display: flex; justify-content: space-between; gap: 16px; padding: 2px 0;
    }
    .totals .grand { font-size: 14px; font-weight: 800; margin-top: 4px; }
    .notes {
      margin-top: 14px; border: 1px dashed #999; padding: 8px 10px; font-size: 12px;
    }
    @media print {
      @page { size: A4; margin: 8mm; }
      html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
      body * { visibility: hidden; }
      .sheet, .sheet * { visibility: visible; }
      .sheet {
        position: absolute; left: 0; top: 0; width: auto; min-height: auto;
        margin: 0; padding: 0; border: 0; box-shadow: none;
      }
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
        <div>ინვოისი</div>
        <div><strong>#${esc(inv.invoiceNumber)}</strong></div>
        <div>${esc(date)}</div>
        <div>${esc(payStatusLabel(inv.paymentStatus))}</div>
      </div>
    </div>

    <h1>${inv.source === "order" ? "შეკვეთის ინვოისი" : "ინვოისი"}</h1>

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
        ${buyerBits || "<p>—</p>"}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>დასახელება</th>
          <th class="num">რაოდ.</th>
          <th class="num">ფასი</th>
          <th class="num">ჯამი</th>
        </tr>
      </thead>
      <tbody>${rows || `<tr><td colspan="4">პროდუქტები არ არის</td></tr>`}</tbody>
    </table>

    <div class="totals">
      <div><span>პროდუქტები</span><span>${esc(money(inv.itemsSubtotal))}</span></div>
      <div><span>მიტანის საფასური</span><span>${esc(money(inv.shippingFee))}</span></div>
      <div class="grand"><span>სულ ჯამი</span><span>${esc(money(inv.totalPrice))}</span></div>
    </div>

    ${
      inv.notes
        ? `<div class="notes"><strong>შენიშვნა:</strong> ${esc(inv.notes)}</div>`
        : ""
    }
  </div>
</body>
</html>`;
}

export function printAdminInvoice(inv: AdminInvoice) {
  const html = adminInvoiceHtml(inv);
  const frame = window.open("", "_blank", "noopener,width=900,height=1100");
  if (!frame) {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `retrobit-invoice-${inv.invoiceNumber}.html`;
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
  if (frame.document.fonts?.ready) {
    frame.document.fonts.ready.then(() => setTimeout(trigger, 50)).catch(() => {
      setTimeout(trigger, 300);
    });
  } else {
    setTimeout(trigger, 350);
  }
}

export function downloadAdminInvoice(inv: AdminInvoice) {
  const blob = new Blob([adminInvoiceHtml(inv)], {
    type: "text/html;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `retrobit-invoice-${inv.invoiceNumber}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
