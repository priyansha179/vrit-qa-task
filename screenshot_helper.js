const fs = require("fs");
const path = require("path");

function createScreenshotSession() {
    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    const outputDir = path.join(
        __dirname,
        "screenshots",
        `signup_${timestamp}`
    );

    fs.mkdirSync(outputDir, { recursive: true });

    let counter = 0;

    async function capture(page, stepName) {
        counter++;

        const filename =
            `${String(counter).padStart(2, "0")}-${stepName}.png`;

        const filePath = path.join(outputDir, filename);

        await page.screenshot({
            path: filePath,
            fullPage: true,
            type: "png",
        });

        console.log(`Screenshot saved: ${filename}`);

        return filePath;
    }

    function saveMetadata(data) {
        const metadataPath = path.join(outputDir, "metadata.json");

        fs.writeFileSync(
            metadataPath,
            JSON.stringify(data, null, 2),
            "utf8"
        );
    }

    return {
        outputDir,
        capture,
        saveMetadata,
    };
}

module.exports = { createScreenshotSession };
