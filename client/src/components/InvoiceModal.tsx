import { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  buyerPartyLines,
  itemPlatform,
  itemPrice,
  itemTitle,
  invoiceMoneySummary,
  payLabel,
  payStatusLabel,
  type InvoiceOrder,
} from "../utils/invoice";
import { statusLabel } from "../utils/orderStatus";
import { useLang } from "../i18n/LanguageContext";

type Props = {
  order: InvoiceOrder;
  onClose: () => void;
};

export default function InvoiceModal({ order, onClose }: Props) {
  const { t } = useLang();
  const summary = invoiceMoneySummary(order);
  const buyer = buyerPartyLines(order);
  const ship = order.shippingAddress || {};
  const address =
    buyer.address ||
    [ship.city, ship.address].filter(Boolean).join(", ").trim();

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Relocate the invoice sheet onto <body> for print so fixed/absolute modal
  // ancestors and the profile layout cannot shrink it into an A4 corner.
  useEffect(() => {
    const sheetId = "invoice-print-root";
    let parent: Node | null = null;
    let nextSibling: ChildNode | null = null;
    let moved = false;

    const restore = () => {
      const sheet = document.getElementById(sheetId);
      document.body.classList.remove("printing-invoice");
      if (moved && sheet && parent) {
        parent.insertBefore(sheet, nextSibling);
      }
      moved = false;
      parent = null;
      nextSibling = null;
    };

    const prepare = () => {
      const sheet = document.getElementById(sheetId);
      if (!sheet || moved) return;
      parent = sheet.parentNode;
      nextSibling = sheet.nextSibling;
      document.body.appendChild(sheet);
      document.body.classList.add("printing-invoice");
      moved = true;
    };

    const onBeforePrint = () => prepare();
    const onAfterPrint = () => restore();
    const onPrintMedia = (event: MediaQueryListEvent) => {
      if (event.matches) prepare();
      else restore();
    };

    const printMql = window.matchMedia("print");
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    if (typeof printMql.addEventListener === "function") {
      printMql.addEventListener("change", onPrintMedia);
    } else {
      printMql.addListener(onPrintMedia);
    }

    return () => {
      restore();
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      if (typeof printMql.removeEventListener === "function") {
        printMql.removeEventListener("change", onPrintMedia);
      } else {
        printMql.removeListener(onPrintMedia);
      }
    };
  }, []);

  return createPortal(
    <div
      className="invoice-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
    >
      <button
        type="button"
        className="invoice-modal-dim"
        aria-label={t("close")}
        onClick={onClose}
      />
      <div className="invoice-modal-panel">
        <div className="invoice-modal-actions no-print">
          <button
            type="button"
            className="order-btn"
            onClick={() => window.print()}
          >
            {t("printInvoicePdf")}
          </button>
          <button
            type="button"
            className="order-btn is-ghost invoice-modal-close"
            onClick={onClose}
          >
            {t("close")}
          </button>
        </div>

        <article className="invoice-modal-sheet" id="invoice-print-root">
          <header className="invoice-modal-head">
            <div>
              <div className="invoice-modal-brand">RetroBit</div>
              <p>retrobit.ge · retrobit.support@gmail.com</p>
              <p>+995 595 95 00 39</p>
            </div>
            <div className="invoice-modal-meta">
              <div id="invoice-modal-title">{t("invoice")}</div>
              <div>
                <strong>#{summary.code}</strong>
              </div>
              <div>{summary.date}</div>
            </div>
          </header>

          <div className="invoice-modal-parties">
            <section>
              <h3>{t("invoiceSeller")}</h3>
              <p>
                <strong>RetroBit</strong>
              </p>
              <p>retrobit.ge</p>
              <p>retrobit.support@gmail.com</p>
              <p>+995 595 95 00 39</p>
            </section>
            <section>
              <h3>{t("invoiceBuyer")}</h3>
              {buyer.headline ? (
                <p>
                  <strong>{buyer.headline}</strong>
                </p>
              ) : null}
              {buyer.showEmailBelow ? <p>{buyer.email}</p> : null}
              {buyer.phone || ship.phone ? (
                <p>
                  {t("invoicePhone")}: {buyer.phone || ship.phone}
                </p>
              ) : null}
              {address ? <p>{address}</p> : null}
            </section>
          </div>

          <dl className="invoice-modal-facts">
            <div>
              <dt>{t("invoiceOrderNo")}</dt>
              <dd>#{summary.code}</dd>
            </div>
            <div>
              <dt>{t("invoiceDate")}</dt>
              <dd>{summary.date || "—"}</dd>
            </div>
            <div>
              <dt>{t("invoicePayment")}</dt>
              <dd>
                {payLabel(order.paymentMethod)} ·{" "}
                {payStatusLabel(order.paymentStatus)}
              </dd>
            </div>
            <div>
              <dt>{t("invoiceStatus")}</dt>
              <dd>{statusLabel(order.status)}</dd>
            </div>
            <div>
              <dt>{t("invoiceShipping")}</dt>
              <dd>
                {summary.meta.label} · {summary.fee.toFixed(2)} ₾ ·{" "}
                {summary.meta.eta}
              </dd>
            </div>
          </dl>

          <table className="invoice-modal-table">
            <thead>
              <tr>
                <th>{t("invoiceProduct")}</th>
                <th>{t("invoicePlatform")}</th>
                <th className="num">{t("invoiceQty")}</th>
                <th className="num">{t("invoicePrice")}</th>
                <th className="num">{t("invoiceLineTotal")}</th>
              </tr>
            </thead>
            <tbody>
              {(order.orderItems || []).length === 0 ? (
                <tr>
                  <td colSpan={5}>{t("invoiceNoProducts")}</td>
                </tr>
              ) : (
                (order.orderItems || []).map((item, index) => {
                  const qty = Number(item.quantity || 1);
                  const price = itemPrice(item);
                  return (
                    <tr key={`${itemTitle(item)}-${index}`}>
                      <td>{itemTitle(item)}</td>
                      <td>{itemPlatform(item)}</td>
                      <td className="num">{qty}</td>
                      <td className="num">{price.toFixed(2)} ₾</td>
                      <td className="num">{(price * qty).toFixed(2)} ₾</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          <div className="invoice-modal-totals">
            <div>
              <span>{t("invoiceSubtotal")}</span>
              <span>{summary.subtotal.toFixed(2)} ₾</span>
            </div>
            <div>
              <span>
                {t("invoiceShippingFee")} ({summary.meta.label})
              </span>
              <span>{summary.fee.toFixed(2)} ₾</span>
            </div>
            <div className="invoice-modal-grand">
              <span>{t("invoiceGrandTotal")}</span>
              <span>{summary.total.toFixed(2)} ₾</span>
            </div>
          </div>
        </article>
      </div>
    </div>,
    document.body,
  );
}
