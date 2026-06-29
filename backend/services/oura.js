const axios = require('axios');
const crypto = require('crypto');
const { encrypt, decrypt } = require('./encryption');
const DbService = require('./db');

// Oura API V2 Endpoints
const OURA_AUTH_URL = 'https://cloud.ouraring.com/oauth/authorize';
const OURA_TOKEN_URL = 'https://api.ouraring.com/oauth/token';
const OURA_BASE_URL = 'https://api.ouraring.com';

const CONFIG = {
    clientId: process.env.OURA_CLIENT_ID || 'MOCK_OURA_CLIENT_ID',
    clientSecret: process.env.OURA_CLIENT_SECRET || 'MOCK_OURA_CLIENT_SECRET',
    redirectUri: process.env.OURA_REDIRECT_URI || 'http://localhost:3000/api/auth/callback/oura',
    scopes: ['daily', 'heartrate', 'workout', 'personal']
};

/**
 * Generate the Oura Authorization URL
 */
function getAuthUrl(state) {
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: CONFIG.clientId,
        redirect_uri: CONFIG.redirectUri,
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
        code,
        grant_type: 'authorization_code',
        redirect_uri: CONFIG.redirectUri,
        client_id: CONFIG.clientId,
        client_secret: CONFIG.clientSecret
    });

    try {
        const response = await axios.post(OURA_TOKEN_URL, params.toString(), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        });
        return response.data;
    } catch (error) {
        console.error('Oura token exchange failed:', error.response ? error.response.data : error.message);
        throw error;
    }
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

    try {
        const response = await axios.post(OURA_TOKEN_URL, params.toString(), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        });
        return response.data;
    } catch (error) {
        console.error('Oura token refresh failed:', error.response ? error.response.data : error.message);
        throw error;
    }
}

/**
 * Get a valid access token for a user, refreshing if necessary.
 */
async function getValidAccessToken(userId) {
    const sql = `SELECT access_token, refresh_token, expires_at FROM integrations WHERE user_id = '${userId}' AND provider = 'oura'`;
    const rows = DbService.runSql(sql);
    
    if (rows.length === 0) {
        throw new Error('No Oura integration found for user');
    }

    const { access_token, refresh_token, expires_at } = rows[0];
    const decryptedAccessToken = decrypt(access_token);
    const decryptedRefreshToken = decrypt(refresh_token);

    // Check if expired (with 5 min buffer)
    const expiresAt = new Date(expires_at).getTime();
    if (Date.now() < expiresAt - 300000) {
        return decryptedAccessToken;
    }

    // Token is expired, refresh it
    console.log(`Oura token expired for user ${userId}, refreshing...`);
    try {
        const newTokenData = await refreshTokens(decryptedRefreshToken);
        await saveIntegration(userId, newTokenData);
        return newTokenData.access_token;
    } catch (error) {
        console.error(`Failed to refresh Oura token for user ${userId}:`, error.message);
        // Mark integration as inactive or error?
        const updateSql = `UPDATE integrations SET status = 'error' WHERE user_id = '${userId}' AND provider = 'oura'`;
        DbService.runSql(updateSql);
        throw error;
    }
}

/**
 * Save Integration to team-db
 */
async function saveIntegration(userId, tokenData) {
    const { access_token, refresh_token, expires_in } = tokenData;
    const expiresAt = new Date(Date.now() + (expires_in || 3600) * 1000).toISOString();
    const id = crypto.randomUUID();

    // Encrypt tokens before saving
    const encryptedAccessToken = encrypt(access_token);
    const encryptedRefreshToken = refresh_token ? encrypt(refresh_token) : null;

    try {
        // Delete existing integration
        const deleteSql = `DELETE FROM integrations WHERE user_id = '${userId}' AND provider = 'oura'`;
        DbService.runSql(deleteSql);

        // Insert new record
        const insertSql = `
            INSERT INTO integrations (id, user_id, provider, provider_user_id, access_token, refresh_token, expires_at, scopes, status)
            VALUES ('${id}', '${userId}', 'oura', 'OURA_USER', '${encryptedAccessToken}', ${encryptedRefreshToken ? `'${encryptedRefreshToken}'` : 'NULL'}, '${expiresAt}', '${JSON.stringify(CONFIG.scopes)}', 'active')
        `;
        DbService.runSql(insertSql);
        return true;
    } catch (error) {
        console.error('Error saving Oura integration:', error.message);
        return false;
    }
}

/**
 * Fetch Daily Sleep Data
 */
async function fetchSleepData(accessToken, startDate, endDate) {
    if (CONFIG.clientId === 'MOCK_OURA_CLIENT_ID') {
        return getMockSleepData(startDate, endDate);
    }

    try {
        const response = await axios.get(`${OURA_BASE_URL}/v2/usercollection/daily_sleep`, {
            params: { start_date: startDate, end_date: endDate },
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        // Convert seconds to minutes as per roadmap
        return response.data.data.map(item => ({
            ...item,
            total_sleep_duration: Math.round(item.total_sleep_duration / 60)
        }));
    } catch (error) {
        console.error('Error fetching Oura sleep data:', error.message);
        return [];
    }
}

/**
 * Fetch Heart Rate Data
 */
async function fetchHeartRateData(accessToken, startDatetime, endDatetime) {
    if (CONFIG.clientId === 'MOCK_OURA_CLIENT_ID') {
        return getMockHeartRateData(startDatetime, endDatetime);
    }

    try {
        const response = await axios.get(`${OURA_BASE_URL}/v2/usercollection/heartrate`, {
            params: { start_datetime: startDatetime, end_datetime: endDatetime },
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.data;
    } catch (error) {
        console.error('Error fetching Oura heart rate data:', error.message);
        return [];
    }
}

/**
 * Fetch Daily Activity (Steps)
 */
async function fetchActivityData(accessToken, startDate, endDate) {
    if (CONFIG.clientId === 'MOCK_OURA_CLIENT_ID') {
        return [{ day: startDate, steps: 8000 }];
    }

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
 * Fetch Readiness Data
 */
async function fetchReadinessData(accessToken, startDate, endDate) {
    if (CONFIG.clientId === 'MOCK_OURA_CLIENT_ID') {
        return [{ day: startDate, score: 85 }];
    }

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
 * Fetch Workout Data
 */
async function fetchWorkoutData(accessToken, startDate, endDate) {
    if (CONFIG.clientId === 'MOCK_OURA_CLIENT_ID') {
        return [{
            activity_type: 'running',
            duration_seconds: 1800,
            calories: 300,
            start_datetime: startDate + 'T08:00:00Z'
        }];
    }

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
 * Mock Data Generators
 */
function getMockSleepData(startDate, endDate) {
    return [{
        day: startDate || new Date().toISOString().split('T')[0],
        total_sleep_duration: 450, // 7.5 hours in minutes (27000 / 60)
        rem_sleep_duration: 90,
        deep_sleep_duration: 60,
        light_sleep_duration: 300
    }];
}

function getMockHeartRateData(startDatetime, endDatetime) {
    return [{
        bpm: 65,
        source: 'awake',
        timestamp: startDatetime || new Date().toISOString()
    }];
}

/**
 * Sync Oura Data for a user for a specific date range.
 */
async function syncData(userId, startDate, endDate) {
    try {
        const accessToken = await getValidAccessToken(userId);
        
        // Fetch Oura Scores
        const sleepData = await fetchSleepData(accessToken, startDate, endDate);
        const activityData = await fetchActivityData(accessToken, startDate, endDate);
        const readinessData = await fetchReadinessData(accessToken, startDate, endDate);

        // Store Scores in health_metrics
        for (const item of sleepData) {
            if (item.score) {
                const sql = `INSERT INTO health_metrics (user_id, type, value, unit, source, timestamp)
                             VALUES ('${userId}', 'oura_sleep_score', ${item.score}, 'score', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(sql);
            }
            // Also store duration for fallback
            const durationSql = `INSERT INTO health_metrics (user_id, type, value, unit, source, timestamp)
                                 VALUES ('${userId}', 'sleep_duration', ${item.total_sleep_duration}, 'minutes', 'oura', '${item.day}T00:00:00Z')`;
            DbService.runSql(durationSql);
        }

        for (const item of activityData) {
            if (item.score) {
                const sql = `INSERT INTO health_metrics (user_id, type, value, unit, source, timestamp)
                             VALUES ('${userId}', 'oura_activity_score', ${item.score}, 'score', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(sql);
            }
            if (item.steps) {
                const stepsSql = `INSERT INTO health_metrics (user_id, type, value, unit, source, timestamp)
                                 VALUES ('${userId}', 'steps', ${item.steps}, 'steps', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(stepsSql);
            }
        }

        for (const item of readinessData) {
            if (item.score) {
                const sql = `INSERT INTO health_metrics (user_id, type, value, unit, source, timestamp)
                             VALUES ('${userId}', 'oura_readiness_score', ${item.score}, 'score', 'oura', '${item.day}T00:00:00Z')`;
                DbService.runSql(sql);
            }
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
    fetchSleepData,
    fetchHeartRateData,
    fetchActivityData,
    fetchReadinessData,
    fetchWorkoutData,
    getValidAccessToken,
    syncData
};
