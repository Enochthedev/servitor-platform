import { Router } from 'express';
import { SecurityAnalysisController } from '../controllers/SecurityAnalysisController';

const router = Router();
const securityAnalysisController = new SecurityAnalysisController();

/**
 * @route POST /api/v1/security/analyze
 * @desc Analyze security findings and generate AI-powered insights
 * @access Private
 * @body {
 *   projectId: string,
 *   findings: SecurityFinding[],
 *   previousScanData?: SecurityScanHistory,
 *   complianceRequirements?: string[],
 *   businessContext?: {
 *     industry: string,
 *     dataTypes: string[],
 *     userBase: number
 *   }
 * }
 */
router.post('/analyze', securityAnalysisController.analyzeSecurityFindings.bind(securityAnalysisController));

/**
 * @route POST /api/v1/security/prioritize-threats
 * @desc Prioritize security threats based on business impact and exploitability
 * @access Private
 * @body {
 *   findings: SecurityFinding[],
 *   businessContext?: {
 *     industry: string,
 *     dataTypes: string[],
 *     userBase: number
 *   }
 * }
 */
router.post('/prioritize-threats', securityAnalysisController.prioritizeThreats.bind(securityAnalysisController));

/**
 * @route POST /api/v1/security/recommendations
 * @desc Generate security recommendations based on findings and threat prioritization
 * @access Private
 * @body {
 *   findings: SecurityFinding[],
 *   threatPrioritization: ThreatPrioritization[],
 *   complianceRequirements?: string[]
 * }
 */
router.post('/recommendations', securityAnalysisController.generateRecommendations.bind(securityAnalysisController));

/**
 * @route POST /api/v1/security/detect-anomalies
 * @desc Detect security anomalies in findings data
 * @access Private
 * @body {
 *   findings: SecurityFinding[],
 *   previousScanData?: SecurityScanHistory
 * }
 */
router.post('/detect-anomalies', securityAnalysisController.detectAnomalies.bind(securityAnalysisController));

/**
 * @route POST /api/v1/security/analyze-trends
 * @desc Analyze security trends over time
 * @access Private
 * @body {
 *   currentFindings: SecurityFinding[],
 *   previousScanData: SecurityScanHistory
 * }
 */
router.post('/analyze-trends', securityAnalysisController.analyzeTrends.bind(securityAnalysisController));

/**
 * @route GET /api/v1/security/health
 * @desc Health check endpoint for security analysis service
 * @access Public
 */
router.get('/health', securityAnalysisController.healthCheck.bind(securityAnalysisController));

export default router;