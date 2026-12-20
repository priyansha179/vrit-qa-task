
const BASE_URL = "https://api.mail.tm";

async function createMailbox() {
    const domRes = await fetch(`${BASE_URL}/domains`);

    if (!domRes.ok) {
        throw new Error(`Domain error: ${domRes.status}`);
    }

    const domData = await domRes.json();
    const domain = domData["hydra:member"]?.[0]?.domain;

    if (!domain) {
        throw new Error("No available Mail.tm domain.");
    }

    const address = `testuser${Date.now()}@${domain}`;
    const password = `Test${Date.now()}@Secure`;

    const accRes = await fetch(`${BASE_URL}/accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, password }),
    });

    if (!accRes.ok) {
        throw new Error(
            `Account creation failed: ${accRes.status} ${await accRes.text()}`
        );
    }

    const account = await accRes.json();

    const tokRes = await fetch(`${BASE_URL}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, password }),
    });

    if (!tokRes.ok) {
        throw new Error(
            `Token error: ${tokRes.status} ${await tokRes.text()}`
        );
    }

    const { token } = await tokRes.json();

    return {
        address,
        password,
        accountId: account.id,
        token,
    };
}

module.exports = { createMailbox };
