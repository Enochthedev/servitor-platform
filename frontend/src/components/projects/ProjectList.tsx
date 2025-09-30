import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Plus, 
  Search, 
  Globe, 
  Calendar, 
  Settings,
  Trash2,
  ExternalLink,
  Server
} from 'lucide-react';
import { APIProject } from '@/types/api';
import { formatDate, formatRelativeTime, formatUrl, truncateText } from '@/utils/formatters';
import { cn } from '@/utils/cn';

interface ProjectListProps {
  projects: APIProject[];
  isLoading: boolean;
  onCreateProject: () => void;
  onDeleteProject: (project: APIProject) => void;
  onSearch: (query: string) => void;
  searchQuery: string;
}

export function ProjectList({
  projects,
  isLoading,
  onCreateProject,
  onDeleteProject,
  onSearch,
  searchQuery
}: ProjectListProps) {
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const handleDeleteClick = (project: APIProject) => {
    if (deleteConfirm === project.id) {
      onDeleteProject(project);
      setDeleteConfirm(null);
    } else {
      setDeleteConfirm(project.id);
      // Auto-cancel after 3 seconds
      setTimeout(() => setDeleteConfirm(null), 3000);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="animate-pulse">
              <div className="h-6 bg-gray-200 rounded w-1/3 mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-2/3 mb-4"></div>
              <div className="flex space-x-4">
                <div className="h-4 bg-gray-200 rounded w-24"></div>
                <div className="h-4 bg-gray-200 rounded w-32"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
          <p className="text-gray-600">Manage your API projects and environments</p>
        </div>
        <button
          onClick={onCreateProject}
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          New Project
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <input
          type="text"
          placeholder="Search projects..."
          value={searchQuery}
          onChange={(e) => onSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Projects Grid */}
      {projects.length === 0 ? (
        <div className="text-center py-12">
          <Server className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No projects yet</h3>
          <p className="text-gray-600 mb-6">
            {searchQuery 
              ? `No projects found matching "${searchQuery}"`
              : "Get started by creating your first API project"
            }
          </p>
          {!searchQuery && (
            <button
              onClick={onCreateProject}
              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Project
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <div
              key={project.id}
              className="bg-white rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
            >
              <div className="p-6">
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/projects/${project.id}`}
                      className="text-lg font-semibold text-gray-900 hover:text-blue-600 transition-colors block truncate"
                    >
                      {project.name}
                    </Link>
                    {project.description && (
                      <p className="text-sm text-gray-600 mt-1">
                        {truncateText(project.description, 100)}
                      </p>
                    )}
                  </div>
                  
                  {/* Actions */}
                  <div className="flex items-center space-x-1 ml-2">
                    <Link
                      href={`/projects/${project.id}/settings`}
                      className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
                      title="Settings"
                    >
                      <Settings className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => handleDeleteClick(project)}
                      className={cn(
                        "p-1 transition-colors",
                        deleteConfirm === project.id
                          ? "text-red-600 hover:text-red-700"
                          : "text-gray-400 hover:text-red-500"
                      )}
                      title={deleteConfirm === project.id ? "Click again to confirm" : "Delete project"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* URL */}
                <div className="flex items-center text-sm text-gray-600 mb-4">
                  <ExternalLink className="w-4 h-4 mr-2 flex-shrink-0" />
                  <span className="truncate" title={project.baseUrl}>
                    {formatUrl(project.baseUrl)}
                  </span>
                </div>

                {/* Stats */}
                <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                  <div className="flex items-center">
                    <Server className="w-4 h-4 mr-1" />
                    <span>{project.environmentCount || 0} environments</span>
                  </div>
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1" />
                    <span title={formatDate(project.createdAt)}>
                      {formatRelativeTime(project.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Public Showcase Badge */}
                {project.publicShowcase.enabled && (
                  <div className="flex items-center text-xs text-green-700 bg-green-50 px-2 py-1 rounded-full w-fit">
                    <Globe className="w-3 h-3 mr-1" />
                    Public Showcase
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 rounded-b-lg">
                <Link
                  href={`/projects/${project.id}`}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  View Details →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}