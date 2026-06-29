const crypto = require('crypto');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const OpenAI = require('openai');

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || 'MOCK_KEY',
});

class VoiceProcessingService {
    static runSql(sql) {
        try {
            const result = execSync(`team-db "${sql.replace(/"/g, '\\"')}"`).toString();
            return JSON.parse(result);
        } catch (e) {
            console.error('SQL Execution Error:', e.message);
            return [];
        }
    }

    /**
     * Production Speech-to-Text service using OpenAI Whisper.
     */
    static async transcribeAudio(audioBase64) {
        // Fallback to mock for testing if no API key is provided
        if (!process.env.OPENAI_API_KEY) {
            console.log('No OPENAI_API_KEY found. Using Mock STT.');
            if (audioBase64.includes('RUN')) return "I just ran 5 miles";
            if (audioBase64.includes('SLEEP')) return "I slept for 8 hours last night";
            if (audioBase64.includes('WATER')) return "I drank 2 liters of water";
            return "I just ran 5 miles";
        }

        const tempFilePath = path.join('/tmp', `voice_${Date.now()}.m4a`);
        try {
            // Write base64 audio to temp file
            const buffer = Buffer.from(audioBase64, 'base64');
            fs.writeFileSync(tempFilePath, buffer);

            const transcription = await openai.audio.transcriptions.create({
                file: fs.createReadStream(tempFilePath),
                model: "whisper-1",
            });
            return transcription.text;
        } catch (error) {
            console.error('OpenAI Whisper Error:', error);
            throw new Error('Failed to transcribe audio');
        } finally {
            // Cleanup temp file
            if (fs.existsSync(tempFilePath)) {
                fs.unlinkSync(tempFilePath);
            }
        }
    }

    /**
     * NLP Mapper: Convert natural language to structured health metrics.
     */
    static async mapToMetrics(text) {
        const lowerText = text.toLowerCase();
        const metrics = [];

        // Steps/Running/Walking
        if (lowerText.includes('ran') || lowerText.includes('miles') || lowerText.includes('steps') || lowerText.includes('walked')) {
            const distanceMatch = lowerText.match(/(\d+)\s*miles/);
            const stepsMatch = lowerText.match(/(\d+)\s*steps/);
            
            if (distanceMatch) {
                metrics.push({
                    type: 'steps',
                    value: parseInt(distanceMatch[1]) * 2000,
                    unit: 'count',
                    source: 'voice'
                });
            } else if (stepsMatch) {
                metrics.push({
                    type: 'steps',
                    value: parseInt(stepsMatch[1]),
                    unit: 'count',
                    source: 'voice'
                });
            }
        }

        // Sleep
        if (lowerText.includes('slept') || lowerText.includes('sleep')) {
            const hourMatch = lowerText.match(/(\d+)\s*hours/);
            if (hourMatch) {
                metrics.push({
                    type: 'sleep_duration',
                    value: parseInt(hourMatch[1]) * 60,
                    unit: 'minutes',
                    source: 'voice'
                });
            }
        }

        // Water
        if (lowerText.includes('drank') || lowerText.includes('water') || lowerText.includes('liters') || lowerText.includes('ounces')) {
            const literMatch = lowerText.match(/(\d+)\s*liters/);
            const ounceMatch = lowerText.match(/(\d+)\s*ounces/);
            
            if (literMatch) {
                metrics.push({
                    type: 'water_intake',
                    value: parseInt(literMatch[1]) * 1000, // ml
                    unit: 'ml',
                    source: 'voice'
                });
            } else if (ounceMatch) {
                metrics.push({
                    type: 'water_intake',
                    value: Math.round(parseInt(ounceMatch[1]) * 29.57), // ml
                    unit: 'ml',
                    source: 'voice'
                });
            }
        }

        return metrics;
    }

    /**
     * Process voice log.
     */
    static async processVoiceLog(userId, audioBase64) {
        const transcription = await this.transcribeAudio(audioBase64);
        const metrics = await this.mapToMetrics(transcription);

        for (const metric of metrics) {
            const sql = `INSERT INTO health_metrics (id, user_id, type, value, unit, source, timestamp) 
                         VALUES ('${crypto.randomUUID()}', '${userId}', '${metric.type}', ${metric.value}, '${metric.unit}', '${metric.source}', datetime('now'))`;
            this.runSql(sql);
        }

        return {
            userId,
            transcription,
            mappedMetrics: metrics
        };
    }
}

module.exports = VoiceProcessingService;
