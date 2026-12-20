const fs = require("fs");
const os = require("os");
const path = require("path");
const { PDFDocument, StandardFonts } = require("pdf-lib");
const puppeteer = require("puppeteer");
const { faker } = require("@faker-js/faker");
const { createMailbox } = require("./create_mailbox");
const { getOtp } = require("./otp_helper");
const { generateReport } = require("./report_generator");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
    let browser;
    const startedAt = new Date();

    try {
        // --------------------------------------------------
        // 1. Create temporary email mailbox
        // --------------------------------------------------

        console.log("Creating temporary mailbox...");

        const mailbox = await createMailbox();

        const email = mailbox.address;
        const mailToken = mailbox.token;

        console.log("Temporary email:", email);

        // --------------------------------------------------
        // 2. Generate registration data
        // --------------------------------------------------

        const firstName = faker.person.firstName();
        const lastName = faker.person.lastName();

        const phoneNumber = `9863${faker.string.numeric(6)}`;
        const password = "Test@12345";

        const userData = {
            firstName,
            lastName,
            email,
            phoneNumber,
            password,
        };

        console.log("\nGenerated user details:");
        console.table(userData);

        // --------------------------------------------------
        // 3. Launch browser
        // --------------------------------------------------

        console.log("\nOpening website...");

        browser = await puppeteer.launch({
            headless: false,
            defaultViewport: null,
        });

        const page = await browser.newPage();

        page.setDefaultTimeout(30000);

        await page.goto("https://authorized-partner.vercel.app/", {
            waitUntil: "networkidle2",
        });

        // --------------------------------------------------
        // 4. Click Join Us Now / Register
        // --------------------------------------------------

        console.log("Clicking Join Us Now...");

        await page.waitForSelector('a[href="/register"] button', {
            visible: true,
        });

        await page.click('a[href="/register"] button');

        // --------------------------------------------------
        // 5. Accept terms and conditions
        // --------------------------------------------------

        console.log("Accepting terms and conditions...");

        await page.waitForSelector("#remember", {
            visible: true,
        });

        // Works for native checkboxes and Radix/shadcn button checkboxes
        const rememberChecked = await page.$eval("#remember", (element) =>
            typeof element.checked === "boolean"
                ? element.checked
                : element.getAttribute("aria-checked") === "true"
        );

        if (!rememberChecked) {
            await page.click("#remember");
        }

        // --------------------------------------------------
        // 6. Click Continue
        // --------------------------------------------------

        console.log("Clicking Continue...");

        await page.waitForFunction(() => {
            const button = [...document.querySelectorAll("button")].find(
                (element) => element.innerText.trim() === "Continue"
            );

            return button && !button.disabled;
        });

        const [continueButton] = await page.$$(
            'xpath/.//button[normalize-space()="Continue"]'
        );

        if (!continueButton) {
            throw new Error("Continue button was not found.");
        }

        await continueButton.click();

        // --------------------------------------------------
        // 7. Fill registration form
        // --------------------------------------------------

        console.log("Opening account registration form...");

        await page.waitForSelector('input[name="firstName"]', {
            visible: true,
        });

        const registrationFields = [
            ["firstName", userData.firstName],
            ["lastName", userData.lastName],
            ["email", userData.email],
            ["phoneNumber", userData.phoneNumber],
            ["password", userData.password],
            ["confirmPassword", userData.password],
        ];

        for (const [field, value] of registrationFields) {
            const selector = `input[name="${field}"]`;

            await page.waitForSelector(selector, {
                visible: true,
            });

            await page.click(selector);

            await page.type(selector, value, {
                delay: 50,
            });

            console.log(`Filled: ${field}`);
        }

        // --------------------------------------------------
        // 8. Verify registration fields
        // --------------------------------------------------

        console.log("\nVerifying registration form...");

        const registrationValues = await page.evaluate(() => {
            const fields = ["firstName", "lastName", "email", "phoneNumber"];

            const result = {};

            for (const field of fields) {
                const input = document.querySelector(
                    `input[name="${field}"]`
                );

                result[field] = input?.value || "";
            }

            result.passwordFilled = Boolean(
                document.querySelector('input[name="password"]')?.value
            );

            result.confirmPasswordMatches =
                document.querySelector('input[name="confirmPassword"]')
                    ?.value ===
                document.querySelector('input[name="password"]')?.value;

            return result;
        });

        console.table(registrationValues);

        // --------------------------------------------------
        // 9. Submit registration form
        // --------------------------------------------------

        console.log("\nSubmitting registration form...");

        const submittedAt = Date.now();

        await page.click('form button[type="submit"]');

        // --------------------------------------------------
        // 10. Wait for OTP verification screen
        // --------------------------------------------------

        console.log("Waiting for OTP verification screen...");

        const otpSelector = 'input[data-input-otp="true"]';

        await page.waitForSelector(otpSelector, {
            visible: true,
            timeout: 30000,
        });

        console.log("OTP verification screen opened.");

        // --------------------------------------------------
        // 11. Retrieve OTP from temporary mailbox
        // --------------------------------------------------

        console.log("Waiting for OTP email...");

        const otp = await getOtp(mailToken, {
            timeout: 120000,
            interval: 5000,
            after: submittedAt,
        });

        console.log("OTP received:", otp);

        // --------------------------------------------------
        // 12. Enter OTP
        // --------------------------------------------------

        console.log("Entering OTP...");

        await page.click(otpSelector);
        await page.keyboard.type(otp, { delay: 100 });

        await page.waitForFunction(
            (selector) => {
                const input = document.querySelector(selector);
                return input && input.value.length === 6;
            },
            {},
            otpSelector
        );

        // --------------------------------------------------
        // 13. Submit OTP (the form may auto-submit at 6 digits)
        // --------------------------------------------------

        console.log("Submitting OTP...");

        const otpSubmit = await page.$('button[type="submit"]');

        if (otpSubmit && (await otpSubmit.evaluate((b) => !b.disabled))) {
            await otpSubmit.click();
        }

        // --------------------------------------------------
        // 14. Wait for Agency Details page
        // --------------------------------------------------

        console.log("Waiting for Agency Details page...");

        await page.waitForSelector('input[name="agency_name"]', {
            visible: true,
            timeout: 30000,
        });

        console.log("Agency Details page opened successfully.");

        // --------------------------------------------------
        // 15. Generate agency details
        // --------------------------------------------------

        const agencyData = {
            agency_name: faker.company.name(),
            role_in_agency: faker.person.jobTitle(),
            agency_email: email,
            agency_website: `www.${faker.internet.domainName()}`,
            agency_address: faker.location.streetAddress(),
        };

        console.log("\nGenerated agency details:");
        console.table(agencyData);

        // --------------------------------------------------
        // 16. Fill Agency Details form
        // --------------------------------------------------

        console.log("\nFilling Agency Details form...");

        for (const [field, value] of Object.entries(agencyData)) {
            const selector = `input[name="${field}"]`;

            await page.waitForSelector(selector, {
                visible: true,
            });

            await page.click(selector);

            await page.type(selector, value, {
                delay: 50,
            });

            console.log(`Filled: ${field}`);
        }

        // --------------------------------------------------
        // 17. Select Region of Operation
        // --------------------------------------------------

        console.log("\nSelecting region of operation...");

        const regionButtonSelector = 'button[role="combobox"]';

        await page.waitForSelector(regionButtonSelector, {
            visible: true,
        });

        await page.click(regionButtonSelector);

        // Wait for the Radix dialog to open
        await page.waitForFunction(
            () => {
                const dialog = document.querySelector(
                    'div[role="dialog"][id^="radix-"]'
                );

                return dialog && dialog.getAttribute("data-state") === "open";
            },
            { timeout: 15000 }
        );

        const dialogSelector = 'div[role="dialog"][id^="radix-"]';

        // Wait until region options are available
        await page.waitForFunction(
            () => {
                const dialog = document.querySelector(
                    'div[role="dialog"][id^="radix-"]'
                );

                if (!dialog) return false;

                return [...dialog.querySelectorAll("div")].some(
                    (element) =>
                        element.classList.contains("cursor-pointer") &&
                        element.querySelector(":scope > span")
                );
            },
            { timeout: 15000 }
        );

        // Read available regions
        const availableRegions = await page.$$eval(
            `${dialogSelector} div.cursor-pointer`,
            (elements) =>
                elements
                    .map((element) =>
                        element
                            .querySelector(":scope > span")
                            ?.textContent.trim()
                    )
                    .filter(Boolean)
        );

        console.log("Available regions:", availableRegions);

        const desiredRegion = "Nepal";

        if (!availableRegions.includes(desiredRegion)) {
            throw new Error(`Region "${desiredRegion}" was not found.`);
        }

        // Find the exact region option
        const regionOptionXPath =
            `xpath/.//div[@role="dialog"]` +
            `//div[contains(@class,"cursor-pointer")]` +
            `[.//span[normalize-space(.)="${desiredRegion}"]]`;

        const [regionOption] = await page.$$(regionOptionXPath);

        if (!regionOption) {
            throw new Error(`Could not locate the "${desiredRegion}" option.`);
        }

        await regionOption.evaluate((element) => {
            element.scrollIntoView({
                behavior: "instant",
                block: "center",
            });
        });

        // Region is a multi-select and Nepal is preselected, so clicking it
        // would deselect it. Only click if it isn't already selected.
        const alreadySelected = await page.$eval(
            regionButtonSelector,
            (button, region) => button.innerText.includes(region),
            desiredRegion
        );

        if (alreadySelected) {
            console.log(`"${desiredRegion}" is already selected.`);
        } else {
            await regionOption.click();
        }

        // A multi-select stays open after a click, so close it explicitly
        await page.keyboard.press("Escape");

        // Verify dropdown closed
        await page.waitForFunction(
            () => {
                const button = document.querySelector(
                    'button[role="combobox"]'
                );

                return button?.getAttribute("aria-expanded") === "false";
            },
            { timeout: 15000 }
        );

        const selectedRegion = await page.$eval(regionButtonSelector, (button) =>
            button.innerText.trim()
        );

        console.log("Selected region:", selectedRegion);

        if (!selectedRegion.includes(desiredRegion)) {
            throw new Error(
                `Region selection verification failed. Current value: ${selectedRegion}`
            );
        }

        console.log("Region selected successfully.");

        // --------------------------------------------------
        // 18. Verify Agency Details fields
        // --------------------------------------------------

        console.log("\nVerifying Agency Details form...");

        const agencyValues = await page.evaluate(() => {
            const fields = [
                "agency_name",
                "role_in_agency",
                "agency_email",
                "agency_website",
                "agency_address",
            ];

            const result = {};

            for (const field of fields) {
                const input = document.querySelector(
                    `input[name="${field}"]`
                );

                result[field] = input?.value || "";
            }

            const regionButton = document.querySelector(
                'button[role="combobox"]'
            );

            result.region = regionButton?.innerText.trim() || "";

            return result;
        });

        console.table(agencyValues);

        // --------------------------------------------------
        // 19. Check form validation
        // --------------------------------------------------

        console.log("\nChecking form validation...");

        const formValidation = await page.evaluate(() => {
            const form = document.querySelector("form");

            if (!form) {
                return {
                    exists: false,
                    valid: false,
                    invalidFields: [],
                };
            }

            const invalidFields = [
                ...form.querySelectorAll("input, select, textarea"),
            ]
                .filter((element) => !element.checkValidity())
                .map((element) => ({
                    name: element.name,
                    value: element.value,
                    message: element.validationMessage,
                    type: element.type,
                }));

            return {
                exists: true,
                valid: form.checkValidity(),
                invalidFields,
            };
        });

        console.log("Form validation:", formValidation);

        if (!formValidation.exists) {
            throw new Error("Agency Details form was not found.");
        }

        if (!formValidation.valid) {
            console.log(
                "The form has invalid fields:",
                formValidation.invalidFields
            );

            throw new Error(
                "Agency Details form validation failed. Next was not clicked."
            );
        }

        // --------------------------------------------------
        // 20. Find and click Next
        // --------------------------------------------------

        console.log("\nChecking Next button...");

        const nextButtonXPath =
            'xpath/.//button[@type="submit" and normalize-space(.)="Next"]';

        // Wait until Next exists and is enabled
        await page.waitForFunction(
            () => {
                const button = [
                    ...document.querySelectorAll('button[type="submit"]'),
                ].find((element) => element.innerText.trim() === "Next");

                return (
                    button &&
                    !button.disabled &&
                    button.getAttribute("aria-disabled") !== "true"
                );
            },
            { timeout: 15000 }
        );

        // Get a fresh button handle
        const [nextButton] = await page.$$(nextButtonXPath);

        if (!nextButton) {
            throw new Error("Next button was not found.");
        }

        await nextButton.evaluate((button) => {
            button.scrollIntoView({
                behavior: "instant",
                block: "center",
            });
        });

        console.log("Next button is enabled.");

        await nextButton.click();

        console.log("Clicked Next.");

        // --------------------------------------------------
        // 21. Wait for Professional Experience page
        // --------------------------------------------------

        console.log("\nWaiting for Professional Experience page...");

        await page.waitForSelector(
            'input[name="number_of_students_recruited_annually"]',
            {
                visible: true,
                timeout: 30000,
            }
        );

        console.log("Professional Experience page opened.");

        // --------------------------------------------------
        // 22. Fill Professional Experience form
        // --------------------------------------------------

        // Years of Experience (Radix select)
        const yearsLabel = "5 years";

        await page.click('button[role="combobox"]');

        await page.waitForSelector('[role="option"]', {
            visible: true,
        });

        const [yearsOption] = await page.$$(
            `xpath/.//*[@role="option"][normalize-space(.)="${yearsLabel}"]`
        );

        if (!yearsOption) {
            throw new Error(`Could not locate the "${yearsLabel}" option.`);
        }

        await yearsOption.click();

        await page.waitForFunction(
            () =>
                document
                    .querySelector('button[role="combobox"]')
                    ?.getAttribute("aria-expanded") === "false",
            { timeout: 15000 }
        );

        const selectedYears = await page.$eval(
            'button[role="combobox"]',
            (button) => button.innerText.trim()
        );

        console.log("Selected experience:", selectedYears);

        if (!selectedYears.includes(yearsLabel)) {
            throw new Error(
                `Years of experience selection failed. Current value: ${selectedYears}`
            );
        }

        // Text and number inputs
        const experienceData = {
            number_of_students_recruited_annually: String(
                faker.number.int({ min: 10, max: 500 })
            ),
            focus_area: "Undergraduate admissions to Canada",
            success_metrics: String(faker.number.int({ min: 60, max: 99 })),
        };

        console.log("\nGenerated experience details:");
        console.table(experienceData);

        for (const [field, value] of Object.entries(experienceData)) {
            const selector = `input[name="${field}"]`;

            await page.waitForSelector(selector, {
                visible: true,
            });

            await page.click(selector);

            await page.type(selector, value, {
                delay: 50,
            });

            console.log(`Filled: ${field}`);
        }

        // Services Provided (Radix checkboxes): tick the first two
        const serviceCheckboxes = await page.$$('button[role="checkbox"]');

        if (serviceCheckboxes.length === 0) {
            throw new Error("No service checkboxes were found.");
        }

        for (const checkbox of serviceCheckboxes.slice(0, 2)) {
            await checkbox.click();
        }

        const serviceStates = await page.$$eval(
            'button[role="checkbox"]',
            (elements) =>
                elements.map((element) => ({
                    service: element.parentElement
                        ?.querySelector("label")
                        ?.innerText.trim(),
                    checked: element.getAttribute("aria-checked"),
                }))
        );

        console.table(serviceStates);

        if (!serviceStates.some((service) => service.checked === "true")) {
            throw new Error("No service checkbox was checked.");
        }

        // --------------------------------------------------
        // 23. Click Next on Professional Experience
        // --------------------------------------------------

        console.log("\nChecking Next button...");

        await page.waitForFunction(
            () => {
                const button = [
                    ...document.querySelectorAll('button[type="submit"]'),
                ].find((element) => element.innerText.trim() === "Next");

                return (
                    button &&
                    !button.disabled &&
                    button.getAttribute("aria-disabled") !== "true"
                );
            },
            { timeout: 15000 }
        );

        const [experienceNext] = await page.$$(nextButtonXPath);

        if (!experienceNext) {
            throw new Error("Next button was not found.");
        }

        await experienceNext.evaluate((button) => {
            button.scrollIntoView({
                behavior: "instant",
                block: "center",
            });
        });

        await experienceNext.click();

        console.log("Clicked Next.");

        // --------------------------------------------------
        // 24. Wait for Verification and Preferences page
        // --------------------------------------------------

        console.log("\nWaiting for Verification and Preferences page...");

        await page.waitForSelector(
            'input[name="business_registration_number"]',
            {
                visible: true,
                timeout: 30000,
            }
        );

        console.log("Verification and Preferences page opened.");

        // --------------------------------------------------
        // 25. Fill Verification and Preferences form
        // --------------------------------------------------

        // Business registration number
        const registrationNumber = faker.string.numeric(8);

        await page.click('input[name="business_registration_number"]');
        await page.type(
            'input[name="business_registration_number"]',
            registrationNumber,
            { delay: 50 }
        );

        console.log("Filled: business_registration_number");

        // Certification details (optional)
        await page.click('input[name="certification_details"]');
        await page.type(
            'input[name="certification_details"]',
            "ICEF Certified Education Agent",
            { delay: 50 }
        );

        console.log("Filled: certification_details");

        // Preferred Countries (multi-select popover, same as Region)
        const countryButtonSelector = 'button[role="combobox"]';
        const desiredCountry = "Canada";

        await page.click(countryButtonSelector);

        await page.waitForFunction(
            () => {
                const dialog = document.querySelector(
                    'div[role="dialog"][id^="radix-"]'
                );

                if (!dialog || dialog.getAttribute("data-state") !== "open") {
                    return false;
                }

                return [...dialog.querySelectorAll("div")].some(
                    (element) =>
                        element.classList.contains("cursor-pointer") &&
                        element.querySelector(":scope > span")
                );
            },
            { timeout: 15000 }
        );

        const [countryOption] = await page.$$(
            `xpath/.//div[@role="dialog"]` +
                `//div[contains(@class,"cursor-pointer")]` +
                `[.//span[normalize-space(.)="${desiredCountry}"]]`
        );

        if (!countryOption) {
            throw new Error(`Could not locate the "${desiredCountry}" option.`);
        }

        await countryOption.evaluate((element) => {
            element.scrollIntoView({
                behavior: "instant",
                block: "center",
            });
        });

        await countryOption.click();

        // Multi-select stays open, so close it explicitly
        await page.keyboard.press("Escape");

        await page.waitForFunction(
            () =>
                document
                    .querySelector('button[role="combobox"]')
                    ?.getAttribute("aria-expanded") === "false",
            { timeout: 15000 }
        );

        const selectedCountries = await page.$eval(
            countryButtonSelector,
            (button) => button.innerText.trim()
        );

        console.log("Selected countries:", selectedCountries);

        if (!selectedCountries.includes(desiredCountry)) {
            throw new Error(
                `Preferred country selection failed. Current value: ${selectedCountries}`
            );
        }

        // Preferred Institution Types (Radix checkboxes): tick the first two
        const institutionCheckboxes = await page.$$(
            'button[role="checkbox"]'
        );

        if (institutionCheckboxes.length === 0) {
            throw new Error("No institution type checkboxes were found.");
        }

        for (const checkbox of institutionCheckboxes.slice(0, 2)) {
            await checkbox.click();
        }

        const institutionStates = await page.$$eval(
            'button[role="checkbox"]',
            (elements) =>
                elements.map((element) => ({
                    type: element.parentElement
                        ?.querySelector("label")
                        ?.innerText.trim(),
                    checked: element.getAttribute("aria-checked"),
                }))
        );

        console.table(institutionStates);

        if (!institutionStates.some((item) => item.checked === "true")) {
            throw new Error("No institution type checkbox was checked.");
        }

        // Business documents: create a small dummy file and upload it
        const pdfDoc = await PDFDocument.create();
        const pdfPage = pdfDoc.addPage([595, 842]);
        const pdfFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

        pdfPage.drawText("Test Business Document", {
            x: 50,
            y: 780,
            size: 20,
            font: pdfFont,
        });

        pdfPage.drawText(`Registration number: ${registrationNumber}`, {
            x: 50,
            y: 740,
            size: 12,
            font: pdfFont,
        });

        const documentPath = path.join(
            os.tmpdir(),
            `business-document-${Date.now()}.pdf`
        );

        fs.writeFileSync(documentPath, await pdfDoc.save());

        const fileInputs = await page.$$('input[type="file"]');

        if (fileInputs.length === 0) {
            throw new Error("No file upload inputs were found.");
        }

        for (const fileInput of fileInputs) {
            await fileInput.uploadFile(documentPath);
        }

        console.log(`Uploaded document to ${fileInputs.length} input(s).`);

        // Give the UI a moment to process the uploads
        await page
            .waitForNetworkIdle({ idleTime: 1000, timeout: 10000 })
            .catch(() => {});

        // --------------------------------------------------
        // 26. Click Submit
        // --------------------------------------------------

        console.log("\nChecking Submit button...");

        const submitButtonXPath =
            'xpath/.//button[@type="submit" and normalize-space(.)="Submit"]';

        await page.waitForFunction(
            () => {
                const button = [
                    ...document.querySelectorAll('button[type="submit"]'),
                ].find((element) => element.innerText.trim() === "Submit");

                return (
                    button &&
                    !button.disabled &&
                    button.getAttribute("aria-disabled") !== "true"
                );
            },
            { timeout: 15000 }
        );

        const [submitButton] = await page.$$(submitButtonXPath);

        if (!submitButton) {
            throw new Error("Submit button was not found.");
        }

        await submitButton.evaluate((button) => {
            button.scrollIntoView({
                behavior: "instant",
                block: "center",
            });
        });

        await submitButton.click();

        console.log("Clicked Submit.");

        // --------------------------------------------------
        // 27. Inspect result after clicking Submit
        // --------------------------------------------------

        await page
            .waitForNetworkIdle({ idleTime: 1000, timeout: 10000 })
            .catch(() => {});

        console.log("\nChecking page after Submit click...");

        const pageResult = await page.evaluate(() => {
            const form = document.querySelector("form");

            const errors = [
                ...document.querySelectorAll(
                    '[role="alert"], .text-red-500, .text-destructive'
                ),
            ]
                .map((element) => element.innerText.trim())
                .filter(Boolean);

            return {
                url: window.location.href,
                title: document.title,
                formText: form?.innerText || "",
                pageText: document.body.innerText.slice(-2000),
                errors,
            };
        });

        console.log("Current URL:", pageResult.url);
        console.log("Page title:", pageResult.title);
        console.log("Visible form content:", pageResult.formText);

        if (pageResult.errors.length > 0) {
            console.log("Validation errors:", pageResult.errors);
        } else {
            console.log("No visible validation errors detected.");
        }

        console.log("\nPage content after clicking Submit:");
        console.log(pageResult.pageText);

        // --------------------------------------------------
        // 28. Generate PDF report for this user
        // --------------------------------------------------

        console.log("\nGenerating signup report...");

        const hasErrors = pageResult.errors.length > 0;

        let screenshot = null;

        try {
            screenshot = await page.screenshot({ type: "png" });
        } catch (error) {
            console.log("Could not capture screenshot:", error.message);
        }

        const checkedLabels = (states, key) =>
            states
                .filter((item) => item.checked === "true")
                .map((item) => item[key])
                .join(", ") || "None";

        const reportPath = await generateReport(
            {
                status: hasErrors
                    ? "COMPLETED WITH VISIBLE ERRORS"
                    : "SUCCESS",
                startedAt: startedAt.toLocaleString(),
                finishedAt: new Date().toLocaleString(),
                finalUrl: pageResult.url,
                screenshot,
                sections: [
                    {
                        title: "1. Account",
                        rows: [
                            ["First name", userData.firstName],
                            ["Last name", userData.lastName],
                            ["Email (Mail.tm)", userData.email],
                            ["Phone number", userData.phoneNumber],
                            ["Password", userData.password],
                            ["OTP used", otp],
                        ],
                    },
                    {
                        title: "2. Agency Details",
                        rows: [
                            ["Agency name", agencyData.agency_name],
                            ["Role in agency", agencyData.role_in_agency],
                            ["Agency email", agencyData.agency_email],
                            ["Website", `https://${agencyData.agency_website}`],
                            ["Address", agencyData.agency_address],
                            ["Region of operation", selectedRegion],
                        ],
                    },
                    {
                        title: "3. Professional Experience",
                        rows: [
                            ["Years of experience", selectedYears],
                            [
                                "Students recruited annually",
                                experienceData.number_of_students_recruited_annually,
                            ],
                            ["Focus area", experienceData.focus_area],
                            [
                                "Success metric (%)",
                                experienceData.success_metrics,
                            ],
                            [
                                "Services provided",
                                checkedLabels(serviceStates, "service"),
                            ],
                        ],
                    },
                    {
                        title: "4. Verification and Preferences",
                        rows: [
                            [
                                "Business registration no.",
                                registrationNumber,
                            ],
                            [
                                "Certification details",
                                "ICEF Certified Education Agent",
                            ],
                            ["Preferred countries", selectedCountries],
                            [
                                "Institution types",
                                checkedLabels(institutionStates, "type"),
                            ],
                            [
                                "Uploaded document",
                                `${path.basename(documentPath)} (${fileInputs.length} upload input(s))`,
                            ],
                        ],
                    },
                    {
                        title: "Steps completed",
                        rows: [
                            ["Mailbox created", "Passed"],
                            ["Terms accepted", "Passed"],
                            ["Account form submitted", "Passed"],
                            ["OTP verified", "Passed"],
                            ["Agency Details submitted", "Passed"],
                            ["Professional Experience submitted", "Passed"],
                            [
                                "Verification and Preferences submitted",
                                hasErrors ? "Errors visible" : "Passed",
                            ],
                        ],
                    },
                    {
                        title: "Result page",
                        rows: [
                            ["Page title", pageResult.title || "(none)"],
                            [
                                "Visible errors",
                                hasErrors
                                    ? pageResult.errors.join(" | ")
                                    : "None",
                            ],
                        ],
                    },
                ],
            },
            path.join(__dirname, "reports")
        );

        console.log("Report saved:", reportPath);

        console.log("\nRegistration form submitted. Check the page content above for the result.");

        // Keep browser open for manual inspection
        console.log("\nBrowser will remain open for inspection.");
    } catch (error) {
        console.error("\nAutomation failed:");
        console.error(error);

        // Non-zero exit code so shells and CI see the failure
        process.exitCode = 1;

        console.log(
            "\nBrowser is being kept open for manual inspection, if available."
        );
    }
})();