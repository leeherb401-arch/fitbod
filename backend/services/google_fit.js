const axios = require('axios');
const { execSync } = require('child_process');
const crypto = require('crypto');
const { encrypt } = require('./encryption');

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

const CONFIG = {
    clientId: process.env.GOOGLE_CLIENT_ID || 'MOCK_GOOGLE_CLIENT_ID',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'MOCK_GOOGLE_CLIENT_SECRET',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/auth/callback/google',
    scopes: [
        'https://www.googleapis.com/auth/fitness.activity.read',
        'https://www.googleapis.com/auth/fitness.body.read',
        'https://www.googleapis.com/auth/fitness.location.read',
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
        // Delete existing integration for this user/provider first
        const deleteSql = `DELETE FROM integrations WHERE user_id = '${userId}' AND provider = 'google_fit'`;
        execSync(`team-db "${deleteSql.replace(/"/g, '\\"')}"`);

        // Insert new record
        const insertSql = `
            INSERT INTO integrations (id, user_id, provider, access_token, refresh_token, expires_at, scopes, status)
            VALUES ('${id}', '${userId}', 'google_fit', '${encryptedAccessToken}', '${encryptedRefreshToken}', '${expiresAt}', '${JSON.stringify(scope.split(' '))}', 'active')
        `;
        execSync(`team-db "${insertSql.replace(/"/g, '\\"')}"`);
        return true;
    } catch (error) {
        console.error('Error saving Google Fit integration:', error.message);
        return false;
    }
}

module.exports = {
    getAuthUrl,
    exchangeCodeForTokens,
    refreshTokens,
    saveIntegration
};
