async function createMailbox() {
    // 1. Get an available domain
    const domRes = await fetch("https://api.mail.tm/domains");
    if (!domRes.ok) {
        throw new Error(`Failed to fetch domains: ${domRes.status} ${await domRes.text()}`);
    }
    const domData = await domRes.json();
    const domain = domData["hydra:member"][0]?.domain;
    if (!domain) throw new Error("No available domain returned");

    // 2. Create account
    const address = `testuser${Date.now()}@${domain}`;
    const password = "YourStrongPass123!";

    const accRes = await fetch("https://api.mail.tm/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, password }),
    });
    if (!accRes.ok) {
        throw new Error(`Failed to create account: ${accRes.status} ${await accRes.text()}`);
    }
    const account = await accRes.json();

    // 3. Get token
    const tokRes = await fetch("https://api.mail.tm/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, password }),
    });
    if (!tokRes.ok) {
        throw new Error(`Failed to get token: ${tokRes.status} ${await tokRes.text()}`);
    }
    const { token } = await tokRes.json();

    return {
        domain,
        address,
        password,
        accountId: account.id,
        token,
    };
}

async function main() {
    try {
        const mailbox = await createMailbox();
        console.log("Domain:  ", mailbox.domain);
        console.log("Address: ", mailbox.address);
        console.log("Password:", mailbox.password);
        console.log("Token:   ", mailbox.token);
    } catch (err) {
        console.error(err.message);
    }
}

main();