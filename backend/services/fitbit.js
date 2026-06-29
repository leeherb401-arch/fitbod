const axios = require('axios');
const { execSync } = require('child_process');
const crypto = require('crypto');
const { encrypt, decrypt } = require('./encryption');

const FITBIT_AUTH_URL = 'https://www.fitbit.com/oauth2/authorize';
const FITBIT_TOKEN_URL = 'https://api.fitbit.com/oauth2/token';

const CONFIG = {
    clientId: process.env.FITBIT_CLIENT_ID || 'MOCK_CLIENT_ID',
    clientSecret: process.env.FITBIT_CLIENT_SECRET || 'MOCK_CLIENT_SECRET',
    redirectUri: process.env.FITBIT_REDIRECT_URI || 'http://localhost:3000/api/auth/callback/fitbit',
    scopes: ['activity', 'heartrate', 'sleep', 'profile', 'weight']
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
        // Delete existing integration for this user/provider first to handle UNIQUE constraint
        const deleteSql = `DELETE FROM integrations WHERE user_id = '${userId}' AND provider = 'fitbit'`;
        execSync(`team-db "${deleteSql.replace(/"/g, '\\"')}"`);

        // Insert new record
        const insertSql = `
            INSERT INTO integrations (id, user_id, provider, provider_user_id, access_token, refresh_token, expires_at, scopes, status)
            VALUES ('${id}', '${userId}', 'fitbit', '${providerUserId}', '${encryptedAccessToken}', '${encryptedRefreshToken}', '${expiresAt}', '${JSON.stringify(scopes)}', 'active')
        `;
        execSync(`team-db "${insertSql.replace(/"/g, '\\"')}"`);
        return true;
    } catch (error) {
        console.error('Error saving integration:', error.message);
        return false;
    }
}

module.exports = {
    getAuthUrl,
    exchangeCodeForTokens,
    refreshTokens,
    saveIntegration
};
