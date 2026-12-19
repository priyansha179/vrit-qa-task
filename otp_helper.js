// otp.js
require("dotenv").config();

async function getOtp() {
  const token = process.env.MAILTM_TOKEN;

  if (!token) {
    throw new Error("MAILTM_TOKEN is missing in .env");
  }

  const res = await fetch("https://api.mail.tm/messages", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  const messages = data["hydra:member"] || [];

  if (messages.length === 0) {
    throw new Error("No messages yet");
  }

  messages.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const latest = messages[0];

  const match = latest.intro.match(/\b(\d{6})\b/);
  if (!match) {
    throw new Error("No 6-digit OTP found in intro");
  }

  return match[1];
}

// Run only when executed directly: `node otp.js`
if (require.main === module) {
  getOtp()
    .then((otp) => console.log("OTP:", otp))
    .catch((err) => console.error(err.message));
}

module.exports = { getOtp };