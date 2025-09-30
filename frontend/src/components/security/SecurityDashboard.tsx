import React, { useState, useEffect } from 'react';
import { SecurityOverview } from './SecurityOverview';
import { VulnerabilityList } from './VulnerabilityList';
import { SecurityScoreVisualization } from './SecurityScoreVisualization';
import { SecurityRecommendations } from './SecurityRecommendations';
import { ComplianceReport } from './ComplianceReport';
import { SecurityScanHistory } from './SecurityScanHistory';

interface SecurityDashboardProps {
  projectId: string;
  environment?: string;
}

interface SecurityScan {
  id: string;
  projectId: string;
  environment: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  overallScore: number;
  findings: SecurityFinding[];
  createdAt: string;
  completedAt?: string;
}

interface SecurityFinding {
  id: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  title: string;
  description: string;
  endpoint: string;
  method: string;
  recommendation: string;
  confidence: number;
  timestamp: string;
}

interface SecurityReport {
  id: string;
  scanId: string;
  executiveSummary: {
    overallScore: number;
    riskLevel: string;
    totalFindings: number;
    criticalIssues: number;
    highPriorityIssues: number;
  };
  complianceReport: {
    owaspTop10: {
      score: number;
      compliantCategories: string[];
      nonCompliantCategories: string[];
    };
    securityHeaders: {
      score: number;
      missingHeaders: string[];
      insecureHeaders: string[];
    };
    overallCompliance: number;
  };
  recommendations: {
    immediate: Array<{
      title: string;
      priority: string;
      effort: string;
      impact: string;
    }>;
  };
}

export const SecurityDashboard: React.FC<SecurityDashboardProps> = ({
  projectId,
  environment = 'production'
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'vulnerabilities' | 'compliance' | 'history'>('overview');
  const [latestScan, setLatestScan] = useState<SecurityScan | null>(null);
  const [securityReport, setSecurityReport] = useState<SecurityReport | null>(null);
  const [scanHistory, setScanHistory] = useState<SecurityScan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSecurityData();
  }, [projectId, environment]);

  const fetchSecurityData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch scan history
      const scansResponse = await fetch(`/api/v1/projects/${projectId}/scans`);
      if (!scansResponse.ok) {
        throw new Error('Failed to fetch security scans');
      }
      const scansData = await scansResponse.json();
      
      const environmentScans = scansData.scans.filter(
        (scan: SecurityScan) => scan.environment === environment
      );
      setScanHistory(environmentScans);

      // Get latest completed scan
      const completedScans = environmentScans.filter(
        (scan: SecurityScan) => scan.status === 'completed'
      );
      
      if (completedScans.length > 0) {
        const latest = completedScans.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )[0];
        setLatestScan(latest);

        // Fetch security report for latest scan
        const reportResponse = await fetch(`/api/v1/scans/${latest.id}/report/summary`);
        if (reportResponse.ok) {
          const reportData = await reportResponse.json();
          setSecurityReport(reportData);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const startNewScan = async () => {
    try {
      const response = await fetch('/api/v1/scans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId,
          environment,
          baseUrl: `https://api.${environment}.example.com`, // This would come from project config
          scanDepth: 'basic'
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to start security scan');
      }

      const result = await response.json();
      
      // Refresh data after starting scan
      setTimeout(() => {
        fetchSecurityData();
      }, 1000);

      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start scan');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading security data...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error loading security data</h3>
            <p className="mt-1 text-sm text-red-700">{error}</p>
            <button
              onClick={fetchSecurityData}
              className="mt-2 text-sm text-red-800 underline hover:text-red-900"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Security Dashboard</h1>
          <p className="text-gray-600">Environment: {environment}</p>
        </div>
        <button
          onClick={startNewScan}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Start New Scan
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'vulnerabilities', label: 'Vulnerabilities' },
            { id: 'compliance', label: 'Compliance' },
            { id: 'history', label: 'Scan History' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <SecurityOverview 
              scan={latestScan} 
              report={securityReport} 
            />
            {latestScan && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SecurityScoreVisualization 
                  score={latestScan.overallScore}
                  riskLevel={securityReport?.executiveSummary.riskLevel}
                />
                <SecurityRecommendations 
                  recommendations={securityReport?.recommendations.immediate || []}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'vulnerabilities' && latestScan && (
          <VulnerabilityList 
            scanId={latestScan.id}
            findings={latestScan.findings}
          />
        )}

        {activeTab === 'compliance' && securityReport && (
          <ComplianceReport 
            complianceData={securityReport.complianceReport}
          />
        )}

        {activeTab === 'history' && (
          <SecurityScanHistory 
            scans={scanHistory}
            onScanSelect={(scan) => {
              setLatestScan(scan);
              setActiveTab('overview');
            }}
          />
        )}
      </div>

      {/* No Data State */}
      {!latestScan && scanHistory.length === 0 && (
        <div className="text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No security scans</h3>
          <p className="mt-1 text-sm text-gray-500">
            Get started by running your first security scan.
          </p>
          <div className="mt-6">
            <button
              onClick={startNewScan}
              className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Run Security Scan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};