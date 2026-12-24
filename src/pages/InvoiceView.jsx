import React, { useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAppData } from "@/hooks/useAppData";
import { computeInvoiceFinancials, formatCurrency } from "@/lib/finance";
import { Printer, ArrowLeft, Share2, Download } from "lucide-react";
import Watermark from "@/components/Watermark";
import { Image } from "@/components/ui/image";
import { shareOrDownloadPdf, downloadPdfOnly } from "@/lib/pdfUtils";

const numberToWords = (n) => {
  n = Math.round(Number(n) || 0);
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? " " + a[x % 10] : ""));
  const three = (x) => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") + two(x % 100) : two(x));
  if (n === 0) return "Zero";
  let words = "";
  const parts = [
    [10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"], [1, ""],
  ];
  for (const [val, label] of parts) {
    if (n >= val) { words += (three(Math.floor(n / val)) + " " + label + " ").trim() + " "; n %= val; }
  }
  return "INR " + words.trim() + " Only";
};

export default function InvoiceView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const invoiceCardRef = useRef(null);
  const { invoices, clients, projects, payments, settings, loading } = useAppData();
  const invoice = (invoices || []).find((i) => i.id === id);
  const client = (clients || []).find((c) => c.id === invoice?.client_id);
  const project = (projects || []).find((p) => p.id === invoice?.project_id);
  const company = settings || {};

  if (loading) return <div className="h-96 bg-slate-100 rounded-xl animate-pulse" />;
  if (!invoice) return <div className="text-center py-20 text-slate-500">Invoice not found. <Link to="/invoices" className="text-indigo-600">Back to invoices</Link></div>;

  const f = computeInvoiceFinancials(invoice, payments);
  const invPayments = (payments || []).filter((p) => p.invoice_id === invoice.id);
  const symbol = company.currency_symbol || "₹";
  const items = invoice.items || [];
  const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);

  const handleSharePdf = () => {
    if (invoiceCardRef.current) {
      shareOrDownloadPdf(
        invoiceCardRef.current,
        `Invoice_${invoice.invoice_number || "Draft"}.pdf`,
        `Invoice ${invoice.invoice_number || ""}`
      );
    }
  };

  const handleDownloadPdf = () => {
    if (invoiceCardRef.current) {
      downloadPdfOnly(
        invoiceCardRef.current,
        `Invoice_${invoice.invoice_number || "Draft"}.pdf`
      );
    }
  };

  return (
    <div className="max-w-[215mm] mx-auto pb-12 print:p-0 print:m-0 print:max-w-none">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 print:hidden">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Invoices
        </button>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 shadow-sm transition-colors"
          >
            <Download className="w-4 h-4" /> Download Invoice
          </button>
          <button
            onClick={handleSharePdf}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 shadow-sm transition-colors"
          >
            <Share2 className="w-4 h-4" /> Share PDF
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 shadow-sm transition-colors"
          >
            <Printer className="w-4 h-4" /> Print / Save as PDF (A4)
          </button>
        </div>
      </div>

      {/* Tally-style A4 Tax Invoice Sheet */}
      <div
        ref={invoiceCardRef}
        className="relative bg-white text-slate-900 w-full max-w-[210mm] min-h-[297mm] mx-auto p-6 sm:p-8 shadow-lg print:shadow-none print:w-[210mm] print:min-h-[297mm] print:p-6 print:m-0 flex flex-col font-sans"
        style={{ WebkitPrintColorAdjust: "exact" }}
      >
        {/* Subtle Logo-Only Watermark */}
        <Watermark logo={company.logo} />

        <div className="relative z-10 flex flex-col flex-1">
          {/* Top Document Title */}
          <div className="text-center pb-2">
            <h1 className="text-base font-bold tracking-[0.18em] uppercase text-slate-900">INVOICE</h1>
          </div>

          {/* Outer Tally Grid Border */}
          <div className="border border-slate-900 flex flex-col flex-1 text-[12px] leading-snug">
            {/* Row 1: Seller Info (Left) + Invoice Metadata Grid (Right) */}
            <div className="grid grid-cols-12 border-b border-slate-900">
              {/* Seller Details */}
              <div className="col-span-12 sm:col-span-6 p-3 sm:border-r border-b sm:border-b-0 border-slate-900">
                <div className="flex items-start gap-3">
                  {company.logo && (
                    <div className="w-12 h-12 border border-slate-300 rounded p-1 flex items-center justify-center flex-shrink-0 bg-white">
                      <Image src={company.logo} className="w-full h-full object-contain" fittingType="fit" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-sm uppercase tracking-tight text-slate-900">
                      {company.company_name || "MY COMPANY"}
                    </div>
                    {company.address && (
                      <p className="text-[11px] text-slate-700 mt-0.5 whitespace-pre-line">{company.address}</p>
                    )}
                    {company.gst_number && (
                      <p className="text-[11px] text-slate-800 mt-0.5">
                        <span className="font-semibold">GSTIN/UIN:</span>{" "}
                        <span className="font-mono">{company.gst_number}</span>
                      </p>
                    )}
                    {company.pan && (
                      <p className="text-[11px] text-slate-800">
                        <span className="font-semibold">PAN:</span>{" "}
                        <span className="font-mono">{company.pan}</span>
                      </p>
                    )}
                    {(company.phone || company.email) && (
                      <p className="text-[11px] text-slate-700 mt-0.5">
                        {company.phone && <>Ph: {company.phone}</>}
                        {company.phone && company.email && " | "}
                        {company.email && <>Email: {company.email}</>}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Invoice Metadata 2x2 Grid */}
              <div className="col-span-12 sm:col-span-6 grid grid-cols-2">
                <div className="p-2 border-r border-b border-slate-900">
                  <div className="text-[10px] text-slate-600">Invoice No.</div>
                  <div className="font-bold font-mono text-slate-900 mt-0.5">{invoice.invoice_number}</div>
                </div>
                <div className="p-2 border-b border-slate-900">
                  <div className="text-[10px] text-slate-600">Dated</div>
                  <div className="font-bold font-mono text-slate-900 mt-0.5">{invoice.invoice_date || "—"}</div>
                </div>
                <div className="p-2 border-r border-b border-slate-900">
                  <div className="text-[10px] text-slate-600">Due Date</div>
                  <div className="font-semibold font-mono text-slate-900 mt-0.5">{invoice.due_date || "—"}</div>
                </div>
                <div className="p-2 border-b border-slate-900">
                  <div className="text-[10px] text-slate-600">Mode/Terms of Payment</div>
                  <div className="font-semibold uppercase text-slate-900 mt-0.5">
                    {invoice.payment_method ? invoice.payment_method.replace("_", " ") : "As Agreed"}
                  </div>
                </div>
                <div className="col-span-2 p-2">
                  <div className="text-[10px] text-slate-600">Project Reference</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{project?.name || "—"}</div>
                </div>
              </div>
            </div>

            {/* Row 2: Buyer (Bill To) */}
            <div className="p-3 border-b border-slate-900">
              <div className="text-[10px] text-slate-600 mb-0.5">Buyer (Bill To)</div>
              <div className="font-bold text-[13px] text-slate-900">{invoice.client_name || client?.name || "N/A"}</div>
              {client?.address && (
                <p className="text-[11px] text-slate-700 mt-0.5 whitespace-pre-line max-w-md">{client.address}</p>
              )}
              <div className="flex flex-wrap gap-x-5 gap-y-0.5 text-[11px] text-slate-800 mt-1">
                {client?.phone && <span><span className="font-semibold">Contact:</span> {client.phone}</span>}
                {client?.email && <span><span className="font-semibold">Email:</span> {client.email}</span>}
                {client?.gst_number && <span><span className="font-semibold">GSTIN/UIN:</span> <span className="font-mono">{client.gst_number}</span></span>}
              </div>
            </div>

            {/* Row 3: Tally-style Items Table */}
            <div className="flex-1 flex flex-col">
              <table className="w-full border-collapse text-[12px] flex-1">
                <thead>
                  <tr className="border-b border-slate-900 text-slate-900 font-bold text-[11px]">
                    <th className="py-2 px-2 w-12 text-center border-r border-slate-900">Sl No.</th>
                    <th className="py-2 px-3 text-left border-r border-slate-900">Description of Goods / Services</th>
                    <th className="py-2 px-2 w-20 text-center border-r border-slate-900">Quantity</th>
                    <th className="py-2 px-3 w-28 text-right border-r border-slate-900">Rate</th>
                    <th className="py-2 px-3 w-32 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, i) => (
                    <tr key={i} className="align-top">
                      <td className="py-2.5 px-2 text-center border-r border-slate-900 text-slate-800">{i + 1}</td>
                      <td className="py-2.5 px-3 border-r border-slate-900 font-semibold text-slate-900">{it.description}</td>
                      <td className="py-2.5 px-2 text-center border-r border-slate-900 font-mono text-slate-800">{it.quantity}</td>
                      <td className="py-2.5 px-3 text-right border-r border-slate-900 font-mono text-slate-800">{formatCurrency(it.unit_price, symbol)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                        {formatCurrency((Number(it.quantity) || 0) * (Number(it.unit_price) || 0), symbol)}
                      </td>
                    </tr>
                  ))}

                  {/* Spacer row so Tally vertical lines extend cleanly down */}
                  <tr className="h-36 sm:h-48">
                    <td className="border-r border-slate-900" />
                    <td className="border-r border-slate-900" />
                    <td className="border-r border-slate-900" />
                    <td className="border-r border-slate-900" />
                    <td />
                  </tr>

                  {/* Subtotal */}
                  <tr className="border-t border-slate-900">
                    <td className="border-r border-slate-900" />
                    <td className="py-1.5 px-3 text-right font-semibold border-r border-slate-900 text-slate-700">Subtotal</td>
                    <td className="border-r border-slate-900" />
                    <td className="border-r border-slate-900" />
                    <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-900">{formatCurrency(invoice.subtotal, symbol)}</td>
                  </tr>

                  {/* Discount */}
                  {Number(invoice.discount) > 0 && (
                    <tr>
                      <td className="border-r border-slate-900" />
                      <td className="py-1 px-3 text-right font-semibold border-r border-slate-900 text-emerald-700">Discount</td>
                      <td className="border-r border-slate-900" />
                      <td className="border-r border-slate-900" />
                      <td className="py-1 px-3 text-right font-mono font-semibold text-emerald-700">-{formatCurrency(invoice.discount, symbol)}</td>
                    </tr>
                  )}

                  {/* GST Breakdown */}
                  {invoice.tax_rate ? (
                    <>
                      <tr>
                        <td className="border-r border-slate-900" />
                        <td className="py-1 px-3 text-right font-semibold italic border-r border-slate-900 text-slate-800">
                          Output CGST @ {invoice.tax_rate / 2}%
                        </td>
                        <td className="border-r border-slate-900" />
                        <td className="py-1 px-3 text-right font-mono text-[11px] border-r border-slate-900 text-slate-600">{invoice.tax_rate / 2}%</td>
                        <td className="py-1 px-3 text-right font-mono font-semibold text-slate-900">
                          {formatCurrency((Number(invoice.tax) || 0) / 2, symbol)}
                        </td>
                      </tr>
                      <tr>
                        <td className="border-r border-slate-900" />
                        <td className="py-1 px-3 text-right font-semibold italic border-r border-slate-900 text-slate-800">
                          Output SGST @ {invoice.tax_rate / 2}%
                        </td>
                        <td className="border-r border-slate-900" />
                        <td className="py-1 px-3 text-right font-mono text-[11px] border-r border-slate-900 text-slate-600">{invoice.tax_rate / 2}%</td>
                        <td className="py-1 px-3 text-right font-mono font-semibold text-slate-900">
                          {formatCurrency((Number(invoice.tax) || 0) / 2, symbol)}
                        </td>
                      </tr>
                    </>
                  ) : Number(invoice.tax) > 0 ? (
                    <tr>
                      <td className="border-r border-slate-900" />
                      <td className="py-1 px-3 text-right font-semibold italic border-r border-slate-900 text-slate-800">Tax</td>
                      <td className="border-r border-slate-900" />
                      <td className="border-r border-slate-900" />
                      <td className="py-1 px-3 text-right font-mono font-semibold text-slate-900">{formatCurrency(invoice.tax, symbol)}</td>
                    </tr>
                  ) : null}

                  {/* Grand Total */}
                  <tr className="border-t border-b border-slate-900 font-bold bg-slate-50/80">
                    <td className="border-r border-slate-900" />
                    <td className="py-2 px-3 text-right border-r border-slate-900 uppercase tracking-wide">Total</td>
                    <td className="py-2 px-2 text-center border-r border-slate-900 font-mono">{totalQty}</td>
                    <td className="border-r border-slate-900" />
                    <td className="py-2 px-3 text-right font-mono text-[13px]">{formatCurrency(invoice.total, symbol)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Row 4: Amount in Words + Paid/Balance Summary */}
            <div className="grid grid-cols-12 border-b border-slate-900 text-[11px]">
              <div className="col-span-12 sm:col-span-8 p-2.5 sm:border-r border-slate-900">
                <span className="text-slate-600">Amount Chargeable (in words):</span>
                <div className="font-bold text-slate-900 mt-0.5">{numberToWords(invoice.total)}</div>
              </div>
              <div className="col-span-12 sm:col-span-4 p-2.5 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-600 font-medium">Paid Amount:</span>
                  <span className="font-mono font-bold text-emerald-700">{formatCurrency(f.paid, symbol)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 font-medium">Balance Due:</span>
                  <span className={`font-mono font-bold ${f.pending > 0 ? "text-rose-700" : "text-slate-800"}`}>
                    {formatCurrency(f.pending, symbol)}
                  </span>
                </div>
              </div>
            </div>

            {/* Row 5: Payment History (clean Tally table) */}
            {invPayments.length > 0 && (
              <div className="p-2.5 border-b border-slate-900">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">Payment History</div>
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-300 text-slate-600">
                      <th className="py-1 pr-3 text-left whitespace-nowrap">Date</th>
                      <th className="py-1 px-3 text-left whitespace-nowrap">Method</th>
                      <th className="py-1 px-3 text-left">Reference</th>
                      <th className="py-1 pl-3 text-right whitespace-nowrap">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {invPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-1 pr-3 font-mono whitespace-nowrap text-slate-800">{p.date}</td>
                        <td className="py-1 px-3 uppercase whitespace-nowrap text-slate-800">{p.payment_method?.replace("_", " ")}</td>
                        <td className="py-1 px-3 text-slate-700">{p.reference || "—"}</td>
                        <td className="py-1 pl-3 text-right font-mono font-semibold whitespace-nowrap text-slate-900">{formatCurrency(p.amount, symbol)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Row 6: Bank Details (if configured) */}
            {(company.bank_name || company.account_number || company.upi_id) && (
              <div className="p-2.5 border-b border-slate-900 text-[11px]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-700 mb-1">Company's Bank Details</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0.5">
                  {company.bank_name && <div><span className="text-slate-600">Bank Name:</span> <span className="font-semibold">{company.bank_name}</span></div>}
                  {company.account_number && <div><span className="text-slate-600">A/c No.:</span> <span className="font-mono font-semibold">{company.account_number}</span></div>}
                  {company.ifsc_code && <div><span className="text-slate-600">Branch & IFS Code:</span> <span className="font-mono font-semibold">{company.ifsc_code}</span></div>}
                  {company.upi_id && <div><span className="text-slate-600">UPI / GPay ID:</span> <span className="font-mono font-semibold">{company.upi_id}</span></div>}
                </div>
              </div>
            )}

            {/* Row 7: Declaration / Terms & Authorised Signatory */}
            <div className="grid grid-cols-12 text-[11px]">
              <div className="col-span-12 sm:col-span-7 p-3 sm:border-r border-b sm:border-b-0 border-slate-900">
                <div className="font-bold underline mb-1">Declaration / Terms & Conditions</div>
                <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                  {invoice.notes || invoice.description || "We declare that this invoice shows the actual price of the goods/services described and that all particulars are true and correct."}
                </p>
              </div>
              <div className="col-span-12 sm:col-span-5 p-3 flex flex-col justify-between text-right min-h-[100px]">
                <div className="font-bold text-slate-900">for {company.company_name || "MY COMPANY"}</div>
                <div className="pt-8">
                  <div className="inline-block border-t border-slate-900 pt-1 px-3 font-semibold text-slate-800">
                    Authorised Signatory
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Computer Generated Note */}
          <div className="text-center text-[10px] text-slate-500 pt-2">
            This is a Computer Generated Invoice
          </div>
        </div>
      </div>
    </div>
  );
}
