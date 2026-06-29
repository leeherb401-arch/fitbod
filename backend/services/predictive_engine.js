const DbService = require('./db');
const BodyResonanceService = require('./body_resonance');
const PremiumLogicService = require('./premium_logic');
const OpenAI = require('openai');

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || 'MOCK_KEY',
});

class PredictiveEngineService {
    static runSql(sql) {
        return DbService.runSql(sql);
    }

    /**
     * Generates a human-readable, empathetic coaching alert using gpt-4o-mini.
     */
    static async generateInsight(contextData) {
        // Fallback for testing if no key is provided
        if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'MOCK_KEY') {
            console.log('Using Mock Insight (No API Key)');
            if (contextData.burnoutDetected) return "Burnout risk detected. We recommend taking it easy today and prioritizing sleep.";
            return "Your stats are looking stable. Keep it up!";
        }

        try {
            const prompt = `Context: ${contextData.description}. Current BRS: ${contextData.currentBRS}. Predicted BRS: ${contextData.predictedBRS}. Task: Write a short, empathetic alert recommending one specific recovery action.`;
            
            const response = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                    { role: "system", content: "You are an empathetic health coach for CoreUnity." },
                    { role: "user", content: prompt }
                ],
                max_tokens: 100,
                temperature: 0.7
            });

            return response.choices[0].message.content.trim();
        } catch (error) {
            console.error('LLM Insight Error:', error);
            return "We noticed some changes in your health trends. Consider focusing on recovery today.";
        }
    }

    /**
     * Populates user_daily_summaries for a specific user and date.
     */
    static async generateDailySummary(userId, dateStr) {
        // dateStr: YYYY-MM-DD
        
        // 1. Fetch metrics for that day in a single call
        const metricsSql = `
            SELECT 
                (SELECT AVG(value) FROM health_metrics WHERE user_id = '${userId}' AND type = 'heart_rate' AND date(timestamp) = '${dateStr}') as avg_hr,
                (SELECT SUM(value) FROM health_metrics WHERE user_id = '${userId}' AND type = 'steps' AND date(timestamp) = '${dateStr}') as total_steps,
                (SELECT SUM(value) FROM health_metrics WHERE user_id = '${userId}' AND type = 'sleep_duration' AND date(timestamp) = '${dateStr}') as total_sleep,
                (SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'oura_readiness_score' AND date(timestamp) = '${dateStr}' ORDER BY timestamp DESC LIMIT 1) as oura_readiness,
                (SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'oura_sleep_score' AND date(timestamp) = '${dateStr}' ORDER BY timestamp DESC LIMIT 1) as oura_sleep,
                (SELECT value FROM health_metrics WHERE user_id = '${userId}' AND type = 'oura_activity_score' AND date(timestamp) = '${dateStr}' ORDER BY timestamp DESC LIMIT 1) as oura_activity
        `;
        const metricsResult = this.runSql(metricsSql);
        const { avg_hr: avgHr, total_steps: totalSteps, total_sleep: totalSleep, oura_readiness, oura_sleep, oura_activity } = metricsResult[0] || {};

        // 2. Calculate BRS for that day
        const brs = await BodyResonanceService.getResonanceScore(userId, dateStr); 

        const insertSql = `
            INSERT INTO user_daily_summaries (user_id, summary_date, avg_heart_rate, total_steps, sleep_duration_minutes, brs_score, oura_readiness_score, oura_sleep_score, oura_activity_score)
            VALUES ('${userId}', '${dateStr}', ${avgHr || 'NULL'}, ${totalSteps || 0}, ${totalSleep || 0}, ${brs.totalScore}, ${oura_readiness || 'NULL'}, ${oura_sleep || 'NULL'}, ${oura_activity || 'NULL'})
            ON CONFLICT(user_id, summary_date) DO UPDATE SET
                avg_heart_rate = excluded.avg_heart_rate,
                total_steps = excluded.total_steps,
                sleep_duration_minutes = excluded.sleep_duration_minutes,
                brs_score = excluded.brs_score,
                oura_readiness_score = excluded.oura_readiness_score,
                oura_sleep_score = excluded.oura_sleep_score,
                oura_activity_score = excluded.oura_activity_score
        `;
        this.runSql(insertSql);
    }

    /**
     * Calculate 7-day rolling baseline for BRS.
     */
    static async getRollingBaseline(userId, endDateStr) {
        const sql = `
            SELECT AVG(brs_score) as baseline
            FROM user_daily_summaries
            WHERE user_id = '${userId}'
            AND summary_date BETWEEN date('${endDateStr}', '-7 days') AND date('${endDateStr}', '-1 day')
        `;
        const result = this.runSql(sql);
        return result[0]?.baseline || 70; // Default 70 if no data
    }

    /**
     * Run prediction logic.
     */
    static async generatePrediction(userId) {
        const today = new Date().toISOString().split('T')[0];
        const tomorrow = new Date(new Date().setDate(new Date().getDate() + 1)).toISOString().split('T')[0];

        // 1. Ensure summaries are up to date for the last 7 days
        // In a real app, this might be a cron, but for now we'll trigger it on request.
        for (let i = 0; i < 7; i++) {
            const d = new Date(new Date().setDate(new Date().getDate() - i)).toISOString().split('T')[0];
            await this.generateDailySummary(userId, d);
        }

        const baseline = await this.getRollingBaseline(userId, today);
        const currentResonance = await BodyResonanceService.getResonanceScore(userId);
        const currentBRS = currentResonance.totalScore;

        // 2. Burnout Correlation logic (from design)
        // RHR > 5% above baseline AND sleep < 90% of goal (480m) for 2 consecutive days
        const last2DaysSql = `
            SELECT avg_heart_rate, sleep_duration_minutes, oura_readiness_score
            FROM user_daily_summaries
            WHERE user_id = '${userId}'
            ORDER BY summary_date DESC LIMIT 2
        `;
        const last2Days = this.runSql(last2DaysSql);
        
        // Need a baseline for RHR too
        const rhrBaselineSql = `SELECT AVG(avg_heart_rate) as rhr_baseline FROM user_daily_summaries WHERE user_id = '${userId}'`;
        const rhrBaseline = this.runSql(rhrBaselineSql)[0]?.rhr_baseline || 70;

        let predictedBRS = currentBRS;
        let alertLevel = 'info';
        let contextDescription = "Your body resonance is stable";
        let confidenceScore = 0.85;
        let burnoutDetected = false;

        if (last2Days.length === 2) {
            // Priority: Use Oura Readiness if available
            const hasOuraData = last2Days.every(d => d.oura_readiness_score !== null);
            
            if (hasOuraData) {
                burnoutDetected = last2Days.every(d => d.oura_readiness_score < 70);
                if (burnoutDetected) {
                    contextDescription = "Low Oura Readiness detected for two consecutive days, indicating elevated burnout risk";
                }
            } else {
                burnoutDetected = last2Days.every(d => d.avg_heart_rate > (rhrBaseline * 1.05) && d.sleep_duration_minutes < (480 * 0.9));
                if (burnoutDetected) {
                    contextDescription = "Burnout risk detected due to high heart rate and low sleep for two consecutive days";
                }
            }
            
            if (burnoutDetected) {
                predictedBRS = currentBRS * 0.85; // ~15% drop
                alertLevel = 'warning';
                confidenceScore = 0.95;
            } else {
                // Deviation Analysis: Compare current to rolling baseline
                const deviation = currentBRS - baseline;
                if (deviation < -15) {
                    predictedBRS = currentBRS + 3; // Slow recovery
                    alertLevel = 'info';
                    contextDescription = "Body Resonance is significantly below the typical baseline, suggesting a need for recovery";
                } else if (deviation > 10) {
                    predictedBRS = currentBRS; // Stabilization at high level
                    contextDescription = "Performance is above the typical baseline";
                }
            }
        }

        const insightText = await this.generateInsight({
            description: contextDescription,
            currentBRS: Math.round(currentBRS),
            predictedBRS: Math.round(predictedBRS),
            burnoutDetected
        });

        // 3. Save prediction
        const predictionId = `pred_${userId}_${tomorrow}`;
        const saveSql = `
            INSERT INTO predictions (id, user_id, target_date, predicted_brs, confidence_score, insight_text, alert_level)
            VALUES ('${predictionId}', '${userId}', '${tomorrow}', ${predictedBRS}, ${confidenceScore}, '${insightText.replace(/'/g, "''")}', '${alertLevel}')
            ON CONFLICT(id) DO UPDATE SET
                predicted_brs = excluded.predicted_brs,
                confidence_score = excluded.confidence_score,
                insight_text = excluded.insight_text,
                alert_level = excluded.alert_level
        `;
        this.runSql(saveSql);

        return {
            userId,
            currentScore: currentBRS,
            predictedTomorrow: Math.round(predictedBRS),
            trend: predictedBRS > currentBRS ? 'up' : (predictedBRS < currentBRS ? 'down' : 'stable'),
            insight: insightText,
            alertLevel: alertLevel
        };
    }

    static async getTrends(userId, days = 7) {
        const historySql = `
            SELECT summary_date as date, brs_score as score, 0 as is_predicted
            FROM user_daily_summaries
            WHERE user_id = '${userId}'
            ORDER BY summary_date DESC LIMIT ${days}
        `;
        const history = this.runSql(historySql);

        const today = new Date().toISOString().split('T')[0];
        const predictionSql = `
            SELECT target_date as date, predicted_brs as score, 1 as is_predicted
            FROM predictions
            WHERE user_id = '${userId}'
            AND target_date >= '${today}'
            ORDER BY target_date ASC LIMIT 3
        `;
        const predictions = this.runSql(predictionSql);

        // Deduplicate history and predictions by date (history wins)
        const combined = {};
        history.forEach(h => combined[h.date] = h);
        predictions.forEach(p => {
            if (!combined[p.date]) {
                combined[p.date] = p;
            }
        });

        return Object.values(combined).sort((a, b) => a.date.localeCompare(b.date));
    }

    static async getAlerts(userId) {
        const sql = `SELECT * FROM predictions WHERE user_id = '${userId}' AND alert_level IN ('warning', 'critical') ORDER BY created_at DESC LIMIT 10`;
        return this.runSql(sql);
    }
}

module.exports = PredictiveEngineService;
