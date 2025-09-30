import React from 'react';
import { useRouter } from 'next/router';
import { RealTimeMetricsDashboard } from '../../../components/metrics/RealTimeMetricsDashboard';
import '../../../styles/metrics.css';

const ProjectMetricsPage: React.FC = () => {
  const router = useRouter();
  const { projectId, environment } = router.query;

  if (!projectId || typeof projectId !== 'string') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Invalid Project</h1>
          <p className="text-gray-600">Please select a valid project to view metrics.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto">
        <RealTimeMetricsDashboard
          projectId={projectId}
          environment={typeof environment === 'string' ? environment : undefined}
          autoRefresh={true}
          refreshInterval={30000}
        />
      </div>
    </div>
  );
};

export default ProjectMetricsPage;