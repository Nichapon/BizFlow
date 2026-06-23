import type { ProcurementDocument, UserSession } from "../types/models";

type PrintType = "PR" | "PO";

const money = (value: number) =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const esc = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const documentDate = (type: PrintType, document: ProcurementDocument) =>
  String(type === "PR" ? document.requestDate : document.orderDate).slice(0, 10);

const linePrice = (type: PrintType, line: ProcurementDocument["lines"][number]) =>
  Number(type === "PR" ? line.estimatedPrice ?? line.price ?? 0 : line.unitPrice ?? line.price ?? 0);

const lineName = (line: ProcurementDocument["lines"][number]) => {
  const variant = line.productVariant;
  const product = variant?.product;
  const code = product?.code ?? variant?.variantCode ?? line.productVariantId;
  const name = product?.name ?? variant?.variantName ?? "";
  const variantText = variant?.variantCode && variant.variantCode !== product?.code ? ` / ${variant.variantCode}` : "";
  return `${code}${variantText} ${name}`.trim();
};

export const printProcurementDocument = (
  type: PrintType,
  document: ProcurementDocument,
  session: UserSession,
) => {
  const title = type === "PR" ? "Purchase Request" : "Purchase Order";
  const dateLabel = type === "PR" ? "Request Date" : "Order Date";
  const sourceInfo =
    type === "PO" && document.purchaseRequest?.documentNo
      ? `<div><span>PR No</span><strong>${esc(document.purchaseRequest.documentNo)}</strong></div>`
      : "";
  const rows = document.lines
    .map((line, index) => {
      const price = linePrice(type, line);
      const amount = Number(line.quantity || 0) * price;
      return `
        <tr>
          <td class="center">${index + 1}</td>
          <td>${esc(lineName(line))}</td>
          <td class="num">${money(Number(line.quantity || 0))}</td>
          <td class="num">${money(price)}</td>
          <td class="num">${money(amount)}</td>
          <td>${esc(line.remark)}</td>
        </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(title)} ${esc(document.documentNo)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, "Tahoma", sans-serif; color: #1f2937; margin: 0; padding: 28px; }
    .paper { max-width: 920px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #8e44ff; padding-bottom: 16px; }
    h1 { margin: 0; font-size: 24px; letter-spacing: 0; }
    .muted { color: #6b7280; font-size: 12px; margin-top: 4px; }
    .docno { text-align: right; font-size: 13px; }
    .docno strong { display: block; font-size: 18px; color: #8e44ff; margin-top: 4px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 24px; margin: 18px 0; font-size: 13px; }
    .grid span { display: block; color: #6b7280; font-size: 11px; text-transform: uppercase; margin-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #f3eefc; color: #4b2c83; text-align: left; border: 1px solid #ddd6fe; padding: 8px; }
    td { border: 1px solid #e5e7eb; padding: 8px; vertical-align: top; }
    .center { text-align: center; }
    .num { text-align: right; white-space: nowrap; }
    .total { margin-top: 12px; display: flex; justify-content: flex-end; }
    .total-box { min-width: 260px; border: 1px solid #ddd6fe; padding: 12px; font-size: 14px; display: flex; justify-content: space-between; }
    .remark { margin-top: 16px; font-size: 12px; min-height: 44px; border: 1px solid #e5e7eb; padding: 10px; }
    .signatures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 32px; margin-top: 60px; font-size: 12px; text-align: center; }
    .sig-line { border-top: 1px solid #9ca3af; padding-top: 8px; }
    @media print { body { padding: 0; } .paper { max-width: none; } }
  </style>
</head>
<body>
  <div class="paper">
    <div class="header">
      <div>
        <h1>${esc(title)}</h1>
        <div class="muted">${esc(session.companyCode ?? "")} ${esc(session.branchCode ?? "")}</div>
      </div>
      <div class="docno">Document No<strong>${esc(document.documentNo)}</strong></div>
    </div>
    <div class="grid">
      <div><span>${dateLabel}</span><strong>${esc(documentDate(type, document))}</strong></div>
      <div><span>Department</span><strong>${esc(document.department?.code ?? document.departmentId)} ${esc(document.department?.name ?? "")}</strong></div>
      <div><span>Status</span><strong>${esc(document.status)}</strong></div>
      ${sourceInfo}
    </div>
    <table>
      <thead>
        <tr>
          <th class="center" style="width:44px">#</th>
          <th>Item</th>
          <th class="num" style="width:90px">Qty</th>
          <th class="num" style="width:110px">Price</th>
          <th class="num" style="width:120px">Amount</th>
          <th style="width:160px">Remark</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="total"><div class="total-box"><strong>Total</strong><strong>${money(document.totalAmount)}</strong></div></div>
    <div class="remark"><strong>Remark:</strong> ${esc(document.remark)}</div>
    <div class="signatures">
      <div class="sig-line">Prepared By</div>
      <div class="sig-line">Approved By</div>
      <div class="sig-line">Received By</div>
    </div>
  </div>
  <script>window.onload = () => { window.print(); setTimeout(() => window.close(), 300); };</script>
</body>
</html>`;

  const printWindow = window.open("", "_blank", "width=980,height=720");
  if (!printWindow) return;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
};
