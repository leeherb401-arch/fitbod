const cron = require('node-cron');
const GrowthService = require('./growth');
const CoachingEngineService = require('./coaching_engine');
const { execSync } = require('child_process');

class Scheduler {
    static runSql(sql) {
        const result = execSync(`team-db "${sql.replace(/"/g, '\\\"').replace(/\$/g, '\\\$')}"`).toString();
        return JSON.parse(result);
    }

    static init() {
        console.log('[SCHEDULER] Initializing automated sequences...');

        // 0. Daily Coaching Alerts: Every day at 7:00 AM
        cron.schedule('0 7 * * *', async () => {
            console.log('[SCHEDULER] Generating Personalized Coaching Alerts...');
            try {
                const users = this.runSql('SELECT id FROM profiles');
                for (const user of users) {
                    await CoachingEngineService.generateCoachingAlerts(user.id);
                }
                console.log(`[SCHEDULER] Coaching Alerts generated for ${users.length} users.`);
            } catch (error) {
                console.error('[SCHEDULER ERROR] Coaching Alert generation failed:', error);
            }
        });

        // 1. Weekly Email Digest: Every Monday at 8:00 AM
        // Pattern: minute hour day-of-month month day-of-week
        cron.schedule('0 8 * * 1', async () => {
            console.log('[SCHEDULER] Triggering Weekly Health Intelligence Digests...');
            try {
                const results = await GrowthService.processWeeklyDigests();
                console.log(`[SCHEDULER] Weekly Digest complete. Sent: ${results.sent}, Skipped: ${results.skipped}`);
            } catch (error) {
                console.error('[SCHEDULER ERROR] Weekly Digest failed:', error);
            }
        });

        // 2. Daily User Retention Sequences (Day 3, 7, 14): Every day at 9:00 AM
        cron.schedule('0 9 * * *', async () => {
            console.log('[SCHEDULER] Triggering Daily User Retention Sequences...');
            try {
                const results = await GrowthService.processDailySequences();
                console.log('[SCHEDULER] Daily Sequences complete:', results);
            } catch (error) {
                console.error('[SCHEDULER ERROR] Daily Sequences failed:', error);
            }
        });

        // 3. Waitlist Nurture Sequence: Every day at 10:00 AM
        cron.schedule('0 10 * * *', async () => {
            console.log('[SCHEDULER] Triggering Waitlist Nurture Sequence...');
            try {
                const results = await GrowthService.processWaitlistNurture();
                console.log(`[SCHEDULER] Waitlist Nurture complete. Sent: ${results.sent}`);
            } catch (error) {
                console.error('[SCHEDULER ERROR] Waitlist Nurture failed:', error);
            }
        });

        console.log('[SCHEDULER] All jobs scheduled.');
    }
}

module.exports = Scheduler;
