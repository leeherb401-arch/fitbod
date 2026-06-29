const crypto = require('crypto');
const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'MOCK_STRIPE_KEY');

// Normalize environment variables
if (process.env.FITBITCLIENTID && !process.env.FITBIT_CLIENT_ID) {
    process.env.FITBIT_CLIENT_ID = process.env.FITBITCLIENTID;
}
if (process.env.FITBITSECRET && !process.env.FITBIT_CLIENT_SECRET) {
    process.env.FITBIT_CLIENT_SECRET = process.env.FITBITSECRET;
}

const BodyResonanceService = require('./services/body_resonance');
const PremiumLogicService = require('./services/premium_logic');
const VoiceProcessingService = require('./services/voice_processing');
const GrowthService = require('./services/growth');
const SEOService = require('./services/seo');
const PredictiveEngineService = require('./services/predictive_engine');
const OuraService = require('./services/oura');
const FitbitService = require('./services/fitbit');
const GarminService = require('./services/garmin');
const GoogleFitService = require('./services/google_fit');
const DbService = require('./services/db');
const Scheduler = require('./services/scheduler');
const CoachingEngineService = require('./services/coaching_engine');
const SalesService = require('./services/sales');

const app = express();
const port = process.env.PORT || 3000;

app.set('trust proxy', true);

/**
 * Middleware for IP-based rate limiting.
 */
const rateLimit = (endpoint, limit, windowHours) => {
    return async (req, res, next) => {
        const ip = req.ip;
        try {
            const cleanupSql = `DELETE FROM rate_limits WHERE last_hit_at < datetime('now', '-${windowHours} hours')`;
            DbService.runSql(cleanupSql);

            const checkSql = `SELECT hit_count FROM rate_limits WHERE ip = '${ip}' AND endpoint = '${endpoint}'`;
            const rows = DbService.runSql(checkSql);

            if (rows.length > 0) {
                if (rows[0].hit_count >= limit) {
                    return res.status(429).json({ 
                        error: 'Too many requests', 
                        message: 'Rate limit exceeded. Please try again later.' 
                    });
                }
                const updateSql = `UPDATE rate_limits SET hit_count = hit_count + 1, last_hit_at = CURRENT_TIMESTAMP WHERE ip = '${ip}' AND endpoint = '${endpoint}'`;
                DbService.runSql(updateSql);
            } else {
                const insertSql = `INSERT INTO rate_limits (ip, endpoint, hit_count) VALUES ('${ip}', '${endpoint}', 1)`;
                DbService.runSql(insertSql);
            }
            next();
        } catch (error) {
            console.error('Rate limiting error:', error);
            next();
        }
    };
};

/**
 * Middleware to check if a user is premium.
 */
const checkPremium = async (req, res, next) => {
    const userId = req.query.userId || req.body.userId;
    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    try {
        const isPremium = await PremiumLogicService.isPremium(userId);
        if (!isPremium) {
            return res.status(403).json({ 
                error: 'Premium feature restricted', 
                message: 'This feature requires a premium subscription.' 
            });
        }
        next();
    } catch (error) {
        console.error('Error checking premium status:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Use raw body for Stripe webhooks
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
        if (process.env.STRIPE_WEBHOOK_SECRET) {
            event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
        } else {
            // Fallback for development/testing
            console.warn('STRIPE_WEBHOOK_SECRET not set, proceeding without verification');
            event = JSON.parse(req.body.toString());
        }

        console.log(`Received Stripe Webhook: ${event.type}`);

        switch (event.type) {
            case 'checkout.session.completed':
                await SalesService.recordSale(event.data.object);
                break;
            case 'customer.subscription.created':
            case 'customer.subscription.updated':
            case 'customer.subscription.deleted':
                await SalesService.updateSubscription(event.data.object);
                break;
            default:
                console.log(`Unhandled event type ${event.type}`);
        }

        res.json({ received: true });
    } catch (error) {
        console.error('Webhook error:', error);
        res.status(400).send(`Webhook Error: ${error.message}`);
    }
});

// Standard JSON parsing for other routes
app.use(express.json({ limit: '2mb' }));

app.get('/api/resonance-score', async (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    try {
        const scoreData = await BodyResonanceService.getResonanceScore(userId);
        const updateLoginSql = `UPDATE profiles SET last_login_at = datetime('now') WHERE id = '${userId}'`;
        DbService.runSql(updateLoginSql);
        res.json(scoreData);
    } catch (error) {
        console.error('Error calculating resonance score:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/resonance-score/demo', async (req, res) => {
    try {
        const demoData = await BodyResonanceService.getDemoScore();
        res.json(demoData);
    } catch (error) {
        console.error('Error fetching demo resonance score:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/resonance-score/history', async (req, res) => {
    const { userId, days } = req.query;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    try {
        const historyData = await BodyResonanceService.getHistoricalScores(userId, days ? parseInt(days) : 7);
        res.json(historyData);
    } catch (error) {
        console.error('Error fetching historical resonance scores:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/premium/insights', checkPremium, async (req, res) => {
    const { userId } = req.query;
    try {
        const insights = await PremiumLogicService.generateInsights(userId);
        res.json({ userId, insights });
    } catch (error) {
        console.error('Error generating insights:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/premium/predict', checkPremium, async (req, res) => {
    const { userId } = req.query;
    try {
        const prediction = await PredictiveEngineService.predictBRS(userId);
        res.json(prediction);
    } catch (error) {
        console.error('Error predicting score:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/premium/trends', checkPremium, async (req, res) => {
    const { userId, days } = req.query;
    try {
        const trends = await PredictiveEngineService.getTrends(userId, days ? parseInt(days) : 7);
        res.json(trends);
    } catch (error) {
        console.error('Error fetching trends:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/premium/alerts', checkPremium, async (req, res) => {
    const { userId } = req.query;
    try {
        const alerts = await PredictiveEngineService.getAlerts(userId);
        res.json(alerts);
    } catch (error) {
        console.error('Error fetching alerts:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post(['/api/voice-log', '/api/voice/log'], async (req, res) => {
    const { userId, audioData } = req.body;
    if (!userId || !audioData) return res.status(400).json({ error: 'userId and audioData are required' });
    try {
        const result = await VoiceProcessingService.processVoiceLog(userId, audioData);
        res.json(result);
    } catch (error) {
        console.error('Error processing voice log:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/health-metrics/batch', async (req, res) => {
    const { userId, metrics } = req.body;
    if (!userId || !Array.isArray(metrics)) return res.status(400).json({ error: 'userId and metrics array are required' });
    try {
        if (metrics.length > 0) {
            await GrowthService.trackEvent(userId, 'source_connected', { source: metrics[0].source || 'mobile' });
        }
        for (const metric of metrics) {
            const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp, end_timestamp, metadata)
                         VALUES ('${crypto.randomUUID()}', '${userId}', '${metric.type}', ${metric.value}, '${metric.unit}', '${metric.source || 'mobile'}', 
                         '${metric.timestamp}', ${metric.end_timestamp ? `'${metric.end_timestamp}'` : 'NULL'}, 
                         ${metric.metadata ? `'${JSON.stringify(metric.metadata)}'` : 'NULL'})`;
            DbService.runSql(sql);
        }
        res.json({ success: true, count: metrics.length });
    } catch (error) {
        console.error('Error saving batch health metrics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/profiles', async (req, res) => {
    const { id, email, fullName, referralCode } = req.body;
    if (!id || !email) return res.status(400).json({ error: 'id and email are required' });
    try {
        let referredBy = null;
        if (referralCode) {
            referredBy = await GrowthService.validateReferralCode(referralCode);
        }
        const sql = `INSERT INTO profiles (id, email, is_premium, referred_by) 
                     VALUES ('${id}', '${email}', FALSE, ${referredBy ? `'${referredBy}'` : 'NULL'})`;
        DbService.runSql(sql);
        await GrowthService.trackEvent(id, 'signup', { referralCode, referredBy });
        res.json({ success: true, id });
    } catch (error) {
        console.error('Error creating profile:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/growth/referral-code', async (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    try {
        const code = await GrowthService.generateReferralCode(userId);
        res.json({ referralCode: code });
    } catch (error) {
        console.error('Error getting referral code:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/growth/referral-code', async (req, res) => {
    const { userId, customCode } = req.body;
    if (!userId || !customCode) return res.status(400).json({ error: 'userId and customCode are required' });
    try {
        const code = await GrowthService.updateReferralCode(userId, customCode);
        res.json({ success: true, referralCode: code });
    } catch (error) {
        console.error('Error updating referral code:', error.message);
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/analytics/events', async (req, res) => {
    const { events } = req.body;
    if (!Array.isArray(events)) return res.status(400).json({ error: 'events array is required' });
    try {
        await GrowthService.trackBatchEvents(events);
        res.json({ success: true, count: events.length });
    } catch (error) {
        console.error('Error tracking batch events:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/waitlist', rateLimit('waitlist', 5, 1), async (req, res) => {
    const { email, source, nickname } = req.body;
    if (nickname) return res.status(400).json({ success: false, error: 'Invalid request' });
    if (!email) return res.status(400).json({ error: 'email is required' });
    try {
        const result = await GrowthService.addToWaitlist(email, source);
        if (result.success) res.json(result);
        else res.status(400).json(result);
    } catch (error) {
        console.error('Error adding to waitlist:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/growth/subscribe', async (req, res) => {
    const { userId, plan, isTrial } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    try {
        const eventName = isTrial ? 'trial_started' : 'converted';
        await GrowthService.trackEvent(userId, eventName, { plan });
        const sql = `UPDATE profiles SET is_premium = TRUE WHERE id = '${userId}'`;
        DbService.runSql(sql);
        res.json({ success: true, eventName });
    } catch (error) {
        console.error('Error subscribing:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/stats', async (req, res) => {
    try {
        const sql = "SELECT COUNT(*) as count FROM waitlist WHERE email LIKE '%@%' AND email NOT LIKE '%@example.com'";
        const result = DbService.runSql(sql);
        const totalRealSignups = result[0]?.count || 0;
        const totalFounders = await SalesService.getTotalFounders();
        res.json({ success: true, totalRealSignups, totalFounders });
    } catch (error) {
        console.error('Error fetching real stats:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/auth/oura', (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    const state = JSON.stringify({ userId });
    const authUrl = OuraService.getAuthUrl(state);
    res.json({ authUrl });
});

app.get('/api/auth/callback/oura', async (req, res) => {
    const { code, state } = req.query;
    if (!code || !state) return res.status(400).json({ error: 'code and state are required' });
    try {
        const { userId } = JSON.parse(state);
        const tokenData = await OuraService.exchangeCodeForTokens(code);
        await OuraService.saveIntegration(userId, tokenData);
        res.send('<h1>Oura Connected Successfully!</h1><p>You can now close this window and return to CoreUnity.</p>');
    } catch (error) {
        console.error('Oura callback error:', error);
        res.status(500).send('<h1>Connection Failed</h1><p>Failed to connect your Oura account.</p>');
    }
});

app.get('/api/coaching/alerts/:userId', async (req, res) => {
    const { userId } = req.params;
    try {
        const alerts = await CoachingEngineService.getAlerts(userId);
        res.json({ success: true, alerts });
    } catch (error) {
        console.error('Error fetching coaching alerts:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/health', (req, res) => {
    res.send('OK');
});

app.listen(port, '0.0.0.0', () => {
    console.log(`Backend service listening at http://0.0.0.0:${port}`);
    Scheduler.init();
});
