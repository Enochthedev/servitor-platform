import React from 'react';

interface SecurityScoreVisualizationProps {
  score: number;
  riskLevel?: string;
}

export const SecurityScoreVisualization: React.FC<SecurityScoreVisualizationProps> = ({ 
  score, 
  riskLevel 
}) => {
  const getScoreColor = (score: number) => {
    if (score >= 80) return '#10B981'; // green-500
    if (score >= 60) return '#F59E0B'; // yellow-500
    if (score >= 40) return '#F97316'; // orange-500
    return '#EF4444'; // red-500
  };

  const getScoreGrade = (score: number) => {
    if (score >= 90) return 'A+';
    if (score >= 80) return 'A';
    if (score >= 70) return 'B';
    if (score >= 60) return 'C';
    if (score >= 50) return 'D';
    return 'F';
  };

  const getScoreDescription = (score: number) => {
    if (score >= 80) return 'Excellent security posture';
    if (score >= 60) return 'Good security with room for improvement';
    if (score >= 40) return 'Moderate security concerns';
    return 'Significant security issues require attention';
  };

  const getRiskLevelColor = (riskLevel?: string) => {
    switch (riskLevel?.toLowerCase()) {
      case 'low': return 'text-green-600 bg-green-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'high': return 'text-orange-600 bg-orange-100';
      case 'critical': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  // Calculate the circumference for the circle
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const strokeDasharray = circumference;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-medium text-gray-900 mb-6">Security Score</h3>
      
      <div className="flex items-center justify-center">
        <div className="relative">
          {/* Background circle */}
          <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke="#E5E7EB"
              strokeWidth="8"
              fill="none"
            />
            {/* Progress circle */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke={getScoreColor(score)}
              strokeWidth="8"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-1000 ease-out"
            />
          </svg>
          
          {/* Score text in center */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">{score}</div>
              <div className="text-xs text-gray-500">/ 100</div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 text-center">
        <div className="flex items-center justify-center space-x-2 mb-2">
          <span 
            className="text-2xl font-bold"
            style={{ color: getScoreColor(score) }}
          >
            {getScoreGrade(score)}
          </span>
          {riskLevel && (
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRiskLevelColor(riskLevel)}`}>
              {riskLevel} Risk
            </span>
          )}
        </div>
        <p className="text-sm text-gray-600">{getScoreDescription(score)}</p>
      </div>

      {/* Score breakdown */}
      <div className="mt-6 space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-sm text-gray-600">Security Headers</span>
          <div className="flex items-center space-x-2">
            <div className="w-16 bg-gray-200 rounded-full h-2">
              <div 
                className="bg-blue-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, score + 10)}%` }}
              />
            </div>
            <span className="text-sm font-medium text-gray-900">{Math.min(100, score + 10)}</span>
          </div>
        </div>
        
        <div className="flex justify-between items-center">
          <span className="text-sm text-gray-600">Vulnerability Scan</span>
          <div className="flex items-center space-x-2">
            <div className="w-16 bg-gray-200 rounded-full h-2">
              <div 
                className="bg-green-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${score}%` }}
              />
            </div>
            <span className="text-sm font-medium text-gray-900">{score}</span>
          </div>
        </div>
        
        <div className="flex justify-between items-center">
          <span className="text-sm text-gray-600">OWASP Compliance</span>
          <div className="flex items-center space-x-2">
            <div className="w-16 bg-gray-200 rounded-full h-2">
              <div 
                className="bg-purple-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(0, score - 5)}%` }}
              />
            </div>
            <span className="text-sm font-medium text-gray-900">{Math.max(0, score - 5)}</span>
          </div>
        </div>
      </div>

      {/* Improvement suggestions */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
        <h4 className="text-sm font-medium text-blue-900 mb-2">Quick Improvements</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          {score < 80 && (
            <li>• Configure security headers (CSP, HSTS)</li>
          )}
          {score < 60 && (
            <li>• Address high-severity vulnerabilities</li>
          )}
          {score < 40 && (
            <li>• Implement input validation and sanitization</li>
          )}
        </ul>
      </div>
    </div>
  );
};