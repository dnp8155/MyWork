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

      {/* Executive A4 Invoice Sheet */}
      <div
        ref={invoiceCardRef}
        className="relative bg-white text-slate-900 w-full max-w-[210mm] mx-auto p-7 sm:p-9 border border-slate-200 shadow-xl print:shadow-none print:border-0 print:w-[210mm] print:p-8 print:m-0 flex flex-col font-sans overflow-hidden"
        style={{ WebkitPrintColorAdjust: "exact" }}
      >
        {/* Subtle Logo-Only Watermark */}
        <Watermark logo={company.logo} />

        <div className="relative z-10 flex flex-col">
          {/* 1. Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-5 pb-5 border-b-2 border-slate-900">
            <div className="flex items-start gap-4">
              {company.logo ? (
                <div className="w-14 h-14 rounded-lg border border-slate-200 p-1.5 flex items-center justify-center flex-shrink-0 bg-white">
                  <Image src={company.logo} className="w-full h-full object-contain" fittingType="fit" />
                </div>
              ) : (
                <div className="w-14 h-14 rounded-lg bg-slate-900 text-white flex items-center justify-center flex-shrink-0 text-xl font-black">
                  {(company.company_name || "C").charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900 uppercase">
                  {company.company_name || "MY COMPANY"}
                </h2>
                {company.address && (
                  <p className="text-[11px] text-slate-500 mt-1 whitespace-pre-line max-w-xs leading-relaxed">
                    {company.address}
                  </p>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-600 mt-1">
                  {company.phone && <span>{company.phone}</span>}
                  {company.email && <span>{company.email}</span>}
                </div>
                {company.gst_number && (
                  <p className="text-[11px] font-mono text-slate-500 mt-1">
                    GSTIN: {company.gst_number}{company.pan ? ` · PAN: ${company.pan}` : ""}
                  </p>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <h1 className="text-3xl font-black tracking-[0.14em] text-slate-900 uppercase">
                INVOICE
              </h1>
              <p className="text-xs font-mono font-semibold text-slate-500 mt-1.5">
                {invoice.invoice_number}
              </p>
              <span
                className={`inline-flex items-center justify-center mt-2 h-5 px-3 pb-[1px] leading-none text-[10px] font-bold uppercase tracking-wider rounded-full border ${
                  f.pending <= 0 && Number(invoice.total) > 0
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : f.paid > 0
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {f.pending <= 0 && Number(invoice.total) > 0
                  ? "Paid"
                  : f.paid > 0
                  ? "Partially Paid"
                  : "Unpaid"}
              </span>
            </div>
          </div>

          {/* 2. Bill To & Invoice Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-5 border-b border-slate-200 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 mb-2">
                Bill To
              </p>
              <p className="text-sm font-bold text-slate-900">
                {invoice.client_name || client?.name || "N/A"}
              </p>
              {client?.address && (
                <p className="text-[11px] text-slate-600 mt-1 whitespace-pre-line leading-relaxed max-w-xs">
                  {client.address}
                </p>
              )}
              <div className="text-[11px] text-slate-600 mt-1.5 space-y-0.5">
                {client?.phone && <p>Contact: {client.phone}</p>}
                {client?.email && <p>Email: {client.email}</p>}
                {client?.gst_number && <p className="font-mono">GSTIN: {client.gst_number}</p>}
              </div>
            </div>

            <div className="sm:justify-self-end w-full sm:w-64 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 mb-2">
                Invoice Details
              </p>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Invoice No.</span>
                <span className="font-mono font-semibold text-slate-900">{invoice.invoice_number}</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Date</span>
                <span className="font-mono font-medium text-slate-800">{invoice.invoice_date || "—"}</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Due Date</span>
                <span className="font-mono font-medium text-slate-800">{invoice.due_date || "—"}</span>
              </div>
              {project && (
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">Project</span>
                  <span className="font-semibold text-slate-900">{project.name}</span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Mode</span>
                <span className="font-semibold uppercase text-slate-800">
                  {invoice.payment_method ? invoice.payment_method.replace("_", " ") : "UPI / Bank"}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Items Table */}
          <div className="mt-5">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white uppercase tracking-wider text-[10px] font-bold">
                  <th className="py-3 px-3 w-12 text-center">#</th>
                  <th className="py-3 px-4 text-left">Description</th>
                  <th className="py-3 px-3 w-20 text-center">Qty</th>
                  <th className="py-3 px-4 w-28 text-right">Rate</th>
                  <th className="py-3 px-4 w-32 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 border-b border-slate-200">
                {items.map((it, i) => (
                  <tr key={i}>
                    <td className="py-4 px-3 text-center text-slate-500 font-medium">{i + 1}</td>
                    <td className="py-4 px-4 font-semibold text-slate-900">{it.description}</td>
                    <td className="py-4 px-3 text-center font-mono text-slate-700">{it.quantity}</td>
                    <td className="py-4 px-4 text-right font-mono text-slate-700">{formatCurrency(it.unit_price, symbol)}</td>
                    <td className="py-4 px-4 text-right font-mono font-bold text-slate-900">
                      {formatCurrency((Number(it.quantity) || 0) * (Number(it.unit_price) || 0), symbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 4. Words + Payment History (Left) & Totals Summary (Right) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 mt-6 pt-5 border-t border-slate-200 items-start">
            <div className="sm:col-span-7 space-y-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  Amount in Words
                </p>
                <p className="text-xs font-bold text-slate-900 mt-1">
                  {numberToWords(invoice.total)}
                </p>
              </div>

              {invPayments.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600 mb-2">
                    Payment History
                  </p>
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-200">
                        <th className="pb-1.5 pr-3 text-left font-semibold whitespace-nowrap">Date</th>
                        <th className="pb-1.5 px-3 text-left font-semibold whitespace-nowrap">Method</th>
                        <th className="pb-1.5 px-3 text-left font-semibold">Reference</th>
                        <th className="pb-1.5 pl-3 text-right font-semibold whitespace-nowrap">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70">
                      {invPayments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-1.5 pr-3 font-mono text-slate-700 whitespace-nowrap">{p.date}</td>
                          <td className="py-1.5 px-3 uppercase text-slate-700 whitespace-nowrap">{p.payment_method?.replace("_", " ")}</td>
                          <td className="py-1.5 px-3 text-slate-600">{p.reference || "—"}</td>
                          <td className="py-1.5 pl-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatCurrency(p.amount, symbol)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="sm:col-span-5 bg-slate-50/95 border border-slate-200 rounded-lg p-4 text-xs">
              <div className="space-y-2 pb-3">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-mono font-semibold text-slate-900">{formatCurrency(invoice.subtotal, symbol)}</span>
                </div>
                {Number(invoice.discount) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono font-semibold">-{formatCurrency(invoice.discount, symbol)}</span>
                  </div>
                )}
                {invoice.tax_rate ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-600">CGST ({invoice.tax_rate / 2}%)</span>
                      <span className="font-mono font-medium text-slate-800">{formatCurrency((Number(invoice.tax) || 0) / 2, symbol)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">SGST ({invoice.tax_rate / 2}%)</span>
                      <span className="font-mono font-medium text-slate-800">{formatCurrency((Number(invoice.tax) || 0) / 2, symbol)}</span>
                    </div>
                  </>
                ) : Number(invoice.tax) > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Tax</span>
                    <span className="font-mono font-medium text-slate-800">{formatCurrency(invoice.tax, symbol)}</span>
                  </div>
                ) : null}
              </div>

              <div className="flex justify-between items-center py-2.5 border-t border-slate-900 text-sm font-black text-slate-900">
                <span>Total</span>
                <span className="font-mono">{formatCurrency(invoice.total, symbol)}</span>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Paid Amount</span>
                  <span className="font-mono font-bold">{formatCurrency(f.paid, symbol)}</span>
                </div>
                <div className={`flex justify-between font-semibold ${f.pending > 0 ? "text-rose-700" : "text-slate-600"}`}>
                  <span>Balance Due</span>
                  <span className="font-mono font-bold">{formatCurrency(f.pending, symbol)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 5. Bank / UPI Details + Terms + Signature */}
          <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-6 text-[11px] items-end">
            <div className="sm:col-span-7 space-y-4">
              {(company.bank_name || company.account_number || company.upi_id) && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                    Bank / UPI Details
                  </p>
                  <div className="space-y-0.5 text-slate-700">
                    {company.bank_name && <p><span className="text-slate-500">Bank:</span> <span className="font-semibold">{company.bank_name}</span></p>}
                    {company.account_number && <p><span className="text-slate-500">A/c No.:</span> <span className="font-mono font-semibold">{company.account_number}</span></p>}
                    {company.ifsc_code && <p><span className="text-slate-500">IFSC:</span> <span className="font-mono font-semibold">{company.ifsc_code}</span></p>}
                    {company.upi_id && <p><span className="text-slate-500">UPI ID:</span> <span className="font-mono font-semibold">{company.upi_id}</span></p>}
                  </div>
                </div>
              )}

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                  Terms & Conditions
                </p>
                <p className="text-slate-600 whitespace-pre-line leading-relaxed">
                  {invoice.notes || invoice.description || "Thank you for your business. Please keep this invoice for your records."}
                </p>
              </div>
            </div>

            <div className="sm:col-span-5 text-left sm:text-right space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                for {company.company_name || "MY COMPANY"}
              </p>
              <div className="h-10 flex items-end justify-start sm:justify-end">
                <span className="font-serif italic text-base text-slate-800 border-b border-slate-900 pb-0.5 px-3 whitespace-nowrap">
                  {company.company_name || "Signature"}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-700 pt-0.5">
                Authorised Signatory
              </p>
            </div>
          </div>

          {/* Footer Note */}
          <div className="mt-5 pt-3 border-t border-slate-100 text-center text-[10px] text-slate-400 tracking-wide">
            This is a computer-generated invoice.
          </div>
        </div>
      </div>
    </div>
  );
}
