const DbService = require('./db');

class PremiumLogicService {
    static runSql(sql) {
        return DbService.runSql(sql);
    }

    /**
     * Check if a user is currently premium.
     */
    static async isPremium(userId) {
        // Check profile first (legacy or direct flag)
        const sql = `SELECT is_premium, premium_until FROM profiles WHERE id = '${userId}'`;
        const rows = this.runSql(sql);
        
        if (rows.length > 0) {
            const user = rows[0];
            if (user.is_premium === 1 || user.is_premium === true || (user.premium_until && new Date(user.premium_until) > new Date())) {
                return true;
            }
        }

        // Check active subscriptions
        const subSql = `SELECT status FROM subscriptions WHERE user_id = '${userId}' AND status IN ('active', 'trialing')`;
        const subRows = this.runSql(subSql);
        
        return subRows.length > 0;
    }

    /**
     * Calculate Burnout Risk (0-100) based on HRV and Sleep quality.
     * High RHR + Low Sleep Duration + Low Sleep Quality = High Burnout Risk.
     */
    static async calculateBurnoutRisk(userId) {
        // Fetch last 3 days of metrics
        const sleepSql = `SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'sleep_duration' AND timestamp > datetime('now', '-3 days')`;
        const sleepRows = this.runSql(sleepSql);
        
        const hrSql = `SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'heart_rate' AND timestamp > datetime('now', '-3 days')`;
        const hrRows = this.runSql(hrSql);

        if (sleepRows.length === 0 || hrRows.length === 0) return 50; // Neutral baseline

        const avgSleep = sleepRows.reduce((acc, r) => acc + r.value, 0) / sleepRows.length;
        const avgHr = hrRows.reduce((acc, r) => acc + r.value, 0) / hrRows.length;

        // Simple heuristic: 
        // Sleep < 7h (420m) increases risk
        // RHR > 75 increases risk
        let risk = 50;

        if (avgSleep < 420) {
            risk += (420 - avgSleep) / 10;
        } else {
            risk -= (avgSleep - 420) / 20;
        }

        if (avgHr > 75) {
            risk += (avgHr - 75) * 2;
        } else {
            risk -= (75 - avgHr);
        }

        return Math.round(Math.max(0, Math.min(100, risk)));
    }

    /**
     * Generate coaching insights based on health metrics.
     */
    static async generateInsights(userId) {
        const burnoutRisk = await this.calculateBurnoutRisk(userId);
        
        const insights = [];
        if (burnoutRisk > 70) {
            insights.push({
                type: 'warning',
                title: 'High Burnout Risk Detected',
                message: 'Your body is showing signs of significant fatigue. We recommend a rest day or light stretching today.'
            });
        } else if (burnoutRisk > 40) {
            insights.push({
                type: 'info',
                title: 'Moderate Strain',
                message: 'You are pushing hard! Ensure you get at least 8 hours of sleep tonight to recover fully.'
            });
        } else {
            insights.push({
                type: 'success',
                title: 'Prime Condition',
                message: 'Your recovery is excellent. Today is a great day for a high-intensity workout!'
            });
        }

        return insights;
    }

    /**
     * Predictive Engine: Predict Body Resonance Score for tomorrow.
     */
    static async predictTomorrowScore(currentScore, burnoutRisk) {
        // If burnout risk is high, score is likely to drop unless rest is taken.
        let predictedScore = currentScore;
        if (burnoutRisk > 70) {
            predictedScore -= 5;
        } else if (burnoutRisk < 30) {
            predictedScore += 3;
        }
        
        return Math.round(Math.max(0, Math.min(100, predictedScore)));
    }
}

module.exports = PremiumLogicService;
