import { jsPDF } from "jspdf";
import { STUDENTS } from "../data/seedData";
import type { ProgressSummaryCardData, SessionNote } from "../types/bolpath";

export function downloadProgressReportPdf(
  summary: ProgressSummaryCardData,
  allNotes: SessionNote[]
): string {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;

  const student = STUDENTS[summary.childId];
  const cutoff = Date.now() - summary.timeframeDays * 24 * 60 * 60 * 1000;
  const matchingNotes = [...allNotes]
    .filter(
      (n) =>
        n.childId === summary.childId &&
        n.status === "saved" &&
        new Date(n.createdAt).getTime() >= cutoff
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  // Header accent bar
  doc.setFillColor(15, 118, 110); // #0F766E
  doc.rect(0, 0, pageWidth, 4, "F");

  let y = 18;

  // Title & Metadata
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text("VaniNote — Child Progress Report", margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  const generatedLabel = `Generated ${new Date().toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
  doc.text(generatedLabel, pageWidth - margin, y, { align: "right" });

  y += 8;

  // Student metadata strip
  doc.setFillColor(250, 249, 246); // #FAF9F6
  doc.setDrawColor(229, 231, 235); // #E5E7EB
  doc.roundedRect(margin, y, contentWidth, 16, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${summary.childName} · Age ${student.age} · ${student.focusArea}`,
    margin + 4,
    y + 6.8
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const windowLabel =
    summary.timeframeDays === 14
      ? "Past 2 Weeks"
      : `Past ${summary.timeframeDays} Days`;
  doc.text(
    `${windowLabel} · ${summary.totalNotes} saved ${
      summary.totalNotes === 1 ? "session" : "sessions"
    }`,
    margin + 4,
    y + 12.5
  );

  y += 23;

  // Two-column Key Insights
  const colGap = 5;
  const colWidth = (contentWidth - colGap) / 2;
  const challengeLines = doc.splitTextToSize(summary.topChallenge, colWidth - 8);
  const supportLines = doc.splitTextToSize(summary.whatHelpedBest, colWidth - 8);
  const boxHeight = Math.max(24, 14 + Math.max(challengeLines.length, supportLines.length) * 5);

  // Top Challenge box
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(margin, y, colWidth, boxHeight, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("TOP CHALLENGE", margin + 4, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(challengeLines, margin + 4, y + 12);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(180, 83, 9); // #B45309
  doc.text(
    `${summary.topChallengeCount} ${summary.topChallengeCount === 1 ? "time" : "times"}`,
    margin + 4,
    y + boxHeight - 4
  );

  // What Helped Best box
  const rightX = margin + colWidth + colGap;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(rightX, y, colWidth, boxHeight, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("WHAT HELPED BEST", rightX + 4, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(supportLines, rightX + 4, y + 12);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(5, 150, 105); // #059669
  doc.text(
    `${summary.whatHelpedCount} ${summary.whatHelpedCount === 1 ? "time" : "times"}`,
    rightX + 4,
    y + boxHeight - 4
  );

  y += boxHeight + 9;

  // Recent Wins section
  if (summary.highlights.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 118, 110);
    doc.text("Recent Wins", margin, y);
    y += 5.5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    for (const win of summary.highlights) {
      const wrapped = doc.splitTextToSize(`• ${win}`, contentWidth - 4);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 5 + 1.5;
    }
    y += 4;
  }

  // Session History section
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 118, 110);
  doc.text("Session Notes Included", margin, y);
  y += 5;

  if (matchingNotes.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text("No saved session notes in this timeframe.", margin, y + 3);
  } else {
    for (const note of matchingNotes) {
      const dateLabel = new Date(note.createdAt).toLocaleDateString([], {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });

      const beforeLines = doc.splitTextToSize(
        `Before: ${note.context}`,
        contentWidth - 8
      );
      const supportNoteLines = doc.splitTextToSize(
        `Support: ${note.support}`,
        contentWidth - 8
      );
      const winLines = doc.splitTextToSize(
        `Win: ${note.win}`,
        contentWidth - 8
      );

      const cardHeight =
        10 +
        (beforeLines.length + supportNoteLines.length + winLines.length) * 4.8 +
        5;

      if (y + cardHeight > pageHeight - 18) {
        doc.addPage();
        y = 18;
      }

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(229, 231, 235);
      doc.roundedRect(margin, y, contentWidth, cardHeight, 2.5, 2.5, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 118, 110);
      doc.text(dateLabel, margin + 4, y + 6);

      let lineY = y + 11.5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      doc.text(beforeLines, margin + 4, lineY);
      lineY += beforeLines.length * 4.8 + 1;

      doc.text(supportNoteLines, margin + 4, lineY);
      lineY += supportNoteLines.length * 4.8 + 1;

      doc.text(winLines, margin + 4, lineY);

      y += cardHeight + 4;
    }
  }

  // Footer
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "VaniNote · Everyday plain-English pediatric therapy progress report",
    margin,
    pageHeight - 10
  );

  const dateSlug = new Date().toISOString().slice(0, 10);
  const filename = `${summary.childName.toLowerCase()}-progress-report-${dateSlug}.pdf`;
  doc.save(filename);
  return filename;
}
