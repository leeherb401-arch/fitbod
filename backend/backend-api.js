const crypto = require('crypto');
const express = require('express');

// Normalize environment variables if lead provided them with different names
if (process.env.FITBITCLIENTID && !process.env.FITBIT_CLIENT_ID) {
    process.env.FITBIT_CLIENT_ID = process.env.FITBITCLIENTID;
}
if (process.env.FITBITSECRET && !process.env.FITBIT_CLIENT_SECRET) {
    process.env.FITBIT_CLIENT_SECRET = process.env.FITBITSECRET;
}
// Also map them to Google Fit if they look like Google credentials and Google Fit keys are missing
if (process.env.FITBITCLIENTID?.includes('googleusercontent.com') && !process.env.GOOGLE_CLIENT_ID) {
    process.env.GOOGLE_CLIENT_ID = process.env.FITBITCLIENTID;
}
if (process.env.FITBITSECRET?.startsWith('GOCSPX') && !process.env.GOOGLE_CLIENT_SECRET) {
    process.env.GOOGLE_CLIENT_SECRET = process.env.FITBITSECRET;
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

app.use(express.json({ limit: '2mb' }));
app.set('trust proxy', true);

/**
 * Middleware for IP-based rate limiting.
 */
const rateLimit = (endpoint, limit, windowHours) => {
    return async (req, res, next) => {
        const ip = req.ip;
        try {
            // Clean up old hits
            const cleanupSql = `DELETE FROM rate_limits WHERE last_hit_at < datetime('now', '-${windowHours} hours')`;
            DbService.runSql(cleanupSql);

            // Check current hits
            const checkSql = `SELECT hit_count FROM rate_limits WHERE ip = '${ip}' AND endpoint = '${endpoint}'`;
            const rows = DbService.runSql(checkSql);

            if (rows.length > 0) {
                if (rows[0].hit_count >= limit) {
                    return res.status(429).json({ 
                        error: 'Too many requests', 
                        message: 'Rate limit exceeded. Please try again later.' 
                    });
                }
                // Increment count
                const updateSql = `UPDATE rate_limits SET hit_count = hit_count + 1, last_hit_at = CURRENT_TIMESTAMP WHERE ip = '${ip}' AND endpoint = '${endpoint}'`;
                DbService.runSql(updateSql);
            } else {
                // First hit
                const insertSql = `INSERT INTO rate_limits (ip, endpoint, hit_count) VALUES ('${ip}', '${endpoint}', 1)`;
                DbService.runSql(insertSql);
            }
            next();
        } catch (error) {
            console.error('Rate limiting error:', error);
            // On error, we fail open to not block users, but log it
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

/**
 * GET /api/resonance-score
 * Returns the current Body Resonance Score and its breakdown.
 */
app.get('/api/resonance-score', async (req, res) => {
    const { userId } = req.query;

    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    try {
        const scoreData = await BodyResonanceService.getResonanceScore(userId);
        
        // Update last login
        const updateLoginSql = `UPDATE profiles SET last_login_at = datetime('now') WHERE id = '${userId}'`;
        DbService.runSql(updateLoginSql);

        res.json(scoreData);
    } catch (error) {
        console.error('Error calculating resonance score:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/resonance-score/demo
 * Returns high-quality mock health data for the 'Demo Mode' onboarding flow.
 */
app.get('/api/resonance-score/demo', async (req, res) => {
    try {
        const demoData = await BodyResonanceService.getDemoScore();
        res.json(demoData);
    } catch (error) {
        console.error('Error fetching demo resonance score:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/resonance-score/history
 * Returns the historical Body Resonance Scores for a user.
 */
app.get('/api/resonance-score/history', async (req, res) => {
    const { userId, days } = req.query;

    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    try {
        const historyData = await BodyResonanceService.getHistoricalScores(userId, days ? parseInt(days) : 7);
        res.json(historyData);
    } catch (error) {
        console.error('Error fetching historical resonance scores:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/premium/insights
 * Returns personalized coaching insights for premium users.
 */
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

/**
 * GET /api/premium/predict
 * Returns predicted Body Resonance Score for tomorrow.
 */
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

/**
 * GET /api/premium/trends
 * Provides a combined dataset of historical and predicted scores.
 */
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

/**
 * GET /api/premium/alerts
 * Returns a history of generated alerts for the user.
 */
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

/**
 * POST /api/voice/log (formerly /api/voice-log)
 * Receives a voice recording (as base64) and processes it into health metrics.
 */
app.post(['/api/voice-log', '/api/voice/log'], async (req, res) => {
    const { userId, audioData } = req.body;

    if (!userId || !audioData) {
        return res.status(400).json({ error: 'userId and audioData are required' });
    }

    try {
        const result = await VoiceProcessingService.processVoiceLog(userId, audioData);
        res.json(result);
    } catch (error) {
        console.error('Error processing voice log:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/health-metrics/batch
 * Receives a batch of health metrics from the mobile app and stores them.
 */
app.post('/api/health-metrics/batch', async (req, res) => {
    const { userId, metrics } = req.body;

    if (!userId || !Array.isArray(metrics)) {
        return res.status(400).json({ error: 'userId and metrics array are required' });
    }

    try {
        // Track source connection if this is a new source for the user
        if (metrics.length > 0) {
            await GrowthService.trackEvent(userId, 'source_connected', { source: metrics[0].source || 'mobile' });
        }

        for (const metric of metrics) {
            const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp, end_timestamp, metadata)
                         VALUES ('${require('crypto').randomUUID()}', '${userId}', '${metric.type}', ${metric.value}, '${metric.unit}', '${metric.source || 'mobile'}', 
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

/**
 * POST /api/profiles
 * Creates a new user profile and tracks signup.
 * Supports 'referralCode' in body.
 */
app.post('/api/profiles', async (req, res) => {
    const { id, email, fullName, referralCode } = req.body;

    if (!id || !email) {
        return res.status(400).json({ error: 'id and email are required' });
    }

    try {
        let referredBy = null;
        if (referralCode) {
            referredBy = await GrowthService.validateReferralCode(referralCode);
        }

        const sql = `INSERT INTO profiles (id, email, is_premium, referred_by) 
                     VALUES ('${id}', '${email}', FALSE, ${referredBy ? `'${referredBy}'` : 'NULL'})`;
        DbService.runSql(sql);

        await GrowthService.trackEvent(id, 'signup', { referralCode, referredBy });

        // If referred, track it. Reward will be applied after criteria are met.
        if (referredBy) {
            console.log(`User ${id} was referred by ${referredBy}. Reward pending criteria.`);
        }

        res.json({ success: true, id });
    } catch (error) {
        console.error('Error creating profile:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/growth/referral-code
 * Gets or generates a referral code for the user.
 */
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

/**
 * POST /api/growth/referral-code
 * Updates the user's referral code to a custom string (e.g. for influencers).
 */
app.post('/api/growth/referral-code', async (req, res) => {
    const { userId, customCode } = req.body;
    if (!userId || !customCode) {
        return res.status(400).json({ error: 'userId and customCode are required' });
    }

    try {
        const code = await GrowthService.updateReferralCode(userId, customCode);
        res.json({ success: true, referralCode: code });
    } catch (error) {
        console.error('Error updating referral code:', error);
        res.status(400).json({ error: error.message });
    }
});

/**
 * POST /api/analytics/events
 * Tracks a batch of analytics events from the mobile app.
 */
app.post('/api/analytics/events', async (req, res) => {
    const { events } = req.body;
    if (!Array.isArray(events)) {
        return res.status(400).json({ error: 'events array is required' });
    }

    try {
        await GrowthService.trackBatchEvents(events);
        res.json({ success: true, count: events.length });
    } catch (error) {
        console.error('Error tracking batch events:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/waitlist
 * Adds an email to the launch waitlist.
 */
app.post('/api/waitlist', rateLimit('waitlist', 5, 1), async (req, res) => {
    const { email, source, nickname } = req.body;

    // Honeypot check
    if (nickname) {
        console.log(`Bot detected: Honeypot field filled from IP ${req.ip}`);
        return res.status(400).json({ success: false, error: 'Invalid request' });
    }

    if (!email) {
        return res.status(400).json({ error: 'email is required' });
    }

    try {
        const result = await GrowthService.addToWaitlist(email, source);
        if (result.success) {
            res.json(result);
        } else {
            res.status(400).json(result);
        }
    } catch (error) {
        console.error('Error adding to waitlist:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/growth/track-event
 * Tracks a custom analytics event.
 */
app.post('/api/growth/track-event', async (req, res) => {
    const { userId, eventName, metadata } = req.body;
    if (!eventName) return res.status(400).json({ error: 'eventName is required' });

    try {
        const eventId = await GrowthService.trackEvent(userId, eventName, metadata);
        res.json({ success: true, eventId });
    } catch (error) {
        console.error('Error tracking event:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/growth/subscribe
 * Simulates a subscription/trial start.
 * In a real app, this would be a webhook from Stripe/RevenueCat.
 */
app.post('/api/growth/subscribe', async (req, res) => {
    const { userId, plan, isTrial } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });

    try {
        const eventName = isTrial ? 'trial_started' : 'converted';
        await GrowthService.trackEvent(userId, eventName, { plan });

        // Set user to premium
        const sql = `UPDATE profiles SET is_premium = TRUE WHERE id = '${userId}'`;
        DbService.runSql(sql);

        res.json({ success: true, eventName });
    } catch (error) {
        console.error('Error subscribing:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/stats
 * Returns real signup statistics and founders count.
 */
app.get('/api/stats', async (req, res) => {
    try {
        const sql = "SELECT COUNT(*) as count FROM waitlist WHERE email LIKE '%@%' AND email NOT LIKE '%@example.com'";
        const result = DbService.runSql(sql);
        const totalRealSignups = result[0]?.count || 0;
        
        // Pull real founders count from sales table
        const totalFounders = await SalesService.getTotalFounders();

        res.json({
            success: true,
            totalRealSignups,
            totalFounders
        });
    } catch (error) {
        console.error('Error fetching real stats:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/webhooks/stripe
 * Stripe webhook listener for checkout and subscription events.
 */
app.post('/api/webhooks/stripe', async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const event = req.body; // In production with secret, use stripe.webhooks.constructEvent

    try {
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

/**
 * GET /api/growth/stats
 * Returns growth metrics for social proof on the landing page.
 */
app.get('/api/growth/stats', async (req, res) => {
    try {
        const stats = await GrowthService.getGrowthStats();
        res.json(stats);
    } catch (error) {
        console.error('Error fetching growth stats:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/growth/process-sequences
 * Triggers processing of growth email sequences (Day 3, 7, 14).
 * Usually called by a cron job.
 */
app.post('/api/growth/process-sequences', async (req, res) => {
    try {
        const results = await GrowthService.processDailySequences();
        res.json({ success: true, results });
    } catch (error) {
        console.error('Error processing sequences:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/seo/metadata
 * Returns dynamic SEO metadata for a given path.
 */
app.get('/api/seo/metadata', async (req, res) => {
    const { path: urlPath } = req.query;
    if (!urlPath) return res.status(400).json({ error: 'path is required' });

    try {
        const metadata = await SEOService.getMetadata(urlPath);
        res.json(metadata);
    } catch (error) {
        console.error('Error fetching metadata:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/blog/posts
 * Returns a list of all blog posts.
 */
app.get('/api/blog/posts', async (req, res) => {
    try {
        const posts = await SEOService.getBlogPosts();
        // Remove content from list view to save bandwidth
        const summaries = posts.map(p => {
            const { content, ...summary } = p;
            return summary;
        });
        res.json(summaries);
    } catch (error) {
        console.error('Error fetching blog posts:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/blog/posts/:slug
 * Returns the full content of a specific blog post.
 */
app.get('/api/blog/posts/:slug', async (req, res) => {
    const { slug } = req.params;
    try {
        const post = await SEOService.getPostBySlug(slug);
        if (!post) return res.status(404).json({ error: 'Post not found' });
        res.json(post);
    } catch (error) {
        console.error('Error fetching blog post:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /sitemap.xml
 * Serves the automated sitemap.
 */
app.get('/sitemap.xml', async (req, res) => {
    try {
        const sitemap = await SEOService.generateSitemap();
        res.header('Content-Type', 'application/xml');
        res.send(sitemap);
    } catch (error) {
        console.error('Error generating sitemap:', error);
        res.status(500).end();
    }
});

/**
 * GET /robots.txt
 * Serves the robots.txt file.
 */
app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send(SEOService.getRobotsTxt());
});

/**
 * GET /api/seo/validate
 * Internal utility to verify SEO tags of a served page.
 */
app.get('/api/seo/validate', async (req, res) => {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'url is required' });

    try {
        const axios = require('axios');
        const response = await axios.get(url);
        const results = SEOService.validateSEO(response.data);
        res.json(results);
    } catch (error) {
        console.error('Error validating SEO:', error);
        res.status(500).json({ error: 'Could not fetch URL for validation' });
    }
});

/**
 * GET /api/auth/oura
 * Returns the Oura authorization URL.
 */
app.get('/api/auth/oura', (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    
    const state = JSON.stringify({ userId });
    const authUrl = OuraService.getAuthUrl(state);
    res.json({ authUrl });
});

/**
 * GET /api/auth/callback/oura
 * Callback for Oura OAuth 2.0.
 */
app.get('/api/auth/callback/oura', async (req, res) => {
    const { code, state } = req.query;
    if (!code || !state) return res.status(400).json({ error: 'code and state are required' });

    try {
        const { userId } = JSON.parse(state);
        const tokenData = await OuraService.exchangeCodeForTokens(code);
        await OuraService.saveIntegration(userId, tokenData);
        
        // Initial data sync
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const dateStr = yesterday.toISOString().split('T')[0];
        await OuraService.syncData(userId, dateStr, dateStr);

        // Redirect to a success page or the app
        res.send('<h1>Oura Connected Successfully!</h1><p>You can now close this window and return to CoreUnity.</p>');
    } catch (error) {
        console.error('Oura callback error:', error);
        res.status(500).send('<h1>Connection Failed</h1><p>Failed to connect your Oura account. Please try again.</p>');
    }
});

/**
 * POST /api/auth/oura/sync
 * Manually trigger Oura data sync for a user.
 */
app.post('/api/auth/oura/sync', async (req, res) => {
    const { userId, days } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });

    try {
        const numDays = days ? parseInt(days) : 3;
        const results = [];
        
        for (let i = 0; i < numDays; i++) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            const syncRes = await OuraService.syncData(userId, dateStr, dateStr);
            results.push({ date: dateStr, ...syncRes });
        }

        res.json({ success: true, results });
    } catch (error) {
        console.error('Oura sync error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/growth/process-waitlist-nurture
 * Triggers processing of the automated waitlist nurture sequence.
 */
app.post('/api/growth/process-waitlist-nurture', async (req, res) => {
    try {
        const results = await GrowthService.processWaitlistNurture();
        res.json({ success: true, results });
    } catch (error) {
        console.error('Error processing waitlist nurture:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
/**
 * POST /api/growth/process-weekly-digests
 * Triggers processing of weekly health digests.
 */
app.post('/api/growth/process-weekly-digests', async (req, res) => {
    try {
        const results = await GrowthService.processWeeklyDigests();
        res.json({ success: true, results });
    } catch (error) {
        console.error('Error processing weekly digests:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/coaching/alerts/:userId
 * Get personalized coaching alerts for a user.
 */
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

/**
 * POST /api/coaching/generate
 * Trigger coaching alert generation for a user.
 */
app.post('/api/coaching/generate', async (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    try {
        const alerts = await CoachingEngineService.generateCoachingAlerts(userId);
        res.json({ success: true, alerts });
    } catch (error) {
        console.error('Error generating coaching alerts:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/coaching/read/:alertId
 * Mark a coaching alert as read.
 */
app.post('/api/coaching/read/:alertId', async (req, res) => {
    const { alertId } = req.params;
    try {
        const result = await CoachingEngineService.markAsRead(alertId);
        res.json(result);
    } catch (error) {
        console.error('Error marking alert as read:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * Mock health check
 */
app.get('/health', (req, res) => {
    res.send('OK');
});

app.listen(port, '0.0.0.0', () => {
    console.log(`Backend service listening at http://0.0.0.0:${port}`);
    Scheduler.init();
});
