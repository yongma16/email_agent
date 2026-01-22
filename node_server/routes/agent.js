const express = require('express');
const axios = require('axios');
const router = express.Router();

// Dify.ai API configuration - must be set in .env file
const DIFY_API_URL = process.env.DIFY_API_URL;
const DIFY_API_KEY = process.env.DIFY_API_KEY;

// Validate environment variables
if (!DIFY_API_URL || !DIFY_API_KEY) {
    console.error('Error: DIFY_API_URL and DIFY_API_KEY must be set in .env file');
    console.error('Please create a .env file with the following variables:');
    console.error('DIFY_API_URL=https://api.dify.ai/v1/chat-messages');
    console.error('DIFY_API_KEY=your-api-key-here');
}

/**
 * POST /api/agent/chat
 * Send a chat message to Dify.ai agent
 * 
 * Request body:
 * {
 *   "query": "string",           // Required: The user's query
 *   "conversation_id": "string",  // Optional: Conversation ID for context
 *   "user": "string",            // Optional: User identifier
 *   "inputs": {},                // Optional: Additional inputs
 *   "files": [],                 // Optional: File attachments
 *   "response_mode": "string"    // Optional: "streaming" or "blocking" (default: "blocking")
 * }
 */
router.post('/chat', async (req, res) => {
    try {
        // Validate environment variables
        if (!DIFY_API_URL || !DIFY_API_KEY) {
            return res.status(500).json({
                error: 'Configuration Error',
                message: 'DIFY_API_URL and DIFY_API_KEY must be set in .env file'
            });
        }

        const {
            query,
            conversation_id = '',
            user = 'default-user',
            inputs = {},
            files = [],
            response_mode = 'blocking'
        } = req.body;

        // Validate required fields
        if (!query) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Query is required'
            });
        }

        // Prepare request data
        const requestData = {
            inputs,
            query,
            response_mode,
            conversation_id,
            user,
            files
        };

        // Configure axios request
        const config = {
            method: 'post',
            url: DIFY_API_URL,
            headers: {
                'Authorization': `Bearer ${DIFY_API_KEY}`,
                'Content-Type': 'application/json',
                'Accept': '*/*'
            },
            data: requestData
        };

        // Handle streaming vs blocking responses
        if (response_mode === 'streaming') {
            // For streaming, we'll pipe the response
            config.responseType = 'stream';

            try {
                const response = await axios(config);

                // Set headers for streaming
                res.setHeader('Content-Type', 'text/event-stream');
                res.setHeader('Cache-Control', 'no-cache');
                res.setHeader('Connection', 'keep-alive');

                // Pipe the stream to the client
                response.data.pipe(res);
            } catch (error) {
                console.error('Streaming error:', error);
                if (!res.headersSent) {
                    res.status(500).json({
                        error: 'Streaming Error',
                        message: error.message
                    });
                }
            }
        } else {
            // For blocking mode, return JSON response
            const response = await axios(config);

            res.json({
                success: true,
                data: response.data,
                timestamp: new Date().toISOString()
            });
        }
    } catch (error) {
        console.error('Agent API error:', error);

        // Handle axios errors
        if (error.response) {
            // The request was made and the server responded with a status code
            // that falls out of the range of 2xx
            res.status(error.response.status).json({
                error: 'Dify API Error',
                message: error.response.data?.message || error.message,
                status: error.response.status
            });
        } else if (error.request) {
            // The request was made but no response was received
            res.status(503).json({
                error: 'Service Unavailable',
                message: 'No response from Dify API'
            });
        } else {
            // Something happened in setting up the request
            res.status(500).json({
                error: 'Internal Server Error',
                message: error.message
            });
        }
    }
});

/**
 * GET /api/agent/health
 * Check if the agent service is available
 */
router.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'Dify Agent',
        api_url: DIFY_API_URL,
        timestamp: new Date().toISOString()
    });
});

module.exports = router;
