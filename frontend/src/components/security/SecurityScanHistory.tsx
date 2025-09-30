import React, { useState } from 'react';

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
  severity: 'low' | 'medium' | 'high' | 'critical';
}

interface SecurityScanHistoryProps {
  scans: SecurityScan[];
  onScanSelect: (scan: SecurityScan) => void;
}

export const SecurityScanHistory: React.FC<SecurityScanHistoryProps> = ({ 
  scans, 
  onScanSelect 
}) => {
  const [sortBy, setSortBy] = useState<'date' | 'score' | 'findings'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filterStatus, setFilterStatus] = useState<string>('');

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'running': return 'bg-blue-100 text-blue-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'failed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    if (score >= 40) return 'text-orange-600';
    return 'text-red-600';
  };

  const getSeverityCounts = (findings: SecurityFinding[]) => {
    return findings.reduce((acc, finding) => {
      acc[finding.severity] = (acc[finding.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  };

  const sortedAndFilteredScans = scans
    .filter(scan => !filterStatus || scan.status === filterStatus)
    .sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'date':
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case 'score':
          comparison = a.overallScore - b.overallScore;
          break;
        case 'findings':
          comparison = a.findings.length - b.findings.length;
          break;
      }
      
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const handleSort = (newSortBy: 'date' | 'score' | 'findings') => {
    if (sortBy === newSortBy) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(newSortBy);
      setSortOrder('desc');
    }
  };

  if (scans.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6 text-center">
        <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
        <h3 className="mt-2 text-sm font-medium text-gray-900">No scan history</h3>
        <p className="mt-1 text-sm text-gray-500">
          Security scans will appear here once they are completed.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters and Sorting */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          <div className="flex items-center space-x-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="running">Running</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-500">Sort by:</span>
            <button
              onClick={() => handleSort('date')}
              className={`px-3 py-1 text-sm rounded ${
                sortBy === 'date' ? 'bg-blue-100 text-blue-800' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Date {sortBy === 'date' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSort('score')}
              className={`px-3 py-1 text-sm rounded ${
                sortBy === 'score' ? 'bg-blue-100 text-blue-800' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Score {sortBy === 'score' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSort('findings')}
              className={`px-3 py-1 text-sm rounded ${
                sortBy === 'findings' ? 'bg-blue-100 text-blue-800' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Findings {sortBy === 'findings' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
          </div>
        </div>
      </div>

      {/* Scan History List */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            Scan History ({sortedAndFilteredScans.length})
          </h3>
        </div>
        
        <div className="divide-y divide-gray-200">
          {sortedAndFilteredScans.map((scan) => {
            const severityCounts = getSeverityCounts(scan.findings);
            const duration = scan.completedAt 
              ? Math.round((new Date(scan.completedAt).getTime() - new Date(scan.createdAt).getTime()) / 1000 / 60)
              : null;

            return (
              <div
                key={scan.id}
                className="p-6 hover:bg-gray-50 cursor-pointer"
                onClick={() => onScanSelect(scan)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(scan.status)}`}>
                        {scan.status.toUpperCase()}
                      </span>
                      <span className="text-sm text-gray-500 font-mono">{scan.id.slice(0, 8)}</span>
                      <span className="text-sm text-gray-500">{scan.environment}</span>
                    </div>
                    
                    <div className="flex items-center space-x-6 mb-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-600">Score:</span>
                        <span className={`text-lg font-bold ${getScoreColor(scan.overallScore)}`}>
                          {scan.overallScore}
                        </span>
                      </div>
                      
                      <div className="flex items-center space-x-4 text-sm">
                        {(['critical', 'high', 'medium', 'low'] as const).map((severity) => (
                          <div key={severity} className="flex items-center space-x-1">
                            <div className={`w-2 h-2 rounded-full ${
                              severity === 'critical' ? 'bg-red-500' :
                              severity === 'high' ? 'bg-orange-500' :
                              severity === 'medium' ? 'bg-yellow-500' : 'bg-blue-500'
                            }`} />
                            <span className="text-gray-600">{severityCounts[severity] || 0}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <span>Started: {new Date(scan.createdAt).toLocaleString()}</span>
                      {scan.completedAt && (
                        <span>Completed: {new Date(scan.completedAt).toLocaleString()}</span>
                      )}
                      {duration && (
                        <span>Duration: {duration}m</span>
                      )}
                      <span>Findings: {scan.findings.length}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    {scan.status === 'running' && (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    )}
                    <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{scans.length}</div>
            <div className="text-sm text-gray-500">Total Scans</div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {scans.filter(s => s.status === 'completed').length}
            </div>
            <div className="text-sm text-gray-500">Completed</div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {scans.filter(s => s.status === 'running').length}
            </div>
            <div className="text-sm text-gray-500">Running</div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-orange-600">
              {scans.length > 0 ? Math.round(scans.reduce((sum, s) => sum + s.overallScore, 0) / scans.length) : 0}
            </div>
            <div className="text-sm text-gray-500">Avg Score</div>
          </div>
        </div>
      </div>
    </div>
  );
};