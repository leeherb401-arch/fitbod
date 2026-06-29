const DbService = require('./db');
const PremiumLogicService = require('./premium_logic');

class BodyResonanceService {
    static runSql(sql) {
        return DbService.runSql(sql);
    }

    /**
     * Calculate Sleep Score (0-100)
     * Target: 8 hours (480 minutes)
     */
    static async calculateSleepScore(userId, targetMinutes = 480, date = null) {
        const dateFilter = date ? `AND timestamp LIKE '${date}%'` : "AND timestamp > datetime('now', '-24 hours')";
        const sql = `SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'sleep_duration' ${dateFilter} ORDER BY timestamp DESC LIMIT 1`;
        const rows = this.runSql(sql);
        
        if (rows.length === 0) return 50; // Neutral fallback
        
        const actual = rows[0].value;
        let score = (actual / targetMinutes) * 100;
        
        // Penalize oversleeping too
        if (actual > targetMinutes + 120) {
            score = 100 - ((actual - (targetMinutes + 120)) / 2);
        }
        
        return Math.round(Math.max(0, Math.min(100, score)));
    }

    /**
     * Calculate Activity Score (0-100)
     * Target: 10,000 steps
     */
    static async calculateActivityScore(userId, targetSteps = 10000, date = null) {
        const dateFilter = date ? `AND timestamp LIKE '${date}%'` : "AND timestamp > datetime('now', '-24 hours')";
        const sql = `SELECT SUM(value) as total FROM health_metrics WHERE user_id = '${userId}' AND type = 'steps' ${dateFilter}`;
        const result = this.runSql(sql);
        
        const actual = result[0]?.total || 0;
        let score = (actual / targetSteps) * 100;
        
        return Math.round(Math.max(0, Math.min(100, score)));
    }

    /**
     * Calculate Vitality Score (0-100) based on Heart Rate variance
     */
    static async calculateVitalityScore(userId, date = null) {
        const dateFilter = date ? `AND timestamp LIKE '${date}%'` : "AND timestamp > datetime('now', '-24 hours')";
        const baselineFilter = "AND timestamp > datetime('now', '-30 days')";
        
        // Current avg HR
        const currentSql = `SELECT AVG(value) as avg_val FROM health_metrics WHERE user_id = '${userId}' AND type IN ('heart_rate', 'resting_heart_rate') ${dateFilter}`;
        const currentRows = this.runSql(currentSql);
        const avgCurrent = currentRows[0]?.avg_val;
        
        if (!avgCurrent) return 70; // Neutral fallback

        // 30-day baseline
        const baselineSql = `SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type IN ('heart_rate', 'resting_heart_rate') ${baselineFilter}`;
        const baselineRows = this.runSql(baselineSql);
        
        if (baselineRows.length < 5) return 75;

        const avgBaseline = baselineRows.reduce((acc, r) => acc + r.value, 0) / baselineRows.length;
        
        // Score: 100 - (Current - Baseline) * 5
        // Lower HR relative to baseline is usually better (vitality)
        let score = 100 - (avgCurrent - avgBaseline) * 5;
        
        return Math.round(Math.max(0, Math.min(100, score)));
    }

    /**
     * Get the Body Resonance Score for a specific date or 'now'.
     */
    static async getResonanceScore(userId, date = null) {
        const sleepScore = await this.calculateSleepScore(userId, 480, date);
        const activityScore = await this.calculateActivityScore(userId, 10000, date);
        const vitalityScore = await this.calculateVitalityScore(userId, date);

        // BRS = (0.4 * S_sleep) + (0.3 * S_activity) + (0.3 * S_vitality)
        let brs = (0.4 * sleepScore) + (0.3 * activityScore) + (0.3 * vitalityScore);

        const isPremium = await PremiumLogicService.isPremium(userId);
        let burnoutRisk = 0;
        
        if (isPremium) {
            burnoutRisk = await PremiumLogicService.calculateBurnoutRisk(userId);
            if (burnoutRisk > 70) {
                brs = brs * (1 - (burnoutRisk - 70) / 100);
            }
        }

        return {
            userId,
            totalScore: Math.round(brs),
            components: {
                sleep: sleepScore,
                activity: activityScore,
                vitality: vitalityScore
            },
            premiumMetrics: isPremium ? {
                burnoutRisk: burnoutRisk,
                fatigueImpact: burnoutRisk > 70 ? Math.round(brs * (burnoutRisk - 70) / 100) : 0
            } : null,
            timestamp: date || new Date().toISOString()
        };
    }

    /**
     * Generate and cache a daily summary for a user.
     */
    static async syncDailySummary(userId, date) {
        try {
            const scoreData = await this.getResonanceScore(userId, date);
            
            // Fetch aggregate metrics for the summary table
            const dateFilter = `AND timestamp LIKE '${date}%'`;
            
            const stepsResult = this.runSql(`SELECT SUM(value) as total FROM health_metrics WHERE user_id = '${userId}' AND type = 'steps' ${dateFilter}`);
            const sleepResult = this.runSql(`SELECT SUM(value) as total FROM health_metrics WHERE user_id = '${userId}' AND type = 'sleep_duration' ${dateFilter}`);
            const hrResult = this.runSql(`SELECT AVG(value) as avg_val FROM health_metrics WHERE user_id = '${userId}' AND type IN ('heart_rate', 'resting_heart_rate') ${dateFilter}`);
            
            const ouraReadiness = this.runSql(`SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'oura_readiness_score' ${dateFilter} LIMIT 1`);
            const ouraSleep = this.runSql(`SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'oura_sleep_score' ${dateFilter} LIMIT 1`);
            const ouraActivity = this.runSql(`SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'oura_activity_score' ${dateFilter} LIMIT 1`);

            const sql = `
                INSERT INTO user_daily_summaries (
                    user_id, summary_date, total_steps, sleep_duration_minutes, avg_heart_rate, brs_score,
                    oura_readiness_score, oura_sleep_score, oura_activity_score
                ) VALUES (
                    '${userId}', '${date}', ${stepsResult[0]?.total || 0}, ${Math.round(sleepResult[0]?.total || 0)}, 
                    ${hrResult[0]?.avg_val || 'NULL'}, ${scoreData.totalScore},
                    ${ouraReadiness[0]?.value || 'NULL'}, ${ouraSleep[0]?.value || 'NULL'}, ${ouraActivity[0]?.value || 'NULL'}
                )
                ON CONFLICT(user_id, summary_date) DO UPDATE SET
                    total_steps = excluded.total_steps,
                    sleep_duration_minutes = excluded.sleep_duration_minutes,
                    avg_heart_rate = excluded.avg_heart_rate,
                    brs_score = excluded.brs_score,
                    oura_readiness_score = excluded.oura_readiness_score,
                    oura_sleep_score = excluded.oura_sleep_score,
                    oura_activity_score = excluded.oura_activity_score
            `;
            this.runSql(sql);
            return { success: true };
        } catch (error) {
            console.error(`Error syncing daily summary for ${userId} on ${date}:`, error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get historical Body Resonance Scores.
     */
    static async getHistoricalScores(userId, days = 7) {
        const sql = `SELECT summary_date as date, brs_score as score FROM user_daily_summaries WHERE user_id = '${userId}' ORDER BY summary_date DESC LIMIT ${days}`;
        const rows = this.runSql(sql);
        
        if (rows.length > 0) return rows.reverse();

        // Fallback if no summaries exist yet
        const currentScore = await this.getResonanceScore(userId);
        const history = [];
        for (let i = 0; i < days; i++) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            history.push({
                date: d.toISOString().split('T')[0],
                score: currentScore.totalScore + (Math.floor(Math.random() * 10) - 5)
            });
        }
        return history.reverse();
    }

    static async getDemoScore() {
        return {
            userId: 'demo-user',
            totalScore: 88,
            components: { sleep: 92, activity: 85, vitality: 87 },
            explanation: "You're in great harmony today! Your sleep quality is exceptional, and your activity levels are consistently meeting your goals.",
            insights: [
                "Your resting heart rate is 5% lower than your 30-day baseline.",
                "Optimal recovery detected after yesterday's high-intensity session.",
                "Sleep consistency is in the top 10% for your age group."
            ],
            timestamp: new Date().toISOString()
        };
    }
}

module.exports = BodyResonanceService;
