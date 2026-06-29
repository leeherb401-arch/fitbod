const axios = require('axios');
const { execSync } = require('child_process');
const crypto = require('crypto');
const { encrypt } = require('./encryption');

// Garmin Health API OAuth 2.0 Endpoints (Placeholders or standard ones if available)
const GARMIN_AUTH_URL = 'https://connect.garmin.com/oauthConfirm';
const GARMIN_TOKEN_URL = 'https://connectapi.garmin.com/oauth-service/oauth/token';

const CONFIG = {
    clientId: process.env.GARMIN_CLIENT_ID || 'MOCK_GARMIN_CLIENT_ID',
    clientSecret: process.env.GARMIN_CLIENT_SECRET || 'MOCK_GARMIN_CLIENT_SECRET',
    redirectUri: process.env.GARMIN_REDIRECT_URI || 'http://localhost:3000/api/auth/callback/garmin',
    scopes: ['DAILY_SUMMARIES', 'ACTIVITIES', 'SLEEP', 'WEIGHT']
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
    // Note: Garmin often requires Basic Auth header with Client ID and Secret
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
        execSync(`team-db "${deleteSql.replace(/"/g, '\\"')}"`);

        // Insert new record
        const insertSql = `
            INSERT INTO integrations (id, user_id, provider, provider_user_id, access_token, refresh_token, expires_at, scopes, status)
            VALUES ('${id}', '${userId}', 'garmin', '${providerUserId || 'GARMIN_USER'}', '${encryptedAccessToken}', ${encryptedRefreshToken ? `'${encryptedRefreshToken}'` : 'NULL'}, '${expiresAt}', '${JSON.stringify(scope ? scope.split(' ') : CONFIG.scopes)}', 'active')
        `;
        execSync(`team-db "${insertSql.replace(/"/g, '\\"')}"`);
        return true;
    } catch (error) {
        console.error('Error saving Garmin integration:', error.message);
        return false;
    }
}

module.exports = {
    getAuthUrl,
    exchangeCodeForTokens,
    refreshTokens,
    saveIntegration
};
