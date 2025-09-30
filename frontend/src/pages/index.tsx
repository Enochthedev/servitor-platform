import Head from 'next/head';
import Link from 'next/link';
import { Server, Shield, BarChart3, Globe, ArrowRight } from 'lucide-react';
import { Navigation } from '@/components/layout/Navigation';

export default function Home() {
  return (
    <>
      <Head>
        <title>Servitor - API Performance & Security Platform</title>
        <meta name="description" content="Monitor, optimize, and showcase your API performance" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      
      <Navigation />
      
      <main className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-16">
          {/* Hero Section */}
          <div className="text-center mb-16">
            <h1 className="text-5xl font-bold text-gray-900 mb-6">
              Welcome to Servitor
            </h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto mb-8">
              API performance and security showcase platform that enables backend developers 
              to monitor, optimize, secure, and publicly share their API performance.
            </p>
            <Link
              href="/projects"
              className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-lg font-medium"
            >
              Get Started
              <ArrowRight className="w-5 h-5 ml-2" />
            </Link>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
            <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <Server className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Project Management</h3>
              <p className="text-gray-600">
                Organize your APIs into projects with multiple environments for comprehensive monitoring.
              </p>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <BarChart3 className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Performance Monitoring</h3>
              <p className="text-gray-600">
                Real-time metrics tracking with AI-powered insights and optimization recommendations.
              </p>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
              <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Security Scanning</h3>
              <p className="text-gray-600">
                Automated security analysis with OWASP compliance checks and vulnerability detection.
              </p>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <Globe className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Public Showcase</h3>
              <p className="text-gray-600">
                Share your API performance publicly with customizable badges and portfolio integration.
              </p>
            </div>
          </div>

          {/* CTA Section */}
          <div className="bg-white rounded-lg p-8 text-center shadow-sm border border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Ready to showcase your API?
            </h2>
            <p className="text-gray-600 mb-6">
              Start monitoring your API performance and security with Servitor today.
            </p>
            <Link
              href="/projects"
              className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Create Your First Project
              <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}