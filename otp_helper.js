
const BASE_URL = "https://api.mail.tm";

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function getOtp(token, {
  timeout = 120000,
  interval = 5000,
  after = Date.now()
} = {}) {
  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {
    const res = await fetch(`${BASE_URL}/messages`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw new Error(
        `Mailbox error: ${res.status} ${await res.text()}`
      );
    }

    const data = await res.json();
    const messages = data["hydra:member"] || [];

    for (const message of messages) {
      if (new Date(message.createdAt).getTime() < after) {
        continue;
      }

      const detailRes = await fetch(
        `${BASE_URL}/messages/${message.id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!detailRes.ok) continue;

      const detail = await detailRes.json();

      const content = [
        detail.intro || "",
        detail.text || "",
        ...(detail.html || []).map(item =>
          typeof item === "string" ? item : ""
        ),
      ].join(" ");

      const match = content.match(/\b(\d{6})\b/);

      if (match) {
        return match[1];
      }
    }

    console.log("Waiting for OTP email...");
    await sleep(interval);
  }

  throw new Error("OTP timeout: No verification code received.");
}

module.exports = { getOtp };
