const MAIL_API = "../../models/php-model/email.php";

async function call(body) {
    try {
        const res  = await fetch(MAIL_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        return await res.json();
    } catch (err) {
        console.error(`[mail:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

export const mailService = {
    sendAuthCode: (email, userName, code) => call({ action: "sendAuthCode", email, userName, code }),
    sendWelcome:  (email, userName)       => call({ action: "sendWelcome", email, userName }),
    sendNotice:   (email, userName, subject, message) => call({ action: "sendNotice", email, userName, subject, message })
};