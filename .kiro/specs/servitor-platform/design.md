# Design Document

## Overview

Servitor is a comprehensive API performance and security platform built with a microservices architecture that supports both automated testing and real-time monitoring. The platform consists of a Next.js frontend, multiple backend services, and AI integration for intelligent insights and security analysis.

The core architecture follows a modular design where different services handle specific concerns: API testing, metrics collection, security scanning, AI analysis, and user management. This separation allows for independent scaling and deployment of different platform components.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Frontend Layer"
        FE[Next.js Frontend]
        PUB[Public Showcase Pages]
    end
    
    subgraph "API Gateway Layer"
        GW[API Gateway/Load Balancer]
    end
    
    subgraph "Core Services"
        AUTH[Authentication Service]
        API[API Management Service]
        TEST[Testing Engine Service]
        METRICS[Metrics Collection Service]
        SEC[Security Analysis Service]
        AI[AI Insights Service]
        NOTIF[Notification Service]
    end
    
    subgraph "Data Layer"
        PG[(PostgreSQL)]
        REDIS[(Redis Cache/Queue)]
        TS[(Time Series DB)]
    end
    
    subgraph "External Services"
        OPENAI[OpenAI/Claude API]
        EMAIL[Email Service]
        SMS[SMS Service]
    end
    
    FE --> GW
    PUB --> GW
    GW --> AUTH
    GW --> API
    GW --> TEST
    GW --> METRICS
    GW --> SEC
    
    API --> AI
    TEST --> AI
    SEC --> AI
    METRICS --> AI
    
    AUTH --> PG
    API --> PG
    TEST --> PG
    SEC --> PG
    
    METRICS --> TS
    TEST --> TS
    
    AI --> REDIS
    NOTIF --> REDIS
    
    AI --> OPENAI
    NOTIF --> EMAIL
    NOTIF --> SMS
```

### Service Responsibilities

**Frontend (Next.js)**
- User dashboard and analytics visualization
- Project management interface
- Public showcase rendering
- Real-time metric displays using WebSocket connections

**API Gateway**
- Request routing and load balancing
- Rate limiting and DDoS protection
- Authentication token validation
- Request/response logging

**Authentication Service**
- User registration and login
- JWT token management
- Role-based access control
- API key generation for integrations**
API Management Service**
- CRUD operations for API projects
- Environment configuration management
- Public showcase settings
- Integration with testing and monitoring services

**Testing Engine Service**
- Automated API endpoint discovery
- Load testing execution using tools like Artillery or k6
- Performance benchmark generation
- Test result analysis and storage

**Metrics Collection Service**
- Real-time metric ingestion via REST/WebSocket
- Time-series data processing
- Metric aggregation and rollups
- Historical data management

**Security Analysis Service**
- OWASP compliance checking
- Vulnerability scanning (SQL injection, XSS)
- Security report generation
- Threat pattern recognition

**AI Insights Service**
- Performance optimization recommendations
- Security analysis interpretation
- Anomaly detection algorithms
- Natural language report generation

**Notification Service**
- Alert threshold monitoring
- Multi-channel notification delivery
- Alert grouping and deduplication
- Webhook integration support

## Components and Interfaces

### Core Data Models

**User Model**
```typescript
interface User {
  id: string;
  email: string;
  name: string;
  plan: 'free' | 'pro' | 'enterprise';
  createdAt: Date;
  settings: UserSettings;
}

interface UserSettings {
  notifications: NotificationPreferences;
  privacy: PrivacySettings;
  defaultAlertThresholds: AlertThresholds;
}
```

**API Project Model**
```typescript
interface APIProject {
  id: string;
  userId: string;
  name: string;
  description: string;
  baseUrl: string;
  environments: Environment[];
  publicShowcase: PublicShowcaseSettings;
  createdAt: Date;
  updatedAt: Date;
}

interface Environment {
  id: string;
  name: string;
  baseUrl: string;
  authConfig: AuthConfiguration;
  isActive: boolean;
}
```

**Metrics Model**
```typescript
interface MetricData {
  projectId: string;
  environment: string;
  timestamp: Date;
  endpoint: string;
  latency: number;
  throughput: number;
  errorRate: number;
  cpuUsage?: number;
  memoryUsage?: number;
  responseSize: number;
}
```**Security Scan Model**
```typescript
interface SecurityScan {
  id: string;
  projectId: string;
  environment: string;
  scanType: 'automated' | 'professional';
  status: 'pending' | 'running' | 'completed' | 'failed';
  findings: SecurityFinding[];
  overallScore: number;
  createdAt: Date;
  completedAt?: Date;
}

interface SecurityFinding {
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  description: string;
  endpoint: string;
  recommendation: string;
  cweId?: string;
}
```

### API Interfaces

**Testing Engine API**
```typescript
// POST /api/v1/tests/run
interface RunTestRequest {
  projectId: string;
  environment: string;
  testConfig: {
    duration: number;
    concurrency: number;
    endpoints?: string[];
  };
}

interface RunTestResponse {
  testId: string;
  status: 'queued' | 'running';
  estimatedCompletion: Date;
}

// GET /api/v1/tests/{testId}/results
interface TestResults {
  testId: string;
  projectId: string;
  metrics: MetricData[];
  summary: PerformanceSummary;
  recommendations: string[];
}
```

**Security Analysis API**
```typescript
// POST /api/v1/security/scan
interface SecurityScanRequest {
  projectId: string;
  environment: string;
  scanDepth: 'basic' | 'comprehensive';
}

// GET /api/v1/security/scans/{scanId}
interface SecurityScanResponse {
  scan: SecurityScan;
  aiAnalysis: {
    summary: string;
    prioritizedActions: string[];
    complianceStatus: ComplianceStatus;
  };
}
```

**AI Insights API**
```typescript
// POST /api/v1/ai/analyze
interface AIAnalysisRequest {
  projectId: string;
  dataType: 'performance' | 'security' | 'combined';
  timeRange: {
    start: Date;
    end: Date;
  };
}

interface AIAnalysisResponse {
  insights: {
    summary: string;
    recommendations: Recommendation[];
    trends: TrendAnalysis[];
  };
  confidence: number;
}
```

## Data Models

### Database Schema Design

**PostgreSQL Tables**

```sql
-- Users and authentication
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    plan VARCHAR(20) DEFAULT 'free',
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- API Projects
CREATE TABLE api_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    base_url VARCHAR(500) NOT NULL,
    public_showcase JSONB DEFAULT '{"enabled": false}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Environments
CREATE TABLE environments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES api_projects(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    base_url VARCHAR(500) NOT NULL,
    auth_config JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Security scans
CREATE TABLE security_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES api_projects(id) ON DELETE CASCADE,
    environment_id UUID REFERENCES environments(id),
    scan_type VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    findings JSONB DEFAULT '[]',
    overall_score INTEGER,
    ai_analysis JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP
);
```**Time
 Series Database (InfluxDB/TimescaleDB)**

```sql
-- Metrics time series table
CREATE TABLE metrics (
    time TIMESTAMPTZ NOT NULL,
    project_id UUID NOT NULL,
    environment VARCHAR(50) NOT NULL,
    endpoint VARCHAR(500) NOT NULL,
    method VARCHAR(10) NOT NULL,
    status_code INTEGER,
    latency_ms DOUBLE PRECISION,
    throughput_rps DOUBLE PRECISION,
    error_rate DOUBLE PRECISION,
    cpu_usage DOUBLE PRECISION,
    memory_usage_mb DOUBLE PRECISION,
    response_size_kb DOUBLE PRECISION,
    user_agent TEXT,
    ip_address INET,
    trace_id VARCHAR(32)
);

-- Create hypertable for time-series optimization
SELECT create_hypertable('metrics', 'time');

-- Performance test results
CREATE TABLE test_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL,
    environment_id UUID NOT NULL,
    test_config JSONB NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'running',
    summary JSONB DEFAULT '{}',
    raw_results JSONB DEFAULT '{}',
    ai_analysis JSONB DEFAULT '{}'
);
```

**Redis Data Structures**

```redis
# User sessions
SET user:session:{token} "{user_id: uuid, expires: timestamp}"

# Rate limiting
INCR rate_limit:{user_id}:{endpoint}:{window}
EXPIRE rate_limit:{user_id}:{endpoint}:{window} 3600

# Real-time metrics cache
ZADD metrics:latest:{project_id} {timestamp} "{metric_data}"

# Job queues
LPUSH queue:ai_analysis "{job_data}"
LPUSH queue:security_scan "{job_data}"
LPUSH queue:notifications "{job_data}"

# Alert thresholds cache
HSET alerts:{project_id} latency_threshold 500
HSET alerts:{project_id} error_rate_threshold 5.0
```

### Frontend Architecture

**Component Structure**
```
src/
├── components/
│   ├── dashboard/
│   │   ├── MetricsChart.tsx
│   │   ├── PerformanceOverview.tsx
│   │   ├── SecurityStatus.tsx
│   │   └── AIInsights.tsx
│   ├── projects/
│   │   ├── ProjectList.tsx
│   │   ├── ProjectForm.tsx
│   │   └── EnvironmentManager.tsx
│   ├── testing/
│   │   ├── TestRunner.tsx
│   │   ├── TestResults.tsx
│   │   └── TestConfiguration.tsx
│   ├── security/
│   │   ├── SecurityDashboard.tsx
│   │   ├── VulnerabilityList.tsx
│   │   └── ComplianceReport.tsx
│   ├── showcase/
│   │   ├── PublicShowcase.tsx
│   │   ├── BadgeGenerator.tsx
│   │   └── ShareSettings.tsx
│   └── common/
│       ├── Layout.tsx
│       ├── Navigation.tsx
│       └── LoadingSpinner.tsx
├── pages/
│   ├── api/
│   │   └── auth/
│   ├── dashboard/
│   ├── projects/
│   ├── security/
│   ├── showcase/
│   └── public/
├── hooks/
│   ├── useMetrics.ts
│   ├── useWebSocket.ts
│   ├── useAuth.ts
│   └── useAPI.ts
├── services/
│   ├── api.ts
│   ├── websocket.ts
│   └── auth.ts
├── types/
│   ├── api.ts
│   ├── metrics.ts
│   └── user.ts
└── utils/
    ├── formatters.ts
    ├── validators.ts
    └── constants.ts
```

**State Management with Zustand**
```typescript
// stores/metricsStore.ts
interface MetricsStore {
  currentProject: APIProject | null;
  metrics: MetricData[];
  realTimeMetrics: MetricData[];
  isLoading: boolean;
  error: string | null;
  
  setCurrentProject: (project: APIProject) => void;
  fetchMetrics: (projectId: string, timeRange: TimeRange) => Promise<void>;
  subscribeToRealTime: (projectId: string) => void;
  unsubscribeFromRealTime: () => void;
}

// stores/authStore.ts
interface AuthStore {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
}

// stores/testingStore.ts
interface TestingStore {
  activeTests: TestRun[];
  testHistory: TestResult[];
  
  runTest: (config: TestConfiguration) => Promise<string>;
  getTestResults: (testId: string) => Promise<TestResult>;
  cancelTest: (testId: string) => Promise<void>;
}
```

**Real-time Updates with WebSocket**
```typescript
// services/websocket.ts
class WebSocketService {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  
  connect(token: string) {
    this.ws = new WebSocket(`${WS_URL}?token=${token}`);
    
    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
    };
    
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.handleMessage(data);
    };
    
    this.ws.onclose = () => {
      this.handleReconnect();
    };
  }
  
  subscribe(channel: string, callback: (data: any) => void) {
    this.send({
      type: 'subscribe',
      channel,
      callback
    });
  }
  
  private handleMessage(data: any) {
    switch (data.type) {
      case 'metrics_update':
        useMetricsStore.getState().addRealTimeMetric(data.payload);
        break;
      case 'test_complete':
        useTestingStore.getState().updateTestStatus(data.payload);
        break;
      case 'security_alert':
        useNotificationStore.getState().addAlert(data.payload);
        break;
    }
  }
}
```

### Backend Service Architecture

**API Management Service (Node.js/Express)**
```typescript
// src/services/api-management/
├── controllers/
│   ├── ProjectController.ts
│   ├── EnvironmentController.ts
│   └── ShowcaseController.ts
├── models/
│   ├── Project.ts
│   ├── Environment.ts
│   └── User.ts
├── routes/
│   ├── projects.ts
│   ├── environments.ts
│   └── showcase.ts
├── middleware/
│   ├── auth.ts
│   ├── validation.ts
│   └── rateLimit.ts
├── services/
│   ├── ProjectService.ts
│   └── ShowcaseService.ts
└── utils/
    ├── database.ts
    └── logger.ts

// controllers/ProjectController.ts
export class ProjectController {
  async createProject(req: Request, res: Response) {
    try {
      const { name, description, baseUrl } = req.body;
      const userId = req.user.id;
      
      const project = await ProjectService.create({
        userId,
        name,
        description,
        baseUrl
      });
      
      // Trigger initial security scan
      await SecurityService.queueScan(project.id);
      
      res.status(201).json(project);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  }
  
  async getProjects(req: Request, res: Response) {
    const userId = req.user.id;
    const projects = await ProjectService.findByUserId(userId);
    res.json(projects);
  }
  
  async updateProject(req: Request, res: Response) {
    const { id } = req.params;
    const updates = req.body;
    
    const project = await ProjectService.update(id, updates);
    res.json(project);
  }
}
```

**Testing Engine Service (Node.js/Fastify)**
```typescript
// src/services/testing-engine/
├── controllers/
│   └── TestController.ts
├── engines/
│   ├── LoadTestEngine.ts
│   ├── SecurityTestEngine.ts
│   └── EndpointDiscovery.ts
├── models/
│   ├── TestRun.ts
│   └── TestResult.ts
├── queue/
│   ├── TestQueue.ts
│   └── workers/
│       ├── LoadTestWorker.ts
│       └── SecurityTestWorker.ts
└── utils/
    ├── testRunners/
    │   ├── K6Runner.ts
    │   └── ArtilleryRunner.ts
    └── parsers/
        ├── OpenAPIParser.ts
        └── PostmanParser.ts

// engines/LoadTestEngine.ts
export class LoadTestEngine {
  async runLoadTest(config: TestConfiguration): Promise<string> {
    const testId = generateTestId();
    
    // Queue the test for execution
    await TestQueue.add('load-test', {
      testId,
      config,
      timestamp: new Date()
    });
    
    return testId;
  }
  
  async discoverEndpoints(baseUrl: string): Promise<Endpoint[]> {
    const endpoints: Endpoint[] = [];
    
    // Try to find OpenAPI/Swagger documentation
    const openApiUrls = [
      `${baseUrl}/swagger.json`,
      `${baseUrl}/openapi.json`,
      `${baseUrl}/api-docs`,
      `${baseUrl}/docs/swagger.json`
    ];
    
    for (const url of openApiUrls) {
      try {
        const response = await fetch(url);
        if (response.ok) {
          const spec = await response.json();
          return OpenAPIParser.extractEndpoints(spec);
        }
      } catch (error) {
        // Continue to next URL
      }
    }
    
    // Fallback to common endpoint discovery
    return this.discoverCommonEndpoints(baseUrl);
  }
  
  private async discoverCommonEndpoints(baseUrl: string): Promise<Endpoint[]> {
    const commonPaths = [
      '/api/health',
      '/health',
      '/status',
      '/api/v1',
      '/api/users',
      '/users',
      '/api/auth',
      '/auth'
    ];
    
    const endpoints: Endpoint[] = [];
    
    for (const path of commonPaths) {
      try {
        const response = await fetch(`${baseUrl}${path}`, {
          method: 'HEAD',
          timeout: 5000
        });
        
        if (response.ok) {
          endpoints.push({
            path,
            method: 'GET',
            expectedStatus: response.status
          });
        }
      } catch (error) {
        // Endpoint not available
      }
    }
    
    return endpoints;
  }
}

// workers/LoadTestWorker.ts
export class LoadTestWorker {
  async process(job: Job) {
    const { testId, config } = job.data;
    
    try {
      // Update test status to running
      await TestService.updateStatus(testId, 'running');
      
      // Run the actual load test
      const results = await this.executeLoadTest(config);
      
      // Store results
      await TestService.storeResults(testId, results);
      
      // Queue AI analysis
      await AIQueue.add('analyze-performance', {
        testId,
        results
      });
      
      // Update status to completed
      await TestService.updateStatus(testId, 'completed');
      
    } catch (error) {
      await TestService.updateStatus(testId, 'failed', error.message);
    }
  }
  
  private async executeLoadTest(config: TestConfiguration): Promise<TestResults> {
    const k6Script = this.generateK6Script(config);
    
    // Execute k6 test
    const { stdout, stderr } = await execAsync(`k6 run --out json=results.json -`);
    
    // Parse results
    const rawResults = JSON.parse(fs.readFileSync('results.json', 'utf8'));
    
    return this.parseK6Results(rawResults);
  }
  
  private generateK6Script(config: TestConfiguration): string {
    return `
      import http from 'k6/http';
      import { check } from 'k6';
      
      export let options = {
        vus: ${config.concurrency},
        duration: '${config.duration}s',
      };
      
      export default function() {
        ${config.endpoints.map(endpoint => `
          let response = http.get('${config.baseUrl}${endpoint.path}');
          check(response, {
            'status is ${endpoint.expectedStatus}': (r) => r.status === ${endpoint.expectedStatus},
            'response time < 500ms': (r) => r.timings.duration < 500,
          });
        `).join('\n')}
      }
    `;
  }
}
```

**Security Analysis Service (Python/FastAPI)**
```python
# src/services/security-analysis/
├── app/
│   ├── main.py
│   ├── models/
│   │   ├── scan.py
│   │   └── finding.py
│   ├── services/
│   │   ├── scanner.py
│   │   ├── owasp_checker.py
│   │   └── ai_analyzer.py
│   ├── scanners/
│   │   ├── sql_injection.py
│   │   ├── xss_scanner.py
│   │   ├── auth_scanner.py
│   │   └── header_scanner.py
│   └── utils/
│       ├── http_client.py
│       └── report_generator.py

# services/scanner.py
class SecurityScanner:
    def __init__(self):
        self.scanners = [
            SQLInjectionScanner(),
            XSSScanner(),
            AuthScanner(),
            HeaderScanner(),
            OWASPChecker()
        ]
    
    async def scan_api(self, project_id: str, base_url: str) -> ScanResult:
        findings = []
        
        # Discover endpoints first
        endpoints = await self.discover_endpoints(base_url)
        
        # Run all scanners
        for scanner in self.scanners:
            scanner_findings = await scanner.scan(base_url, endpoints)
            findings.extend(scanner_findings)
        
        # Calculate overall security score
        score = self.calculate_security_score(findings)
        
        # Generate AI analysis
        ai_analysis = await AIAnalyzer.analyze_security_findings(findings)
        
        return ScanResult(
            project_id=project_id,
            findings=findings,
            score=score,
            ai_analysis=ai_analysis
        )
    
    def calculate_security_score(self, findings: List[Finding]) -> int:
        base_score = 100
        
        for finding in findings:
            if finding.severity == 'critical':
                base_score -= 25
            elif finding.severity == 'high':
                base_score -= 15
            elif finding.severity == 'medium':
                base_score -= 8
            elif finding.severity == 'low':
                base_score -= 3
        
        return max(0, base_score)

# scanners/sql_injection.py
class SQLInjectionScanner:
    def __init__(self):
        self.payloads = [
            "' OR '1'='1",
            "'; DROP TABLE users; --",
            "' UNION SELECT * FROM users --",
            "1' AND 1=1 --",
            "1' AND 1=2 --"
        ]
    
    async def scan(self, base_url: str, endpoints: List[Endpoint]) -> List[Finding]:
        findings = []
        
        for endpoint in endpoints:
            if endpoint.method in ['GET', 'POST']:
                for payload in self.payloads:
                    finding = await self.test_endpoint(base_url, endpoint, payload)
                    if finding:
                        findings.append(finding)
        
        return findings
    
    async def test_endpoint(self, base_url: str, endpoint: Endpoint, payload: str) -> Optional[Finding]:
        try:
            # Test query parameters
            if endpoint.method == 'GET':
                response = await http_client.get(
                    f"{base_url}{endpoint.path}?test={payload}"
                )
            else:
                response = await http_client.post(
                    f"{base_url}{endpoint.path}",
                    json={"test": payload}
                )
            
            # Check for SQL error patterns
            error_patterns = [
                "SQL syntax error",
                "mysql_fetch_array",
                "ORA-01756",
                "Microsoft OLE DB Provider",
                "PostgreSQL query failed"
            ]
            
            response_text = response.text.lower()
            for pattern in error_patterns:
                if pattern.lower() in response_text:
                    return Finding(
                        severity='high',
                        category='SQL Injection',
                        description=f'Potential SQL injection vulnerability detected in {endpoint.path}',
                        endpoint=endpoint.path,
                        recommendation='Use parameterized queries and input validation',
                        evidence=f'Payload: {payload}, Response contained: {pattern}'
                    )
        
        except Exception as e:
            # Log error but don't fail the scan
            logger.error(f"Error testing {endpoint.path}: {e}")
        
        return None
```

**AI Insights Service (Python/FastAPI)**
```python
# src/services/ai-insights/
├── app/
│   ├── main.py
│   ├── models/
│   │   ├── analysis.py
│   │   └── recommendation.py
│   ├── services/
│   │   ├── openai_service.py
│   │   ├── performance_analyzer.py
│   │   ├── security_analyzer.py
│   │   └── anomaly_detector.py
│   ├── prompts/
│   │   ├── performance_analysis.py
│   │   ├── security_analysis.py
│   │   └── optimization_recommendations.py
│   └── utils/
│       ├── data_processor.py
│       └── report_formatter.py

# services/performance_analyzer.py
class PerformanceAnalyzer:
    def __init__(self, openai_client):
        self.openai_client = openai_client
        self.anomaly_detector = AnomalyDetector()
    
    async def analyze_performance_data(self, project_id: str, metrics: List[MetricData]) -> PerformanceAnalysis:
        # Preprocess metrics data
        processed_data = self.preprocess_metrics(metrics)
        
        # Detect anomalies
        anomalies = await self.anomaly_detector.detect_anomalies(processed_data)
        
        # Generate AI insights
        insights = await self.generate_ai_insights(processed_data, anomalies)
        
        # Create recommendations
        recommendations = await self.generate_recommendations(insights, processed_data)
        
        return PerformanceAnalysis(
            project_id=project_id,
            summary=insights.summary,
            anomalies=anomalies,
            recommendations=recommendations,
            trends=insights.trends,
            confidence=insights.confidence
        )
    
    async def generate_ai_insights(self, data: ProcessedMetrics, anomalies: List[Anomaly]) -> AIInsights:
        prompt = f"""
        Analyze the following API performance data and provide insights:
        
        Performance Summary:
        - Average Latency: {data.avg_latency}ms
        - Peak Latency: {data.peak_latency}ms
        - Throughput: {data.avg_throughput} RPS
        - Error Rate: {data.error_rate}%
        - Uptime: {data.uptime}%
        
        Detected Anomalies:
        {self.format_anomalies(anomalies)}
        
        Endpoint Performance:
        {self.format_endpoint_data(data.endpoint_metrics)}
        
        Please provide:
        1. A concise summary of the API's performance health
        2. Key trends and patterns identified
        3. Potential bottlenecks or issues
        4. Performance compared to industry benchmarks
        
        Format your response as JSON with the following structure:
        {{
            "summary": "Overall performance assessment",
            "trends": ["trend1", "trend2"],
            "bottlenecks": ["bottleneck1", "bottleneck2"],
            "benchmark_comparison": "How this API compares to industry standards",
            "confidence": 0.85
        }}
        """
        
        response = await self.openai_client.chat.completions.create(
            model="gpt-4",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3
        )
        
        return json.loads(response.choices[0].message.content)
    
    async def generate_recommendations(self, insights: AIInsights, data: ProcessedMetrics) -> List[Recommendation]:
        prompt = f"""
        Based on the following performance analysis, generate specific, actionable optimization recommendations:
        
        Current Issues:
        {insights.bottlenecks}
        
        Performance Data:
        - Slowest Endpoints: {data.slowest_endpoints}
        - High Error Rate Endpoints: {data.high_error_endpoints}
        - Resource Usage Patterns: {data.resource_patterns}
        
        Generate 3-5 prioritized recommendations with:
        1. Specific action to take
        2. Expected impact
        3. Implementation difficulty (1-5 scale)
        4. Estimated time to implement
        
        Focus on practical, implementable solutions.
        """
        
        response = await self.openai_client.chat.completions.create(
            model="gpt-4",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.4
        )
        
        recommendations_data = json.loads(response.choices[0].message.content)
        
        return [
            Recommendation(
                title=rec["title"],
                description=rec["description"],
                impact=rec["impact"],
                difficulty=rec["difficulty"],
                estimated_time=rec["estimated_time"],
                priority=rec["priority"]
            )
            for rec in recommendations_data["recommendations"]
        ]

# services/anomaly_detector.py
class AnomalyDetector:
    def __init__(self):
        self.models = {
            'latency': IsolationForest(contamination=0.1),
            'throughput': IsolationForest(contamination=0.1),
            'error_rate': IsolationForest(contamination=0.1)
        }
    
    async def detect_anomalies(self, data: ProcessedMetrics) -> List[Anomaly]:
        anomalies = []
        
        # Detect latency anomalies
        latency_anomalies = self.detect_metric_anomalies(
            data.latency_series, 
            'latency',
            threshold=2.0  # 2 standard deviations
        )
        anomalies.extend(latency_anomalies)
        
        # Detect throughput anomalies
        throughput_anomalies = self.detect_metric_anomalies(
            data.throughput_series,
            'throughput',
            threshold=2.0
        )
        anomalies.extend(throughput_anomalies)
        
        # Detect error rate spikes
        error_anomalies = self.detect_error_spikes(data.error_series)
        anomalies.extend(error_anomalies)
        
        return anomalies
    
    def detect_metric_anomalies(self, series: List[float], metric_type: str, threshold: float) -> List[Anomaly]:
        if len(series) < 10:  # Need minimum data points
            return []
        
        # Calculate rolling statistics
        rolling_mean = pd.Series(series).rolling(window=10).mean()
        rolling_std = pd.Series(series).rolling(window=10).std()
        
        anomalies = []
        for i, value in enumerate(series):
            if i < 10:  # Skip initial window
                continue
                
            z_score = abs((value - rolling_mean.iloc[i]) / rolling_std.iloc[i])
            
            if z_score > threshold:
                anomalies.append(Anomaly(
                    type=metric_type,
                    timestamp=data.timestamps[i],
                    value=value,
                    expected_range=(
                        rolling_mean.iloc[i] - threshold * rolling_std.iloc[i],
                        rolling_mean.iloc[i] + threshold * rolling_std.iloc[i]
                    ),
                    severity='high' if z_score > 3.0 else 'medium',
                    description=f'Unusual {metric_type} detected: {value} (expected: {rolling_mean.iloc[i]:.2f})'
                ))
        
        return anomalies
```

## Error Handling

### Global Error Handling Strategy

**Frontend Error Boundaries**
```typescript
// components/ErrorBoundary.tsx
class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  
  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }
  
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log error to monitoring service
    ErrorService.logError(error, {
      component: this.props.componentName,
      errorInfo,
      userId: useAuthStore.getState().user?.id,
      timestamp: new Date().toISOString()
    });
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <div className="error-fallback">
          <h2>Something went wrong</h2>
          <p>We've been notified and are working on a fix.</p>
          <button onClick={() => this.setState({ hasError: false, error: null })}>
            Try Again
          </button>
        </div>
      );
    }
    
    return this.props.children;
  }
}
```

**API Error Handling**
```typescript
// services/api.ts
class APIService {
  private async request<T>(url: string, options: RequestOptions): Promise<T> {
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getToken()}`,
          ...options.headers
        }
      });
      
      if (!response.ok) {
        throw new APIError(
          response.status,
          await response.text(),
          response.statusText
        );
      }
      
      return await response.json();
    } catch (error) {
      if (error instanceof APIError) {
        throw error;
      }
      
      // Network or other errors
      throw new APIError(0, 'Network error', error.message);
    }
  }
  
  async handleError(error: APIError) {
    switch (error.status) {
      case 401:
        // Token expired, try to refresh
        await this.refreshToken();
        break;
      case 403:
        // Insufficient permissions
        useNotificationStore.getState().addError('Insufficient permissions');
        break;
      case 429:
        // Rate limited
        const retryAfter = error.headers?.['retry-after'] || 60;
        useNotificationStore.getState().addWarning(`Rate limited. Try again in ${retryAfter} seconds`);
        break;
      case 500:
        // Server error
        useNotificationStore.getState().addError('Server error. Please try again later.');
        break;
      default:
        useNotificationStore.getState().addError(error.message);
    }
  }
}

class APIError extends Error {
  constructor(
    public status: number,
    public body: string,
    public statusText: string,
    public headers?: Record<string, string>
  ) {
    super(`API Error ${status}: ${statusText}`);
    this.name = 'APIError';
  }
}
```

**Backend Error Handling**
```typescript
// middleware/errorHandler.ts
export const errorHandler = (error: Error, req: Request, res: Response, next: NextFunction) => {
  // Log error
  logger.error('API Error:', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    userId: req.user?.id,
    timestamp: new Date().toISOString()
  });
  
  // Handle specific error types
  if (error instanceof ValidationError) {
    return res.status(400).json({
      error: 'Validation Error',
      details: error.details,
      code: 'VALIDATION_ERROR'
    });
  }
  
  if (error instanceof AuthenticationError) {
    return res.status(401).json({
      error: 'Authentication required',
      code: 'AUTH_REQUIRED'
    });
  }
  
  if (error instanceof AuthorizationError) {
    return res.status(403).json({
      error: 'Insufficient permissions',
      code: 'INSUFFICIENT_PERMISSIONS'
    });
  }
  
  if (error instanceof RateLimitError) {
    return res.status(429).json({
      error: 'Rate limit exceeded',
      retryAfter: error.retryAfter,
      code: 'RATE_LIMIT_EXCEEDED'
    });
  }
  
  // Default server error
  res.status(500).json({
    error: 'Internal server error',
    code: 'INTERNAL_ERROR',
    requestId: req.id
  });
};
```

### Circuit Breaker Pattern
```typescript
// utils/circuitBreaker.ts
class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  
  constructor(
    private threshold: number = 5,
    private timeout: number = 60000,
    private monitoringPeriod: number = 10000
  ) {}
  
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }
    
    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }
  
  private onSuccess() {
    this.failures = 0;
    this.state = 'CLOSED';
  }
  
  private onFailure() {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= this.threshold) {
      this.state = 'OPEN';
    }
  }
}
```

## Testing Strategy

### Frontend Testing

**Unit Tests with Jest and React Testing Library**
```typescript
// __tests__/components/MetricsChart.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { MetricsChart } from '../components/dashboard/MetricsChart';
import { mockMetricsData } from '../__mocks__/metrics';

describe('MetricsChart', () => {
  it('renders chart with metrics data', async () => {
    render(<MetricsChart data={mockMetricsData} />);
    
    await waitFor(() => {
      expect(screen.getByTestId('metrics-chart')).toBeInTheDocument();
    });
    
    expect(screen.getByText('Average Latency')).toBeInTheDocument();
    expect(screen.getByText('125ms')).toBeInTheDocument();
  });
  
  it('shows loading state when data is loading', () => {
    render(<MetricsChart data={null} loading={true} />);
    
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });
  
  it('handles empty data gracefully', () => {
    render(<MetricsChart data={[]} />);
    
    expect(screen.getByText('No data available')).toBeInTheDocument();
  });
});

// __tests__/hooks/useMetrics.test.ts
import { renderHook, act } from '@testing-library/react';
import { useMetrics } from '../hooks/useMetrics';
import { mockApiService } from '../__mocks__/api';

jest.mock('../services/api', () => mockApiService);

describe('useMetrics', () => {
  it('fetches metrics data successfully', async () => {
    const { result } = renderHook(() => useMetrics('project-123'));
    
    expect(result.current.loading).toBe(true);
    
    await act(async () => {
      await result.current.fetchMetrics();
    });
    
    expect(result.current.loading).toBe(false);
    expect(result.current.metrics).toHaveLength(10);
    expect(result.current.error).toBeNull();
  });
  
  it('handles fetch errors', async () => {
    mockApiService.getMetrics.mockRejectedValueOnce(new Error('API Error'));
    
    const { result } = renderHook(() => useMetrics('project-123'));
    
    await act(async () => {
      await result.current.fetchMetrics();
    });
    
    expect(result.current.error).toBe('Failed to fetch metrics');
    expect(result.current.metrics).toEqual([]);
  });
});
```

**Integration Tests with Cypress**
```typescript
// cypress/e2e/dashboard.cy.ts
describe('Dashboard', () => {
  beforeEach(() => {
    cy.login('test@example.com', 'password');
    cy.visit('/dashboard');
  });
  
  it('displays project metrics', () => {
    cy.get('[data-testid="project-selector"]').select('Test Project');
    
    cy.get('[data-testid="metrics-chart"]').should('be.visible');
    cy.get('[data-testid="latency-metric"]').should('contain', 'ms');
    cy.get('[data-testid="throughput-metric"]').should('contain', 'RPS');
  });
  
  it('runs performance test', () => {
    cy.get('[data-testid="run-test-button"]').click();
    
    cy.get('[data-testid="test-config-modal"]').should('be.visible');
    cy.get('[data-testid="duration-input"]').type('60');
    cy.get('[data-testid="concurrency-input"]').type('10');
    
    cy.get('[data-testid="start-test-button"]').click();
    
    cy.get('[data-testid="test-status"]').should('contain', 'Running');
    
    // Wait for test completion (with timeout)
    cy.get('[data-testid="test-status"]', { timeout: 120000 })
      .should('contain', 'Completed');
  });
  
  it('shows security scan results', () => {
    cy.get('[data-testid="security-tab"]').click();
    
    cy.get('[data-testid="security-score"]').should('be.visible');
    cy.get('[data-testid="vulnerability-list"]').should('exist');
    
    cy.get('[data-testid="run-security-scan"]').click();
    cy.get('[data-testid="scan-progress"]').should('be.visible');
  });
});

// cypress/support/commands.ts
Cypress.Commands.add('login', (email: string, password: string) => {
  cy.request({
    method: 'POST',
    url: '/api/auth/login',
    body: { email, password }
  }).then((response) => {
    window.localStorage.setItem('auth_token', response.body.token);
  });
});
```

### Backend Testing

**Unit Tests with Jest**
```typescript
// __tests__/services/ProjectService.test.ts
import { ProjectService } from '../src/services/ProjectService';
import { mockDatabase } from '../__mocks__/database';

jest.mock('../src/utils/database', () => mockDatabase);

describe('ProjectService', () => {
  beforeEach(() => {
    mockDatabase.reset();
  });
  
  describe('create', () => {
    it('creates a new project successfully', async () => {
      const projectData = {
        userId: 'user-123',
        name: 'Test API',
        description: 'Test description',
        baseUrl: 'https://api.example.com'
      };
      
      const project = await ProjectService.create(projectData);
      
      expect(project.id).toBeDefined();
      expect(project.name).toBe('Test API');
      expect(project.userId).toBe('user-123');
      expect(mockDatabase.projects.create).toHaveBeenCalledWith(projectData);
    });
    
    it('validates required fields', async () => {
      const invalidData = {
        userId: 'user-123',
        name: '',
        baseUrl: 'invalid-url'
      };
      
      await expect(ProjectService.create(invalidData))
        .rejects.toThrow('Name is required');
    });
    
    it('validates URL format', async () => {
      const invalidData = {
        userId: 'user-123',
        name: 'Test API',
        baseUrl: 'not-a-url'
      };
      
      await expect(ProjectService.create(invalidData))
        .rejects.toThrow('Invalid URL format');
    });
  });
  
  describe('findByUserId', () => {
    it('returns user projects', async () => {
      const userId = 'user-123';
      const mockProjects = [
        { id: '1', name: 'Project 1', userId },
        { id: '2', name: 'Project 2', userId }
      ];
      
      mockDatabase.projects.findMany.mockResolvedValue(mockProjects);
      
      const projects = await ProjectService.findByUserId(userId);
      
      expect(projects).toHaveLength(2);
      expect(projects[0].name).toBe('Project 1');
    });
  });
});

// __tests__/controllers/ProjectController.test.ts
import request from 'supertest';
import { app } from '../src/app';
import { generateAuthToken } from '../src/utils/auth';

describe('ProjectController', () => {
  let authToken: string;
  
  beforeEach(() => {
    authToken = generateAuthToken({ id: 'user-123', email: 'test@example.com' });
  });
  
  describe('POST /api/projects', () => {
    it('creates a new project', async () => {
      const projectData = {
        name: 'Test API',
        description: 'Test description',
        baseUrl: 'https://api.example.com'
      };
      
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send(projectData)
        .expect(201);
      
      expect(response.body.name).toBe('Test API');
      expect(response.body.id).toBeDefined();
    });
    
    it('requires authentication', async () => {
      await request(app)
        .post('/api/projects')
        .send({ name: 'Test' })
        .expect(401);
    });
    
    it('validates input data', async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: '' })
        .expect(400);
      
      expect(response.body.error).toContain('Name is required');
    });
  });
  
  describe('GET /api/projects', () => {
    it('returns user projects', async () => {
      const response = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
      
      expect(Array.isArray(response.body)).toBe(true);
    });
  });
});
```

**Load Testing with k6**
```javascript
// tests/load/api-endpoints.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

export let errorRate = new Rate('errors');

export let options = {
  stages: [
    { duration: '2m', target: 10 }, // Ramp up
    { duration: '5m', target: 10 }, // Stay at 10 users
    { duration: '2m', target: 20 }, // Ramp up to 20 users
    { duration: '5m', target: 20 }, // Stay at 20 users
    { duration: '2m', target: 0 },  // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests under 500ms
    http_req_failed: ['rate<0.1'],    // Error rate under 10%
    errors: ['rate<0.1'],
  },
};

const BASE_URL = 'http://localhost:3000/api';
const AUTH_TOKEN = 'your-test-token';

export default function() {
  // Test project creation
  let createResponse = http.post(`${BASE_URL}/projects`, 
    JSON.stringify({
      name: `Test Project ${Math.random()}`,
      baseUrl: 'https://api.example.com'
    }), 
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AUTH_TOKEN}`
      }
    }
  );
  
  let createSuccess = check(createResponse, {
    'project creation status is 201': (r) => r.status === 201,
    'project creation response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  errorRate.add(!createSuccess);
  
  if (createSuccess) {
    let project = JSON.parse(createResponse.body);
    
    // Test running a performance test
    let testResponse = http.post(`${BASE_URL}/tests/run`,
      JSON.stringify({
        projectId: project.id,
        testConfig: {
          duration: 30,
          concurrency: 5
        }
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${AUTH_TOKEN}`
        }
      }
    );
    
    let testSuccess = check(testResponse, {
      'test run status is 200': (r) => r.status === 200,
      'test run response time < 1000ms': (r) => r.timings.duration < 1000,
    });
    
    errorRate.add(!testSuccess);
  }
  
  sleep(1);
}
```

### Security Testing

**OWASP ZAP Integration**
```python
# tests/security/zap_scan.py
from zapv2 import ZAPv2
import time
import json

class SecurityScanner:
    def __init__(self, target_url):
        self.zap = ZAPv2(proxies={'http': 'http://127.0.0.1:8080', 'https': 'http://127.0.0.1:8080'})
        self.target_url = target_url
    
    def run_passive_scan(self):
        """Run passive security scan"""
        print(f'Starting passive scan on {self.target_url}')
        
        # Spider the target
        scan_id = self.zap.spider.scan(self.target_url)
        
        # Wait for spider to complete
        while int(self.zap.spider.status(scan_id)) < 100:
            print(f'Spider progress: {self.zap.spider.status(scan_id)}%')
            time.sleep(2)
        
        print('Spider completed')
        
        # Wait for passive scan to complete
        while int(self.zap.pscan.records_to_scan) > 0:
            print(f'Passive scan remaining: {self.zap.pscan.records_to_scan}')
            time.sleep(2)
        
        return self.get_scan_results()
    
    def run_active_scan(self):
        """Run active security scan"""
        print(f'Starting active scan on {self.target_url}')
        
        scan_id = self.zap.ascan.scan(self.target_url)
        
        while int(self.zap.ascan.status(scan_id)) < 100:
            print(f'Active scan progress: {self.zap.ascan.status(scan_id)}%')
            time.sleep(5)
        
        print('Active scan completed')
        return self.get_scan_results()
    
    def get_scan_results(self):
        """Get scan results and format them"""
        alerts = self.zap.core.alerts()
        
        results = {
            'high_risk': [],
            'medium_risk': [],
            'low_risk': [],
            'informational': []
        }
        
        for alert in alerts:
            risk_level = alert['risk'].lower()
            if risk_level == 'high':
                results['high_risk'].append(alert)
            elif risk_level == 'medium':
                results['medium_risk'].append(alert)
            elif risk_level == 'low':
                results['low_risk'].append(alert)
            else:
                results['informational'].append(alert)
        
        return results
    
    def generate_report(self, results):
        """Generate security report"""
        report = {
            'scan_date': time.strftime('%Y-%m-%d %H:%M:%S'),
            'target_url': self.target_url,
            'summary': {
                'high_risk_count': len(results['high_risk']),
                'medium_risk_count': len(results['medium_risk']),
                'low_risk_count': len(results['low_risk']),
                'total_issues': sum(len(v) for v in results.values())
            },
            'findings': results
        }
        
        return report

if __name__ == '__main__':
    scanner = SecurityScanner('http://localhost:3000')
    
    # Run scans
    passive_results = scanner.run_passive_scan()
    active_results = scanner.run_active_scan()
    
    # Generate reports
    passive_report = scanner.generate_report(passive_results)
    active_report = scanner.generate_report(active_results)
    
    # Save reports
    with open('passive_scan_report.json', 'w') as f:
        json.dump(passive_report, f, indent=2)
    
    with open('active_scan_report.json', 'w') as f:
        json.dump(active_report, f, indent=2)
    
    print('Security scan completed. Reports saved.')
```

This comprehensive design document covers all aspects of the Servitor platform architecture, from the high-level system design down to specific implementation details, error handling strategies, and testing approaches. The design addresses all requirements specified in the requirements document and provides a solid foundation for implementation.

<function_calls>
<invoke name="userInput">
<parameter name="question">**Does the design look good? If so, we can move on to the implementation plan.**## Ex
tended Architecture Components

### SDK and CLI Architecture

**SDK Design Pattern**
```typescript
// Common SDK interface across languages
interface ServitorSDK {
  configure(options: SDKOptions): void;
  trackRequest(request: RequestMetrics): void;
  trackCustomMetric(name: string, value: number, tags?: Tags): void;
  createSpan(name: string): Span;
  flush(): Promise<void>;
}

// Node.js SDK Implementation
class ServitorNodeSDK implements ServitorSDK {
  private client: HTTPClient;
  private buffer: MetricBuffer;
  private config: SDKConfig;
  
  configure(options: SDKOptions) {
    this.config = new SDKConfig(options);
    this.client = new HTTPClient(this.config.endpoint, this.config.apiKey);
    this.buffer = new MetricBuffer(this.config.batchSize);
    
    // Auto-instrument popular frameworks
    if (this.config.autoInstrument) {
      this.instrumentExpress();
      this.instrumentFastify();
    }
  }
  
  private instrumentExpress() {
    const express = require('express');
    const originalUse = express.application.use;
    
    express.application.use = function(path: any, ...handlers: any[]) {
      // Wrap handlers with metric collection
      const wrappedHandlers = handlers.map(handler => 
        this.wrapHandler(handler)
      );
      return originalUse.call(this, path, ...wrappedHandlers);
    };
  }
}
```

**CLI Architecture**
```bash
# CLI Command Structure
servitor/
├── cmd/
│   ├── root.go
│   ├── init.go
│   ├── deploy.go
│   ├── test.go
│   └── scorecard.go
├── pkg/
│   ├── api/
│   │   └── client.go
│   ├── config/
│   │   └── config.go
│   └── utils/
│       └── formatter.go
└── internal/
    ├── commands/
    └── templates/

# Example CLI commands
servitor init --project "My API" --url "https://api.example.com"
servitor test run --environment production --duration 5m
servitor scorecard publish --public --badge-style flat
servitor deploy webhook --url "https://hooks.slack.com/..."
```

### Cryptographic Integrity System

**Digital Signature Architecture**
```typescript
interface SignatureService {
  generateKeyPair(): Promise<KeyPair>;
  signScorecard(scorecard: Scorecard, privateKey: string): Promise<SignedScorecard>;
  verifySignature(signedScorecard: SignedScorecard, publicKey: string): Promise<boolean>;
  rotateKeys(projectId: string): Promise<void>;
}

class Ed25519SignatureService implements SignatureService {
  async signScorecard(scorecard: Scorecard, privateKey: string): Promise<SignedScorecard> {
    const payload = JSON.stringify({
      projectId: scorecard.projectId,
      metrics: scorecard.metrics,
      timestamp: scorecard.timestamp,
      version: scorecard.version
    });
    
    const signature = await ed25519.sign(payload, privateKey);
    
    return {
      ...scorecard,
      signature: {
        algorithm: 'Ed25519',
        value: signature,
        publicKey: await ed25519.getPublicKey(privateKey),
        timestamp: new Date().toISOString()
      }
    };
  }
  
  async verifySignature(signedScorecard: SignedScorecard, publicKey: string): Promise<boolean> {
    const payload = JSON.stringify({
      projectId: signedScorecard.projectId,
      metrics: signedScorecard.metrics,
      timestamp: signedScorecard.timestamp,
      version: signedScorecard.version
    });
    
    return ed25519.verify(signedScorecard.signature.value, payload, publicKey);
  }
}
```

**Secure Badge System**
```typescript
interface BadgeService {
  generateSecureBadge(projectId: string, metrics: BadgeMetrics): Promise<SecureBadge>;
  validateBadge(badgeUrl: string): Promise<ValidationResult>;
  refreshBadge(badgeId: string): Promise<SecureBadge>;
}

class HashVerifiedBadgeService implements BadgeService {
  async generateSecureBadge(projectId: string, metrics: BadgeMetrics): Promise<SecureBadge> {
    const badgeData = {
      projectId,
      metrics,
      timestamp: Date.now(),
      expires: Date.now() + (24 * 60 * 60 * 1000) // 24 hours
    };
    
    const hash = await this.generateHash(badgeData);
    const badgeId = generateUUID();
    
    // Store badge data with expiration
    await this.redis.setex(`badge:${badgeId}`, 86400, JSON.stringify(badgeData));
    
    return {
      id: badgeId,
      url: `${this.baseUrl}/badge/${badgeId}?hash=${hash}`,
      embedCode: this.generateEmbedCode(badgeId, hash),
      expires: new Date(badgeData.expires)
    };
  }
  
  private async generateHash(data: any): Promise<string> {
    const payload = JSON.stringify(data);
    const hash = crypto.createHmac('sha256', this.secretKey)
      .update(payload)
      .digest('hex');
    return hash;
  }
}
```

### Advanced Alerting Integration Architecture

**Multi-Channel Alert Router**
```typescript
interface AlertChannel {
  name: string;
  type: 'slack' | 'discord' | 'pagerduty' | 'webhook' | 'email';
  config: ChannelConfig;
  send(alert: Alert): Promise<DeliveryResult>;
}

class SlackAlertChannel implements AlertChannel {
  name = 'slack';
  type = 'slack' as const;
  
  constructor(private config: SlackConfig) {}
  
  async send(alert: Alert): Promise<DeliveryResult> {
    const message = this.formatSlackMessage(alert);
    
    try {
      const response = await fetch(this.config.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message)
      });
      
      return {
        success: response.ok,
        messageId: response.headers.get('x-slack-message-id'),
        timestamp: new Date()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        timestamp: new Date()
      };
    }
  }
  
  private formatSlackMessage(alert: Alert): SlackMessage {
    const color = this.getAlertColor(alert.severity);
    
    return {
      attachments: [{
        color,
        title: `🚨 ${alert.title}`,
        text: alert.description,
        fields: [
          {
            title: 'Project',
            value: alert.projectName,
            short: true
          },
          {
            title: 'Environment',
            value: alert.environment,
            short: true
          },
          {
            title: 'Metric',
            value: `${alert.metricName}: ${alert.currentValue}`,
            short: true
          },
          {
            title: 'Threshold',
            value: alert.threshold.toString(),
            short: true
          }
        ],
        actions: [
          {
            type: 'button',
            text: 'View Dashboard',
            url: `${this.config.dashboardUrl}/projects/${alert.projectId}`
          },
          {
            type: 'button',
            text: 'Acknowledge',
            name: 'acknowledge',
            value: alert.id
          }
        ],
        footer: 'Servitor API Monitoring',
        ts: Math.floor(alert.timestamp.getTime() / 1000)
      }]
    };
  }
}

class PagerDutyAlertChannel implements AlertChannel {
  name = 'pagerduty';
  type = 'pagerduty' as const;
  
  async send(alert: Alert): Promise<DeliveryResult> {
    const event = {
      routing_key: this.config.integrationKey,
      event_action: 'trigger',
      dedup_key: `servitor-${alert.projectId}-${alert.metricName}`,
      payload: {
        summary: alert.title,
        source: 'Servitor API Monitoring',
        severity: this.mapSeverity(alert.severity),
        component: alert.projectName,
        group: alert.environment,
        class: alert.metricName,
        custom_details: {
          current_value: alert.currentValue,
          threshold: alert.threshold,
          dashboard_url: `${this.config.dashboardUrl}/projects/${alert.projectId}`
        }
      }
    };
    
    const response = await fetch('https://events.pagerduty.com/v2/enqueue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event)
    });
    
    return {
      success: response.ok,
      messageId: (await response.json()).dedup_key,
      timestamp: new Date()
    };
  }
}
```

### Billing and Plan Management Architecture

**Stripe Integration Service**
```typescript
interface BillingService {
  createSubscription(userId: string, planId: string): Promise<Subscription>;
  updateSubscription(subscriptionId: string, planId: string): Promise<Subscription>;
  trackUsage(userId: string, metric: string, quantity: number): Promise<void>;
  enforceQuotas(userId: string, resource: string): Promise<QuotaResult>;
}

class StripeBillingService implements BillingService {
  constructor(private stripe: Stripe) {}
  
  async createSubscription(userId: string, planId: string): Promise<Subscription> {
    const user = await UserService.findById(userId);
    
    // Create or retrieve Stripe customer
    let customer = await this.stripe.customers.list({
      email: user.email,
      limit: 1
    });
    
    if (customer.data.length === 0) {
      customer = await this.stripe.customers.create({
        email: user.email,
        metadata: { userId }
      });
    }
    
    // Create subscription with usage-based pricing
    const subscription = await this.stripe.subscriptions.create({
      customer: customer.id,
      items: [
        {
          price: planId,
          quantity: 1
        },
        {
          price: 'price_api_requests', // Usage-based pricing
        },
        {
          price: 'price_data_retention', // Storage-based pricing
        }
      ],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent']
    });
    
    return this.mapStripeSubscription(subscription);
  }
  
  async trackUsage(userId: string, metric: string, quantity: number): Promise<void> {
    const subscription = await this.getUserSubscription(userId);
    const usageRecord = await this.stripe.subscriptionItems.createUsageRecord(
      subscription.items.find(item => item.price.lookup_key === metric)?.id,
      {
        quantity,
        timestamp: Math.floor(Date.now() / 1000),
        action: 'increment'
      }
    );
    
    // Update local usage tracking
    await UsageService.recordUsage(userId, metric, quantity);
  }
}

// Plan enforcement middleware
class PlanEnforcementMiddleware {
  async enforce(req: Request, res: Response, next: NextFunction) {
    const userId = req.user.id;
    const resource = this.getResourceFromRequest(req);
    
    const quotaResult = await BillingService.enforceQuotas(userId, resource);
    
    if (!quotaResult.allowed) {
      return res.status(429).json({
        error: 'Quota exceeded',
        message: quotaResult.message,
        upgradeUrl: `/billing/upgrade?plan=${quotaResult.suggestedPlan}`
      });
    }
    
    // Track usage for billing
    await BillingService.trackUsage(userId, resource, 1);
    
    next();
  }
}
```

### Security and Governance Architecture

**Secrets Management System**
```typescript
interface SecretsManager {
  storeSecret(key: string, value: string, options?: SecretOptions): Promise<void>;
  retrieveSecret(key: string): Promise<string>;
  rotateSecret(key: string): Promise<string>;
  listSecrets(prefix?: string): Promise<SecretMetadata[]>;
}

class VaultSecretsManager implements SecretsManager {
  constructor(private vault: VaultClient) {}
  
  async storeSecret(key: string, value: string, options: SecretOptions = {}): Promise<void> {
    const encryptedValue = await this.encrypt(value);
    
    await this.vault.write(`secret/data/${key}`, {
      data: {
        value: encryptedValue,
        created_at: new Date().toISOString(),
        expires_at: options.expiresAt?.toISOString(),
        rotation_interval: options.rotationInterval
      }
    });
    
    // Schedule automatic rotation if specified
    if (options.rotationInterval) {
      await this.scheduleRotation(key, options.rotationInterval);
    }
  }
  
  async rotateSecret(key: string): Promise<string> {
    const newValue = this.generateSecureValue();
    
    // Store new secret version
    await this.storeSecret(key, newValue);
    
    // Update all services using this secret
    await this.updateServiceConfigurations(key, newValue);
    
    // Audit log the rotation
    await AuditLogger.log({
      action: 'secret_rotated',
      resource: key,
      timestamp: new Date(),
      user: 'system'
    });
    
    return newValue;
  }
  
  private async scheduleRotation(key: string, interval: number): Promise<void> {
    await this.scheduler.schedule({
      name: `rotate_secret_${key}`,
      cron: this.intervalToCron(interval),
      job: () => this.rotateSecret(key)
    });
  }
}

// Content Security Policy configuration
class SecurityHeadersMiddleware {
  private cspConfig: CSPConfig;
  
  constructor(config: CSPConfig) {
    this.cspConfig = config;
  }
  
  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Content Security Policy
      res.setHeader('Content-Security-Policy', this.buildCSP());
      
      // HTTP Strict Transport Security
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
      
      // Other security headers
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '1; mode=block');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      
      next();
    };
  }
  
  private buildCSP(): string {
    const directives = [
      `default-src 'self'`,
      `script-src 'self' 'unsafe-inline' ${this.cspConfig.scriptSources.join(' ')}`,
      `style-src 'self' 'unsafe-inline' ${this.cspConfig.styleSources.join(' ')}`,
      `img-src 'self' data: ${this.cspConfig.imageSources.join(' ')}`,
      `connect-src 'self' ${this.cspConfig.connectSources.join(' ')}`,
      `font-src 'self' ${this.cspConfig.fontSources.join(' ')}`,
      `frame-ancestors 'none'`,
      `base-uri 'self'`,
      `form-action 'self'`
    ];
    
    return directives.join('; ');
  }
}
```

### Organization and SSO Architecture

**Multi-Tenant Workspace System**
```typescript
interface WorkspaceService {
  createWorkspace(name: string, ownerId: string): Promise<Workspace>;
  inviteUser(workspaceId: string, email: string, role: Role): Promise<Invitation>;
  switchWorkspace(userId: string, workspaceId: string): Promise<void>;
  enforceRBAC(userId: string, resource: string, action: string): Promise<boolean>;
}

class MultiTenantWorkspaceService implements WorkspaceService {
  async createWorkspace(name: string, ownerId: string): Promise<Workspace> {
    const workspace = await WorkspaceModel.create({
      name,
      ownerId,
      settings: {
        branding: {
          logo: null,
          primaryColor: '#3B82F6',
          customDomain: null
        },
        security: {
          ssoRequired: false,
          mfaRequired: false,
          sessionTimeout: 8 * 60 * 60 * 1000 // 8 hours
        }
      }
    });
    
    // Create default owner role
    await RoleAssignmentModel.create({
      userId: ownerId,
      workspaceId: workspace.id,
      role: 'owner',
      permissions: ['*'] // Full permissions
    });
    
    return workspace;
  }
  
  async enforceRBAC(userId: string, resource: string, action: string): Promise<boolean> {
    const userRoles = await this.getUserRoles(userId);
    
    for (const role of userRoles) {
      if (await this.checkPermission(role, resource, action)) {
        return true;
      }
    }
    
    return false;
  }
  
  private async checkPermission(role: Role, resource: string, action: string): Promise<boolean> {
    // Check wildcard permissions
    if (role.permissions.includes('*')) {
      return true;
    }
    
    // Check specific resource permissions
    const resourcePermissions = role.permissions.filter(p => 
      p.startsWith(resource) || p.startsWith('*')
    );
    
    for (const permission of resourcePermissions) {
      if (this.matchesPermission(permission, resource, action)) {
        return true;
      }
    }
    
    return false;
  }
}

// SSO Integration
class SSOService {
  private providers: Map<string, SSOProvider> = new Map();
  
  constructor() {
    this.providers.set('google', new GoogleSSOProvider());
    this.providers.set('github', new GitHubSSOProvider());
    this.providers.set('oidc', new OIDCSSOProvider());
  }
  
  async authenticate(provider: string, token: string): Promise<SSOResult> {
    const ssoProvider = this.providers.get(provider);
    if (!ssoProvider) {
      throw new Error(`Unsupported SSO provider: ${provider}`);
    }
    
    const userInfo = await ssoProvider.validateToken(token);
    
    // Find or create user
    let user = await UserService.findByEmail(userInfo.email);
    if (!user) {
      user = await UserService.create({
        email: userInfo.email,
        name: userInfo.name,
        avatar: userInfo.avatar,
        ssoProvider: provider,
        ssoId: userInfo.id
      });
    }
    
    // Generate JWT token
    const jwtToken = await JWTService.generateToken(user);
    
    return {
      user,
      token: jwtToken,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    };
  }
}

class GoogleSSOProvider implements SSOProvider {
  async validateToken(token: string): Promise<SSOUserInfo> {
    const response = await fetch(`https://www.googleapis.com/oauth2/v2/userinfo?access_token=${token}`);
    
    if (!response.ok) {
      throw new Error('Invalid Google token');
    }
    
    const data = await response.json();
    
    return {
      id: data.id,
      email: data.email,
      name: data.name,
      avatar: data.picture,
      verified: data.verified_email
    };
  }
}
```

## Error Handling

### Comprehensive Error Management Strategy

**Global Error Handler**
```typescript
class GlobalErrorHandler {
  handle(error: Error, req: Request, res: Response, next: NextFunction) {
    const errorId = generateErrorId();
    
    // Log error with context
    logger.error('Unhandled error', {
      errorId,
      error: error.message,
      stack: error.stack,
      url: req.url,
      method: req.method,
      userId: req.user?.id,
      timestamp: new Date().toISOString()
    });
    
    // Determine error type and response
    if (error instanceof ValidationError) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details,
        errorId
      });
    }
    
    if (error instanceof AuthenticationError) {
      return res.status(401).json({
        error: 'Authentication required',
        errorId
      });
    }
    
    if (error instanceof AuthorizationError) {
      return res.status(403).json({
        error: 'Insufficient permissions',
        errorId
      });
    }
    
    if (error instanceof RateLimitError) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        retryAfter: error.retryAfter,
        errorId
      });
    }
    
    // Default to 500 for unknown errors
    res.status(500).json({
      error: 'Internal server error',
      errorId,
      message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
    });
  }
}
```

## Testing Strategy

### Extended Testing Architecture

**Integration Testing Framework**
```typescript
// Test utilities for extended features
class TestUtils {
  static async createTestWorkspace(ownerId: string): Promise<Workspace> {
    return WorkspaceService.createWorkspace('Test Workspace', ownerId);
  }
  
  static async mockStripeWebhook(event: StripeEvent): Promise<void> {
    const signature = this.generateStripeSignature(event);
    
    await request(app)
      .post('/webhooks/stripe')
      .set('stripe-signature', signature)
      .send(event)
      .expect(200);
  }
  
  static async mockSSOLogin(provider: string, userInfo: SSOUserInfo): Promise<string> {
    const mockToken = jwt.sign(userInfo, 'test-secret');
    
    const response = await request(app)
      .post(`/auth/sso/${provider}`)
      .send({ token: mockToken })
      .expect(200);
    
    return response.body.token;
  }
}

// SDK Testing
describe('Node.js SDK', () => {
  it('should auto-instrument Express applications', async () => {
    const app = express();
    const sdk = new ServitorNodeSDK();
    
    sdk.configure({
      apiKey: 'test-key',
      endpoint: 'http://localhost:3000',
      autoInstrument: true
    });
    
    app.get('/test', (req, res) => {
      res.json({ message: 'test' });
    });
    
    const response = await request(app)
      .get('/test')
      .expect(200);
    
    // Verify metrics were collected
    const metrics = await sdk.getCollectedMetrics();
    expect(metrics).toHaveLength(1);
    expect(metrics[0].endpoint).toBe('/test');
  });
});

// Billing Integration Tests
describe('Billing Service', () => {
  it('should enforce quota limits', async () => {
    const user = await createTestUser({ plan: 'free' });
    
    // Simulate quota usage
    for (let i = 0; i < 1000; i++) {
      await BillingService.trackUsage(user.id, 'api_requests', 1);
    }
    
    const quotaResult = await BillingService.enforceQuotas(user.id, 'api_requests');
    expect(quotaResult.allowed).toBe(false);
    expect(quotaResult.suggestedPlan).toBe('pro');
  });
});
```