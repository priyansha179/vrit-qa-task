
const puppeteer = require("puppeteer");

const data = {
    firstName: "Test",
    lastName: "User",
    email: `mokac41875@blogwoman.com`,
    phoneNumber: "9863679399",
    password: "Test@12345",
    confirmPassword: "Test@12345",
};

(async () => {
    const browser = await puppeteer.launch({
        headless: false,
        defaultViewport: null,
    });

    const page = await browser.newPage();

    try {
        console.log("Opening website...");

        await page.goto("https://authorized-partner.vercel.app/", {
            waitUntil: "networkidle2",
        });

        // Open registration
        console.log("Clicking Join Us Now...");

        await page.waitForSelector('a[href="/register"] button', {
            visible: true,
        });

        await page.click('a[href="/register"] button');

        // Accept terms and conditions
        console.log("Accepting terms and conditions...");

        await page.waitForSelector("#remember", {
            visible: true,
        });

        await page.click("#remember");

        await page.waitForFunction(() => {
            const button = [...document.querySelectorAll("button")]
                .find(btn => btn.textContent.trim() === "Continue");

            return button && !button.disabled;
        });

        const [continueButton] = await page.$$(
            "xpath/.//button[normalize-space()='Continue']"
        );

        if (!continueButton) {
            throw new Error("Continue button not found.");
        }

        await continueButton.click();

        // Wait for account registration form
        console.log("Opening account registration form...");

        await page.waitForSelector('input[name="firstName"]', {
            visible: true,
        });

        // Fill account details
        for (const [name, value] of Object.entries(data)) {
            const selector = `input[name="${name}"]`;

            await page.waitForSelector(selector, {
                visible: true,
            });

            await page.click(selector);

            await page.type(selector, value, {
                delay: 50,
            });

            console.log(`Filled: ${name}`);
        }

        // Verify that all fields contain values
        const formValues = await page.evaluate(() => {
            const fields = [
                "firstName",
                "lastName",
                "email",
                "phoneNumber",
                "password",
                "confirmPassword",
            ];

            return fields.map(name => {
                const input = document.querySelector(
                    `input[name="${name}"]`
                );

                return {
                    field: name,
                    filled: Boolean(input?.value),
                };
            });
        });

        console.table(formValues);

        if (formValues.some(field => !field.filled)) {
            throw new Error("One or more registration fields are empty.");
        }

        // Submit account details
        console.log("Submitting account details...");

        const nextButton = 'form button[type="submit"]';

        await page.waitForSelector(nextButton, {
            visible: true,
        });

        await page.waitForFunction(() => {
            const button = document.querySelector(
                'form button[type="submit"]'
            );

            return button && !button.disabled;
        });

        await page.click(nextButton);

        // Wait for either a real step transition or a validation error
        console.log("Checking registration result...");

        await page.waitForFunction(() => {
            const firstNameInput = document.querySelector(
                'input[name="firstName"]'
            );

            const formStillVisible =
                firstNameInput &&
                firstNameInput.getClientRects().length > 0;

            const bodyText = document.body.innerText.toLowerCase();

            const hasError =
                bodyText.includes("already exists") ||
                bodyText.includes("already registered") ||
                bodyText.includes("invalid") ||
                bodyText.includes("something went wrong") ||
                bodyText.includes("please enter") ||
                bodyText.includes("required");

            return !formStillVisible || hasError;
        }, {
            timeout: 20000,
        });

        // Inspect the actual result
        const result = await page.evaluate(() => {
            const firstNameInput = document.querySelector(
                'input[name="firstName"]'
            );

            const formStillVisible =
                firstNameInput &&
                firstNameInput.getClientRects().length > 0;

            const bodyText = document.body.innerText;

            const errors = [
                ...document.querySelectorAll(
                    '[role="alert"], [class*="toast"], [class*="Toast"]'
                ),
            ]
                .map(element => element.innerText.trim())
                .filter(Boolean);

            return {
                formStillVisible,
                errors,
                pageText: bodyText.slice(-1500),
            };
        });

        console.log("--------------------------------");

        if (!result.formStillVisible) {
            console.log("SUCCESS: Step 1 form is no longer visible.");
            console.log("Possible transition to the next step.");
            console.log("Current URL:", page.url());

            await page.screenshot({
                path: "agency-details.png",
                fullPage: true,
            });

            console.log("Screenshot saved: agency-details.png");
        } else {
            console.log("REGISTRATION NOT COMPLETED.");
            console.log("The account form is still visible.");

            if (result.errors.length > 0) {
                console.log("Validation messages:", result.errors);
            }

            console.log("Page text:", result.pageText);

            await page.screenshot({
                path: "registration-error.png",
                fullPage: true,
            });

            console.log("Screenshot saved: registration-error.png");
        }

        console.log("--------------------------------");

    } catch (error) {
        console.error("AUTOMATION FAILED:", error.message);

        await page.screenshot({
            path: "registration-error.png",
            fullPage: true,
        });

        console.log("Screenshot saved: registration-error.png");
    }

    console.log("Browser remains open for inspection.");
})();
