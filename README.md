# Authorized Partner Signup Automation

This project automates the signup process on [Authorized Partner](https://authorized-partner.vercel.app/) using Puppeteer.

The script creates a temporary email address, fills in the registration forms, retrieves the OTP from the mailbox, and continues through the agency, experience, and verification sections.

I also added screenshots during the run so it is easier to see which steps completed and where something went wrong.

## What the script does

The automation follows the same flow as a user going through the signup process:

1. Opens the website and starts registration.
2. Accepts the terms and fills in the account details.
3. Creates a temporary mailbox using Mail.tm.
4. Retrieves the OTP from the mailbox and enters it.
5. Fills in the agency details and checks that Nepal is selected as the region.
6. Completes the professional experience section.
7. Fills in the verification details and selects the preferred country and institution types.
8. Generates a sample PDF and uploads it to the document upload fields.
9. Submits the final form and saves screenshots of the run.

## Requirements

- Node.js 18 or later
- npm
- Internet connection
- Puppeteer and its browser dependencies

## Installation

Clone the repository and install the dependencies:

```bash
git clone https://github.com/priyansha179/vrit-qa-task
cd vrit-qa-task
npm install
```

## Running the automation

```bash
node signup_automation_script.js
```

The browser runs in visible mode, so the signup process can be watched while the script executes.

The test data is generated automatically. A new temporary email address is created for each run.

The script uses its default test password.

## Project files

| File | Purpose |
|---|---|
| `signup_automation_script.js` | Main Puppeteer automation |
| `create_mailbox.js` | Creates a temporary Mail.tm mailbox |
| `otp_helper.js` | Checks the mailbox and retrieves the OTP |
| `screenshot_helper.js` | Saves screenshots and execution metadata |

## Screenshots and execution details

Each run creates a separate folder inside `screenshots/`.

For example:

```text
screenshots/
└── signup_<timestamp>/
    ├── 01-landing-page.png
    ├── 02-terms-accepted.png
    ├── 03-account-registration-filled.png
    ├── 04-otp-verification.png
    ├── 05-otp-entered.png
    ├── 06-agency-details-filled.png
    ├── 07-agency-details-submitted.png
    ├── 08-professional-experience-filled.png
    ├── 09-professional-experience-submitted.png
    ├── 10-verification-preferences-filled.png
    ├── 11-final-submission.png
    └── metadata.json
```

If the script fails, it attempts to save an additional `failure-state` screenshot.

The metadata file records the generated test details, execution status, timestamps, final URL, and any visible errors found on the page.

Screenshots are useful when checking whether the automation reached the expected page or whether a form interaction failed.

## A few implementation details

**OTP verification**

The script records when the registration form is submitted and passes that timestamp to the OTP helper. This helps avoid picking up an older email.

**Dropdowns**

The website uses custom dropdown components. The script checks their expanded state and verifies the selected value instead of assuming that a click worked.

**Region selection**

Nepal can already be selected when the agency form loads. The script checks the current selection before trying to select it again, avoiding an accidental deselection.

**Checkboxes**

The automation checks the current state of each checkbox before clicking it. This avoids switching off an option that is already selected.

**Document upload**

A sample PDF is generated during the run and uploaded through the available file inputs. It is test data, not an actual business registration document.

**Failure handling**

If an error occurs, the script records the error and tries to capture the current page. This makes it easier to investigate failures without having to reproduce the exact step immediately.

## Test data

The script generates random names, phone numbers, agency details, and registration numbers using Faker.

Some fields use fixed values to keep the test consistent:

- Region: Nepal
- Years of experience: 5 years
- Focus area: Undergraduate admissions to Canada
- Preferred country: Canada
- Certification details: ICEF Certified Education Agent

The generated information is intended for testing only.

## Notes

- Mail.tm and the target website may occasionally respond slowly or apply rate limits.
- Repeated signup attempts in a short period may result in HTTP 429 responses.
- If a selector stops working, the website's frontend markup may have changed.
- The final status is marked as submitted but unconfirmed unless the website provides a clear success indicator. A missing validation error alone is not proof that the application was accepted.
- Screenshots and metadata should be kept private because they may contain personal or registration information.


## Technologies used

- JavaScript / Node.js
- Puppeteer
- Faker
- Mail.tm
- pdf-lib