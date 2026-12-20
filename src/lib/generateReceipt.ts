import jsPDF from "jspdf";
import { supabase } from "@/integrations/supabase/client";

export interface ReceiptData {
  type: "booking" | "donation";
  id: string;
  name: string;
  date: string;
  amount: number;
  details: Record<string, string>;
}

async function fetchAboutSettings() {
  try {
    const { data } = await supabase.from("about_settings").select("*").maybeSingle();
    return data as any;
  } catch {
    return null;
  }
}

export async function generateReceipt(data: ReceiptData) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const about = await fetchAboutSettings();
  const templeName = about?.hero_title || "Shri Kailash Mahadev Mandir Trust";
  const templeSub = about?.hero_subtitle || "Yamuna Bank, Sikandra, Agra — 282007 | || Om Namah Shivaya ||";
  const receiptId = `KM-${data.type === "booking" ? "PJ" : "SV"}-${data.id.slice(0, 8).toUpperCase()}`;

  // Header
  doc.setFillColor(196, 28, 59); // Mandir sacred maroon-crimson
  doc.rect(0, 0, pageWidth, 44, "F");

  doc.setTextColor(255, 248, 240);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(templeName, pageWidth / 2, 16, { align: "center" });

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text(templeSub, pageWidth / 2, 24, { align: "center" });

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(253, 224, 71);
  doc.text(
    data.type === "booking"
      ? "DIGITAL PUJA SANKALP & BOOKING RECEIPT"
      : "DIGITAL SEVA / DONATION ACKNOWLEDGMENT RECEIPT",
    pageWidth / 2,
    35,
    { align: "center" }
  );

  // Receipt metadata bar
  doc.setTextColor(51, 51, 51);
  let y = 56;

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(`Receipt ID: ${receiptId}`, 20, y);
  doc.setFont("helvetica", "normal");
  doc.text(`Date: ${data.date}`, pageWidth - 20, y, { align: "right" });
  y += 8;

  // Separator line
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.6);
  doc.line(20, y, pageWidth - 20, y);
  y += 12;

  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(`Devotee: ${data.name}`, 20, y);
  y += 10;

  doc.setFontSize(10);
  Object.entries(data.details).forEach(([key, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(`${key}:`, 20, y);
    doc.setFont("helvetica", "normal");
    const wrapped = doc.splitTextToSize(String(value || "—"), pageWidth - 95);
    doc.text(wrapped, 72, y);
    y += Math.max(8, wrapped.length * 6);
  });

  y += 4;
  doc.setDrawColor(210, 210, 210);
  doc.line(20, y, pageWidth - 20, y);
  y += 12;

  // Amount highlight box
  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(234, 88, 12);
  doc.roundedRect(20, y - 6, pageWidth - 40, 18, 3, 3, "FD");
  doc.setFontSize(15);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(194, 65, 12);
  doc.text(`Total Offering Amount: Rs. ${data.amount.toLocaleString("en-IN")}`, 26, y + 6);
  y += 24;

  // Trust Verification & QR Code Reference Badge (Standard Digital Seva Acknowledgment)
  doc.setDrawColor(217, 119, 6);
  doc.setFillColor(250, 250, 249);
  doc.roundedRect(20, y, pageWidth - 40, 34, 3, 3, "FD");

  // Draw stylized geometric QR verification emblem on the right side
  const qrX = pageWidth - 52;
  const qrY = y + 4;
  doc.setFillColor(24, 24, 27);
  const pattern = [
    [1, 1, 1, 0, 1, 1, 1],
    [1, 0, 1, 1, 1, 0, 1],
    [1, 1, 1, 0, 1, 1, 1],
    [0, 1, 0, 1, 0, 1, 0],
    [1, 1, 1, 1, 0, 1, 1],
    [1, 0, 1, 0, 1, 0, 1],
    [1, 1, 1, 0, 1, 1, 1],
  ];
  pattern.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell) doc.rect(qrX + c * 3.5, qrY + r * 3.5, 3, 3, "F");
    });
  });

  doc.setTextColor(41, 37, 36);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "bold");
  doc.text("VERIFIED DIGITAL SEVA ACKNOWLEDGMENT", 26, y + 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(87, 83, 78);
  doc.text(`Trust Authority: Shri Kailash Mahadev Mandir Trust, Sikandra, Agra`, 26, y + 17);
  doc.text(`Verification Ref: ${receiptId} | Status: Acknowledged`, 26, y + 23);
  doc.text(`Note: Standard Mandir Trust digital acknowledgment receipt for Seva records.`, 26, y + 29);

  y += 42;
  const contactEmail = about?.contact_email || "kailashmahadevagra@gmail.com";
  doc.setFontSize(8.5);
  doc.setTextColor(100, 100, 100);
  doc.text(`For Mandir Trust queries, contact: ${contactEmail} | https://kailashmahadev.in`, 20, y);

  // Footer
  const footerY2 = doc.internal.pageSize.getHeight() - 15;
  doc.setFillColor(196, 28, 59);
  doc.rect(0, footerY2 - 5, pageWidth, 20, "F");
  doc.setTextColor(255, 248, 240);
  doc.setFontSize(8.5);
  doc.text("|| Om Namah Shivaya || Har Har Mahadev || Shri Kailash Mahadev Mandir Trust, Agra", pageWidth / 2, footerY2 + 3, {
    align: "center",
  });

  doc.save(`${data.type}-receipt-${receiptId}.pdf`);
}
