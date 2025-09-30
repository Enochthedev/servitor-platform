import { SecurityAnomalyDetector, AnomalyDetectionConfig } from '../../services/SecurityAnomalyDetector';
import { SecurityFinding } from '../../types/analysis';

jest.mock('../../utils/logger');

describe('SecurityAnomalyDetector', () => {
    let detector: SecurityAnomalyDetector;

    const createMockFinding = (overrides: Partial<SecurityFinding> = {}): SecurityFinding => ({
        id: `finding_${Date.now()}_${Math.random()}`,
        severity: 'medium',
        category: 'Input Validation',
        title: 'Test vulnerability',
        description: 'Test description',
        endpoint: '/api/test',
        method: 'GET',
        recommendation: 'Fix the issue',
        evidence: 'Test evidence',
        detectedAt: new Date(),
        ...overrides
    });

    beforeEach(() => {
        detector = new SecurityAnomalyDetector({
            sensitivityLevel: 'medium',
            minimumDataPoints: 3,
            confidenceThreshold: 0.6
        });
    });

    describe('detectAnomalies', () => {
        it('should detect severity spike anomalies', async () => {
            const currentFindings = [
                createMockFinding({ severity: 'critical', category: 'SQL Injection' }),
                createMockFinding({ severity: 'critical', category: 'XSS' }),
                createMockFinding({ severity: 'critical', category: 'Authentication' }),
                createMockFinding({ severity: 'high', category: 'Authorization' })
            ];

            const historicalFindings = [
                [createMockFinding({ severity: 'medium' })],
                [createMockFinding({ severity: 'low' })],
                [createMockFinding({ severity: 'medium' })]
            ];

            const result = await detector.detectAnomalies(currentFindings, historicalFindings);

            expect(result.anomalies.length).toBeGreaterThan(0);
            const severityAnomaly = result.anomalies.find(a => a.category === 'severity_spike');
            expect(severityAnomaly).toBeDefined();
            expect(severityAnomaly?.severity).toBe('critical');
            expect(severityAnomaly?.confidence).toBeGreaterThan(0.7);
        });

        it('should detect endpoint concentration anomalies', async () => {
            const currentFindings = [
                createMockFinding({ endpoint: '/api/users', category: 'SQL Injection' }),
                createMockFinding({ endpoint: '/api/users', category: 'XSS' }),
                createMockFinding({ endpoint: '/api/users', category: 'Authentication' }),
                createMockFinding({ endpoint: '/api/users', category: 'Authorization' }),
                createMockFinding({ endpoint: '/api/orders', category: 'Input Validation' })
            ];

            const result = await detector.detectAnomalies(currentFindings, []);

            expect(result.anomalies.length).toBeGreaterThan(0);
            const concentrationAnomaly = result.anomalies.find(a => a.category === 'endpoint_concentration');
            expect(concentrationAnomaly).toBeDefined();
            expect(concentrationAnomaly?.description).toContain('/api/users');
            expect(concentrationAnomaly?.metadata.vulnerabilityCount).toBe(4);
        });

        it('should detect regression anomalies', async () => {
            const currentFindings = [
                createMockFinding({ category: 'SQL Injection', endpoint: '/api/users', method: 'POST' }),
                createMockFinding({ category: 'XSS', endpoint: '/api/search', method: 'GET' })
            ];

            const historicalFindings = [
                // Older scan with issues
                [
                    createMockFinding({ category: 'SQL Injection', endpoint: '/api/users', method: 'POST' }),
                    createMockFinding({ category: 'XSS', endpoint: '/api/search', method: 'GET' }),
                    createMockFinding({ category: 'CSRF', endpoint: '/api/admin', method: 'POST' })
                ],
                // Previous scan with issues resolved
                [
                    createMockFinding({ category: 'CSRF', endpoint: '/api/admin', method: 'POST' })
                ]
            ];

            const result = await detector.detectAnomalies(currentFindings, historicalFindings);

            const regressionAnomaly = result.anomalies.find(a => a.category === 'regression');
            expect(regressionAnomaly).toBeDefined();
            expect(regressionAnomaly?.description).toContain('previously resolved');
            expect(regressionAnomaly?.metadata.regressionCount).toBe(2);
        });

        it('should detect new vulnerability patterns', async () => {
            const currentFindings = [
                createMockFinding({ category: 'API Security', severity: 'high' }),
                createMockFinding({ category: 'Container Security', severity: 'medium' })
            ];

            const historicalFindings = [
                [createMockFinding({ category: 'SQL Injection', severity: 'medium' })],
                [createMockFinding({ category: 'XSS', severity: 'low' })]
            ];

            const result = await detector.detectAnomalies(currentFindings, historicalFindings);

            const newPatternAnomaly = result.anomalies.find(a => a.category === 'category_shift');
            expect(newPatternAnomaly).toBeDefined();
            expect(newPatternAnomaly?.description).toContain('New vulnerability patterns');
            expect(newPatternAnomaly?.metadata.newPatterns).toContain('API Security:high');
        });

        it('should detect deployment correlation', async () => {
            const currentFindings = [
                createMockFinding({ severity: 'critical' }),
                createMockFinding({ severity: 'high' })
            ];

            const contextData = {
                deployments: [
                    { date: new Date(Date.now() - 2 * 60 * 60 * 1000), version: 'v2.1.0' } // 2 hours ago
                ]
            };

            const result = await detector.detectAnomalies(currentFindings, [], contextData);

            const deploymentAnomaly = result.anomalies.find(a => a.category === 'temporal_pattern');
            expect(deploymentAnomaly).toBeDefined();
            expect(deploymentAnomaly?.description).toContain('deployment v2.1.0');
            expect(deploymentAnomaly?.metadata.hoursSinceDeployment).toBe(2);
        });

        it('should detect category clustering anomalies', async () => {
            const currentFindings = [
                createMockFinding({ category: 'SQL Injection' }),
                createMockFinding({ category: 'SQL Injection' }),
                createMockFinding({ category: 'SQL Injection' }),
                createMockFinding({ category: 'SQL Injection' }),
                createMockFinding({ category: 'SQL Injection' }),
                createMockFinding({ category: 'XSS' })
            ];

            const result = await detector.detectAnomalies(currentFindings, []);

            const clusteringAnomaly = result.anomalies.find(a =>
                a.category === 'category_shift' && a.description.includes('clustering')
            );
            expect(clusteringAnomaly).toBeDefined();
            expect(clusteringAnomaly?.metadata.category).toBe('SQL Injection');
            expect(clusteringAnomaly?.metadata.percentage).toBeGreaterThan(80);
        });

        it('should handle empty findings gracefully', async () => {
            const result = await detector.detectAnomalies([], []);

            expect(result.anomalies).toHaveLength(0);
            expect(result.summary.totalAnomalies).toBe(0);
            expect(result.recommendations).toContain('Continue monitoring');
        });

        it('should filter anomalies by confidence threshold', async () => {
            const highConfidenceDetector = new SecurityAnomalyDetector({
                confidenceThreshold: 0.9
            });

            const currentFindings = [
                createMockFinding({ severity: 'critical' })
            ];

            const historicalFindings = [
                [createMockFinding({ severity: 'low' })]
            ];

            const result = await highConfidenceDetector.detectAnomalies(currentFindings, historicalFindings);

            // Should filter out lower confidence anomalies
            expect(result.anomalies.every(a => a.confidence >= 0.9)).toBe(true);
        });
    });

    describe('sensitivity levels', () => {
        it('should detect more anomalies with high sensitivity', async () => {
            const highSensitivityDetector = new SecurityAnomalyDetector({
                sensitivityLevel: 'high',
                confidenceThreshold: 0.5
            });

            const lowSensitivityDetector = new SecurityAnomalyDetector({
                sensitivityLevel: 'low',
                confidenceThreshold: 0.5
            });

            const currentFindings = [
                createMockFinding({ severity: 'critical' }),
                createMockFinding({ severity: 'high' })
            ];

            const historicalFindings = [
                [createMockFinding({ severity: 'medium' })]
            ];

            const highSensitivityResult = await highSensitivityDetector.detectAnomalies(currentFindings, historicalFindings);
            const lowSensitivityResult = await lowSensitivityDetector.detectAnomalies(currentFindings, historicalFindings);

            expect(highSensitivityResult.anomalies.length).toBeGreaterThanOrEqual(lowSensitivityResult.anomalies.length);
        });
    });

    describe('system event correlation', () => {
        it('should detect correlation with security-related system events', async () => {
            const currentFindings = [
                createMockFinding({ severity: 'high' })
            ];

            const contextData = {
                systemEvents: [
                    { date: new Date(Date.now() - 3 * 60 * 60 * 1000), event: 'Security configuration update' }
                ]
            };

            const result = await detector.detectAnomalies(currentFindings, [], contextData);

            const eventAnomaly = result.anomalies.find(a =>
                a.category === 'temporal_pattern' && a.description.includes('system event')
            );
            expect(eventAnomaly).toBeDefined();
            expect(eventAnomaly?.metadata.systemEvent).toBe('Security configuration update');
        });

        it('should ignore non-security-related system events', async () => {
            const currentFindings = [
                createMockFinding({ severity: 'high' })
            ];

            const contextData = {
                systemEvents: [
                    { date: new Date(Date.now() - 1 * 60 * 60 * 1000), event: 'User logged in' }
                ]
            };

            const result = await detector.detectAnomalies(currentFindings, [], contextData);

            const eventAnomaly = result.anomalies.find(a =>
                a.category === 'temporal_pattern' && a.description.includes('system event')
            );
            expect(eventAnomaly).toBeUndefined();
        });
    });

    describe('statistical analysis', () => {
        it('should calculate z-scores correctly for count anomalies', async () => {
            const currentFindings = Array(10).fill(null).map(() => createMockFinding());

            const historicalFindings = [
                [createMockFinding()], // 1 finding
                [createMockFinding()], // 1 finding
                [createMockFinding()]  // 1 finding
            ];

            const result = await detector.detectAnomalies(currentFindings, historicalFindings);

            const countAnomaly = result.anomalies.find(a => a.description.includes('total vulnerability count'));
            expect(countAnomaly).toBeDefined();
            expect(countAnomaly?.metadata.zScore).toBeGreaterThan(2);
        });
    });

    describe('recommendations', () => {
        it('should generate appropriate recommendations based on anomaly types', async () => {
            const currentFindings = [
                createMockFinding({ endpoint: '/api/users', severity: 'critical' }),
                createMockFinding({ endpoint: '/api/users', severity: 'high' }),
                createMockFinding({ endpoint: '/api/users', severity: 'medium' })
            ];

            const result = await detector.detectAnomalies(currentFindings, []);

            expect(result.recommendations).toContain('Focus security review on endpoints with concentrated vulnerabilities');
        });

        it('should provide default recommendation when no specific anomalies detected', async () => {
            const result = await detector.detectAnomalies([], []);

            expect(result.recommendations).toContain('Continue monitoring for security anomalies');
        });
    });

    describe('configuration', () => {
        it('should use default configuration when none provided', () => {
            const defaultDetector = new SecurityAnomalyDetector();
            expect(defaultDetector).toBeDefined();
        });

        it('should merge provided configuration with defaults', () => {
            const customDetector = new SecurityAnomalyDetector({
                sensitivityLevel: 'high'
            });
            expect(customDetector).toBeDefined();
        });
    });

    describe('error handling', () => {
        it('should handle malformed findings gracefully', async () => {
            const malformedFindings = [
                { ...createMockFinding(), severity: 'invalid' as any }
            ];

            const result = await detector.detectAnomalies(malformedFindings, []);

            expect(result).toBeDefined();
            expect(result.anomalies).toBeDefined();
        });

        it('should return empty result on processing errors', async () => {
            // Mock a processing error by providing invalid data
            const result = await detector.detectAnomalies(null as any, []);

            expect(result.anomalies).toHaveLength(0);
            expect(result.summary.totalAnomalies).toBe(0);
            expect(result.recommendations).toContain('manual review recommended');
        });
    });
});