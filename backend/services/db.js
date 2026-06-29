const { execSync } = require('child_process');

class DbService {
    static runSql(sql) {
        let attempts = 0;
        const maxAttempts = 3;
        
        while (attempts < maxAttempts) {
            try {
                const result = execSync(`team-db "${sql.replace(/"/g, '\\"')}"`).toString();
                return JSON.parse(result);
            } catch (e) {
                attempts++;
                if (e.message.includes('Locked') || e.message.includes('Locking error')) {
                    if (attempts < maxAttempts) {
                        const delay = Math.floor(Math.random() * 500) + 100;
                        execSync(`sleep ${delay / 1000}`);
                        continue;
                    }
                }
                console.error('SQL Execution Error:', e.message);
                return [];
            }
        }
        return [];
    }
}

module.exports = DbService;
