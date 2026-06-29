const axios = require('axios');
const crypto = require('crypto');
const { execSync } = require('child_process');
const DbService = require('./db');
const { encrypt, decrypt } = require('./encryption');

const GARMIN_AUTH_URL = 'https://connect.garmin.com/oauth2/authorize';
const GARMIN_TOKEN_URL = 'https://connect.garmin.com/oauth2/token';
const GARMIN_BASE_URL = 'https://apis.garmin.com/wellness-api/rest';

const CONFIG = {
    clientId: process.env.GARMIN_CLIENT_ID || 'MOCK_CLIENT_ID',
    clientSecret: process.env.GARMIN_CLIENT_SECRET || 'MOCK_CLIENT_SECRET',
    redirectUri: process.env.GARMIN_REDIRECT_URI || 'http://localhost:3000/api/auth/callback/garmin',
    scopes: ['READ_ACTIVITY', 'READ_SLEEP', 'READ_HEART_RATE']
};

/**
 * Generate the Garmin Authorization URL
 */
function getAuthUrl(state) {
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: CONFIG.clientId,
        redirect_uri: CONFIG.redirectUri,
        scope: CONFIG.scopes.join(' '),
        state: state
    });
    return `${GARMIN_AUTH_URL}?${params.toString()}`;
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
    try {
        const response = await axios.post(GARMIN_TOKEN_URL, params.toString(), {
            headers: {
                'Authorization': `Basic ${authHeader}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        });
        return response.data;
    } catch (error) {
        console.error('Garmin token exchange failed:', error.response ? error.response.data : error.message);
        throw error;
    }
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
    const response = await axios.post(GARMIN_TOKEN_URL, params.toString(), {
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
    const { access_token, refresh_token, expires_in, userId: providerUserId, scope } = tokenData;
    const expiresAt = new Date(Date.now() + (expires_in || 3600) * 1000).toISOString();
    const id = crypto.randomUUID();

    // Encrypt tokens before saving
    const encryptedAccessToken = encrypt(access_token);
    const encryptedRefreshToken = refresh_token ? encrypt(refresh_token) : null;

    try {
        // Delete existing integration for this user/provider first
        const deleteSql = `DELETE FROM integrations WHERE user_id = '${userId}' AND provider = 'garmin'`;
        DbService.runSql(deleteSql);

        // Insert new record
        const insertSql = `
            INSERT INTO integrations (id, user_id, provider, provider_user_id, access_token, refresh_token, expires_at, scopes, status)
            VALUES ('${id}', '${userId}', 'garmin', '${providerUserId || 'GARMIN_USER'}', '${encryptedAccessToken}', ${encryptedRefreshToken ? `'${encryptedRefreshToken}'` : 'NULL'}, '${expiresAt}', '${JSON.stringify(scope ? scope.split(' ') : CONFIG.scopes)}', 'active')
        `;
        DbService.runSql(insertSql);
        return true;
    } catch (error) {
        console.error('Error saving Garmin integration:', error.message);
        return false;
    }
}

/**
 * Get Valid Access Token for User
 */
async function getValidAccessToken(userId) {
    const sql = `SELECT * FROM integrations WHERE user_id = '${userId}' AND provider = 'garmin'`;
    const rows = DbService.runSql(sql);

    if (rows.length === 0) throw new Error('Garmin integration not found');

    const integration = rows[0];
    const expiresAt = new Date(integration.expires_at);

    if (expiresAt < new Date() && integration.refresh_token) {
        const refreshToken = decrypt(integration.refresh_token);
        const tokenData = await refreshTokens(refreshToken);
        await saveIntegration(userId, tokenData);
        return tokenData.access_token;
    }

    return decrypt(integration.access_token);
}

/**
 * Sync Garmin Data
 * Note: Garmin API is typically asynchronous (ping/pull or webhook).
 * This function initiates a backfill request for the specified range.
 */
async function syncData(userId, startDate, endDate) {
    try {
        const accessToken = await getValidAccessToken(userId);
        
        // Mocking the initiation of a pull request
        console.log(`Initiating Garmin backfill for user ${userId} from ${startDate} to ${endDate}`);
        
        // In a real implementation, you'd call:
        // await axios.get(`${GARMIN_BASE_URL}/backfill/sleep?summaryStartTimeInSeconds=${start}&summaryEndTimeInSeconds=${end}`)
        
        return { success: true, message: 'Backfill initiated' };
    } catch (error) {
        console.error(`Garmin sync failed for user ${userId}:`, error.message);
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
