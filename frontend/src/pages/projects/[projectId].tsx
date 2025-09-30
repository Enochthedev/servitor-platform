import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Navigation } from '@/components/layout/Navigation';
import {
  ArrowLeft,
  Settings,
  Globe,
  ExternalLink,
  Calendar,
  Edit,
  Trash2
} from 'lucide-react';
import { useProjectStore } from '@/stores/projectStore';
import { ProjectForm } from '@/components/projects/ProjectForm';
import { EnvironmentManager } from '@/components/projects/EnvironmentManager';
import { UpdateProjectData, CreateEnvironmentData, UpdateEnvironmentData } from '@/types/api';
import { formatDate, formatRelativeTime, formatUrl } from '@/utils/formatters';
import { cn } from '@/utils/cn';

export default function ProjectDetailPage() {
  const router = useRouter();
  const { projectId } = router.query;

  const {
    currentProject,
    environments,
    isLoading,
    error,
    fetchProject,
    updateProject,
    deleteProject,
    createEnvironment,
    updateEnvironment,
    deleteEnvironment,
    toggleEnvironment,
    clearError
  } = useProjectStore();

  const [isEditFormOpen, setIsEditFormOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    if (projectId && typeof projectId === 'string') {
      fetchProject(projectId);
    }
  }, [projectId, fetchProject]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const handleUpdateProject = async (data: UpdateProjectData) => {
    if (!currentProject) return;
    
    try {
      await updateProject(currentProject.id, data);
      toast.success('Project updated successfully!');
      setIsEditFormOpen(false);
    } catch (error) {
      // Error is handled by the store and displayed via useEffect
    }
  };

  const handleDeleteProject = async () => {
    if (!currentProject) return;

    if (!deleteConfirm) {
      setDeleteConfirm(true);
      setTimeout(() => setDeleteConfirm(false), 3000);
      return;
    }

    try {
      await deleteProject(currentProject.id);
      toast.success(`Project "${currentProject.name}" deleted successfully!`);
      router.push('/projects');
    } catch (error) {
      // Error is handled by the store and displayed via useEffect
    }
  };

  const handleCreateEnvironment = async (data: CreateEnvironmentData) => {
    if (!currentProject) return;
    
    try {
      await createEnvironment(currentProject.id, data);
      toast.success('Environment created successfully!');
    } catch (error) {
      // Error is handled by the store and displayed via useEffect
    }
  };

  const handleUpdateEnvironment = async (environmentId: string, data: UpdateEnvironmentData) => {
    if (!currentProject) return;
    
    try {
      await updateEnvironment(currentProject.id, environmentId, data);
      toast.success('Environment updated successfully!');
    } catch (error) {
      // Error is handled by the store and displayed via useEffect
    }
  };

  const handleDeleteEnvironment = async (environmentId: string) => {
    if (!currentProject) return;
    
    try {
      await deleteEnvironment(currentProject.id, environmentId);
      toast.success('Environment deleted successfully!');
    } catch (error) {
      // Error is handled by the store and displayed via useEffect
    }
  };

  const handleToggleEnvironment = async (environmentId: string) => {
    if (!currentProject) return;
    
    try {
      await toggleEnvironment(currentProject.id, environmentId);
      toast.success('Environment status updated!');
    } catch (error) {
      // Error is handled by the store and displayed via useEffect
    }
  };

  if (isLoading) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen bg-gray-50">
          <div className="container mx-auto px-4 py-8">
            <div className="animate-pulse">
              <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
              <div className="h-6 bg-gray-200 rounded w-1/2 mb-8"></div>
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-3">
                  <div className="h-4 bg-gray-200 rounded w-full"></div>
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!currentProject) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen bg-gray-50">
          <div className="container mx-auto px-4 py-8">
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">Project not found</h1>
              <p className="text-gray-600 mb-6">The project you're looking for doesn't exist or you don't have access to it.</p>
              <Link
                href="/projects"
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Projects
              </Link>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Head>
        <title>{currentProject.name} - Servitor</title>
        <meta name="description" content={currentProject.description || `Manage ${currentProject.name} API project`} />
      </Head>

      <Navigation />

      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          {/* Breadcrumb */}
          <div className="flex items-center space-x-2 text-sm text-gray-600 mb-6">
            <Link href="/projects" className="hover:text-blue-600 transition-colors">
              Projects
            </Link>
            <span>/</span>
            <span className="text-gray-900">{currentProject.name}</span>
          </div>

          {/* Project Header */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
            <div className="flex items-start justify-between mb-6">
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-3 mb-2">
                  <h1 className="text-3xl font-bold text-gray-900 truncate">
                    {currentProject.name}
                  </h1>
                  {currentProject.publicShowcase.enabled && (
                    <span className="inline-flex items-center px-2 py-1 text-xs font-medium text-green-700 bg-green-50 rounded-full">
                      <Globe className="w-3 h-3 mr-1" />
                      Public
                    </span>
                  )}
                </div>
                
                {currentProject.description && (
                  <p className="text-gray-600 mb-4">{currentProject.description}</p>
                )}

                <div className="flex items-center text-sm text-gray-600 mb-4">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  <a
                    href={currentProject.baseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-blue-600 transition-colors"
                  >
                    {formatUrl(currentProject.baseUrl)}
                  </a>
                </div>

                <div className="flex items-center space-x-6 text-sm text-gray-500">
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1" />
                    <span>Created {formatRelativeTime(currentProject.createdAt)}</span>
                  </div>
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1" />
                    <span>Updated {formatRelativeTime(currentProject.updatedAt)}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center space-x-2 ml-6">
                <button
                  onClick={() => setIsEditFormOpen(true)}
                  className="inline-flex items-center px-3 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit
                </button>
                <Link
                  href={`/projects/${currentProject.id}/settings`}
                  className="inline-flex items-center px-3 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  Settings
                </Link>
                <button
                  onClick={handleDeleteProject}
                  className={cn(
                    "inline-flex items-center px-3 py-2 rounded-lg transition-colors",
                    deleteConfirm
                      ? "text-red-700 bg-red-100 hover:bg-red-200"
                      : "text-gray-700 bg-gray-100 hover:bg-red-50 hover:text-red-600"
                  )}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  {deleteConfirm ? 'Confirm Delete' : 'Delete'}
                </button>
              </div>
            </div>
          </div>

          {/* Environment Management */}
          <EnvironmentManager
            environments={environments}
            isLoading={isLoading}
            onCreateEnvironment={handleCreateEnvironment}
            onUpdateEnvironment={handleUpdateEnvironment}
            onDeleteEnvironment={handleDeleteEnvironment}
            onToggleEnvironment={handleToggleEnvironment}
          />

          {/* Edit Project Form */}
          <ProjectForm
            project={currentProject}
            isOpen={isEditFormOpen}
            onClose={() => setIsEditFormOpen(false)}
            onSubmit={handleUpdateProject}
            isLoading={isLoading}
          />
        </div>
      </div>
    </>
  );
}