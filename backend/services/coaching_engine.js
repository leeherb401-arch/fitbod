const { execSync } = require('child_process');
const crypto = require('crypto');
const PredictiveEngineService = require('./predictive_engine');

class CoachingEngineService {
    static runSql(sql) {
        const result = execSync(`team-db "${sql.replace(/"/g, '\\\"').replace(/\$/g, '\\\$')}"`).toString();
        return JSON.parse(result);
    }

    /**
     * Generates personalized coaching alerts for a user.
     */
    static async generateCoachingAlerts(userId) {
        const alerts = [];
        
        // 1. Fetch latest daily summary
        const latestSummarySql = `
            SELECT * FROM user_daily_summaries 
            WHERE user_id = '${userId}' 
            ORDER BY summary_date DESC LIMIT 1
        `;
        const summaries = this.runSql(latestSummarySql);
        if (summaries.length === 0) return [];
        const latest = summaries[0];

        // 2. Fetch recent trends (last 3 days)
        const recentSql = `
            SELECT * FROM user_daily_summaries 
            WHERE user_id = '${userId}' 
            ORDER BY summary_date DESC LIMIT 3
        `;
        const recentHistory = this.runSql(recentSql);

        // 3. Get prediction and AI insight
        const prediction = await PredictiveEngineService.generatePrediction(userId);
        
        // --- Coaching Logic ---

        // A. Burnout/Rest Recommendation
        if (latest.brs_score < 50 || (latest.oura_readiness_score && latest.oura_readiness_score < 65)) {
            alerts.push({
                type: 'recovery',
                message: `Your BRS is low (${Math.round(latest.brs_score)}) and Readiness is ${latest.oura_readiness_score || 'suboptimal'}. We recommend prioritising sleep tonight and avoiding high-intensity workouts.`,
                impact_score: 15
            });
        }

        // B. Sleep Consistency
        const avgSleep = recentHistory.reduce((acc, curr) => acc + curr.sleep_duration_minutes, 0) / recentHistory.length;
        if (avgSleep < 360) { // Less than 6 hours
            alerts.push({
                type: 'sleep',
                message: "You've been averaging less than 6 hours of sleep recently. Adding just 30 minutes tonight could boost your BRS by up to 10 points.",
                impact_score: 10
            });
        }

        // C. Activity Balance
        if (latest.total_steps > 12000 && latest.brs_score < 60) {
            alerts.push({
                type: 'activity',
                message: "High activity detected while your Body Resonance is low. Consider an active recovery day (stretching or light walking) to prevent burnout.",
                impact_score: 8
            });
        }

        // D. Use the AI Insight from Predictive Engine if unique
        if (prediction && prediction.insight && !prediction.insight.includes("stable")) {
            alerts.push({
                type: 'insight',
                message: prediction.insight,
                impact_score: 5
            });
        }

        // 4. Save to database
        for (const alert of alerts) {
            const alertId = crypto.createHash('md5').update(`${userId}_${alert.type}_${new Date().toISOString().split('T')[0]}`).digest('hex');
            const saveSql = `
                INSERT INTO coaching_alerts (id, user_id, type, message, impact_score)
                VALUES ('${alertId}', '${userId}', '${alert.type}', '${alert.message.replace(/'/g, "''")}', ${alert.impact_score})
                ON CONFLICT(id) DO UPDATE SET
                    message = excluded.message,
                    impact_score = excluded.impact_score
            `;
            this.runSql(saveSql);
        }

        return alerts;
    }

    /**
     * Get unread coaching alerts for a user.
     */
    static async getAlerts(userId) {
        const sql = `SELECT * FROM coaching_alerts WHERE user_id = '${userId}' ORDER BY created_at DESC LIMIT 5`;
        return this.runSql(sql);
    }

    /**
     * Mark an alert as read.
     */
    static async markAsRead(alertId) {
        const sql = `UPDATE coaching_alerts SET is_read = 1 WHERE id = '${alertId}'`;
        this.runSql(sql);
        return { success: true };
    }
}

module.exports = CoachingEngineService;
