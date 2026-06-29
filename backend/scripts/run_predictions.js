const PredictiveEngineService = require('../services/predictive_engine');
const DbService = require('../services/db');

async function runAllPredictions() {
    console.log('Starting global prediction run...');
    
    // 1. Get all users
    const users = DbService.runSql("SELECT id FROM profiles");
    console.log(`Found ${users.length} users.`);

    for (const user of users) {
        try {
            process.stdout.write(`Processing user: ${user.id}... `);
            const result = await PredictiveEngineService.predictBRS(user.id);
            process.stdout.write(`Done. Prediction: ${result.predictedTomorrow}\n`);
            console.log(`  Insight: ${result.insight}`);
            // Small delay between users to reduce database pressure
            await new Promise(resolve => setTimeout(resolve, 500));
        } catch (error) {
            console.error(`\nError processing user ${user.id}:`, error);
        }
    }

    console.log('Global prediction run complete.');
}

runAllPredictions().catch(err => {
    console.error('Fatal error in global prediction run:', err);
    process.exit(1);
});
