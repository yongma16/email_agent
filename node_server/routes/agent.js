const express = require('express');
const axios = require('axios');
const FormData = require('form-data');
const multer = require('multer');
const router = express.Router();

// Configure multer for file uploads (memory storage)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit
    }
});

// Dify.ai API configuration - must be set in .env file
const DIFY_API_URL = process.env.DIFY_API_URL;
const DIFY_API_KEY = process.env.DIFY_API_KEY;
const DIFY_FILE_UPLOAD_URL = process.env.DIFY_FILE_UPLOAD_URL || 'https://api.dify.ai/v1/files/upload';

// Validate environment variables
if (!DIFY_API_URL || !DIFY_API_KEY) {
    console.error('Error: DIFY_API_URL and DIFY_API_KEY must be set in .env file');
    console.error('Please create a .env file with the following variables:');
    console.error('DIFY_API_URL=https://api.dify.ai/v1/chat-messages');
    console.error('DIFY_FILE_UPLOAD_URL=https://api.dify.ai/v1/files/upload');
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
 * POST /api/agent/upload
 * Upload file(s) to Dify.ai
 * 
 * Request: multipart/form-data
 * - file: Single file to upload (optional if files is provided)
 * - files: Multiple files to upload (optional if file is provided)
 * - user: User identifier (optional, default: 'default-user')
 * 
 * Note: You can use either 'file' (single) or 'files' (multiple) field name
 */
router.post('/upload', upload.fields([
    { name: 'file', maxCount: 1 },
    { name: 'files', maxCount: 10 }
]), async (req, res) => {
    try {
        // Validate environment variables
        if (!DIFY_API_KEY) {
            return res.status(500).json({
                error: 'Configuration Error',
                message: 'DIFY_API_KEY must be set in .env file'
            });
        }

        // Get files from request (support both 'file' and 'files' field names)
        const singleFile = req.files && req.files['file'] ? req.files['file'][0] : null;
        const multipleFiles = req.files && req.files['files'] ? req.files['files'] : [];

        // Combine all files
        const files = [];
        if (singleFile) {
            files.push(singleFile);
        }
        if (multipleFiles && multipleFiles.length > 0) {
            files.push(...multipleFiles);
        }

        // Validate files
        if (files.length === 0) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'At least one file is required. Use field name "file" for single file or "files" for multiple files.'
            });
        }

        // Get user from request body or use default
        const user = req.body.user || 'default-user';

        // Upload files sequentially to Dify API
        const uploadResults = [];
        const errors = [];

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            try {
                // Create FormData for each file
                const formData = new FormData();

                // Append file buffer to form data
                formData.append('file', file.buffer, {
                    filename: file.originalname,
                    contentType: file.mimetype
                });

                // Append user identifier
                formData.append('user', user);

                // Configure axios request
                const config = {
                    method: 'post',
                    url: DIFY_FILE_UPLOAD_URL,
                    headers: {
                        'Authorization': `Bearer ${DIFY_API_KEY}`,
                        'Accept': '*/*',
                        ...formData.getHeaders()
                    },
                    data: formData,
                    maxContentLength: Infinity,
                    maxBodyLength: Infinity
                };

                // Send request to Dify API
                const response = await axios(config);

                uploadResults.push({
                    filename: file.originalname,
                    success: true,
                    data: response.data
                });
            } catch (error) {
                console.error(`Error uploading file ${file.originalname}:`, error);

                errors.push({
                    filename: file.originalname,
                    success: false,
                    error: error.response?.data?.message || error.message,
                    status: error.response?.status
                });
            }
        }

        // Return results
        const allSuccessful = errors.length === 0;
        const statusCode = allSuccessful ? 200 : (uploadResults.length > 0 ? 207 : 500); // 207 = Multi-Status

        res.status(statusCode).json({
            success: allSuccessful,
            total: files.length,
            successful: uploadResults.length,
            failed: errors.length,
            results: uploadResults,
            errors: errors.length > 0 ? errors : undefined,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('File upload error:', error);

        // Handle axios errors
        if (error.response) {
            res.status(error.response.status).json({
                error: 'Dify API Error',
                message: error.response.data?.message || error.message,
                status: error.response.status
            });
        } else if (error.request) {
            res.status(503).json({
                error: 'Service Unavailable',
                message: 'No response from Dify API'
            });
        } else {
            res.status(500).json({
                error: 'Internal Server Error',
                message: error.message
            });
        }
    }
});

/**
 * POST /api/agent/chat/:task_id/stop
 * Stop a streaming chat response
 * 
 * Request body:
 * {
 *   "user": "string"  // Optional: User identifier (default: 'default-user')
 * }
 */
router.post('/chat/:task_id/stop', async (req, res) => {
    try {
        // Validate environment variables
        if (!DIFY_API_KEY) {
            return res.status(500).json({
                error: 'Configuration Error',
                message: 'DIFY_API_KEY must be set in .env file'
            });
        }

        // Get task_id from URL parameters
        const task_id = req.params.task_id;
        if (!task_id) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'task_id is required in URL path'
            });
        }

        // Get user from request body or use default
        const user = req.body.user || 'default-user';

        // Construct Dify API stop URL
        const stopUrl = `https://api.dify.ai/v1/chat-messages/${task_id}/stop`;

        // Configure axios request
        const config = {
            method: 'post',
            url: stopUrl,
            headers: {
                'Authorization': `Bearer ${DIFY_API_KEY}`,
                'Content-Type': 'application/json',
                'Accept': '*/*'
            },
            data: {
                user: user
            }
        };

        // Send request to Dify API
        const response = await axios(config);

        res.json({
            success: true,
            data: response.data,
            task_id: task_id,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Stop chat error:', error);

        // Handle axios errors
        if (error.response) {
            res.status(error.response.status).json({
                error: 'Dify API Error',
                message: error.response.data?.message || error.message,
                status: error.response.status,
                task_id: req.params.task_id
            });
        } else if (error.request) {
            res.status(503).json({
                error: 'Service Unavailable',
                message: 'No response from Dify API',
                task_id: req.params.task_id
            });
        } else {
            res.status(500).json({
                error: 'Internal Server Error',
                message: error.message,
                task_id: req.params.task_id
            });
        }
    }
});

/**
 * POST /api/agent/messages/:message_id/feedbacks
 * Submit feedback (like/dislike) for a message
 * 
 * Request body:
 * {
 *   "rating": "like" | "dislike",  // Required: Feedback rating
 *   "user": "string",              // Optional: User identifier (default: 'default-user')
 *   "content": "string"            // Optional: Feedback content
 * }
 */
router.post('/messages/:message_id/feedbacks', async (req, res) => {
    try {
        // Validate environment variables
        if (!DIFY_API_KEY) {
            return res.status(500).json({
                error: 'Configuration Error',
                message: 'DIFY_API_KEY must be set in .env file'
            });
        }

        // Get message_id from URL parameters
        const message_id = req.params.message_id;
        if (!message_id) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'message_id is required in URL path'
            });
        }

        // Get request body parameters
        const {
            rating,
            user = 'default-user',
            content = ''
        } = req.body;

        // Validate required fields
        if (!rating) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'rating is required (must be "like" or "dislike")'
            });
        }

        // Validate rating value
        if (rating !== 'like' && rating !== 'dislike') {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'rating must be either "like" or "dislike"'
            });
        }

        // Construct Dify API feedback URL
        const feedbackUrl = `https://api.dify.ai/v1/messages/${message_id}/feedbacks`;

        // Prepare request data
        const requestData = {
            rating: rating,
            user: user
        };

        // Add content if provided
        if (content) {
            requestData.content = content;
        }

        // Configure axios request
        const config = {
            method: 'post',
            url: feedbackUrl,
            headers: {
                'Authorization': `Bearer ${DIFY_API_KEY}`,
                'Content-Type': 'application/json',
                'Accept': '*/*'
            },
            data: requestData
        };

        // Send request to Dify API
        const response = await axios(config);

        // Dify API returns { "result": "success" }
        // Return the response directly from Dify API
        res.json(response.data);
    } catch (error) {
        console.error('Feedback error:', error);

        // Handle axios errors
        if (error.response) {
            res.status(error.response.status).json({
                error: 'Dify API Error',
                message: error.response.data?.message || error.message,
                status: error.response.status,
                message_id: req.params.message_id
            });
        } else if (error.request) {
            res.status(503).json({
                error: 'Service Unavailable',
                message: 'No response from Dify API',
                message_id: req.params.message_id
            });
        } else {
            res.status(500).json({
                error: 'Internal Server Error',
                message: error.message,
                message_id: req.params.message_id
            });
        }
    }
});

/**
 * GET /api/agent/feedbacks
 * Get feedback list (activity likes/dislikes)
 * 
 * Query parameters:
 * - page: Page number (optional, default: 1)
 * - limit: Number of items per page (optional, default: 20)
 */
router.get('/feedbacks', async (req, res) => {
    try {
        // Validate environment variables
        if (!DIFY_API_KEY) {
            return res.status(500).json({
                error: 'Configuration Error',
                message: 'DIFY_API_KEY must be set in .env file'
            });
        }

        // Get query parameters
        const page = req.query.page || '1';
        const limit = req.query.limit || '20';

        // Construct Dify API feedbacks URL with query parameters
        const feedbacksUrl = `https://api.dify.ai/v1/app/feedbacks?page=${page}&limit=${limit}`;

        // Configure axios request
        const config = {
            method: 'get',
            url: feedbacksUrl,
            headers: {
                'Authorization': `Bearer ${DIFY_API_KEY}`,
                'Content-Type': 'application/json',
                'Accept': '*/*'
            }
        };

        // Send request to Dify API
        const response = await axios(config);

        // Return the response directly from Dify API
        res.json(response.data);
    } catch (error) {
        console.error('Get feedbacks error:', error);

        // Handle axios errors
        if (error.response) {
            res.status(error.response.status).json({
                error: 'Dify API Error',
                message: error.response.data?.message || error.message,
                status: error.response.status
            });
        } else if (error.request) {
            res.status(503).json({
                error: 'Service Unavailable',
                message: 'No response from Dify API'
            });
        } else {
            res.status(500).json({
                error: 'Internal Server Error',
                message: error.message
            });
        }
    }
});

/**
 * GET /api/agent/messages/:message_id/suggested
 * Get suggested questions for next round
 * 
 * Query parameters:
 * - user: User identifier (optional, default: 'default-user')
 * 
 * Returns:
 * {
 *   "result": "success",
 *   "data": ["question1", "question2", "question3"]
 * }
 */
router.get('/messages/:message_id/suggested', async (req, res) => {
    try {
        // Validate environment variables
        if (!DIFY_API_KEY) {
            return res.status(500).json({
                error: 'Configuration Error',
                message: 'DIFY_API_KEY must be set in .env file'
            });
        }

        // Get message_id from URL parameters
        const message_id = req.params.message_id;
        if (!message_id) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'message_id is required in URL path'
            });
        }

        // Get user from query parameters or use default
        const user = req.query.user || 'default-user';

        // Construct Dify API suggested questions URL
        const suggestedUrl = `https://api.dify.ai/v1/messages/${message_id}/suggested?user=${user}`;

        // Configure axios request
        const config = {
            method: 'get',
            url: suggestedUrl,
            headers: {
                'Authorization': `Bearer ${DIFY_API_KEY}`,
                'Content-Type': 'application/json',
                'Accept': '*/*'
            }
        };

        // Send request to Dify API
        const response = await axios(config);

        // Return the response directly from Dify API
        // Format: { "result": "success", "data": ["a", "b", "c"] }
        res.json(response.data);
    } catch (error) {
        console.error('Get suggested questions error:', error);

        // Handle axios errors
        if (error.response) {
            res.status(error.response.status).json({
                error: 'Dify API Error',
                message: error.response.data?.message || error.message,
                status: error.response.status,
                message_id: req.params.message_id
            });
        } else if (error.request) {
            res.status(503).json({
                error: 'Service Unavailable',
                message: 'No response from Dify API',
                message_id: req.params.message_id
            });
        } else {
            res.status(500).json({
                error: 'Internal Server Error',
                message: error.message,
                message_id: req.params.message_id
            });
        }
    }
});

/**
 * GET /api/agent/messages
 * Get conversation history messages
 * 
 * Query parameters:
 * - user: User identifier (optional, default: 'default-user')
 * - conversation_id: Conversation ID (required)
 * 
 * Returns:
 * {
 *   "limit": 20,
 *   "has_more": false,
 *   "data": [...]
 * }
 */
router.get('/messages', async (req, res) => {
    try {
        // Validate environment variables
        if (!DIFY_API_KEY) {
            return res.status(500).json({
                error: 'Configuration Error',
                message: 'DIFY_API_KEY must be set in .env file'
            });
        }

        // Get query parameters
        const user = req.query.user || 'default-user';
        const conversation_id = req.query.conversation_id;

        // Validate required fields
        if (!conversation_id) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'conversation_id is required as query parameter'
            });
        }

        // Construct Dify API messages URL with query parameters
        const messagesUrl = `https://api.dify.ai/v1/messages?user=${user}&conversation_id=${conversation_id}`;

        // Configure axios request
        const config = {
            method: 'get',
            url: messagesUrl,
            headers: {
                'Authorization': `Bearer ${DIFY_API_KEY}`,
                'Content-Type': 'application/json',
                'Accept': '*/*'
            }
        };

        // Send request to Dify API
        const response = await axios(config);

        // Return the response directly from Dify API
        // Format: { "limit": 20, "has_more": false, "data": [...] }
        res.json(response.data);
    } catch (error) {
        console.error('Get messages error:', error);

        // Handle axios errors
        if (error.response) {
            res.status(error.response.status).json({
                error: 'Dify API Error',
                message: error.response.data?.message || error.message,
                status: error.response.status
            });
        } else if (error.request) {
            res.status(503).json({
                error: 'Service Unavailable',
                message: 'No response from Dify API'
            });
        } else {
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
        file_upload_url: DIFY_FILE_UPLOAD_URL,
        timestamp: new Date().toISOString()
    });
});

module.exports = router;
