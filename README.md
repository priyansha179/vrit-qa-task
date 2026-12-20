# Signup Automation: Authorized Partner

Automates the full agent signup flow on https://authorized-partner.vercel.app/ with Puppeteer. No manual input is needed at any step, including email OTP verification.

## What it automates

| Step | Page | Action |
|------|------|--------|
| 1 | Landing | Click **Join Us Now**, accept terms, click **Continue** |
| 2 | Set up your Account | Fill name, email (temporary mailbox), phone, password, confirm password, then submit |
| 3 | OTP verification | Read the OTP from the temporary mailbox, enter it, submit |
| 4 | Agency Details | Fill agency name, role, email, website, address; keep region **Nepal**; click Next |
| 5 | Professional Experience | Select years of experience, fill students recruited, focus area and success metric, tick services, click Next |
| 6 | Verification and Preferences | Fill registration number and certification, select preferred country, tick institution types, upload a generated PDF, click **Submit** |

## Prerequisites

- Node.js 18 or later (the mailbox helper uses the built-in `fetch`)
- npm
- Google Chrome or Chromium (Puppeteer downloads Chromium on install)
- Internet access (the site and the Mail.tm API)

## Setup

```bash
git clone https://github.com/priyansha179/vrit-qa-task
cd vrit-qa-task
npm install
```

Dependencies used:

| Package | Purpose |
|---------|---------|
| `puppeteer` | Browser automation |
| `@faker-js/faker` (v8+) | Random test data |
| `pdf-lib` | Generates the dummy PDF for the document upload |

Helper modules in the repo:

- `create_mailbox.js` creates a temporary mailbox through the [Mail.tm](https://mail.tm) API (`https://api.mail.tm`) and returns its address and auth token. No API key or account is needed.
- `otp_helper.js` polls that mailbox and returns the 6-digit OTP.
- `report_generator.js` builds the PDF report at the end of a run (see [Output report](#output-report)).

## How to run

```bash
node signup_automation_script.js
```

The browser opens in headed mode and the script runs all steps on its own. Progress is logged to the console. When it finishes, the browser stays open so the final page can be inspected.

An exit code of `1` means the run failed. The error is printed to the console.

## Output report

After the final Submit, the script saves a PDF report for the user it just registered to the `reports/` folder (created automatically):

```
reports/signup_report_<timestamp>.pdf
```

The report contains:

- Run status (`SUCCESS`, or `COMPLETED WITH VISIBLE ERRORS` if the page shows validation errors after Submit), start and finish time, and the final URL
- Account details, including the Mail.tm email, phone, password and the OTP used
- Agency details, professional experience, and verification and preference values
- Name of the uploaded document
- Steps completed
- A screenshot of the final page

A new report is created on every run, so each one matches one generated user. A sample report from a successful run is included in `reports/` as evidence.

## Test data

All data is generated on each run, so no accounts or credentials need to be prepared.

| Field | Value |
|-------|-------|
| Name | Random (faker) |
| Email | New temporary Mail.tm mailbox each run (`testuser<timestamp>@<mail.tm domain>`) |
| Phone | `9863` + 6 random digits |
| Password / Confirm password | `Test@12345` |
| Agency name, role, address | Random (faker) |
| Agency website | Random `www.<domain>` (faker) |
| Region of Operation | Nepal (preselected by the site) |
| Years of experience | 5 years |
| Students recruited annually | Random 10 to 500 |
| Focus area | Undergraduate admissions to Canada |
| Success metric | Random 60 to 99 |
| Preferred country | Canada |
| Business registration number | Random 8 digits |
| Uploaded document | One-page PDF generated at runtime in the OS temp folder |

## Notes on how it works

- OTP: the script records the time the registration form is submitted and only accepts an OTP email received after it, so old emails are ignored.
- Dropdowns and checkboxes are Radix UI components, not native elements. The script reads `aria-checked` and `aria-expanded` to verify state.
- Region and Preferred Countries are multi-selects that stay open after a click, so the script closes them with `Escape`. Nepal is preselected, so it is not clicked again (that would deselect it).
- Each step waits for an element on the next page before continuing, instead of using fixed delays.

## Troubleshooting

- **OTP timeout:** Mail.tm may be slow, rate-limited or down. Re-run the script.
- **Selector not found:** the site markup may have changed. The error shows which step failed.
- **Upload rejected:** the script uploads a PDF. Allowed types on the site are images, PDF, Word, Excel, PowerPoint, TXT and CSV, up to 5MB.

## Environment

- Language: JavaScript (Node.js)
- Framework: Puppeteer
- OS: Windows
- Versions: run `node -v` and `npm ls puppeteer @faker-js/faker pdf-lib` to confirm