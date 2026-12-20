const fs = require("fs");
const path = require("path");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const clean = (value) => String(value ?? "").replace(/[^\x20-\x7E]/g, "?");

/**
 * Builds a PDF report for one signup run.
 *
 * report = {
 *   status: "SUCCESS" | string,
 *   startedAt: string,
 *   finishedAt: string,
 *   finalUrl: string,
 *   sections: [{ title: string, rows: [[label, value], ...] }],
 *   screenshot: Buffer | null,
 * }
 */
async function generateReport(report, outputDir) {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

    const W = 595;
    const H = 842;
    const M = 50;
    const LABEL_WIDTH = 220;

    let page = pdf.addPage([W, H]);
    let y = H - M;

    const ensure = (needed) => {
        if (y - needed < M) {
            page = pdf.addPage([W, H]);
            y = H - M;
        }
    };

    // Splits a word that is wider than the available width
    const breakWord = (word, f, size, maxWidth) => {
        const parts = [];
        let current = "";

        for (const char of word) {
            if (f.widthOfTextAtSize(current + char, size) > maxWidth) {
                parts.push(current);
                current = char;
            } else {
                current += char;
            }
        }

        if (current) parts.push(current);

        return parts;
    };

    const wrap = (text, f, size, maxWidth) => {
        const words = clean(text).split(/\s+/).filter(Boolean);
        const lines = [];
        let line = "";

        for (const word of words) {
            const pieces =
                f.widthOfTextAtSize(word, size) > maxWidth
                    ? breakWord(word, f, size, maxWidth)
                    : [word];

            for (const piece of pieces) {
                const test = line ? `${line} ${piece}` : piece;

                if (f.widthOfTextAtSize(test, size) <= maxWidth) {
                    line = test;
                } else {
                    if (line) lines.push(line);
                    line = piece;
                }
            }
        }

        if (line) lines.push(line);

        return lines.length ? lines : [""];
    };

    const heading = (text) => {
        ensure(40);
        y -= 12;

        page.drawText(clean(text), {
            x: M,
            y,
            size: 13,
            font: bold,
            color: rgb(0.1, 0.3, 0.6),
        });

        y -= 6;

        page.drawLine({
            start: { x: M, y },
            end: { x: W - M, y },
            thickness: 0.5,
            color: rgb(0.7, 0.7, 0.7),
        });

        y -= 14;
    };

    const row = (label, value) => {
        const labelLines = wrap(label, bold, 10, LABEL_WIDTH - 15);
        const valueLines = wrap(value, font, 10, W - 2 * M - LABEL_WIDTH);
        const lineCount = Math.max(labelLines.length, valueLines.length);

        ensure(lineCount * 14 + 2);

        labelLines.forEach((line, index) => {
            page.drawText(line, {
                x: M,
                y: y - index * 14,
                size: 10,
                font: bold,
            });
        });

        valueLines.forEach((line, index) => {
            page.drawText(line, {
                x: M + LABEL_WIDTH,
                y: y - index * 14,
                size: 10,
                font,
            });
        });

        y -= lineCount * 14 + 2;
    };

    // ---------------- Title block ----------------

    page.drawText("Signup Automation Report", {
        x: M,
        y,
        size: 22,
        font: bold,
    });

    y -= 22;

    page.drawText("https://authorized-partner.vercel.app/", {
        x: M,
        y,
        size: 10,
        font,
        color: rgb(0.4, 0.4, 0.4),
    });

    y -= 10;

    heading("Summary");

    const success = report.status === "SUCCESS";

    ensure(16);
    page.drawText("Status", { x: M, y, size: 10, font: bold });
    page.drawText(clean(report.status), {
        x: M + LABEL_WIDTH,
        y,
        size: 10,
        font: bold,
        color: success ? rgb(0.1, 0.55, 0.2) : rgb(0.75, 0.15, 0.15),
    });
    y -= 16;

    row("Started", report.startedAt);
    row("Finished", report.finishedAt);
    row("Final URL", report.finalUrl);

    // ---------------- Data sections ----------------

    for (const section of report.sections) {
        heading(section.title);

        for (const [label, value] of section.rows) {
            row(label, value);
        }
    }

    // ---------------- Screenshot ----------------

    if (report.screenshot) {
        try {
            const image = await pdf.embedPng(report.screenshot);

            page = pdf.addPage([W, H]);
            y = H - M;

            heading("Final page screenshot");

            const maxWidth = W - 2 * M;
            const maxHeight = y - M;
            const scale = Math.min(
                maxWidth / image.width,
                maxHeight / image.height
            );

            const width = image.width * scale;
            const height = image.height * scale;

            page.drawImage(image, {
                x: M,
                y: y - height,
                width,
                height,
            });
        } catch (error) {
            console.log("Could not embed screenshot:", error.message);
        }
    }

    // ---------------- Save ----------------

    fs.mkdirSync(outputDir, { recursive: true });

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const outputPath = path.join(outputDir, `signup_report_${stamp}.pdf`);

    fs.writeFileSync(outputPath, await pdf.save());

    return outputPath;
}

module.exports = { generateReport };