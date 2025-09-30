import React, { useState } from 'react';

interface ComplianceData {
  owaspTop10: {
    score: number;
    compliantCategories: string[];
    nonCompliantCategories: string[];
  };
  securityHeaders: {
    score: number;
    implementedHeaders: string[];
    missingHeaders: string[];
    insecureHeaders: string[];
  };
  overallCompliance: number;
}

interface ComplianceReportProps {
  complianceData: ComplianceData;
}

export const ComplianceReport: React.FC<ComplianceReportProps> = ({ complianceData }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'owasp' | 'headers'>('overview');

  const getComplianceColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    if (score >= 40) return 'text-orange-600';
    return 'text-red-600';
  };

  const getComplianceGrade = (score: number) => {
    if (score >= 90) return 'A+';
    if (score >= 80) return 'A';
    if (score >= 70) return 'B';
    if (score >= 60) return 'C';
    if (score >= 50) return 'D';
    return 'F';
  };

  const owaspCategories = [
    'Broken Access Control',
    'Cryptographic Failures',
    'Injection',
    'Insecure Design',
    'Security Misconfiguration',
    'Vulnerable and Outdated Components',
    'Identification and Authentication Failures',
    'Software and Data Integrity Failures',
    'Security Logging and Monitoring Failures',
    'Server-Side Request Forgery'
  ];

  const requiredHeaders = [
    'Content-Security-Policy',
    'Strict-Transport-Security',
    'X-Frame-Options',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'Permissions-Policy'
  ];

  return (
    <div className="space-y-6">
      {/* Overall Compliance Score */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Compliance Report</h2>
          <div className="flex items-center justify-center space-x-4">
            <div className="text-center">
              <div className={`text-4xl font-bold ${getComplianceColor(complianceData.overallCompliance)}`}>
                {complianceData.overallCompliance}%
              </div>
              <div className="text-sm text-gray-500">Overall Score</div>
            </div>
            <div className="text-center">
              <div className={`text-4xl font-bold ${getComplianceColor(complianceData.overallCompliance)}`}>
                {getComplianceGrade(complianceData.overallCompliance)}
              </div>
              <div className="text-sm text-gray-500">Grade</div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'owasp', label: 'OWASP Top 10' },
            { id: 'headers', label: 'Security Headers' }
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
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* OWASP Compliance Card */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">OWASP Top 10</h3>
              <span className={`text-2xl font-bold ${getComplianceColor(complianceData.owaspTop10.score)}`}>
                {complianceData.owaspTop10.score}%
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Compliant Categories</span>
                <span className="font-medium text-green-600">
                  {complianceData.owaspTop10.compliantCategories.length}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Non-Compliant Categories</span>
                <span className="font-medium text-red-600">
                  {complianceData.owaspTop10.nonCompliantCategories.length}
                </span>
              </div>
            </div>
            <div className="mt-4">
              <div className="bg-gray-200 rounded-full h-2">
                <div 
                  className={`h-2 rounded-full ${
                    complianceData.owaspTop10.score >= 80 ? 'bg-green-500' :
                    complianceData.owaspTop10.score >= 60 ? 'bg-yellow-500' :
                    complianceData.owaspTop10.score >= 40 ? 'bg-orange-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${complianceData.owaspTop10.score}%` }}
                />
              </div>
            </div>
          </div>

          {/* Security Headers Card */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">Security Headers</h3>
              <span className={`text-2xl font-bold ${getComplianceColor(complianceData.securityHeaders.score)}`}>
                {complianceData.securityHeaders.score}%
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Implemented</span>
                <span className="font-medium text-green-600">
                  {complianceData.securityHeaders.implementedHeaders.length}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Missing</span>
                <span className="font-medium text-red-600">
                  {complianceData.securityHeaders.missingHeaders.length}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Insecure</span>
                <span className="font-medium text-orange-600">
                  {complianceData.securityHeaders.insecureHeaders.length}
                </span>
              </div>
            </div>
            <div className="mt-4">
              <div className="bg-gray-200 rounded-full h-2">
                <div 
                  className={`h-2 rounded-full ${
                    complianceData.securityHeaders.score >= 80 ? 'bg-green-500' :
                    complianceData.securityHeaders.score >= 60 ? 'bg-yellow-500' :
                    complianceData.securityHeaders.score >= 40 ? 'bg-orange-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${complianceData.securityHeaders.score}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'owasp' && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-6">OWASP Top 10 Compliance</h3>
          <div className="space-y-4">
            {owaspCategories.map((category, index) => {
              const isCompliant = complianceData.owaspTop10.compliantCategories.includes(category);
              return (
                <div key={category} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <span className="text-sm font-medium text-gray-500">A{String(index + 1).padStart(2, '0')}</span>
                    <span className="text-sm font-medium text-gray-900">{category}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {isCompliant ? (
                      <>
                        <svg className="h-5 w-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <span className="text-sm font-medium text-green-600">Compliant</span>
                      </>
                    ) : (
                      <>
                        <svg className="h-5 w-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                        <span className="text-sm font-medium text-red-600">Non-Compliant</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'headers' && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-6">Security Headers Analysis</h3>
          
          <div className="space-y-6">
            {/* Implemented Headers */}
            {complianceData.securityHeaders.implementedHeaders.length > 0 && (
              <div>
                <h4 className="text-md font-medium text-green-900 mb-3 flex items-center">
                  <svg className="h-5 w-5 text-green-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Implemented Headers ({complianceData.securityHeaders.implementedHeaders.length})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {complianceData.securityHeaders.implementedHeaders.map((header) => (
                    <div key={header} className="flex items-center p-2 bg-green-50 rounded border border-green-200">
                      <span className="text-sm font-mono text-green-800">{header}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Missing Headers */}
            {complianceData.securityHeaders.missingHeaders.length > 0 && (
              <div>
                <h4 className="text-md font-medium text-red-900 mb-3 flex items-center">
                  <svg className="h-5 w-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  Missing Headers ({complianceData.securityHeaders.missingHeaders.length})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {complianceData.securityHeaders.missingHeaders.map((header) => (
                    <div key={header} className="flex items-center p-2 bg-red-50 rounded border border-red-200">
                      <span className="text-sm font-mono text-red-800">{header}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Insecure Headers */}
            {complianceData.securityHeaders.insecureHeaders.length > 0 && (
              <div>
                <h4 className="text-md font-medium text-orange-900 mb-3 flex items-center">
                  <svg className="h-5 w-5 text-orange-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  Insecure Headers ({complianceData.securityHeaders.insecureHeaders.length})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {complianceData.securityHeaders.insecureHeaders.map((header) => (
                    <div key={header} className="flex items-center p-2 bg-orange-50 rounded border border-orange-200">
                      <span className="text-sm font-mono text-orange-800">{header}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Recommendations */}
          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <h4 className="text-sm font-medium text-blue-900 mb-2">Header Implementation Guide</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• <strong>Content-Security-Policy:</strong> Prevents XSS attacks by controlling resource loading</li>
              <li>• <strong>Strict-Transport-Security:</strong> Forces HTTPS connections</li>
              <li>• <strong>X-Frame-Options:</strong> Prevents clickjacking attacks</li>
              <li>• <strong>X-Content-Type-Options:</strong> Prevents MIME sniffing attacks</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};