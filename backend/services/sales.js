const DbService = require('./db');

class SalesService {
    static runSql(sql) {
        return DbService.runSql(sql);
    }

    /**
     * Record a new sale from a Stripe Checkout Session.
     */
    static async recordSale(session) {
        const { id, client_reference_id, customer, amount_total, currency, metadata } = session;
        const userId = client_reference_id;
        const sku = metadata?.sku || 'unknown';

        const sql = `INSERT INTO sales (id, user_id, stripe_session_id, stripe_customer_id, amount_total, currency, status, sku)
                     VALUES ('sale_${Date.now()}', ${userId ? `'${userId}'` : 'NULL'}, '${id}', '${customer}', ${amount_total}, '${currency}', 'completed', '${sku}')`;
        this.runSql(sql);

        // If we have a user_id, update their profile to premium if it's a premium SKU
        if (userId && (sku.includes('premium') || sku.includes('founder'))) {
            const updateSql = `UPDATE profiles SET is_premium = TRUE WHERE id = '${userId}'`;
            this.runSql(updateSql);
        }

        return { success: true };
    }

    /**
     * Update or create a subscription record.
     */
    static async updateSubscription(subscription) {
        const { id, customer, items, status, current_period_start, current_period_end, cancel_at_period_end, metadata } = subscription;
        const userId = metadata?.userId;
        const planId = items?.data?.[0]?.plan?.id || 'unknown';

        // Check if subscription exists
        const checkSql = `SELECT id FROM subscriptions WHERE stripe_subscription_id = '${id}'`;
        const existing = this.runSql(checkSql);

        if (existing.length > 0) {
            const updateSql = `UPDATE subscriptions SET 
                               status = '${status}', 
                               current_period_start = '${new Date(current_period_start * 1000).toISOString()}', 
                               current_period_end = '${new Date(current_period_end * 1000).toISOString()}', 
                               cancel_at_period_end = ${cancel_at_period_end ? 'TRUE' : 'FALSE'},
                               updated_at = CURRENT_TIMESTAMP
                               WHERE stripe_subscription_id = '${id}'`;
            this.runSql(updateSql);
        } else {
            const insertSql = `INSERT INTO subscriptions (id, user_id, stripe_subscription_id, stripe_customer_id, plan_id, status, current_period_start, current_period_end, cancel_at_period_end)
                               VALUES ('sub_${Date.now()}', ${userId ? `'${userId}'` : 'NULL'}, '${id}', '${customer}', '${planId}', '${status}', 
                               '${new Date(current_period_start * 1000).toISOString()}', '${new Date(current_period_end * 1000).toISOString()}', 
                               ${cancel_at_period_end ? 'TRUE' : 'FALSE'})`;
            this.runSql(insertSql);
        }

        // Sync premium status in profiles
        if (userId) {
            const isPremium = ['active', 'trialing'].includes(status);
            const updateSql = `UPDATE profiles SET is_premium = ${isPremium ? 'TRUE' : 'FALSE'} WHERE id = '${userId}'`;
            this.runSql(updateSql);
        }

        return { success: true };
    }

    /**
     * Get total number of founders (users with the founder price SKU).
     */
    static async getTotalFounders() {
        // First check the sales table for founder SKU
        const sql = "SELECT COUNT(DISTINCT user_id) as count FROM sales WHERE sku LIKE '%founder%'";
        const result = this.runSql(sql);
        let count = result[0]?.count || 0;

        // Also check subscriptions for founder plans if we know the plan ID
        // For now, we'll stick to the sales table or SKU-based check in sales
        
        return count;
    }
}

module.exports = SalesService;
