import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth";
import { useToast } from "@/hooks/use-toast";

import { apiRequest } from "@/lib/queryClient";
import PageLayout from "@/components/layout/PageLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Upload, Download, Eye, Trash2, Calendar, RefreshCw, Database, User, Settings, Filter, AlertCircle, Eraser } from "lucide-react";
import { format } from "date-fns";
import type { documents } from "@shared/schema";

type Document = typeof documents.$inferSelect;

export default function DocumentManagement() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [viewingDocument, setViewingDocument] = useState<Document | null>(null);
  const [dataSourceFilter, setDataSourceFilter] = useState<string>("all");

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const { data: documents, isLoading: documentsLoading, refetch } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
    queryFn: async () => {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/documents', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response.json();
    },
    retry: false,
    enabled: isAuthenticated,
  });

  // Query for extracted document data
  const { data: extractedData, isLoading: extractedDataLoading } = useQuery({
    queryKey: ["/api/extracted-data", viewingDocument?.id],
    queryFn: async () => {
      if (!viewingDocument) return null;
      
      const token = localStorage.getItem('token');
      const response = await fetch('/api/extracted-data', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const responseData = await response.json();
      console.log('API Response:', responseData);
      
      // The API returns an object with extractedData array, not a direct array
      const allData = responseData.extractedData || responseData;
      
      // Find the data for the specific document we're viewing
      const documentData = Array.isArray(allData) ? 
        allData.find((item: any) => item.documentId === viewingDocument.id) :
        null;
        
      console.log('Document data found:', documentData);
      return documentData;
    },
    enabled: !!viewingDocument && isAuthenticated,
  });

  const deleteMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const response = await apiRequest(`/api/documents/${documentId}`, {
        method: 'DELETE'
      });
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Document deleted successfully",
      });
      // Invalidate all related queries to ensure UI updates
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      // Force refetch to ensure immediate UI update
      refetch();
    },
    onError: (error) => {
      console.error("Document deletion error:", error);
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: `Failed to delete document: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('/api/documents', {
        method: 'DELETE'
      });
      return response;
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: `All documents deleted successfully (${data.deletedCount || 'all'} documents)`,
      });
      // Invalidate all related queries to ensure UI updates
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      // Force refetch to ensure immediate UI update
      refetch();
    },
    onError: (error) => {
      console.error("Bulk deletion error:", error);
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: `Failed to delete all documents: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Clear journal entries mutation
  const clearJournalMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('/api/journal-entries', {
        method: 'DELETE'
      });
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "All journal entries cleared successfully",
      });
      // Invalidate all related queries to ensure UI updates
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    },
    onError: (error) => {
      console.error("Clear journal entries error:", error);
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: `Failed to clear journal entries: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const getDocumentTypeIcon = (type: string) => {
    switch (type) {
      case 'journal':
        return <FileText className="h-4 w-4 text-blue-600" />;
      case 'gst':
        return <FileText className="h-4 w-4 text-green-600" />;
      case 'tds':
        return <FileText className="h-4 w-4 text-purple-600" />;
      default:
        return <FileText className="h-4 w-4 text-gray-600" />;
    }
  };

  const getDocumentTypeName = (type: string) => {
    switch (type) {
      case 'journal':
        return 'Journal Entry';
      case 'gst':
        return 'GST Document';
      case 'tds':
        return 'TDS Document';
      default:
        return 'Unknown';
    }
  };

  const getDataSourceInfo = (document: Document) => {
    // Mock data source information - in real implementation, this would come from the document metadata
    const dataSources = [
      { id: 'manual', name: 'Manual Upload', icon: User, color: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' },
      { id: 'sap', name: 'SAP ERP', icon: Database, color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' },
      { id: 'zoho', name: 'Zoho Books', icon: Database, color: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' },
      { id: 'tally', name: 'Tally Prime', icon: Database, color: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' },
      { id: 'quickbooks', name: 'QuickBooks', icon: Database, color: 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200' },
      { id: 'excel', name: 'Excel Import', icon: FileText, color: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200' },
      { id: 'api', name: 'API Integration', icon: Settings, color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200' }
    ];

    // Determine data source based on document properties
    const fileName = document.originalName.toLowerCase();
    const documentType = document.documentType;
    
    // Logic to determine data source based on file patterns or metadata
    if (fileName.includes('sap') || fileName.includes('_sap_')) {
      return dataSources.find(ds => ds.id === 'sap') || dataSources[0];
    } else if (fileName.includes('zoho') || fileName.includes('_zoho_')) {
      return dataSources.find(ds => ds.id === 'zoho') || dataSources[0];
    } else if (fileName.includes('tally') || fileName.includes('_tally_')) {
      return dataSources.find(ds => ds.id === 'tally') || dataSources[0];
    } else if (fileName.includes('quickbooks') || fileName.includes('_qb_')) {
      return dataSources.find(ds => ds.id === 'quickbooks') || dataSources[0];
    } else if (fileName.includes('api') || (document.extractedData as any)?.source === 'api') {
      return dataSources.find(ds => ds.id === 'api') || dataSources[0];
    } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      return dataSources.find(ds => ds.id === 'excel') || dataSources[0];
    } else {
      return dataSources.find(ds => ds.id === 'manual') || dataSources[0];
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'processing':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'failed':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <PageLayout title="Document Management">
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total Documents
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">
                {documents?.length || 0}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                System Extracted
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {documents?.filter(d => getDataSourceInfo(d).id !== 'manual').length || 0}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                SAP, Zoho, APIs
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Manual Upload
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">
                {documents?.filter(d => getDataSourceInfo(d).id === 'manual').length || 0}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                User uploaded
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Completed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">
                {documents?.filter(d => d.status === 'completed').length || 0}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Ready for use
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filter Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filter Documents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium">Data Source:</label>
                <Select value={dataSourceFilter} onValueChange={setDataSourceFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    <SelectItem value="manual">Manual Upload</SelectItem>
                    <SelectItem value="sap">SAP ERP</SelectItem>
                    <SelectItem value="zoho">Zoho Books</SelectItem>
                    <SelectItem value="tally">Tally Prime</SelectItem>
                    <SelectItem value="quickbooks">QuickBooks</SelectItem>
                    <SelectItem value="excel">Excel Import</SelectItem>
                    <SelectItem value="api">API Integration</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDataSourceFilter("all")}
                className="text-gray-600"
              >
                Reset
              </Button>
              
              {/* Bulk Delete Button */}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={!documents || documents.length === 0 || bulkDeleteMutation.isPending}
                    className="ml-4"
                  >
                    {bulkDeleteMutation.isPending ? (
                      <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Trash2 className="h-4 w-4 mr-2" />
                    )}
                    Delete All Documents
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete All Documents</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete all {documents?.length || 0} documents and their associated data including journal entries, extracted data, and AI processing results. This action cannot be undone.
                      
                      Are you sure you want to proceed with fresh testing?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => bulkDeleteMutation.mutate()}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      Yes, Delete All Documents
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              
              {/* Clear Journal Entries Button */}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-orange-600 hover:text-orange-700 border-orange-200"
                  >
                    <Eraser className="h-4 w-4 mr-2" />
                    Clear Journal Entries
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Clear Journal Entries</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will clear all orphaned journal entries that may be persisting after document deletion. 
                      This is useful when journal entries are showing even after documents are deleted.
                      
                      This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => clearJournalMutation.mutate()}
                      className="bg-orange-600 hover:bg-orange-700"
                    >
                      Clear Journal Entries
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>

        {/* Documents Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {dataSourceFilter === "all" ? "All Documents" : `Documents from ${dataSourceFilter === "manual" ? "Manual Upload" : dataSourceFilter.toUpperCase()}`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {documents && documents.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Data Source</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documents
                    .filter(document => 
                      dataSourceFilter === "all" || 
                      getDataSourceInfo(document).id === dataSourceFilter
                    )
                    .map((document: Document) => {
                      const dataSourceInfo = getDataSourceInfo(document);
                      const DataSourceIcon = dataSourceInfo.icon;
                      
                      return (
                        <TableRow key={document.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {getDocumentTypeIcon(document.documentType || 'unknown')}
                              <div>
                                <div className="font-medium text-gray-900 dark:text-white">
                                  {document.originalName}
                                </div>
                                <div className="text-sm text-gray-500 dark:text-gray-400">
                                  {document.id.substring(0, 8)}...
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {getDocumentTypeName(document.documentType || 'unknown')}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Badge className={dataSourceInfo.color}>
                                <DataSourceIcon className="h-3 w-3 mr-1" />
                                {dataSourceInfo.name}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={getStatusColor(document.status || 'unknown')}>
                              {document.status || 'Unknown'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {document.fileSize ? formatFileSize(document.fileSize) : 'N/A'}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
                              <Calendar className="h-3 w-3" />
                              {document.createdAt ? format(new Date(document.createdAt), 'MMM dd, yyyy') : 'N/A'}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setViewingDocument(document)}
                                title="View Document Data"
                              >
                                <Eye className="h-3 w-3" />
                              </Button>
                              {document.filePath && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => window.open(`/uploads/${document.filePath}`, '_blank')}
                                >
                                  <Download className="h-3 w-3" />
                                </Button>
                              )}
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-red-600 hover:text-red-700"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Document</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete "{document.originalName}"? This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => deleteMutation.mutate(document.id)}
                                      className="bg-red-600 hover:bg-red-700"
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 mx-auto text-gray-400 dark:text-gray-600 mb-4" />
                <p className="text-gray-500 dark:text-gray-400">
                  {dataSourceFilter === "all" 
                    ? "No documents uploaded yet" 
                    : `No documents found from ${dataSourceFilter === "manual" ? "manual upload" : dataSourceFilter.toUpperCase()}`
                  }
                </p>
                {dataSourceFilter !== "all" && (
                  <Button
                    variant="outline"
                    onClick={() => setDataSourceFilter("all")}
                    className="mt-4"
                  >
                    Show All Documents
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Document Details Modal */}
        {selectedDocument && (
          <AlertDialog open={!!selectedDocument} onOpenChange={() => setSelectedDocument(null)}>
            <AlertDialogContent className="max-w-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Document Details</AlertDialogTitle>
              </AlertDialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      File Name
                    </label>
                    <p className="text-gray-900 dark:text-white">{selectedDocument.originalName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Document Type
                    </label>
                    <p className="text-gray-900 dark:text-white">
                      {getDocumentTypeName(selectedDocument.documentType || 'unknown')}
                    </p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Status
                    </label>
                    <Badge className={getStatusColor(selectedDocument.status || 'unknown')}>
                      {selectedDocument.status || 'Unknown'}
                    </Badge>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      File Size
                    </label>
                    <p className="text-gray-900 dark:text-white">
                      {selectedDocument.fileSize ? formatFileSize(selectedDocument.fileSize) : 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Data Source
                    </label>
                    <div className="flex items-center gap-2 mt-1">
                      {(() => {
                        const dataSourceInfo = getDataSourceInfo(selectedDocument);
                        const DataSourceIcon = dataSourceInfo.icon;
                        return (
                          <Badge className={dataSourceInfo.color}>
                            <DataSourceIcon className="h-3 w-3 mr-1" />
                            {dataSourceInfo.name}
                          </Badge>
                        );
                      })()}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Processing Method
                    </label>
                    <p className="text-gray-900 dark:text-white">
                      {getDataSourceInfo(selectedDocument).id === 'manual' ? 'Manual Upload' : 'Automated Extraction'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Uploaded
                    </label>
                    <p className="text-gray-900 dark:text-white">
                      {selectedDocument.createdAt ? format(new Date(selectedDocument.createdAt), 'MMM dd, yyyy HH:mm') : 'N/A'}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Last Updated
                    </label>
                    <p className="text-gray-900 dark:text-white">
                      {selectedDocument.updatedAt ? format(new Date(selectedDocument.updatedAt), 'MMM dd, yyyy HH:mm') : 'N/A'}
                    </p>
                  </div>
                </div>

                {selectedDocument.extractedData && (
                  <div>
                    <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Extracted Data
                    </label>
                    <pre className="mt-2 p-3 bg-gray-50 dark:bg-gray-800 rounded text-sm overflow-auto max-h-40">
                      {JSON.stringify(selectedDocument.extractedData, null, 2) as string}
                    </pre>
                  </div>
                )}
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel>Close</AlertDialogCancel>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        {/* Document Data Viewer Dialog */}
        {viewingDocument && (
          <Dialog open={!!viewingDocument} onOpenChange={() => setViewingDocument(null)}>
            <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  View Document Data: {viewingDocument.originalName}
                </DialogTitle>
              </DialogHeader>
              
              <div className="flex-1 overflow-hidden">
                <Tabs defaultValue="extracted-data" className="h-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="extracted-data">Extracted Data</TabsTrigger>
                    <TabsTrigger value="metadata">Document Info</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="extracted-data" className="mt-4 h-[calc(80vh-120px)] overflow-auto">
                    {extractedDataLoading ? (
                      <div className="flex items-center justify-center h-64">
                        <div className="flex items-center gap-2">
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          <span>Loading document data...</span>
                        </div>
                      </div>
                    ) : extractedData && extractedData.data ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-sm">
                            {extractedData.recordCount || 0} records extracted
                          </Badge>
                          <Badge variant="secondary">
                            Document Type: {extractedData.documentType}
                          </Badge>
                        </div>

                        {/* Display document-specific data based on type */}
                        {extractedData.documentType === 'sales_register' && extractedData.data.sales && (
                          <div className="space-y-4">
                            <h3 className="text-lg font-semibold">Sales Transactions</h3>
                            <div className="border rounded-lg overflow-hidden">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Invoice No</TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead className="text-right">Amount</TableHead>
                                    <TableHead className="text-right">Tax</TableHead>
                                    <TableHead className="text-right">Total</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {extractedData.data.sales.map((sale: any, index: number) => (
                                    <TableRow key={index}>
                                      <TableCell>{sale.date}</TableCell>
                                      <TableCell>{sale.invoiceNo}</TableCell>
                                      <TableCell>{sale.customer}</TableCell>
                                      <TableCell className="text-right">₹ {sale.amount.toLocaleString('en-IN')}</TableCell>
                                      <TableCell className="text-right">₹ {sale.tax.toLocaleString('en-IN')}</TableCell>
                                      <TableCell className="text-right">₹ {sale.total.toLocaleString('en-IN')}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                            {extractedData.data.summary && (
                              <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                                <h4 className="font-semibold mb-2">Summary</h4>
                                <div className="grid grid-cols-3 gap-4">
                                  <div>
                                    <span className="text-sm text-gray-600">Total Sales:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.totalSales.toLocaleString('en-IN')}</p>
                                  </div>
                                  <div>
                                    <span className="text-sm text-gray-600">Total Tax:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.totalTax.toLocaleString('en-IN')}</p>
                                  </div>
                                  <div>
                                    <span className="text-sm text-gray-600">Total Amount:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.totalAmount.toLocaleString('en-IN')}</p>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {extractedData.documentType === 'purchase_register' && extractedData.data.purchases && (
                          <div className="space-y-4">
                            <h3 className="text-lg font-semibold">Purchase Transactions</h3>
                            <div className="border rounded-lg overflow-hidden">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Bill No</TableHead>
                                    <TableHead>Vendor</TableHead>
                                    <TableHead className="text-right">Amount</TableHead>
                                    <TableHead className="text-right">Tax</TableHead>
                                    <TableHead className="text-right">Total</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {extractedData.data.purchases.map((purchase: any, index: number) => (
                                    <TableRow key={index}>
                                      <TableCell>{purchase.date}</TableCell>
                                      <TableCell>{purchase.billNo}</TableCell>
                                      <TableCell>{purchase.vendor}</TableCell>
                                      <TableCell className="text-right">₹ {purchase.amount.toLocaleString('en-IN')}</TableCell>
                                      <TableCell className="text-right">₹ {purchase.tax.toLocaleString('en-IN')}</TableCell>
                                      <TableCell className="text-right">₹ {purchase.total.toLocaleString('en-IN')}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                            {extractedData.data.summary && (
                              <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                                <h4 className="font-semibold mb-2">Summary</h4>
                                <div className="grid grid-cols-3 gap-4">
                                  <div>
                                    <span className="text-sm text-gray-600">Total Purchases:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.totalPurchases.toLocaleString('en-IN')}</p>
                                  </div>
                                  <div>
                                    <span className="text-sm text-gray-600">Total Tax:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.totalTax.toLocaleString('en-IN')}</p>
                                  </div>
                                  <div>
                                    <span className="text-sm text-gray-600">Total Amount:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.totalAmount.toLocaleString('en-IN')}</p>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {extractedData.documentType === 'bank_statement' && extractedData.data.transactions && (
                          <div className="space-y-4">
                            <h3 className="text-lg font-semibold">Bank Transactions</h3>
                            <div className="border rounded-lg overflow-hidden">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Description</TableHead>
                                    <TableHead className="text-right">Debit</TableHead>
                                    <TableHead className="text-right">Credit</TableHead>
                                    <TableHead className="text-right">Balance</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {extractedData.data.transactions.map((transaction: any, index: number) => (
                                    <TableRow key={index}>
                                      <TableCell>{transaction.date}</TableCell>
                                      <TableCell>{transaction.description}</TableCell>
                                      <TableCell className="text-right">
                                        {transaction.debit > 0 ? `₹ ${transaction.debit.toLocaleString('en-IN')}` : '-'}
                                      </TableCell>
                                      <TableCell className="text-right">
                                        {transaction.credit > 0 ? `₹ ${transaction.credit.toLocaleString('en-IN')}` : '-'}
                                      </TableCell>
                                      <TableCell className="text-right">₹ {transaction.balance.toLocaleString('en-IN')}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                            {extractedData.data.summary && (
                              <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                                <h4 className="font-semibold mb-2">Summary</h4>
                                <div className="grid grid-cols-3 gap-4">
                                  <div>
                                    <span className="text-sm text-gray-600">Total Debits:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.totalDebits.toLocaleString('en-IN')}</p>
                                  </div>
                                  <div>
                                    <span className="text-sm text-gray-600">Total Credits:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.totalCredits.toLocaleString('en-IN')}</p>
                                  </div>
                                  <div>
                                    <span className="text-sm text-gray-600">Ending Balance:</span>
                                    <p className="font-medium">₹ {extractedData.data.summary.endingBalance.toLocaleString('en-IN')}</p>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                        <AlertCircle className="h-12 w-12 mb-4" />
                        <p className="text-lg font-medium">No Data Available</p>
                        <p className="text-sm">
                          {extractedData ? 
                            "This document has been processed but no data was extracted." :
                            "Unable to extract data from this document."
                          }
                        </p>
                      </div>
                    )}
                  </TabsContent>
                  
                  <TabsContent value="metadata" className="mt-4">
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div>
                          <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            File Name
                          </label>
                          <p className="text-gray-900 dark:text-white">{viewingDocument.originalName}</p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            Document Type
                          </label>
                          <Badge variant="secondary">
                            {getDocumentTypeName(viewingDocument.documentType || 'unknown')}
                          </Badge>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            Status
                          </label>
                          <Badge className={getStatusColor(viewingDocument.status || 'unknown')}>
                            {viewingDocument.status || 'Unknown'}
                          </Badge>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            File Size
                          </label>
                          <p className="text-gray-900 dark:text-white">
                            {viewingDocument.fileSize ? formatFileSize(viewingDocument.fileSize) : 'N/A'}
                          </p>
                        </div>
                      </div>
                      
                      <div className="space-y-4">
                        <div>
                          <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            Uploaded
                          </label>
                          <p className="text-gray-900 dark:text-white">
                            {viewingDocument.createdAt ? format(new Date(viewingDocument.createdAt), 'MMM dd, yyyy HH:mm') : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            Last Updated
                          </label>
                          <p className="text-gray-900 dark:text-white">
                            {viewingDocument.updatedAt ? format(new Date(viewingDocument.updatedAt), 'MMM dd, yyyy HH:mm') : 'N/A'}
                          </p>
                        </div>
                        {extractedData && (
                          <div>
                            <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                              Extraction Confidence
                            </label>
                            <p className="text-gray-900 dark:text-white">
                              {((extractedData.confidence || 0) * 100).toFixed(1)}%
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </PageLayout>
  );
}