const axios = require('axios');
const crypto = require('crypto');
const { execSync } = require('child_process');
const DbService = require('./db');
const { encrypt, decrypt } = require('./encryption');

const OURA_AUTH_URL = 'https://cloud.ouraring.com/oauth/authorize';
const OURA_TOKEN_URL = 'https://api.ouraring.com/oauth/token';
const OURA_BASE_URL = 'https://api.ouraring.com';

const CONFIG = {
    clientId: process.env.OURA_CLIENT_ID || 'MOCK_CLIENT_ID',
    clientSecret: process.env.OURA_CLIENT_SECRET || 'MOCK_CLIENT_SECRET',
    redirectUri: process.env.OURA_REDIRECT_URI || 'http://localhost:3000/api/auth/callback/oura',
    scopes: ['personal', 'daily', 'heartrate', 'workout', 'tag']
};

/**
 * Generate the Oura Authorization URL
 */
function getAuthUrl(state) {
    const params = new URLSearchParams({
        client_id: CONFIG.clientId,
        redirect_uri: CONFIG.redirectUri,
        response_type: 'code',
        scope: CONFIG.scopes.join(' '),
        state: state
    });
    return `${OURA_AUTH_URL}?${params.toString()}`;
}

/**
 * Exchange Authorization Code for Tokens
 */
async function exchangeCodeForTokens(code) {
    const params = new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        client_id: CONFIG.clientId,
        client_secret: CONFIG.clientSecret,
        redirect_uri: CONFIG.redirectUri
    });

    const response = await axios.post(OURA_TOKEN_URL, params.toString(), {
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        }
    });

    return response.data;
}

/**
 * Refresh Access Token
 */
async function refreshTokens(refreshToken) {
    const params = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: CONFIG.clientId,
        client_secret: CONFIG.clientSecret
    });

    const response = await axios.post(OURA_TOKEN_URL, params.toString(), {
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        }
    });

    return response.data;
}

/**
 * Save Integration to team-db (Unified Schema)
 */
function saveIntegration(userId, tokenData) {
    const { access_token, refresh_token, expires_in } = tokenData;
    const expiresAt = new Date(Date.now() + expires_in * 1000).toISOString();
    const id = crypto.randomUUID();

    const encryptedAccessToken = encrypt(access_token);
    const encryptedRefreshToken = encrypt(refresh_token);

    try {
        const deleteSql = `DELETE FROM integrations WHERE user_id = '${userId}' AND provider = 'oura'`;
        DbService.runSql(deleteSql);

        const insertSql = `
            INSERT INTO integrations (id, user_id, provider, access_token, refresh_token, expires_at, scopes, status)
            VALUES ('${id}', '${userId}', 'oura', '${encryptedAccessToken}', '${encryptedRefreshToken}', '${expiresAt}', '${JSON.stringify(CONFIG.scopes)}', 'active')
        `;
        DbService.runSql(insertSql);
        return true;
    } catch (error) {
        console.error('Error saving integration:', error.message);
        return false;
    }
}

/**
 * Get Valid Access Token for User
 */
async function getValidAccessToken(userId) {
    const sql = `SELECT * FROM integrations WHERE user_id = '${userId}' AND provider = 'oura'`;
    const rows = DbService.runSql(sql);

    if (rows.length === 0) throw new Error('Oura integration not found');

    const integration = rows[0];
    const expiresAt = new Date(integration.expires_at);

    if (expiresAt < new Date()) {
        const refreshToken = decrypt(integration.refresh_token);
        const tokenData = await refreshTokens(refreshToken);
        await saveIntegration(userId, tokenData);
        return tokenData.access_token;
    }

    return decrypt(integration.access_token);
}

/**
 * Fetch Sleep Data from Oura
 */
async function fetchSleepData(accessToken, startDate, endDate) {
    try {
        const response = await axios.get(`${OURA_BASE_URL}/v2/usercollection/daily_sleep`, {
            params: { start_date: startDate, end_date: endDate },
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.data;
    } catch (error) {
        console.error('Error fetching Oura sleep data:', error.message);
        return [];
    }
}

/**
 * Fetch Activity Data from Oura
 */
async function fetchActivityData(accessToken, startDate, endDate) {
    try {
        const response = await axios.get(`${OURA_BASE_URL}/v2/usercollection/daily_activity`, {
            params: { start_date: startDate, end_date: endDate },
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.data;
    } catch (error) {
        console.error('Error fetching Oura activity data:', error.message);
        return [];
    }
}

/**
 * Fetch Readiness Data from Oura
 */
async function fetchReadinessData(accessToken, startDate, endDate) {
    try {
        const response = await axios.get(`${OURA_BASE_URL}/v2/usercollection/daily_readiness`, {
            params: { start_date: startDate, end_date: endDate },
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.data;
    } catch (error) {
        console.error('Error fetching Oura readiness data:', error.message);
        return [];
    }
}

/**
 * Fetch Workout Data from Oura
 */
async function fetchWorkoutData(accessToken, startDate, endDate) {
    try {
        const response = await axios.get(`${OURA_BASE_URL}/v2/usercollection/workout`, {
            params: { start_date: startDate, end_date: endDate },
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.data;
    } catch (error) {
        console.error('Error fetching Oura workout data:', error.message);
        return [];
    }
}

/**
 * Sync Oura Data
 */
async function syncData(userId, startDate, endDate) {
    try {
        const accessToken = await getValidAccessToken(userId);

        // 1. Fetch Oura Scores & Metrics
        const sleepData = await fetchSleepData(accessToken, startDate, endDate);
        const activityData = await fetchActivityData(accessToken, startDate, endDate);
        const readinessData = await fetchReadinessData(accessToken, startDate, endDate);
        const workoutData = await fetchWorkoutData(accessToken, startDate, endDate);

        // 2. Store Health Metrics
        for (const item of sleepData) {
            if (item.score) {
                const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                             VALUES ('${crypto.randomUUID()}', '${userId}', 'oura_sleep_score', ${item.score}, 'score', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(sql);
            }
            if (item.total_sleep_duration) {
                const durationSql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                                     VALUES ('${crypto.randomUUID()}', '${userId}', 'sleep_duration', ${item.total_sleep_duration / 60}, 'minutes', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(durationSql);
            }
        }

        for (const item of activityData) {
            if (item.score) {
                const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                             VALUES ('${crypto.randomUUID()}', '${userId}', 'oura_activity_score', ${item.score}, 'score', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(sql);
            }
            if (item.steps) {
                const stepsSql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                                 VALUES ('${crypto.randomUUID()}', '${userId}', 'steps', ${item.steps}, 'steps', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(stepsSql);
            }
            if (item.active_calories) {
                const calSql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                               VALUES ('${crypto.randomUUID()}', '${userId}', 'calories_burned', ${item.active_calories}, 'kcal', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(calSql);
            }
        }

        for (const item of readinessData) {
            if (item.score) {
                const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                             VALUES ('${crypto.randomUUID()}', '${userId}', 'oura_readiness_score', ${item.score}, 'score', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(sql);
            }
        }

        // 3. Store Activities (Workouts)
        for (const item of workoutData) {
            const sql = `INSERT INTO activities (id, user_id, activity_type, start_time, end_time, duration_seconds, distance_meters, calories, source, raw_data)
                         VALUES ('${crypto.randomUUID()}', '${userId}', '${item.activity}', '${item.start_datetime}', '${item.end_datetime}', 
                         ${item.calories}, ${item.distance || 0}, ${item.calories}, 'oura', '${JSON.stringify(item)}')`;
            DbService.runSql(sql);
        }

        return { success: true };
    } catch (error) {
        console.error(`Oura sync failed for user ${userId}:`, error.message);
        return { success: false, error: error.message };
    }
}

module.exports = {
    getAuthUrl,
    exchangeCodeForTokens,
    refreshTokens,
    saveIntegration,
    getValidAccessToken,
    syncData
};
