import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Globe, Palette } from 'lucide-react';
import { CreateProjectData, UpdateProjectData, APIProject } from '@/types/api';
import { cn } from '@/utils/cn';

const projectSchema = z.object({
  name: z.string().min(1, 'Project name is required').max(100, 'Project name too long'),
  description: z.string().max(500, 'Description too long').optional(),
  baseUrl: z.string().url('Invalid URL format'),
  publicShowcase: z.object({
    enabled: z.boolean().default(false),
    title: z.string().optional(),
    description: z.string().optional(),
    customBranding: z.object({
      primaryColor: z.string().optional(),
    }).optional(),
  }).optional(),
});

type ProjectFormData = z.infer<typeof projectSchema>;

interface ProjectFormProps {
  project?: APIProject;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
  isLoading: boolean;
}

export function ProjectForm({
  project,
  isOpen,
  onClose,
  onSubmit,
  isLoading
}: ProjectFormProps) {
  const isEditing = !!project;

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<ProjectFormData>({
    resolver: zodResolver(projectSchema),
    defaultValues: project ? {
      name: project.name,
      description: project.description || '',
      baseUrl: project.baseUrl,
      publicShowcase: {
        enabled: project.publicShowcase.enabled,
        title: project.publicShowcase.title || '',
        description: project.publicShowcase.description || '',
        customBranding: {
          primaryColor: project.publicShowcase.customBranding?.primaryColor || '#007bff',
        },
      },
    } : {
      name: '',
      description: '',
      baseUrl: '',
      publicShowcase: {
        enabled: false,
        title: '',
        description: '',
        customBranding: {
          primaryColor: '#007bff',
        },
      },
    },
  });

  const showcaseEnabled = watch('publicShowcase.enabled');

  const handleFormSubmit = async (data: ProjectFormData) => {
    try {
      await onSubmit(data);
      if (!isEditing) {
        reset();
      }
      onClose();
    } catch (error) {
      // Error handling is done in the parent component
    }
  };

  const handleClose = () => {
    if (!isEditing) {
      reset();
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? 'Edit Project' : 'Create New Project'}
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(handleFormSubmit)} className="p-6 space-y-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Basic Information</h3>
            
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                Project Name *
              </label>
              <input
                {...register('name')}
                type="text"
                id="name"
                className={cn(
                  "w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent",
                  errors.name ? "border-red-300" : "border-gray-300"
                )}
                placeholder="My API Project"
              />
              {errors.name && (
                <p className="text-sm text-red-600 mt-1">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                {...register('description')}
                id="description"
                rows={3}
                className={cn(
                  "w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent",
                  errors.description ? "border-red-300" : "border-gray-300"
                )}
                placeholder="A brief description of your API project"
              />
              {errors.description && (
                <p className="text-sm text-red-600 mt-1">{errors.description.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="baseUrl" className="block text-sm font-medium text-gray-700 mb-1">
                Base URL *
              </label>
              <input
                {...register('baseUrl')}
                type="url"
                id="baseUrl"
                className={cn(
                  "w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent",
                  errors.baseUrl ? "border-red-300" : "border-gray-300"
                )}
                placeholder="https://api.example.com"
              />
              {errors.baseUrl && (
                <p className="text-sm text-red-600 mt-1">{errors.baseUrl.message}</p>
              )}
            </div>
          </div>

          {/* Public Showcase */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Globe className="w-5 h-5 text-gray-400" />
              <h3 className="text-lg font-medium text-gray-900">Public Showcase</h3>
            </div>
            
            <div className="flex items-center">
              <input
                {...register('publicShowcase.enabled')}
                type="checkbox"
                id="showcaseEnabled"
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="showcaseEnabled" className="ml-2 block text-sm text-gray-900">
                Enable public showcase for this project
              </label>
            </div>

            {showcaseEnabled && (
              <div className="space-y-4 pl-6 border-l-2 border-blue-100">
                <div>
                  <label htmlFor="showcaseTitle" className="block text-sm font-medium text-gray-700 mb-1">
                    Showcase Title
                  </label>
                  <input
                    {...register('publicShowcase.title')}
                    type="text"
                    id="showcaseTitle"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="My Amazing API"
                  />
                </div>

                <div>
                  <label htmlFor="showcaseDescription" className="block text-sm font-medium text-gray-700 mb-1">
                    Showcase Description
                  </label>
                  <textarea
                    {...register('publicShowcase.description')}
                    id="showcaseDescription"
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="A high-performance REST API for..."
                  />
                </div>

                <div>
                  <label htmlFor="primaryColor" className="block text-sm font-medium text-gray-700 mb-1">
                    <div className="flex items-center space-x-2">
                      <Palette className="w-4 h-4" />
                      <span>Primary Color</span>
                    </div>
                  </label>
                  <input
                    {...register('publicShowcase.customBranding.primaryColor')}
                    type="color"
                    id="primaryColor"
                    className="h-10 w-20 border border-gray-300 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              disabled={isSubmitting || isLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isLoading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting || isLoading ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>{isEditing ? 'Updating...' : 'Creating...'}</span>
                </div>
              ) : (
                isEditing ? 'Update Project' : 'Create Project'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}