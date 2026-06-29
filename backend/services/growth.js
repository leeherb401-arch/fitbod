const { execSync } = require('child_process');
const crypto = require('crypto');
const Mixpanel = require('mixpanel');
const EmailService = require('./email');

// Initialize Mixpanel
const mixpanel = process.env.MIXPANEL_TOKEN
    ? Mixpanel.init(process.env.MIXPANEL_TOKEN)
    : null;

class GrowthService {
    static runSql(sql) {
        const result = execSync(`team-db "${sql.replace(/"/g, '\\\"').replace(/\$/g, '\\\$')}"`).toString();
        return JSON.parse(result);
    }

    /**
     * Track a custom analytics event.
     */
    static async trackEvent(userId, eventName, metadata = {}) {
        if (!mixpanel) return;
        mixpanel.track(eventName, {
            distinct_id: userId || 'anonymous',
            ...metadata,
            timestamp: new Date(),
        });
    }

    /**
     * Generate a unique referral code for a user.
     */
    static async generateReferralCode(userId) {
        const checkSql = `SELECT referral_code FROM profiles WHERE id = '${userId}'`;
        const rows = this.runSql(checkSql);
        if (rows.length > 0 && rows[0].referral_code) {
            return rows[0].referral_code;
        }
        const code = crypto.randomBytes(4).toString('hex').toUpperCase();
        const updateSql = `UPDATE profiles SET referral_code = '${code}' WHERE id = '${userId}'`;
        this.runSql(updateSql);
        return code;
    }

    /**
     * Update a user's referral code to a custom string (e.g. for influencers).
     */
    static async updateReferralCode(userId, customCode) {
        if (!customCode || customCode.length < 3) {
            throw new Error('Custom referral code must be at least 3 characters long.');
        }
        const checkSql = `SELECT id FROM profiles WHERE referral_code = '${customCode.toUpperCase()}' AND id != '${userId}'`;
        const rows = this.runSql(checkSql);
        if (rows.length > 0) {
            throw new Error('This referral code is already taken.');
        }
        const updateSql = `UPDATE profiles SET referral_code = '${customCode.toUpperCase()}' WHERE id = '${userId}'`;
        this.runSql(updateSql);
        return customCode.toUpperCase();
    }

    /**
     * Validate a referral code and return the referrer's ID.
     */
    static async validateReferralCode(code) {
        if (!code) return null;
        const sql = `SELECT id FROM profiles WHERE referral_code = '${code.toUpperCase()}'`;
        const rows = this.runSql(sql);
        return rows.length > 0 ? rows[0].id : null;
    }

    /**
     * Apply referral reward (1 month free premium).
     */
    static async applyReferralReward(userId, isReferrer = false) {
        const premiumUntil = new Date();
        premiumUntil.setMonth(premiumUntil.getMonth() + 1);
        const isoDate = premiumUntil.toISOString();
        const sql = `UPDATE profiles SET is_premium = TRUE, premium_until = '${isoDate}' WHERE id = '${userId}'`;
        this.runSql(sql);
        const userSql = `SELECT email FROM profiles WHERE id = '${userId}'`;
        const userRows = this.runSql(userSql);
        if (userRows.length > 0) {
            const email = userRows[0].email;
            await EmailService.sendEmail(
                email,
                'Referral Reward Activated! 🎁',
                `<h1>Success!</h1><p>Your referral reward has been activated. Enjoy 1 month of Premium status on us!</p>`
            );
        }
        await this.trackEvent(userId, 'referral_reward_applied', { premium_until: isoDate, is_referrer: isReferrer });
    }

    /**
     * Check criteria for pending referrals and apply rewards if met.
     */
    static async checkAndApplyReferralRewards() {
        const sql = `
            SELECT p.id, p.referred_by
            FROM profiles p
            LEFT JOIN profiles r ON p.referred_by = r.id
            WHERE p.referred_by IS NOT NULL
            AND p.is_premium = FALSE
        `;
        const pendingUsers = this.runSql(sql);
        let rewardsApplied = 0;
        for (const user of pendingUsers) {
            const sourceCountSql = `SELECT COUNT(DISTINCT source) as count FROM health_metrics WHERE user_id = '${user.id}'`;
            const sourceCount = this.runSql(sourceCountSql)[0].count;
            const daysActiveSql = `SELECT COUNT(DISTINCT date(created_at)) as count FROM health_metrics WHERE user_id = '${user.id}'`;
            const daysActive = this.runSql(daysActiveSql)[0].count;
            if (sourceCount >= 2 && daysActive >= 3) {
                await this.applyReferralReward(user.id);
                await this.applyReferralReward(user.referred_by, true);
                rewardsApplied += 2;
            }
        }
        return rewardsApplied;
    }

    /**
     * Process daily growth sequences (Day 3, 7, 14).
     */
    static async processDailySequences() {
        const results = { day3: 0, day7: 0, day14: 0, rewards: 0 };
        results.rewards = await this.checkAndApplyReferralRewards();
        const day3Users = this.runSql(`
            SELECT id, email FROM profiles
            WHERE created_at <= datetime('now', '-3 days')
            AND created_at > datetime('now', '-4 days')`);
        for (const user of day3Users) {
            await EmailService.sendEmail(
                user.email,
                'Your Day 3 Health Insight 🧠',
                '<p>Check out your trends from the last 3 days in the app!</p>'
            );
            results.day3++;
        }
        const day7Users = this.runSql(`
            SELECT id, email FROM profiles
            WHERE created_at <= datetime('now', '-7 days')
            AND created_at > datetime('now', '-8 days')`);
        for (const user of day7Users) {
            const code = await this.generateReferralCode(user.id);
            await EmailService.sendEmail(
                user.email,
                'Love CoreUnity? Invite a Friend! 🎁',
                `<p>Share your code <b>${code}</b> and get 1 month of Premium for free!</p>`
            );
            results.day7++;
        }
        const day14Users = this.runSql(`
            SELECT id, email FROM profiles
            WHERE last_login_at <= datetime('now', '-14 days')
            OR (last_login_at IS NULL AND created_at <= datetime('now', '-14 days'))`);
        for (const user of day14Users) {
            await EmailService.sendEmail(
                user.email,
                'We Miss You! 😢',
                '<p>Come back and check your latest Body Resonance Score. We\'ve added new features!</p>'
            );
            results.day14++;
        }
        return results;
    }

    /**
     * Handle automated triggers (e.g. Email notifications)
     */
    static async handleEventTriggers(userId, eventName) {
        if (!userId) return;
        const userSql = `SELECT email, last_login_at, created_at FROM profiles WHERE id = '${userId}'`;
        const userRows = this.runSql(userSql);
        if (userRows.length === 0) return;
        const user = userRows[0];
        const email = user.email;
        switch (eventName) {
            case 'signup':
                await EmailService.sendEmail(
                    email,
                    'Welcome to CoreUnity! 🚀',
                    '<h1>Welcome!</h1><p>Thanks for joining CoreUnity. Start tracking your Body Resonance Score today!</p>'
                );
                break;
            case 'source_connected':
                const countSql = `SELECT count(*) as count FROM health_metrics WHERE user_id = '${userId}'`;
                const countRows = this.runSql(countSql);
                if (countRows[0].count === 1) {
                    await EmailService.sendEmail(
                        email,
                        'First Source Connected!',
                        '<p>Great job connecting your first health data source. Your Body Resonance Score is now more accurate!</p>'
                    );
                }
                break;
            case 'trial_started':
                await EmailService.sendEmail(
                    email,
                    'Premium Trial Started 💎',
                    '<p>Enjoy your 7 days of Premium! Explore predictive insights and personalized recommendations.</p>'
                );
                break;
            case 'converted':
                await EmailService.sendEmail(
                    email,
                    'Welcome to Premium! 🏆',
                    '<p>You are now a full Premium member. Let\'s reach your fitness goals together!</p>'
                );
                break;
        }
    }

    /**
     * Add email to waitlist.
     */
    static async addToWaitlist(email, source) {
        if (!email || !email.includes('@')) {
            return { success: false, error: 'Invalid email address' };
        }
        const id = crypto.randomUUID();
        const sql = `INSERT INTO waitlist (id, email, source, nurture_step, last_nurture_at) VALUES ('${id}', '${email}', '${source || 'direct'}', 1, datetime('now'))`;
        try {
            this.runSql(sql);
            await this.trackEvent(null, 'waitlist_join', { email, source });
            
            const welcomeHtml = `
                <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                    <h2 style="color: #4F46E5;">Welcome to CoreUnity — Your health, unified</h2>
                    <p>Hi there,</p>
                    <p>Welcome to CoreUnity.</p>
                    <p>If you track your health across multiple devices — Apple Watch, Garmin, Fitbit, Oura — you've probably felt the frustration: your data is scattered across 4+ apps, and none of them talk to each other.</p>
                    <p>Your sleep data is in one place. Your steps are in another. Your heart rate trends? Buried somewhere you'll never find again.</p>
                    <p>We built CoreUnity to fix this.</p>
                    <p><b>Introducing the Body Resonance Score (BRS)</b></p>
                    <p>The BRS is a single 0–100 number that aggregates sleep, activity, and heart rate data from all your wearables into one meaningful metric.</p>
                    <p>Think of it as your body's "credit score" — but for health, not finance.</p>
                    
                    <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                        <thead>
                            <tr style="background: #f4f4f4;">
                                <th style="border: 1px solid #ddd; padding: 8px;">Score</th>
                                <th style="border: 1px solid #ddd; padding: 8px;">Status</th>
                                <th style="border: 1px solid #ddd; padding: 8px;">What It Means</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;">80–100</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">🟢 Optimal</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">Body is well-balanced and recovered</td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;">60–79</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">🟡 Recovering</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">Room for improvement</td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;">0–59</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">🔴 Attention</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">Significant imbalance detected</td>
                            </tr>
                        </tbody>
                    </table>

                    <p><b>Here's what's coming:</b></p>
                    <ul>
                        <li>✅ A unified dashboard with all your devices in one view</li>
                        <li>✅ AI-powered correlations that surface hidden links between your metrics</li>
                        <li>✅ Zero-knowledge encryption — your data stays yours</li>
                        <li>✅ The Body Resonance Score, calculated daily</li>
                    </ul>
                    
                    <p><b>What's next:</b></p>
                    <p>We're in final pre-launch. As a waitlist member, you'll get early access and a special Founder's discount.</p>
                    
                    <p>Stay resonant,<br>The CoreUnity Team</p>
                </div>
            `;
            
            await EmailService.sendEmail(
                email,
                'Welcome to CoreUnity — Your health, unified',
                welcomeHtml
            );
            return { success: true, id };
        } catch (error) {
            if (error.message.includes('UNIQUE constraint failed')) {
                return { success: false, error: 'Email already on waitlist' };
            }
            throw error;
        }
    }

    /**
     * Process automated waitlist nurture sequence.
     */
    static async processWaitlistNurture() {
        const results = { sent: 0 };
        const pendingUsers = this.runSql(`
            SELECT id, email FROM waitlist
            WHERE nurture_step = 1
            AND last_nurture_at <= datetime('now', '-1 day')`);
        for (const user of pendingUsers) {
            const offerHtml = `
                <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                    <h2 style="color: #4F46E5;">Your exclusive Founder's offer inside 🔥</h2>
                    <p>Hi there,</p>
                    <p>Big news: CoreUnity is launching soon.</p>
                    <p>As a thank you for being one of our earliest supporters, we're offering you something that won't be available after launch day.</p>
                    <div style="background: #EEF2FF; padding: 20px; border-radius: 8px; border-left: 4px solid #4F46E5; margin: 20px 0;">
                        <h3 style="margin-top: 0; color: #4F46E5;">The Founder's Offer: .99/month — locked in for life</h3>
                        <p>That's 50% off our standard Premium price of .99/month.</p>
                    </div>
                    <p><b>As a Founder's member, you get:</b></p>
                    <ul>
                        <li>✅ <b>Unified dashboard</b> — Apple Health, Garmin, Fitbit, and Google Fit</li>
                        <li>✅ <b>Daily Body Resonance Score</b> — computed fresh every morning</li>
                        <li>✅ <b>AI Correlation Engine</b> — automatic cross-metric insights</li>
                        <li>✅ <b>Zero-knowledge encryption</b> — your data stays yours</li>
                    </ul>
                    <p><b>This offer is limited to the first 1,000 waitlist members.</b> After launch, your price never increases.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="https://coreunity.app/checkout/founders" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Claim Your Founder's Offer →</a>
                    </div>
                    <p>Stay healthy,<br>The CoreUnity Team</p>
                </div>`;
            await EmailService.sendEmail(user.email, "Your exclusive Founder's offer inside 🔥", offerHtml);
            this.runSql(`UPDATE waitlist SET nurture_step = 2, last_nurture_at = datetime('now') WHERE id = '${user.id}'`);
            results.sent++;
        }
        return results;
    }

    static async getGrowthStats() {
        const waitlistCountSql = `SELECT COUNT(*) as count FROM waitlist`;
        const usersCountSql = `SELECT COUNT(*) as count FROM profiles`;
        const referralsCountSql = `SELECT COUNT(*) as count FROM profiles WHERE referred_by IS NOT NULL`;
        const waitlistResult = this.runSql(waitlistCountSql);
        const usersResult = this.runSql(usersCountSql);
        const referralsResult = this.runSql(referralsCountSql);
        const total_waitlist_count = waitlistResult[0].count;
        const total_users_count = usersResult[0].count;
        const total_referrals = referralsResult[0].count;
        const viral_k_factor = total_users_count > 0
            ? parseFloat((total_referrals / total_users_count).toFixed(2))
            : 0;
        return { total_waitlist_count, total_users_count, viral_k_factor };
    }

    /**
     * Process weekly email digests.
     */
    static async processWeeklyDigests() {
        const results = { sent: 0, skipped: 0 };
        // Users who haven't received a digest in 7 days or ever AND haven't opted out
        const users = this.runSql(`
            SELECT id, email, email_preferences FROM profiles
            WHERE (last_digest_at IS NULL OR last_digest_at <= datetime('now', '-7 days'))
        `);
        
        for (const user of users) {
            try {
                // Check preferences
                const prefs = user.email_preferences ? JSON.parse(user.email_preferences) : { weekly_digest: true };
                if (prefs.weekly_digest === false) {
                    results.skipped++;
                    continue;
                }

                const stats = this.runSql(`
                    SELECT AVG(brs_score) as avg_brs, MAX(brs_score) as max_brs, MIN(brs_score) as min_brs
                    FROM user_daily_summaries
                    WHERE user_id = '${user.id}'
                    AND summary_date > datetime('now', '-7 days')`);
                
                if (stats.length === 0 || stats[0].avg_brs === null) {
                    results.skipped++;
                    continue;
                }
                
                const avgBrs = Math.round(stats[0].avg_brs);
                const insights = this.runSql(`
                    SELECT insight_text FROM predictions
                    WHERE user_id = '${user.id}'
                    ORDER BY created_at DESC LIMIT 3`);
                
                let insightList = insights.map(i => `<li style="margin-bottom: 10px;">${i.insight_text}</li>`).join('');
                if (!insightList) insightList = "<li>Keep tracking to unlock more correlations!</li>";
                
                // Design template with brand colors: Deep Navy (#0F172A) and Emerald (#10B981)
                const emailBody = `
                    <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 10px; overflow: hidden;">
                        <div style="background: #0F172A; color: white; padding: 30px; text-align: center;">
                            <h1 style="margin: 0; font-size: 24px;">Weekly Health Intelligence</h1>
                            <p style="color: #10B981; margin-top: 10px; font-weight: bold;">Your CoreUnity Digest</p>
                        </div>
                        <div style="padding: 30px;">
                            <p>Hello,</p>
                            <p>Here is your personalized body resonance summary for the past 7 days.</p>
                            
                            <div style="background: #F8FAFC; border-radius: 8px; padding: 25px; text-align: center; margin: 25px 0; border: 1px solid #E2E8F0;">
                                <span style="font-size: 14px; color: #64748B; text-transform: uppercase; letter-spacing: 1px;">Weekly Average BRS</span>
                                <h2 style="font-size: 48px; margin: 10px 0; color: #0F172A;">${avgBrs}</h2>
                                <p style="color: #64748B; margin: 0;">Range: ${Math.round(stats[0].min_brs)} - ${Math.round(stats[0].max_brs)}</p>
                            </div>

                            <h3 style="color: #0F172A; border-bottom: 2px solid #10B981; padding-bottom: 10px; margin-top: 30px;">Top Weekly Insights</h3>
                            <ul style="padding-left: 20px; color: #475569;">
                                ${insightList}
                            </ul>

                            <div style="background: #ECFDF5; border-radius: 8px; padding: 20px; margin-top: 30px; border-left: 4px solid #10B981;">
                                <p style="margin: 0; color: #065F46;"><b>Pro Tip:</b> Users with a BRS over 80 tend to have 20% more consistent sleep schedules. Try setting a "wind down" alarm tonight!</p>
                            </div>

                            <div style="text-align: center; margin-top: 40px;">
                                <a href="https://coreunity.app/dashboard" style="background: #10B981; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Open Your Dashboard</a>
                            </div>
                        </div>
                        <div style="background: #F1F5F9; padding: 20px; text-align: center; font-size: 12px; color: #94A3B8;">
                            <p>CoreUnity — Unified Health Intelligence</p>
                            <p style="margin-top: 10px;">
                                <a href="https://coreunity.app/settings/notifications" style="color: #64748B;">Unsubscribe</a> | 
                                <a href="https://coreunity.app/privacy" style="color: #64748B;">Privacy Policy</a>
                            </p>
                        </div>
                    </div>`;
                
                await EmailService.sendEmail(user.email, `Your Weekly CoreUnity Digest (${avgBrs} BRS)`, emailBody);
                this.runSql(`UPDATE profiles SET last_digest_at = datetime('now') WHERE id = '${user.id}'`);
                results.sent++;
            } catch (error) {
                console.error(`Error sending weekly digest to ${user.email}:`, error);
            }
        }
        return results;
    }
}
module.exports = GrowthService;
