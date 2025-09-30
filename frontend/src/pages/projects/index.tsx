import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { toast } from 'react-hot-toast';
import { Navigation } from '@/components/layout/Navigation';
import { useProjectStore } from '@/stores/projectStore';
import { ProjectList } from '@/components/projects/ProjectList';
import { ProjectForm } from '@/components/projects/ProjectForm';
import { CreateProjectData } from '@/types/api';

export default function ProjectsPage() {
  const {
    projects,
    isLoading,
    error,
    fetchProjects,
    createProject,
    deleteProject,
    clearError
  } = useProjectStore();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchProjects({ page: currentPage, search: searchQuery || undefined });
  }, [fetchProjects, currentPage, searchQuery]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const handleCreateProject = async (data: CreateProjectData) => {
    try {
      await createProject(data);
      toast.success('Project created successfully!');
      setIsFormOpen(false);
    } catch (error) {
      // Error is handled by the store and displayed via useEffect
    }
  };

  const handleDeleteProject = async (project: any) => {
    try {
      await deleteProject(project.id);
      toast.success(`Project "${project.name}" deleted successfully!`);
    } catch (error) {
      // Error is handled by the store and displayed via useEffect
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1); // Reset to first page when searching
  };

  return (
    <>
      <Head>
        <title>Projects - Servitor</title>
        <meta name="description" content="Manage your API projects and environments" />
      </Head>

      <Navigation />
      
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <ProjectList
            projects={projects}
            isLoading={isLoading}
            onCreateProject={() => setIsFormOpen(true)}
            onDeleteProject={handleDeleteProject}
            onSearch={handleSearch}
            searchQuery={searchQuery}
          />

          <ProjectForm
            isOpen={isFormOpen}
            onClose={() => setIsFormOpen(false)}
            onSubmit={handleCreateProject}
            isLoading={isLoading}
          />
        </div>
      </div>
    </>
  );
}