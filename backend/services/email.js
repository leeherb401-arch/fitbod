const { Resend } = require('resend');

// Initialize Resend
const resend = process.env.RESEND_API_KEY
    ? new Resend(process.env.RESEND_API_KEY)
    : null;

class EmailService {
    /**
     * Send an email using Resend or mock log.
     * @param {string} to - Recipient email.
     * @param {string} subject - Email subject.
     * @param {string} html - Email body in HTML.
     * @returns {Promise<{success: boolean, id?: string, mock?: boolean}>}
     */
    static async sendEmail(to, subject, html) {
        if (resend) {
            try {
                const response = await resend.emails.send({
                    from: 'CoreUnity <noreply@ctonew.app>', // Note: This might need domain verification in Resend
                    to: [to],
                    subject: subject,
                    html: html,
                });
                console.log(`[RESEND] Email sent to ${to}: ${subject}`);
                return { success: true, id: response.id };
            } catch (error) {
                console.error('[RESEND ERROR]', error);
                return { success: false, error: error.message };
            }
        } else {
            console.log('--- MOCK EMAIL ---');
            console.log(`To: ${to}`);
            console.log(`Subject: ${subject}`);
            console.log('Body snippet: ' + html.substring(0, 100).replace(/\n/g, ' ') + '...');
            console.log('------------------');
            return { success: true, mock: true };
        }
    }
}

module.exports = EmailService;
