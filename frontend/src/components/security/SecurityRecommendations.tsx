import React, { useState } from 'react';

interface Recommendation {
  title: string;
  priority: string;
  effort: string;
  impact: string;
  description?: string;
  implementationSteps?: string[];
}

interface SecurityRecommendationsProps {
  recommendations: Recommendation[];
}

export const SecurityRecommendations: React.FC<SecurityRecommendationsProps> = ({ 
  recommendations 
}) => {
  const [expandedRecommendation, setExpandedRecommendation] = useState<number | null>(null);

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-200';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low': return 'bg-blue-100 text-blue-800 border-blue-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getEffortColor = (effort: string) => {
    switch (effort.toLowerCase()) {
      case 'low': return 'text-green-600';
      case 'medium': return 'text-yellow-600';
      case 'high': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getImpactColor = (impact: string) => {
    switch (impact.toLowerCase()) {
      case 'high': return 'text-green-600';
      case 'medium': return 'text-yellow-600';
      case 'low': return 'text-gray-600';
      default: return 'text-gray-600';
    }
  };

  const getPriorityIcon = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'critical':
        return (
          <svg className="h-4 w-4 text-red-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        );
      case 'high':
        return (
          <svg className="h-4 w-4 text-orange-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        );
      default:
        return (
          <svg className="h-4 w-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
        );
    }
  };

  if (recommendations.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Security Recommendations</h3>
        <div className="text-center py-8">
          <svg className="mx-auto h-12 w-12 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No immediate recommendations</h3>
          <p className="mt-1 text-sm text-gray-500">
            Your security posture is looking good! Continue monitoring for new vulnerabilities.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-gray-900">Security Recommendations</h3>
        <span className="text-sm text-gray-500">{recommendations.length} recommendations</span>
      </div>

      <div className="space-y-4">
        {recommendations.map((recommendation, index) => (
          <div key={index} className="border border-gray-200 rounded-lg">
            <div 
              className="p-4 cursor-pointer hover:bg-gray-50"
              onClick={() => setExpandedRecommendation(
                expandedRecommendation === index ? null : index
              )}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    {getPriorityIcon(recommendation.priority)}
                    <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getPriorityColor(recommendation.priority)}`}>
                      {recommendation.priority.toUpperCase()}
                    </span>
                  </div>
                  <h4 className="text-sm font-medium text-gray-900 mb-1">
                    {recommendation.title}
                  </h4>
                  <div className="flex items-center space-x-4 text-xs text-gray-500">
                    <span>
                      Effort: <span className={`font-medium ${getEffortColor(recommendation.effort)}`}>
                        {recommendation.effort}
                      </span>
                    </span>
                    <span>
                      Impact: <span className={`font-medium ${getImpactColor(recommendation.impact)}`}>
                        {recommendation.impact}
                      </span>
                    </span>
                  </div>
                </div>
                <svg 
                  className={`h-5 w-5 text-gray-400 transition-transform ${
                    expandedRecommendation === index ? 'rotate-90' : ''
                  }`} 
                  fill="none" 
                  viewBox="0 0 24 24" 
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>

            {expandedRecommendation === index && (
              <div className="px-4 pb-4 border-t border-gray-100">
                {recommendation.description && (
                  <div className="mt-3">
                    <h5 className="text-sm font-medium text-gray-900 mb-1">Description</h5>
                    <p className="text-sm text-gray-700">{recommendation.description}</p>
                  </div>
                )}
                
                {recommendation.implementationSteps && recommendation.implementationSteps.length > 0 && (
                  <div className="mt-3">
                    <h5 className="text-sm font-medium text-gray-900 mb-2">Implementation Steps</h5>
                    <ol className="list-decimal list-inside space-y-1">
                      {recommendation.implementationSteps.map((step, stepIndex) => (
                        <li key={stepIndex} className="text-sm text-gray-700">{step}</li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="mt-3 flex space-x-2">
                  <button className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded hover:bg-blue-200">
                    Mark as Planned
                  </button>
                  <button className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded hover:bg-green-200">
                    Mark as Complete
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="mt-6 p-4 bg-gray-50 rounded-lg">
        <h4 className="text-sm font-medium text-gray-900 mb-2">Recommendation Summary</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-lg font-bold text-red-600">
              {recommendations.filter(r => r.priority.toLowerCase() === 'critical').length}
            </div>
            <div className="text-xs text-gray-600">Critical</div>
          </div>
          <div>
            <div className="text-lg font-bold text-orange-600">
              {recommendations.filter(r => r.priority.toLowerCase() === 'high').length}
            </div>
            <div className="text-xs text-gray-600">High</div>
          </div>
          <div>
            <div className="text-lg font-bold text-yellow-600">
              {recommendations.filter(r => r.priority.toLowerCase() === 'medium').length}
            </div>
            <div className="text-xs text-gray-600">Medium</div>
          </div>
          <div>
            <div className="text-lg font-bold text-blue-600">
              {recommendations.filter(r => r.priority.toLowerCase() === 'low').length}
            </div>
            <div className="text-xs text-gray-600">Low</div>
          </div>
        </div>
      </div>
    </div>
  );
};