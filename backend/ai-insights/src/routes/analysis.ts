import { Router } from 'express';
import { AIAnalysisController } from '../controllers/AIAnalysisController';
import { authenticateToken, requirePlan } from '../middleware/auth';
import { aiRateLimitMiddleware } from '../middleware/rateLimit';

const router = Router();
const aiAnalysisController = new AIAnalysisController();

// Test AI service connection (public endpoint for health checks)
router.get('/test-connection', aiAnalysisController.testConnection);

// All other routes require authentication
router.use(authenticateToken);

// Performance analysis endpoint
router.post('/performance',
    aiRateLimitMiddleware,
    aiAnalysisController.analyzePerformance
);

// Security analysis endpoint (requires pro plan)
router.post('/security',
    requirePlan('pro'),
    aiRateLimitMiddleware,
    aiAnalysisController.analyzeSecurity
);

// Get analysis history
router.get('/history/:projectId',
    aiAnalysisController.getAnalysisHistory
);

export default router;