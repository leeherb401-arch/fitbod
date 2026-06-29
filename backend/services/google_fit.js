const axios = require('axios');
const crypto = require('crypto');
const { execSync } = require('child_process');
const DbService = require('./db');
const { encrypt, decrypt } = require('./encryption');

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_FIT_BASE_URL = 'https://www.googleapis.com/fitness/v1/users/me';

const CONFIG = {
    clientId: process.env.GOOGLE_CLIENT_ID || 'MOCK_CLIENT_ID',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'MOCK_CLIENT_SECRET',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/auth/callback/google-fit',
    scopes: [
        'https://www.googleapis.com/auth/fitness.activity.read',
        'https://www.googleapis.com/auth/fitness.body.read',
        'https://www.googleapis.com/auth/fitness.heart_rate.read',
        'https://www.googleapis.com/auth/fitness.sleep.read',
        'email',
        'profile'
    ]
};

/**
 * Generate the Google Fit Authorization URL
 */
function getAuthUrl(state) {
    const params = new URLSearchParams({
        client_id: CONFIG.clientId,
        redirect_uri: CONFIG.redirectUri,
        response_type: 'code',
        scope: CONFIG.scopes.join(' '),
        state: state,
        access_type: 'offline',
        prompt: 'consent'
    });
    return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

/**
 * Exchange Authorization Code for Tokens
 */
async function exchangeCodeForTokens(code) {
    const params = new URLSearchParams({
        code,
        client_id: CONFIG.clientId,
        client_secret: CONFIG.clientSecret,
        redirect_uri: CONFIG.redirectUri,
        grant_type: 'authorization_code'
    });
    const response = await axios.post(GOOGLE_TOKEN_URL, params.toString(), {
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
        client_id: CONFIG.clientId,
        client_secret: CONFIG.clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
    });
    const response = await axios.post(GOOGLE_TOKEN_URL, params.toString(), {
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
    const { access_token, refresh_token, expires_in, scope } = tokenData;
    const expiresAt = new Date(Date.now() + expires_in * 1000).toISOString();
    const id = crypto.randomUUID();

    // Encrypt tokens before saving
    const encryptedAccessToken = encrypt(access_token);
    const encryptedRefreshToken = encrypt(refresh_token);

    try {
        const deleteSql = `DELETE FROM integrations WHERE user_id = '${userId}' AND provider = 'google_fit'`;
        DbService.runSql(deleteSql);

        const insertSql = `
            INSERT INTO integrations (id, user_id, provider, access_token, refresh_token, expires_at, scopes, status)
            VALUES ('${id}', '${userId}', 'google_fit', '${encryptedAccessToken}', '${encryptedRefreshToken}', '${expiresAt}', '${JSON.stringify(scope.split(' '))}', 'active')
        `;
        DbService.runSql(insertSql);
        return true;
    } catch (error) {
        console.error('Error saving Google Fit integration:', error.message);
        return false;
    }
}

/**
 * Get Valid Access Token for User
 */
async function getValidAccessToken(userId) {
    const sql = `SELECT * FROM integrations WHERE user_id = '${userId}' AND provider = 'google_fit'`;
    const rows = DbService.runSql(sql);

    if (rows.length === 0) throw new Error('Google Fit integration not found');

    const integration = rows[0];
    const expiresAt = new Date(integration.expires_at);

    if (expiresAt < new Date()) {
        const refreshToken = decrypt(integration.refresh_token);
        const tokenData = await refreshTokens(refreshToken);
        if (!tokenData.refresh_token) tokenData.refresh_token = refreshToken;
        await saveIntegration(userId, tokenData);
        return tokenData.access_token;
    }

    return decrypt(integration.access_token);
}

/**
 * Fetch Aggregate Data from Google Fit
 */
async function fetchAggregateData(accessToken, dataType, startTimeMillis, endTimeMillis) {
    try {
        const response = await axios.post(`${GOOGLE_FIT_BASE_URL}/dataset:aggregate`, {
            aggregateBy: [{ dataTypeName: dataType }],
            bucketByTime: { durationMillis: endTimeMillis - startTimeMillis },
            startTimeMillis,
            endTimeMillis
        }, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.bucket || [];
    } catch (error) {
        console.error(`Error fetching Google Fit data (${dataType}):`, error.message);
        return [];
    }
}

/**
 * Fetch Sleep Data from Google Fit (Sessions)
 */
async function fetchSleepSessions(accessToken, startTimeMillis, endTimeMillis) {
    try {
        const response = await axios.get(`${GOOGLE_FIT_BASE_URL}/sessions`, {
            params: {
                startTime: new Date(startTimeMillis).toISOString(),
                endTime: new Date(endTimeMillis).toISOString(),
                activityType: 72 // Sleep activity type
            },
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.session || [];
    } catch (error) {
        console.error('Error fetching Google Fit sleep sessions:', error.message);
        return [];
    }
}

/**
 * Sync Google Fit Data
 */
async function syncData(userId, startDate, endDate) {
    try {
        const accessToken = await getValidAccessToken(userId);
        const startTimeMillis = new Date(startDate).getTime();
        const endTimeMillis = new Date(endDate).getTime() + (24 * 60 * 60 * 1000) - 1; // End of day

        // Sync Steps
        const stepsBuckets = await fetchAggregateData(accessToken, 'com.google.step_count.delta', startTimeMillis, endTimeMillis);
        for (const bucket of stepsBuckets) {
            for (const dataset of bucket.dataset) {
                for (const point of dataset.point) {
                    const steps = point.value[0].intVal;
                    const timestamp = new Date(parseInt(point.startTimeNanos) / 1000000).toISOString();
                    const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                                 VALUES ('${crypto.randomUUID()}', '${userId}', 'steps', ${steps}, 'steps', 'google_fit', '${timestamp}')`;
                    DbService.runSql(sql);
                }
            }
        }

        // Sync Heart Rate
        const hrBuckets = await fetchAggregateData(accessToken, 'com.google.heart_rate.bpm', startTimeMillis, endTimeMillis);
        for (const bucket of hrBuckets) {
            for (const dataset of bucket.dataset) {
                for (const point of dataset.point) {
                    const bpm = point.value[0].fpVal;
                    const timestamp = new Date(parseInt(point.startTimeNanos) / 1000000).toISOString();
                    const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                                 VALUES ('${crypto.randomUUID()}', '${userId}', 'heart_rate', ${bpm}, 'bpm', 'google_fit', '${timestamp}')`;
                    DbService.runSql(sql);
                }
            }
        }

        // Sync Sleep
        const sleepSessions = await fetchSleepSessions(accessToken, startTimeMillis, endTimeMillis);
        for (const session of sleepSessions) {
            const durationMinutes = (parseInt(session.endTimeMillis) - parseInt(session.startTimeMillis)) / 60000;
            const timestamp = new Date(parseInt(session.startTimeMillis)).toISOString();
            const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                         VALUES ('${crypto.randomUUID()}', '${userId}', 'sleep_duration', ${durationMinutes}, 'minutes', 'google_fit', '${timestamp}')`;
            DbService.runSql(sql);
        }

        return { success: true };
    } catch (error) {
        console.error(`Google Fit sync failed for user ${userId}:`, error.message);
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
