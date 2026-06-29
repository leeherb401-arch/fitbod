const cron = require('node-cron');
const GrowthService = require('./growth');
const CoachingEngineService = require('./coaching_engine');
const FitbitService = require('./fitbit');
const GoogleFitService = require('./google_fit');
const GarminService = require('./garmin');
const OuraService = require('./oura');
const DbService = require('./db');
const BodyResonanceService = require('./body_resonance');
const PredictiveEngineService = require('./predictive_engine');

class Scheduler {
    static init() {
        console.log('[SCHEDULER] Initializing automated sequences...');

        // 0. Daily Health Data Sync: Every day at 3:00 AM
        cron.schedule('0 3 * * *', async () => {
            console.log('[SCHEDULER] Triggering Daily Health Data Sync...');
            try {
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);
                const dateStr = yesterday.toISOString().split('T')[0];

                const integrations = DbService.runSql('SELECT user_id, provider FROM integrations WHERE status = "active"');
                console.log(`[SCHEDULER] Found ${integrations.length} active integrations to sync.`);

                for (const integration of integrations) {
                    try {
                        let service;
                        switch (integration.provider) {
                            case 'fitbit': service = FitbitService; break;
                            case 'google_fit': service = GoogleFitService; break;
                            case 'garmin': service = GarminService; break;
                            case 'oura': service = OuraService; break;
                        }

                        if (service && service.syncData) {
                            console.log(`[SCHEDULER] Syncing ${integration.provider} for user ${integration.user_id}...`);
                            await service.syncData(integration.user_id, dateStr, dateStr);
                        }
                    } catch (err) {
                        console.error(`[SCHEDULER ERROR] Sync failed for ${integration.provider} user ${integration.user_id}:`, err.message);
                    }
                }
            } catch (error) {
                console.error('[SCHEDULER ERROR] Health Data Sync failed:', error);
            }
        });

        // 1. Daily Summary and Prediction Processing: Every day at 5:00 AM
        // Runs after data sync, but before coaching alerts.
        cron.schedule('0 5 * * *', async () => {
            console.log('[SCHEDULER] Processing Daily Summaries and Predictions...');
            try {
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);
                const dateStr = yesterday.toISOString().split('T')[0];
                
                const users = DbService.runSql('SELECT id FROM profiles');
                for (const user of users) {
                    // Sync summary for yesterday
                    await BodyResonanceService.syncDailySummary(user.id, dateStr);
                    // Generate prediction for today (which uses yesterday's data)
                    await PredictiveEngineService.predictBRS(user.id);
                }
                console.log(`[SCHEDULER] Summaries and Predictions processed for ${users.length} users.`);
            } catch (error) {
                console.error('[SCHEDULER ERROR] Summary/Prediction processing failed:', error);
            }
        });

        // 2. Daily Coaching Alerts: Every day at 7:00 AM
        cron.schedule('0 7 * * *', async () => {
            console.log('[SCHEDULER] Generating Personalized Coaching Alerts...');
            try {
                const users = DbService.runSql('SELECT id FROM profiles');
                for (const user of users) {
                    await CoachingEngineService.generateCoachingAlerts(user.id);
                }
                console.log(`[SCHEDULER] Coaching Alerts generated for ${users.length} users.`);
            } catch (error) {
                console.error('[SCHEDULER ERROR] Coaching Alert generation failed:', error);
            }
        });

        // 3. Weekly Email Digest: Every Monday at 8:00 AM
        cron.schedule('0 8 * * 1', async () => {
            console.log('[SCHEDULER] Triggering Weekly Health Intelligence Digests...');
            try {
                const results = await GrowthService.processWeeklyDigests();
                console.log(`[SCHEDULER] Weekly Digest complete. Sent: ${results.sent}, Skipped: ${results.skipped}`);
            } catch (error) {
                console.error('[SCHEDULER ERROR] Weekly Digest failed:', error);
            }
        });

        // 4. Daily User Retention Sequences (Day 3, 7, 14): Every day at 9:00 AM
        cron.schedule('0 9 * * *', async () => {
            console.log('[SCHEDULER] Triggering Daily User Retention Sequences...');
            try {
                const results = await GrowthService.processDailySequences();
                console.log('[SCHEDULER] Daily Sequences complete:', results);
            } catch (error) {
                console.error('[SCHEDULER ERROR] Daily Sequences failed:', error);
            }
        });

        // 5. Waitlist Nurture Sequence: Every day at 10:00 AM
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
