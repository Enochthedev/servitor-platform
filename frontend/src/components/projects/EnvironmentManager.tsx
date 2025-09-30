import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Plus,
  Settings,
  Trash2,
  Power,
  PowerOff,
  ExternalLink,
  Shield,
  Key,
  User,
  X,
  TestTube,
  Bug
} from 'lucide-react';
import { Environment, CreateEnvironmentData, UpdateEnvironmentData } from '@/types/api';
import { formatDate, formatRelativeTime, getEnvironmentColor, getStatusColor } from '@/utils/formatters';
import { cn } from '@/utils/cn';

const environmentSchema = z.object({
  name: z.string().min(1, 'Environment name is required').max(50, 'Environment name too long'),
  baseUrl: z.string().url('Invalid URL format'),
  authConfig: z.object({
    type: z.enum(['none', 'bearer', 'basic', 'apikey']).default('none'),
    token: z.string().optional(),
    username: z.string().optional(),
    password: z.string().optional(),
    apiKey: z.string().optional(),
    headerName: z.string().optional(),
  }).optional(),
  isActive: z.boolean().default(true),
});

type EnvironmentFormData = z.infer<typeof environmentSchema>;

interface EnvironmentManagerProps {
  environments: Environment[];
  isLoading: boolean;
  onCreateEnvironment: (data: CreateEnvironmentData) => Promise<void>;
  onUpdateEnvironment: (environmentId: string, data: UpdateEnvironmentData) => Promise<void>;
  onDeleteEnvironment: (environmentId: string) => Promise<void>;
  onToggleEnvironment: (environmentId: string) => Promise<void>;
}

export function EnvironmentManager({
  environments,
  isLoading,
  onCreateEnvironment,
  onUpdateEnvironment,
  onDeleteEnvironment,
  onToggleEnvironment
}: EnvironmentManagerProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEnvironment, setEditingEnvironment] = useState<Environment | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<EnvironmentFormData>({
    resolver: zodResolver(environmentSchema),
    defaultValues: {
      name: '',
      baseUrl: '',
      authConfig: {
        type: 'none',
        token: '',
        username: '',
        password: '',
        apiKey: '',
        headerName: 'X-API-Key',
      },
      isActive: true,
    },
  });

  const authType = watch('authConfig.type');

  const handleCreateClick = () => {
    reset({
      name: '',
      baseUrl: '',
      authConfig: {
        type: 'none',
        token: '',
        username: '',
        password: '',
        apiKey: '',
        headerName: 'X-API-Key',
      },
      isActive: true,
    });
    setEditingEnvironment(null);
    setIsFormOpen(true);
  };

  const handleEditClick = (environment: Environment) => {
    reset({
      name: environment.name,
      baseUrl: environment.baseUrl,
      authConfig: environment.authConfig,
      isActive: environment.isActive,
    });
    setEditingEnvironment(environment);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (data: EnvironmentFormData) => {
    try {
      if (editingEnvironment) {
        await onUpdateEnvironment(editingEnvironment.id, data);
      } else {
        await onCreateEnvironment(data);
      }
      setIsFormOpen(false);
      setEditingEnvironment(null);
      reset();
    } catch (error) {
      // Error handling is done in the parent component
    }
  };

  const handleDeleteClick = async (environmentId: string) => {
    if (deleteConfirm === environmentId) {
      await onDeleteEnvironment(environmentId);
      setDeleteConfirm(null);
    } else {
      setDeleteConfirm(environmentId);
      // Auto-cancel after 3 seconds
      setTimeout(() => setDeleteConfirm(null), 3000);
    }
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingEnvironment(null);
    reset();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Environments</h2>
          <p className="text-gray-600">Manage different deployment environments for your API</p>
        </div>
        <button
          onClick={handleCreateClick}
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Environment
        </button>
      </div>

      {/* Environments List */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="animate-pulse">
                <div className="h-5 bg-gray-200 rounded w-1/4 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
                <div className="flex space-x-4">
                  <div className="h-4 bg-gray-200 rounded w-20"></div>
                  <div className="h-4 bg-gray-200 rounded w-24"></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : environments.length === 0 ? (
        <div className="text-center py-8 bg-white rounded-lg border border-gray-200">
          <Settings className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No environments yet</h3>
          <p className="text-gray-600 mb-4">Add your first environment to get started</p>
          <button
            onClick={handleCreateClick}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Environment
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {environments.map((environment) => (
            <div
              key={environment.id}
              className="bg-white rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
            >
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {environment.name}
                      </h3>
                      <span className={cn(
                        "px-2 py-1 text-xs font-medium rounded-full",
                        getEnvironmentColor(environment.name)
                      )}>
                        {environment.name}
                      </span>
                      <span className={cn(
                        "px-2 py-1 text-xs font-medium rounded-full",
                        getStatusColor(environment.isActive)
                      )}>
                        {environment.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    
                    <div className="flex items-center text-sm text-gray-600 mb-3">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      <a
                        href={environment.baseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-blue-600 transition-colors truncate"
                      >
                        {environment.baseUrl}
                      </a>
                    </div>

                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <div className="flex items-center">
                        <Shield className="w-4 h-4 mr-1" />
                        <span className="capitalize">{environment.authConfig.type} auth</span>
                      </div>
                      {environment.testCount !== undefined && (
                        <div className="flex items-center">
                          <TestTube className="w-4 h-4 mr-1" />
                          <span>{environment.testCount} tests</span>
                        </div>
                      )}
                      {environment.scanCount !== undefined && (
                        <div className="flex items-center">
                          <Bug className="w-4 h-4 mr-1" />
                          <span>{environment.scanCount} scans</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2 ml-4">
                    <button
                      onClick={() => onToggleEnvironment(environment.id)}
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        environment.isActive
                          ? "text-green-600 hover:bg-green-50"
                          : "text-gray-400 hover:bg-gray-50"
                      )}
                      title={environment.isActive ? "Deactivate" : "Activate"}
                    >
                      {environment.isActive ? (
                        <Power className="w-4 h-4" />
                      ) : (
                        <PowerOff className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => handleEditClick(environment)}
                      className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                      title="Edit environment"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteClick(environment.id)}
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        deleteConfirm === environment.id
                          ? "text-red-600 hover:bg-red-50"
                          : "text-gray-400 hover:text-red-500 hover:bg-gray-50"
                      )}
                      title={deleteConfirm === environment.id ? "Click again to confirm" : "Delete environment"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Last Activity */}
                <div className="text-xs text-gray-500 border-t border-gray-100 pt-3">
                  <div className="flex items-center justify-between">
                    <span>Created {formatRelativeTime(environment.createdAt)}</span>
                    {environment.lastTestDate && (
                      <span>Last test {formatRelativeTime(environment.lastTestDate)}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Environment Form Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">
                {editingEnvironment ? 'Edit Environment' : 'Add Environment'}
              </h3>
              <button
                onClick={handleCloseForm}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit(handleFormSubmit)} className="p-6 space-y-4">
              <div>
                <label htmlFor="envName" className="block text-sm font-medium text-gray-700 mb-1">
                  Environment Name *
                </label>
                <input
                  {...register('name')}
                  type="text"
                  id="envName"
                  className={cn(
                    "w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent",
                    errors.name ? "border-red-300" : "border-gray-300"
                  )}
                  placeholder="production, staging, development"
                />
                {errors.name && (
                  <p className="text-sm text-red-600 mt-1">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="envBaseUrl" className="block text-sm font-medium text-gray-700 mb-1">
                  Base URL *
                </label>
                <input
                  {...register('baseUrl')}
                  type="url"
                  id="envBaseUrl"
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

              {/* Authentication Configuration */}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-gray-700">
                  Authentication
                </label>
                
                <select
                  {...register('authConfig.type')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="none">No Authentication</option>
                  <option value="bearer">Bearer Token</option>
                  <option value="basic">Basic Auth</option>
                  <option value="apikey">API Key</option>
                </select>

                {authType === 'bearer' && (
                  <div>
                    <label htmlFor="token" className="block text-sm font-medium text-gray-700 mb-1">
                      <Key className="w-4 h-4 inline mr-1" />
                      Bearer Token
                    </label>
                    <input
                      {...register('authConfig.token')}
                      type="password"
                      id="token"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    />
                  </div>
                )}

                {authType === 'basic' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
                        <User className="w-4 h-4 inline mr-1" />
                        Username
                      </label>
                      <input
                        {...register('authConfig.username')}
                        type="text"
                        id="username"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="admin"
                      />
                    </div>
                    <div>
                      <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                        <Key className="w-4 h-4 inline mr-1" />
                        Password
                      </label>
                      <input
                        {...register('authConfig.password')}
                        type="password"
                        id="password"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                )}

                {authType === 'apikey' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="headerName" className="block text-sm font-medium text-gray-700 mb-1">
                        Header Name
                      </label>
                      <input
                        {...register('authConfig.headerName')}
                        type="text"
                        id="headerName"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="X-API-Key"
                      />
                    </div>
                    <div>
                      <label htmlFor="apiKey" className="block text-sm font-medium text-gray-700 mb-1">
                        <Key className="w-4 h-4 inline mr-1" />
                        API Key
                      </label>
                      <input
                        {...register('authConfig.apiKey')}
                        type="password"
                        id="apiKey"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="sk_live_123456789"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center">
                <input
                  {...register('isActive')}
                  type="checkbox"
                  id="isActive"
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="isActive" className="ml-2 block text-sm text-gray-900">
                  Environment is active
                </label>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isSubmitting ? (
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>{editingEnvironment ? 'Updating...' : 'Adding...'}</span>
                    </div>
                  ) : (
                    editingEnvironment ? 'Update Environment' : 'Add Environment'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}