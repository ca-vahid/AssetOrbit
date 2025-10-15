import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  Download,
  FileText,
  FileSpreadsheet,
  Server,
  Users,
  MapPin,
  Building,
  Package,
  Calendar,
  Filter,
  Check,
  AlertCircle,
  Clock,
  Database,
} from 'lucide-react';
import { useStore } from '../store';
import { api, departmentsApi, locationsApi, activitiesApi } from '../services/api';

type ExportEntity = 'assets' | 'staff' | 'locations' | 'departments' | 'vendors' | 'activities';
type ExportFormat = 'csv' | 'excel';

interface ExportConfig {
  entity: ExportEntity;
  format: ExportFormat;
  filters: Record<string, any>;
}

interface EntityOption {
  id: ExportEntity;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  available: boolean;
}

const Export: React.FC = () => {
  const { currentUser } = useStore();
  const [selectedEntity, setSelectedEntity] = useState<ExportEntity>('assets');
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('csv');
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  
  // Filter states for assets - using arrays for multi-select
  const [assetFilters, setAssetFilters] = useState({
    status: [] as string[],
    assetType: [] as string[],
    condition: [] as string[],
    departmentId: [] as string[],
    locationId: [] as string[],
  });

  // Fetch filter options
  const { data: departmentsData } = useQuery({
    queryKey: ['departments'],
    queryFn: () => departmentsApi.getAll(),
  });

  const { data: locationsData } = useQuery({
    queryKey: ['locations'],
    queryFn: () => locationsApi.getLocations(),
  });

  // Fetch recent export activities
  const { data: recentExports } = useQuery({
    queryKey: ['export-activity'],
    queryFn: async () => {
      const response = await activitiesApi.getAll({
        action: 'EXPORT',
        limit: 10,
      });
      return response;
    },
  });

  const entityOptions: EntityOption[] = [
    {
      id: 'assets',
      name: 'Assets',
      description: 'Export all asset records with details',
      icon: Server,
      color: 'from-brand-500 to-brand-600',
      available: true,
    },
    {
      id: 'staff',
      name: 'Staff',
      description: 'Export staff members and assignments',
      icon: Users,
      color: 'from-blue-500 to-blue-600',
      available: true,
    },
    {
      id: 'locations',
      name: 'Locations',
      description: 'Export location information',
      icon: MapPin,
      color: 'from-green-500 to-green-600',
      available: true,
    },
    {
      id: 'departments',
      name: 'Departments',
      description: 'Export department structure',
      icon: Building,
      color: 'from-purple-500 to-purple-600',
      available: true,
    },
    {
      id: 'vendors',
      name: 'Vendors',
      description: 'Export vendor contact information',
      icon: Package,
      color: 'from-orange-500 to-orange-600',
      available: true,
    },
    {
      id: 'activities',
      name: 'Activity Log',
      description: 'Export system activity history',
      icon: Clock,
      color: 'from-slate-500 to-slate-600',
      available: currentUser?.role === 'ADMIN',
    },
  ].filter(option => option.available);

  const handleExport = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportSuccess(null);

    try {
      // Build query parameters
      const params: any = { format: selectedFormat };
      
      // Add filters for assets
      if (selectedEntity === 'assets') {
        Object.entries(assetFilters).forEach(([key, value]) => {
          if (Array.isArray(value) && value.length > 0) {
            // For arrays with multiple values, send comma-separated string
            params[key] = value.join(',');
          } else if (value && !Array.isArray(value)) {
            params[key] = value;
          }
        });
      }

      const response = await api.get(`/${selectedEntity}/export`, {
        params,
        responseType: 'blob',
      });

      // Create download link
      const blob = new Blob([response.data]);
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      
      const timestamp = new Date().toISOString().split('T')[0];
      const extension = selectedFormat === 'excel' ? 'xlsx' : 'csv';
      link.download = `${selectedEntity}_export_${timestamp}.${extension}`;
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);

      setExportSuccess(`Successfully exported ${selectedEntity} as ${selectedFormat.toUpperCase()}`);
    } catch (error: any) {
      console.error('Export error:', error);
      setExportError(
        error.response?.data?.error || 
        'Failed to export data. Please try again.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gradient-brand">Export Data</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          Export your data in CSV or Excel format
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Export Panel */}
        <div className="lg:col-span-2 space-y-6">
          {/* Select Entity */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="card p-6"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 rounded-lg bg-gradient-to-r from-brand-500/20 to-navy-500/20">
                <Database className="w-5 h-5 text-brand-600 dark:text-brand-400" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                  Select Data to Export
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Choose what you want to export
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {entityOptions.map((option) => (
                <motion.button
                  key={option.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedEntity(option.id)}
                  className={`
                    relative p-4 rounded-xl border-2 transition-all text-left
                    ${selectedEntity === option.id
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/20'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }
                  `}
                >
                  {selectedEntity === option.id && (
                    <div className="absolute top-2 right-2">
                      <div className="w-6 h-6 rounded-full bg-brand-500 flex items-center justify-center">
                        <Check className="w-4 h-4 text-white" />
                      </div>
                    </div>
                  )}
                  
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg bg-gradient-to-r ${option.color}`}>
                      <option.icon className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                        {option.name}
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400">
                        {option.description}
                      </div>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Filters (for assets) */}
          {selectedEntity === 'assets' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="card p-6"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-gradient-to-r from-blue-500/20 to-blue-600/20">
                  <Filter className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                    Filters (Optional)
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Filter the data before exporting
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                {/* Status Filter */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Status
                    </label>
                    <button
                      onClick={() => setAssetFilters({ ...assetFilters, status: [] })}
                      className="text-xs text-brand-600 hover:text-brand-700 dark:text-brand-400"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {['AVAILABLE', 'ASSIGNED', 'MAINTENANCE', 'RETIRED'].map((status) => (
                      <label key={status} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                        <input
                          type="checkbox"
                          checked={assetFilters.status.includes(status)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAssetFilters({ ...assetFilters, status: [...assetFilters.status, status] });
                            } else {
                              setAssetFilters({ ...assetFilters, status: assetFilters.status.filter(s => s !== status) });
                            }
                          }}
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        />
                        <span className="text-sm text-slate-700 dark:text-slate-300 capitalize">
                          {status.toLowerCase()}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Asset Type Filter */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Asset Type
                    </label>
                    <button
                      onClick={() => setAssetFilters({ ...assetFilters, assetType: [] })}
                      className="text-xs text-brand-600 hover:text-brand-700 dark:text-brand-400"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {['LAPTOP', 'DESKTOP', 'TABLET', 'PHONE', 'SERVER', 'OTHER'].map((type) => (
                      <label key={type} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                        <input
                          type="checkbox"
                          checked={assetFilters.assetType.includes(type)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAssetFilters({ ...assetFilters, assetType: [...assetFilters.assetType, type] });
                            } else {
                              setAssetFilters({ ...assetFilters, assetType: assetFilters.assetType.filter(t => t !== type) });
                            }
                          }}
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        />
                        <span className="text-sm text-slate-700 dark:text-slate-300 capitalize">
                          {type.toLowerCase()}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Condition Filter */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Condition
                    </label>
                    <button
                      onClick={() => setAssetFilters({ ...assetFilters, condition: [] })}
                      className="text-xs text-brand-600 hover:text-brand-700 dark:text-brand-400"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                    {['NEW', 'EXCELLENT', 'GOOD', 'FAIR', 'POOR'].map((cond) => (
                      <label key={cond} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                        <input
                          type="checkbox"
                          checked={assetFilters.condition.includes(cond)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAssetFilters({ ...assetFilters, condition: [...assetFilters.condition, cond] });
                            } else {
                              setAssetFilters({ ...assetFilters, condition: assetFilters.condition.filter(c => c !== cond) });
                            }
                          }}
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        />
                        <span className="text-sm text-slate-700 dark:text-slate-300 capitalize">
                          {cond.toLowerCase()}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Clear All Filters */}
                {(assetFilters.status.length > 0 || assetFilters.assetType.length > 0 || assetFilters.condition.length > 0) && (
                  <div className="pt-2">
                    <button
                      onClick={() => setAssetFilters({
                        status: [],
                        assetType: [],
                        condition: [],
                        departmentId: [],
                        locationId: [],
                      })}
                      className="btn-ghost text-sm w-full"
                    >
                      Clear All Filters
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Format Selection */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="card p-6"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 rounded-lg bg-gradient-to-r from-green-500/20 to-green-600/20">
                <FileText className="w-5 h-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                  Select Format
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Choose your preferred export format
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedFormat('csv')}
                className={`
                  relative p-4 rounded-xl border-2 transition-all text-left
                  ${selectedFormat === 'csv'
                    ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }
                `}
              >
                {selectedFormat === 'csv' && (
                  <div className="absolute top-2 right-2">
                    <div className="w-6 h-6 rounded-full bg-brand-500 flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  </div>
                )}
                
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-gradient-to-r from-green-500 to-green-600">
                    <FileText className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      CSV File
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">
                      Comma-separated values, universal format
                    </div>
                  </div>
                </div>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedFormat('excel')}
                className={`
                  relative p-4 rounded-xl border-2 transition-all text-left
                  ${selectedFormat === 'excel'
                    ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }
                `}
              >
                {selectedFormat === 'excel' && (
                  <div className="absolute top-2 right-2">
                    <div className="w-6 h-6 rounded-full bg-brand-500 flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  </div>
                )}
                
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-gradient-to-r from-green-600 to-green-700">
                    <FileSpreadsheet className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      Excel File
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">
                      Formatted spreadsheet with styling
                    </div>
                  </div>
                </div>
              </motion.button>
            </div>
          </motion.div>

          {/* Export Button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            {exportError && (
              <div className="mb-4 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-red-900 dark:text-red-100">
                      Export Failed
                    </div>
                    <div className="text-sm text-red-700 dark:text-red-300 mt-1">
                      {exportError}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {exportSuccess && (
              <div className="mb-4 p-4 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                <div className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-green-900 dark:text-green-100">
                      Export Successful
                    </div>
                    <div className="text-sm text-green-700 dark:text-green-300 mt-1">
                      {exportSuccess}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleExport}
              disabled={isExporting}
              className="btn-primary w-full flex items-center justify-center gap-2 py-4 text-lg"
            >
              {isExporting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="w-5 h-5" />
                  Export {selectedEntity.charAt(0).toUpperCase() + selectedEntity.slice(1)} as {selectedFormat.toUpperCase()}
                  {selectedEntity === 'assets' && (() => {
                    const filterCount = assetFilters.status.length + assetFilters.assetType.length + assetFilters.condition.length;
                    return filterCount > 0 ? ` (${filterCount} ${filterCount === 1 ? 'filter' : 'filters'})` : '';
                  })()}
                </>
              )}
            </motion.button>
          </motion.div>
        </div>

        {/* Sidebar - Recent Exports */}
        <div className="space-y-6">
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="card p-6"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 rounded-lg bg-gradient-to-r from-purple-500/20 to-purple-600/20">
                <Clock className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Recent Exports
                </h2>
              </div>
            </div>

            <div className="space-y-3">
              {!recentExports || recentExports.length === 0 ? (
                <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                  <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No recent exports</p>
                </div>
              ) : (
                recentExports.slice(0, 5).map((activity: any) => (
                  <div
                    key={activity.id}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                          {activity.entityType || 'Unknown'} Export
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                          {new Date(activity.createdAt).toLocaleString()}
                        </div>
                        {activity.metadata?.count && (
                          <div className="text-xs text-slate-500 dark:text-slate-500 mt-1">
                            {activity.metadata.count} records
                          </div>
                        )}
                      </div>
                      <div className="flex-shrink-0">
                        <Download className="w-4 h-4 text-slate-400" />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>

          {/* Export Tips */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="card p-6"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-gradient-to-r from-blue-500/20 to-blue-600/20">
                <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Export Tips
              </h2>
            </div>

            <div className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                <p>CSV files are best for data processing and imports</p>
              </div>
              <div className="flex items-start gap-2">
                <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                <p>Excel files include formatting and are easier to read</p>
              </div>
              <div className="flex items-start gap-2">
                <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                <p>Use filters to export only the data you need</p>
              </div>
              <div className="flex items-start gap-2">
                <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                <p>Large exports may take a few moments to process</p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Export;

