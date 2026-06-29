const axios = require('axios');
const crypto = require('crypto');
const { execSync } = require('child_process');
const DbService = require('./db');
const { encrypt, decrypt } = require('./encryption');

const FITBIT_AUTH_URL = 'https://www.fitbit.com/oauth2/authorize';
const FITBIT_TOKEN_URL = 'https://api.fitbit.com/oauth2/token';
const FITBIT_BASE_URL = 'https://api.fitbit.com/1';

const CONFIG = {
    clientId: process.env.FITBIT_CLIENT_ID || 'MOCK_CLIENT_ID',
    clientSecret: process.env.FITBIT_CLIENT_SECRET || 'MOCK_CLIENT_SECRET',
    redirectUri: process.env.FITBIT_REDIRECT_URI || 'http://localhost:3000/api/auth/callback/fitbit',
    scopes: ['activity', 'heartrate', 'sleep', 'profile', 'weight', 'nutrition']
};

/**
 * Generate the Fitbit Authorization URL
 */
function getAuthUrl(state) {
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: CONFIG.clientId,
        redirect_uri: CONFIG.redirectUri,
        scope: CONFIG.scopes.join(' '),
        state: state
    });
    return `${FITBIT_AUTH_URL}?${params.toString()}`;
}

/**
 * Exchange Authorization Code for Tokens
 */
async function exchangeCodeForTokens(code) {
    const authHeader = Buffer.from(`${CONFIG.clientId}:${CONFIG.clientSecret}`).toString('base64');
    const params = new URLSearchParams({
        code,
        grant_type: 'authorization_code',
        redirect_uri: CONFIG.redirectUri
    });
    const response = await axios.post(FITBIT_TOKEN_URL, params.toString(), {
        headers: {
            'Authorization': `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded'
        }
    });
    return response.data;
}

/**
 * Refresh Access Token
 */
async function refreshTokens(refreshToken) {
    const authHeader = Buffer.from(`${CONFIG.clientId}:${CONFIG.clientSecret}`).toString('base64');
    const params = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken
    });
    const response = await axios.post(FITBIT_TOKEN_URL, params.toString(), {
        headers: {
            'Authorization': `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded'
        }
    });
    return response.data;
}

/**
 * Save Integration to team-db (Unified Schema)
 */
function saveIntegration(userId, tokenData) {
    const { access_token, refresh_token, expires_in, user_id: providerUserId, scope } = tokenData;
    const expiresAt = new Date(Date.now() + expires_in * 1000).toISOString();
    const scopes = scope.split(' ');
    const id = crypto.randomUUID();

    // Encrypt tokens before saving
    const encryptedAccessToken = encrypt(access_token);
    const encryptedRefreshToken = encrypt(refresh_token);

    try {
        const deleteSql = `DELETE FROM integrations WHERE user_id = '${userId}' AND provider = 'fitbit'`;
        DbService.runSql(deleteSql);

        const insertSql = `
            INSERT INTO integrations (id, user_id, provider, provider_user_id, access_token, refresh_token, expires_at, scopes, status)
            VALUES ('${id}', '${userId}', 'fitbit', '${providerUserId}', '${encryptedAccessToken}', '${encryptedRefreshToken}', '${expiresAt}', '${JSON.stringify(scopes)}', 'active')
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
    const sql = `SELECT * FROM integrations WHERE user_id = '${userId}' AND provider = 'fitbit'`;
    const rows = DbService.runSql(sql);

    if (rows.length === 0) throw new Error('Fitbit integration not found');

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
 * Fetch Sleep Data from Fitbit
 */
async function fetchSleep(accessToken, date) {
    try {
        const response = await axios.get(`${FITBIT_BASE_URL}/user/-/sleep/date/${date}.json`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.sleep || [];
    } catch (error) {
        console.error('Error fetching Fitbit sleep data:', error.message);
        return [];
    }
}

/**
 * Fetch Activity Data (Steps)
 */
async function fetchSteps(accessToken, date) {
    try {
        const response = await axios.get(`${FITBIT_BASE_URL}/user/-/activities/date/${date}.json`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.summary?.steps || 0;
    } catch (error) {
        console.error('Error fetching Fitbit steps:', error.message);
        return 0;
    }
}

/**
 * Fetch Heart Rate (Resting)
 */
async function fetchRestingHeartRate(accessToken, date) {
    try {
        const response = await axios.get(`${FITBIT_BASE_URL}/user/-/activities/heart/date/${date}/1d.json`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        const heartRates = response.data['activities-heart'];
        return heartRates?.[0]?.value?.restingHeartRate || null;
    } catch (error) {
        console.error('Error fetching Fitbit heart rate:', error.message);
        return null;
    }
}

/**
 * Fetch HRV
 */
async function fetchHRV(accessToken, date) {
    try {
        // HRV is available to some Fitbit users, but might return 404 or empty if not supported
        const response = await axios.get(`${FITBIT_BASE_URL}/user/-/hrv/date/${date}.json`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.hrv?.[0]?.value?.dailyRmssd || null;
    } catch (error) {
        // Silence HRV errors as it's often not available for all users/devices
        return null;
    }
}

/**
 * Fetch Weight
 */
async function fetchWeight(accessToken, date) {
    try {
        const response = await axios.get(`${FITBIT_BASE_URL}/user/-/body/log/weight/date/${date}.json`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        return response.data.weight?.[0]?.weight || null;
    } catch (error) {
        return null;
    }
}

/**
 * Sync Fitbit Data
 */
async function syncData(userId, startDate, endDate) {
    try {
        const accessToken = await getValidAccessToken(userId);
        
        const start = new Date(startDate);
        const end = new Date(endDate);

        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toISOString().split('T')[0];
            
            // Sync Sleep
            const sleepItems = await fetchSleep(accessToken, dateStr);
            for (const item of sleepItems) {
                const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                             VALUES ('${crypto.randomUUID()}', '${userId}', 'sleep_duration', ${item.duration / 60000}, 'minutes', 'fitbit', '${item.startTime}Z')`;
                DbService.runSql(sql);
                
                if (item.efficiency) {
                    const efficiencySql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                                         VALUES ('${crypto.randomUUID()}', '${userId}', 'sleep_efficiency', ${item.efficiency}, 'percentage', 'fitbit', '${item.startTime}Z')`;
                    DbService.runSql(efficiencySql);
                }
            }

            // Sync Steps
            const steps = await fetchSteps(accessToken, dateStr);
            if (steps > 0) {
                const stepsSql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                                 VALUES ('${crypto.randomUUID()}', '${userId}', 'steps', ${steps}, 'steps', 'fitbit', '${dateStr}T00:00:00Z')`;
                DbService.runSql(stepsSql);
            }

            // Sync Resting Heart Rate
            const restingHR = await fetchRestingHeartRate(accessToken, dateStr);
            if (restingHR) {
                const hrSql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                             VALUES ('${crypto.randomUUID()}', '${userId}', 'resting_heart_rate', ${restingHR}, 'bpm', 'fitbit', '${dateStr}T00:00:00Z')`;
                DbService.runSql(hrSql);
            }

            // Sync HRV
            const hrv = await fetchHRV(accessToken, dateStr);
            if (hrv) {
                const hrvSql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                               VALUES ('${crypto.randomUUID()}', '${userId}', 'hrv', ${hrv}, 'ms', 'fitbit', '${dateStr}T00:00:00Z')`;
                DbService.runSql(hrvSql);
            }

            // Sync Weight
            const weight = await fetchWeight(accessToken, dateStr);
            if (weight) {
                const weightSql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp)
                                  VALUES ('${crypto.randomUUID()}', '${userId}', 'weight', ${weight}, 'kg', 'fitbit', '${dateStr}T00:00:00Z')`;
                DbService.runSql(weightSql);
            }
        }

        return { success: true };
    } catch (error) {
        console.error(`Fitbit sync failed for user ${userId}:`, error.message);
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
