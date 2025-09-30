import React from 'react';

interface SecurityScan {
  id: string;
  overallScore: number;
  status: string;
  findings: SecurityFinding[];
  createdAt: string;
  completedAt?: string;
}

interface SecurityFinding {
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  title: string;
}

interface SecurityReport {
  executiveSummary: {
    overallScore: number;
    riskLevel: string;
    totalFindings: number;
    criticalIssues: number;
    highPriorityIssues: number;
  };
}

interface SecurityOverviewProps {
  scan: SecurityScan | null;
  report: SecurityReport | null;
}

export const SecurityOverview: React.FC<SecurityOverviewProps> = ({ scan, report }) => {
  if (!scan) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 text-center">
        <p className="text-gray-500">No security scan data available</p>
      </div>
    );
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'text-red-600 bg-red-100';
      case 'high': return 'text-orange-600 bg-orange-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'low': return 'text-blue-600 bg-blue-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getRiskLevelColor = (riskLevel?: string) => {
    switch (riskLevel?.toLowerCase()) {
      case 'critical': return 'text-red-600 bg-red-100';
      case 'high': return 'text-orange-600 bg-orange-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'low': return 'text-green-600 bg-green-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    if (score >= 40) return 'text-orange-600';
    return 'text-red-600';
  };

  const severityCounts = scan.findings.reduce((acc, finding) => {
    acc[finding.severity] = (acc[finding.severity] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const categoryBreakdown = scan.findings.reduce((acc, finding) => {
    acc[finding.category] = (acc[finding.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6">
      {/* Security Score Card */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Security Score</h3>
            <div className="mt-2 flex items-baseline">
              <span className={`text-3xl font-bold ${getScoreColor(scan.overallScore)}`}>
                {scan.overallScore}
              </span>
              <span className="text-gray-500 ml-1">/100</span>
            </div>
          </div>
          <div className="text-right">
            {report?.executiveSummary.riskLevel && (
              <div>
                <span className="text-sm text-gray-500">Risk Level</span>
                <div className={`mt-1 px-3 py-1 rounded-full text-sm font-medium ${getRiskLevelColor(report.executiveSummary.riskLevel)}`}>
                  {report.executiveSummary.riskLevel}
                </div>
              </div>
            )}
          </div>
        </div>
        
        {/* Progress Bar */}
        <div className="mt-4">
          <div className="bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-300 ${
                scan.overallScore >= 80 ? 'bg-green-500' :
                scan.overallScore >= 60 ? 'bg-yellow-500' :
                scan.overallScore >= 40 ? 'bg-orange-500' : 'bg-red-500'
              }`}
              style={{ width: `${scan.overallScore}%` }}
            />
          </div>
        </div>
      </div>

      {/* Findings Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {(['critical', 'high', 'medium', 'low'] as const).map((severity) => (
          <div key={severity} className="bg-white rounded-lg shadow p-4">
            <div className="flex items-center">
              <div className={`p-2 rounded-md ${getSeverityColor(severity)}`}>
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-900 capitalize">{severity}</p>
                <p className="text-2xl font-bold text-gray-900">{severityCounts[severity] || 0}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Category Breakdown */}
      {Object.keys(categoryBreakdown).length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Vulnerability Categories</h3>
          <div className="space-y-3">
            {Object.entries(categoryBreakdown)
              .sort(([,a], [,b]) => b - a)
              .slice(0, 5)
              .map(([category, count]) => (
                <div key={category} className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">{category}</span>
                  <span className="text-sm font-medium text-gray-900">{count}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Scan Information */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Scan Information</h3>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <dt className="text-sm font-medium text-gray-500">Scan ID</dt>
            <dd className="text-sm text-gray-900 font-mono">{scan.id}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">Status</dt>
            <dd className={`text-sm font-medium ${
              scan.status === 'completed' ? 'text-green-600' :
              scan.status === 'running' ? 'text-blue-600' :
              scan.status === 'failed' ? 'text-red-600' : 'text-gray-600'
            }`}>
              {scan.status.charAt(0).toUpperCase() + scan.status.slice(1)}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">Started</dt>
            <dd className="text-sm text-gray-900">
              {new Date(scan.createdAt).toLocaleString()}
            </dd>
          </div>
          {scan.completedAt && (
            <div>
              <dt className="text-sm font-medium text-gray-500">Completed</dt>
              <dd className="text-sm text-gray-900">
                {new Date(scan.completedAt).toLocaleString()}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-sm font-medium text-gray-500">Total Findings</dt>
            <dd className="text-sm text-gray-900">{scan.findings.length}</dd>
          </div>
          {scan.completedAt && (
            <div>
              <dt className="text-sm font-medium text-gray-500">Duration</dt>
              <dd className="text-sm text-gray-900">
                {Math.round((new Date(scan.completedAt).getTime() - new Date(scan.createdAt).getTime()) / 1000 / 60)} minutes
              </dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
};