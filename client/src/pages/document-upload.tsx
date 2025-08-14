import { useEffect, useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth";
import { useToast } from "@/hooks/use-toast";

import PageLayout from "@/components/layout/PageLayout";
import FileDropzone from "@/components/file-upload/file-dropzone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileText, Download, Trash2, Eye, CheckCircle, XCircle, AlertCircle, Calendar, FileIcon, Upload, HelpCircle, Edit, Cog, Calculator, RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { documents } from "@shared/schema";

type Document = typeof documents.$inferSelect;

interface DocumentRequirement {
  id: string;
  category: string;
  name: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  frequency: 'monthly' | 'quarterly' | 'yearly' | 'as-needed';
  dueDate?: string;
  fileTypes: string[];
  isRequired: boolean;
  isUploaded: boolean;
  uploadedFiles: string[];
  compliance: string[];
  documentType: 'primary' | 'derived' | 'calculated';
  derivedFrom?: string[];
  canGenerate?: boolean;
}

export default function DocumentUpload() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<string>('requirements');
  const [viewingDocument, setViewingDocument] = useState<Document | null>(null);
  const [editingDocuments, setEditingDocuments] = useState<{
    documents: Document[];
    requirementName: string;
  } | null>(null);
  const [viewingJournalEntries, setViewingJournalEntries] = useState<any | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Listen for storage events to trigger re-renders
  useEffect(() => {
    const handleStorageChange = () => {
      setRefreshTrigger(prev => prev + 1);
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Clear any cached mock data on component mount
  useEffect(() => {
    const clearMockData = () => {
      const keysToCheck = ['generated_journal_entries', 'journal_entries', 'journalEntries'];
      keysToCheck.forEach(key => {
        const data = localStorage.getItem(key);
        if (data) {
          try {
            const parsed = JSON.parse(data);
            // Check if this contains mock data with JE001, JE002, JE003
            if (parsed && (
              (parsed.journalEntries && parsed.journalEntries.some((entry: any) => 
                entry.entryNo === 'JE001' || entry.entryNo === 'JE002' || entry.entryNo === 'JE003'
              )) ||
              (Array.isArray(parsed) && parsed.some((entry: any) => 
                entry.entryNo === 'JE001' || entry.entryNo === 'JE002' || entry.entryNo === 'JE003'
              ))
            )) {
              console.log(`Clearing mock data from localStorage key: ${key}`);
              localStorage.removeItem(key);
            }
          } catch (e) {
            // Invalid JSON, remove it anyway
            localStorage.removeItem(key);
          }
        }
      });
    };
    
    clearMockData();
  }, []);

  // Query to fetch extracted data for viewing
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
      
      // Find the data for the specific document we're viewing
      const documentData = Array.isArray(responseData) ? 
        responseData.find((item: any) => item.documentId === viewingDocument.id) :
        null;
        
      return documentData;
    },
    enabled: !!viewingDocument && isAuthenticated,
  });

  // Action handlers for document operations
  const handleUpload = (docId: string) => {
    setActiveTab('upload');
    toast({
      title: "Upload Document",
      description: "Switched to upload tab. Select files to upload.",
    });
  };

  const handleGenerate = async (docId: string, docName: string) => {
    // For Journal Entries, check if we have Purchase Register data
    if (docId === 'journal_entries') {
      const hasPurchaseRegister = documents?.some(doc => 
        doc.documentType?.toLowerCase() === 'purchase_register'
      );
      
      if (!hasPurchaseRegister) {
        toast({
          title: "Missing Required Data",
          description: "Please upload Purchase Register documents first to generate Journal Entries.",
          variant: "destructive",
        });
        return;
      }
    }

    toast({
      title: "Generating Document",
      description: `Processing ${docName}... This may take a few moments.`,
    });
    
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');
      if (!token) {
        throw new Error('No authentication token found');
      }

      let endpoint = '';
      let mockData = null;
      
      switch (docId) {
        case 'journal_entries':
          endpoint = '/api/generate/journal-entries';
          // Only generate journal entries if there are actual uploaded documents
          if (!documents || documents.length === 0) {
            throw new Error('No uploaded documents found to generate journal entries from');
          }
          // Let the server generate actual journal entries from real uploaded data
          mockData = null;
          break;
        case 'gstr_2a':
          endpoint = '/api/reports/gstr-2a';
          break;
        case 'gstr_3b':
          endpoint = '/api/reports/gstr-3b';
          break;
        case 'form_26q':
          endpoint = '/api/reports/form-26q';
          break;
        case 'depreciation_schedule':
          endpoint = '/api/reports/depreciation-schedule';
          break;
        case 'bank_reconciliation':
          endpoint = '/api/reports/bank-reconciliation';
          break;
        default:
          throw new Error(`Generation not implemented for ${docName}`);
      }

      let result;
      // Always use real server API - no mock data
      const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ period: 'Q3_2025' }),
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error('Failed to generate document');
        }

        result = await response.json();
      
      toast({
        title: "Generation Complete",
        description: `${docName} has been generated successfully. Click View to see the results.`,
      });

      // Store generated data for viewing
      if (docId === 'journal_entries') {
        // Set a flag to indicate journal entries have been generated and saved
        localStorage.setItem('generated_journal_entries', JSON.stringify(result));
        localStorage.setItem(`generated_${docId}`, JSON.stringify(result));
        
        // Show success message with view option and force re-render
        toast({
          title: "Journal Entries Generated",
          description: "Your journal entries are ready! Click the View button to see them.",
        });
        
        // Force a component re-render without page refresh
        // Trigger a state update to re-render the component
        setViewingDocument(null); // Clear any existing view
        setRefreshTrigger(prev => prev + 1); // Force requirements recalculation
        setTimeout(() => {
          // This will trigger a re-render of the requirements table
          window.dispatchEvent(new Event('storage'));
        }, 100);
      }
      
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: `Failed to generate ${docName}. Please try again.`,
        variant: "destructive",
      });
    }
  };

  const handleCalculate = async (docId: string, docName: string) => {
    toast({
      title: "Calculating Report",
      description: `Generating ${docName}... This may take a few moments.`,
    });
    
    try {
      let endpoint = '';
      switch (docId) {
        case 'profit_loss_statement':
          endpoint = '/api/reports/profit-loss';
          break;
        case 'balance_sheet':
          endpoint = '/api/reports/balance-sheet';
          break;
        case 'cash_flow_statement':
          endpoint = '/api/reports/cash-flow';
          break;
        case 'depreciation_schedule':
          endpoint = '/api/reports/depreciation-schedule';
          break;
        default:
          throw new Error(`Calculation not implemented for ${docName}`);
      }
      
      const token = localStorage.getItem('access_token');
      if (!token) {
        throw new Error('No authentication token found');
      }
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ period: 'Q3_2025' }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to calculate document');
      }
      
      const data = await response.json();
      
      toast({
        title: "Calculation Complete",
        description: `${docName} has been calculated successfully. You can view it in the Financial Reports section.`,
      });
      
    } catch (error) {
      toast({
        title: "Calculation Failed",
        description: `Failed to calculate ${docName}. Please try again.`,
        variant: "destructive",
      });
    }
  };

  const handleView = async (requirementId: string, requirementName: string) => {
    // Check if this is for generated Journal Entries first
    if (requirementId === 'journal_entries') {
      // Only show journal entries if there are actual uploaded documents to base them on
      if (!documents || documents.length === 0) {
        toast({
          title: "No Data Available",
          description: "Please upload documents first before viewing generated journal entries.",
          variant: "destructive",
        });
        return;
      }
      
      try {
        // Fetch actual journal entries from database
        const token = localStorage.getItem('token') || localStorage.getItem('access_token');
        if (!token) {
          throw new Error('No authentication token found');
        }

        const response = await fetch('/api/journal-entries', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error('Failed to fetch journal entries');
        }

        const journalEntries = await response.json();
        
        if (!journalEntries || journalEntries.length === 0) {
          toast({
            title: "No Journal Entries Found",
            description: "Generate journal entries first by clicking the Generate button.",
          });
          return;
        }

        // Format data for viewing dialog
        const journalData = {
          journalEntries: journalEntries,
          summary: {
            totalEntries: journalEntries.length,
            totalDebits: journalEntries.reduce((sum: number, entry: any) => sum + (entry.debitAmount || entry.debit_amount || 0), 0),
            totalCredits: journalEntries.reduce((sum: number, entry: any) => sum + (entry.creditAmount || entry.credit_amount || 0), 0),
            period: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          }
        };
        
        setViewingJournalEntries(journalData);
        return;
        
      } catch (error) {
        console.error('Error fetching journal entries:', error);
        toast({
          title: "Error Loading Journal Entries",
          description: "Failed to load journal entries. Please try again.",
          variant: "destructive",
        });
        return;
      }
    }

    // Find the uploaded documents that match this requirement
    const matchingDocs = documents?.filter(doc => {
      const docType = doc.documentType?.toLowerCase();
      const reqId = requirementId.toLowerCase();
      
      // Use same matching logic as in the requirements update
      if (reqId === 'bank_statements' && docType === 'bank_statement') return true;
      if (reqId === 'purchase_register' && docType === 'purchase_register') return true;
      if (reqId === 'sales_register' && docType === 'sales_register') return true;
      if (reqId === 'vendor_invoices' && docType === 'invoice') return true;
      if (reqId === 'journal_entries' && docType === 'journal') return true;
      if (reqId === 'trial_balance' && docType === 'balance_sheet') return true;
      if (reqId === 'profit_loss_statement' && docType === 'profit_loss') return true;
      if (reqId === 'balance_sheet' && docType === 'balance_sheet') return true;
      if (reqId === 'cash_flow_statement' && docType === 'cash_transactions') return true;
      if (reqId === 'tds_certificates' && docType === 'debit_note') return true;
      if (reqId === 'fixed_asset_register' && docType === 'voucher') return true;
      
      // Fallback matching
      return docType === reqId || docType === reqId.replace('_', '') || 
             (docType === 'gst' && reqId.includes('gstr')) ||
             (docType === 'tds' && reqId.includes('tds')) ||
             (docType === 'journal' && reqId.includes('journal'));
    }) || [];

    if (matchingDocs.length === 0) {
      toast({
        title: "No Documents Found",
        description: `No uploaded documents found for ${requirementName}.`,
        variant: "destructive",
      });
      return;
    }

    // If multiple documents, show the first one (or we could enhance this to show a selector)
    const documentToView = matchingDocs[0];
    setViewingDocument(documentToView);
    
    if (matchingDocs.length > 1) {
      toast({
        title: "Multiple Documents Found",
        description: `Showing the first document. ${matchingDocs.length} documents match ${requirementName}.`,
      });
    }
  };

  const handleEdit = (requirementId: string, requirementName: string) => {
    // Find the uploaded documents that match this requirement
    const matchingDocs = documents?.filter(doc => {
      const docType = doc.documentType?.toLowerCase();
      const reqId = requirementId.toLowerCase();
      
      // Use same matching logic as in other functions
      if (reqId === 'bank_statements' && docType === 'bank_statement') return true;
      if (reqId === 'purchase_register' && docType === 'purchase_register') return true;
      if (reqId === 'sales_register' && docType === 'sales_register') return true;
      if (reqId === 'vendor_invoices' && docType === 'invoice') return true;
      if (reqId === 'journal_entries' && docType === 'journal') return true;
      if (reqId === 'trial_balance' && docType === 'balance_sheet') return true;
      if (reqId === 'profit_loss_statement' && docType === 'profit_loss') return true;
      if (reqId === 'balance_sheet' && docType === 'balance_sheet') return true;
      if (reqId === 'cash_flow_statement' && docType === 'cash_transactions') return true;
      if (reqId === 'tds_certificates' && docType === 'debit_note') return true;
      if (reqId === 'fixed_asset_register' && docType === 'voucher') return true;
      
      // Fallback matching
      return docType === reqId || docType === reqId.replace('_', '') || 
             (docType === 'gst' && reqId.includes('gstr')) ||
             (docType === 'tds' && reqId.includes('tds')) ||
             (docType === 'journal' && reqId.includes('journal'));
    }) || [];

    if (matchingDocs.length === 0) {
      toast({
        title: "No Documents Found",
        description: `No uploaded documents found for ${requirementName}.`,
        variant: "destructive",
      });
      return;
    }

    // Open the edit dialog with the matching documents
    setEditingDocuments({
      documents: matchingDocs,
      requirementName: requirementName
    });
  };

  const handleDelete = async (requirementId: string, requirementName: string) => {
    // Find the uploaded documents that match this requirement
    const matchingDocs = documents?.filter(doc => {
      const docType = doc.documentType?.toLowerCase();
      const reqId = requirementId.toLowerCase();
      
      // Use same matching logic as in the requirements update
      if (reqId === 'bank_statements' && docType === 'bank_statement') return true;
      if (reqId === 'purchase_register' && docType === 'purchase_register') return true;
      if (reqId === 'sales_register' && docType === 'sales_register') return true;
      if (reqId === 'vendor_invoices' && docType === 'invoice') return true;
      if (reqId === 'journal_entries' && docType === 'journal') return true;
      if (reqId === 'trial_balance' && docType === 'balance_sheet') return true;
      if (reqId === 'profit_loss_statement' && docType === 'profit_loss') return true;
      if (reqId === 'balance_sheet' && docType === 'balance_sheet') return true;
      if (reqId === 'cash_flow_statement' && docType === 'cash_transactions') return true;
      if (reqId === 'tds_certificates' && docType === 'debit_note') return true;
      if (reqId === 'fixed_asset_register' && docType === 'voucher') return true;
      
      // Fallback matching
      return docType === reqId || docType === reqId.replace('_', '') || 
             (docType === 'gst' && reqId.includes('gstr')) ||
             (docType === 'tds' && reqId.includes('tds')) ||
             (docType === 'journal' && reqId.includes('journal'));
    }) || [];

    if (matchingDocs.length === 0) {
      toast({
        title: "No Documents Found",
        description: `No uploaded documents found for ${requirementName}.`,
        variant: "destructive",
      });
      return;
    }

    // Confirm deletion for all matching documents
    const fileNames = matchingDocs.map(doc => doc.fileName || doc.originalName).join(', ');
    if (!confirm(`Are you sure you want to delete ${matchingDocs.length} document(s) for ${requirementName}?\n\nFiles: ${fileNames}\n\nThis action cannot be undone.`)) {
      return;
    }

    // Delete all matching documents
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');
      if (!token) {
        throw new Error('No authentication token found');
      }

      for (const doc of matchingDocs) {
        const response = await fetch(`/api/documents/${doc.id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
        
        if (!response.ok) {
          throw new Error(`Failed to delete ${doc.originalName}: ${response.status} ${response.statusText}`);
        }
      }
      
      toast({
        title: "Documents Deleted",
        description: `Successfully deleted ${matchingDocs.length} document(s) for ${requirementName}.`,
      });
      
      // Refresh the documents list without page reload
      // Force re-render by triggering a state update
      window.dispatchEvent(new Event('storage'));
    } catch (error) {
      console.error('Delete error:', error);
      toast({
        title: "Delete Failed",
        description: `Failed to delete documents for ${requirementName}. Please try again.`,
        variant: "destructive",
      });
    }
  };

  const handleDownload = async (docId: string, docName: string) => {
    try {
      // Handle generated journal entries download
      if (docId === 'journal_entries') {
        // Debug: Check what's in localStorage
        console.log('Checking localStorage for journal entries...');
        console.log('All localStorage keys:', Object.keys(localStorage));
        
        const generatedData = localStorage.getItem(`generated_${docId}`);
        console.log('Generated data found:', !!generatedData);
        
        // Try alternative storage keys if primary not found
        const altData = localStorage.getItem('generated_journal_entries') || 
                       localStorage.getItem('journal_entries') ||
                       localStorage.getItem('journalEntries');
        
        const dataToUse = generatedData || altData;
        
        if (!dataToUse) {
          toast({
            title: "Download Failed",
            description: "No generated journal entries found. Please generate them first.",
            variant: "destructive",
          });
          return;
        }
        
        console.log('Using data source:', generatedData ? 'primary' : 'alternative');

        // Parse and format the data
        const data = JSON.parse(dataToUse);
        console.log('Parsed data structure:', data);
        
        // Create a more user-friendly Excel-style format
        const formattedData = {
          metadata: {
            generated_date: new Date().toISOString(),
            document_type: "Journal Entries",
            total_entries: data.journal_entries?.length || 0
          },
          journal_entries: data.journal_entries || data
        };

        // Create and download JSON file
        const jsonString = JSON.stringify(formattedData, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Journal_Entries_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        toast({
          title: "Download Complete",
          description: `Journal Entries downloaded successfully as JSON file.`,
        });
        return;
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        toast({
          title: "Download Complete",
          description: `${docName} downloaded successfully as JSON file.`,
        });
        return;
      }

      let endpoint = '';
      switch (docId) {
        case 'gstr_2a':
          endpoint = '/api/reports/gstr-2a';
          break;
        case 'gstr_3b':
          endpoint = '/api/reports/gstr-3b';
          break;
        case 'form_26q':
          endpoint = '/api/reports/form-26q';
          break;
        case 'depreciation_schedule':
          endpoint = '/api/reports/depreciation-schedule';
          break;
        case 'trial_balance':
          endpoint = '/api/generate/trial-balance';
          break;
        case 'profit_loss_statement':
          endpoint = '/api/reports/profit-loss';
          break;
        case 'balance_sheet':
          endpoint = '/api/reports/balance-sheet';
          break;
        case 'cash_flow_statement':
          endpoint = '/api/reports/cash-flow';
          break;
        default:
          throw new Error(`Download not implemented for ${docName}`);
      }
      
      const token = localStorage.getItem('access_token');
      if (!token) {
        throw new Error('No authentication token found');
      }
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ period: 'Q3_2025' }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to download document');
      }
      
      const data = await response.json();
      
      // Create and download file
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${docName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Download Complete",
        description: `${docName} has been downloaded successfully.`,
      });
      
    } catch (error) {
      toast({
        title: "Download Failed",
        description: `Failed to download ${docName}. Please try again.`,
        variant: "destructive",
      });
    }
  };

  const handleHelp = (docId: string, docName: string) => {
    toast({
      title: "Help",
      description: `Need help with ${docName}? Check the documentation or contact support.`,
    });
    // TODO: Implement help logic
  };

  const handleRefresh = (docId: string, docName: string) => {
    toast({
      title: "Refresh Document",
      description: `Refreshing ${docName}...`,
    });
    // TODO: Implement refresh logic
  };

  const handleDownloadDocument = async (docId: string, docName: string) => {
    try {
      // Try both token formats for compatibility
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');
      if (!token) {
        throw new Error('No authentication token found');
      }

      const response = await fetch(`/api/documents/${docId}/download`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`Failed to download document: ${response.status} ${response.statusText}`);
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = docName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Download Complete",
        description: `${docName} has been downloaded successfully.`,
      });
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download Failed",
        description: `Failed to download ${docName}. Please try again.`,
        variant: "destructive",
      });
    }
  };

  const handleDeleteDocument = async (docId: string, docName: string) => {
    if (!confirm(`Are you sure you want to delete ${docName}? This action cannot be undone.`)) {
      return;
    }

    try {
      // Try both token formats for compatibility
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');
      if (!token) {
        throw new Error('No authentication token found');
      }

      const response = await fetch(`/api/documents/${docId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`Failed to delete document: ${response.status} ${response.statusText}`);
      }
      
      toast({
        title: "Document Deleted",
        description: `${docName} has been deleted successfully.`,
      });
      
      // Refresh the documents list using react-query invalidation instead of page reload
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      console.error('Delete error:', error);
      toast({
        title: "Delete Failed",
        description: `Failed to delete ${docName}. Please try again.`,
        variant: "destructive",
      });
    }
  };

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

  const { data: documents, isLoading: documentsLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
    retry: false,
  });

  // Define comprehensive document requirements
  const documentRequirements: DocumentRequirement[] = [
    // PRIMARY DOCUMENTS - Must be uploaded
    {
      id: 'vendor_invoices',
      category: 'Primary Documents',
      name: 'Vendor Invoices',
      description: 'All vendor invoices and purchase documents',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV', 'PDF'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'GST Act'],
      documentType: 'primary',
      canGenerate: false
    },
    {
      id: 'fixed_asset_register',
      category: 'Primary Documents',
      name: 'Fixed Asset Register',
      description: 'Complete fixed asset register with depreciation calculations',
      priority: 'high',
      frequency: 'quarterly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'IndAS 16'],
      documentType: 'primary',
      canGenerate: false
    },
    {
      id: 'purchase_register',
      category: 'Primary Documents',
      name: 'Purchase Register',
      description: 'Complete purchase register with GST details',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['GST Act', 'Companies Act 2013'],
      documentType: 'primary',
      canGenerate: false
    },
    {
      id: 'sales_register',
      category: 'Primary Documents',
      name: 'Sales Register',
      description: 'Complete sales register with GST details',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['GST Act', 'Companies Act 2013'],
      documentType: 'primary',
      canGenerate: false
    },
    {
      id: 'tds_certificates',
      category: 'Primary Documents',
      name: 'TDS Certificates',
      description: 'Form 16A and other TDS certificates',
      priority: 'high',
      frequency: 'quarterly',
      dueDate: '2025-01-31',
      fileTypes: ['PDF', 'Excel'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Income Tax Act', 'TDS Rules'],
      documentType: 'primary',
      canGenerate: false
    },
    {
      id: 'bank_statements',
      category: 'Primary Documents',
      name: 'Bank Statements',
      description: 'Monthly bank statements for all accounts',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['PDF', 'Excel', 'CSV'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'Banking Regulation Act'],
      documentType: 'primary',
      canGenerate: false
    },
    {
      id: 'director_report',
      category: 'Primary Documents',
      name: 'Directors Report',
      description: 'Annual directors report and board resolutions',
      priority: 'medium',
      frequency: 'yearly',
      dueDate: '2025-03-31',
      fileTypes: ['PDF', 'Word'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'MCA Rules'],
      documentType: 'primary',
      canGenerate: false
    },
    {
      id: 'auditor_report',
      category: 'Primary Documents',
      name: 'Auditor Report',
      description: 'Independent auditor report and management letter',
      priority: 'medium',
      frequency: 'yearly',
      dueDate: '2025-03-31',
      fileTypes: ['PDF'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'Auditing Standards'],
      documentType: 'primary',
      canGenerate: false
    },
    {
      id: 'salary_register',
      category: 'Primary Documents',
      name: 'Salary Register',
      description: 'Monthly salary register with employee details and deductions',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV'],
      isRequired: true,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'Labour Laws'],
      documentType: 'primary',
      canGenerate: false
    },

    // DERIVED DOCUMENTS - Generated from primary documents
    {
      id: 'journal_entries',
      category: 'Derived Documents',
      name: 'Journal Entries',
      description: 'Generated automatically from purchase register, sales data, and bank transactions',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'IndAS'],
      documentType: 'derived',
      derivedFrom: ['purchase_register', 'sales_register', 'bank_statements'],
      canGenerate: true
    },
    {
      id: 'trial_balance',
      category: 'Derived Documents',
      name: 'Trial Balance',
      description: 'Generated from journal entries and GL postings',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'IndAS'],
      documentType: 'derived',
      derivedFrom: ['journal_entries'],
      canGenerate: true
    },
    {
      id: 'gstr_2a',
      category: 'Derived Documents',
      name: 'GSTR-2A',
      description: 'Generated from purchase register and vendor invoices',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-20',
      fileTypes: ['Excel', 'CSV', 'JSON'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['GST Act', 'CGST Rules'],
      documentType: 'derived',
      derivedFrom: ['purchase_register'],
      canGenerate: true
    },
    {
      id: 'gstr_3b',
      category: 'Derived Documents',
      name: 'GSTR-3B',
      description: 'Generated from sales and purchase registers',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-20',
      fileTypes: ['Excel', 'CSV', 'JSON'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['GST Act', 'CGST Rules'],
      documentType: 'derived',
      derivedFrom: ['sales_register', 'purchase_register'],
      canGenerate: true
    },
    {
      id: 'form_26q',
      category: 'Derived Documents',
      name: 'Form 26Q',
      description: 'Generated from TDS certificates and deduction records',
      priority: 'high',
      frequency: 'quarterly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV', 'TXT'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Income Tax Act', 'TDS Rules'],
      documentType: 'derived',
      derivedFrom: ['tds_certificates'],
      canGenerate: true
    },
    {
      id: 'bank_reconciliation',
      category: 'Derived Documents',
      name: 'Bank Reconciliation',
      description: 'Generated from bank statements and journal entries',
      priority: 'medium',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'CSV'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'IndAS'],
      documentType: 'derived',
      derivedFrom: ['bank_statements', 'journal_entries'],
      canGenerate: true
    },

    // CALCULATED DOCUMENTS - System calculations and reports
    {
      id: 'profit_loss_statement',
      category: 'Calculated Documents',
      name: 'Profit & Loss Statement',
      description: 'Calculated from trial balance and journal entries',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'PDF'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'IndAS'],
      documentType: 'calculated',
      derivedFrom: ['trial_balance', 'journal_entries'],
      canGenerate: true
    },
    {
      id: 'balance_sheet',
      category: 'Calculated Documents',
      name: 'Balance Sheet',
      description: 'Calculated from trial balance and fixed assets',
      priority: 'high',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'PDF'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'IndAS'],
      documentType: 'calculated',
      derivedFrom: ['trial_balance', 'fixed_asset_register'],
      canGenerate: true
    },
    {
      id: 'cash_flow_statement',
      category: 'Calculated Documents',
      name: 'Cash Flow Statement',
      description: 'Calculated from P&L, balance sheet, and bank statements',
      priority: 'medium',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'PDF'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'IndAS'],
      documentType: 'calculated',
      derivedFrom: ['profit_loss_statement', 'balance_sheet', 'bank_statements'],
      canGenerate: true
    },
    {
      id: 'depreciation_schedule',
      category: 'Calculated Documents',
      name: 'Depreciation Schedule',
      description: 'Calculated from fixed asset register',
      priority: 'medium',
      frequency: 'monthly',
      dueDate: '2025-01-31',
      fileTypes: ['Excel', 'PDF'],
      isRequired: false,
      isUploaded: false,
      uploadedFiles: [],
      compliance: ['Companies Act 2013', 'IndAS 16'],
      documentType: 'calculated',
      derivedFrom: ['fixed_asset_register'],
      canGenerate: true
    }
  ];

  // Update document requirements based on uploaded documents and generated content
  // Using useMemo with refreshTrigger to force re-computation when localStorage changes
  const updatedRequirements = useMemo(() => documentRequirements.map(req => {
    // Special handling for generated journal entries - check localStorage flag
    if (req.id === 'journal_entries') {
      const generatedFlag = localStorage.getItem('generated_journal_entries');
      const generatedData = localStorage.getItem(`generated_${req.id}`);
      
      // Check if journal entries have been generated (either flag exists)
      if (generatedFlag || generatedData) {
        try {
          const data = generatedFlag ? JSON.parse(generatedFlag) : JSON.parse(generatedData || '{}');
          // Verify it has real journal entry data
          const hasRealData = data && (
            (data.journalEntries && Array.isArray(data.journalEntries) && data.journalEntries.length > 0) ||
            (data.summary && data.summary.totalEntries > 0)
          );
          
          if (hasRealData) {
            return {
              ...req,
              isUploaded: true,
              uploadedFiles: ['Journal_Entries_Generated.json'],
              canGenerate: documents?.some(doc => 
                doc.documentType?.toLowerCase() === 'purchase_register' || 
                doc.documentType?.toLowerCase() === 'sales_register'
              ) ?? false
            };
          }
        } catch (e) {
          // Invalid JSON, fall through to default logic
        }
      }
    }

    const matchingDocs = documents?.filter(doc => {
      const docType = doc.documentType?.toLowerCase();
      const reqId = req.id.toLowerCase();
      
      // Improved matching logic for real document types (avoid double counting)
      if (reqId === 'bank_statements' && docType === 'bank_statement') return true;
      if (reqId === 'purchase_register' && docType === 'purchase_register') return true;
      if (reqId === 'sales_register' && docType === 'sales_register') return true;
      // Note: vendor_invoices is separate from purchase_register to avoid double counting
      if (reqId === 'vendor_invoices' && docType === 'invoice') return true;
      if (reqId === 'journal_entries') {
        // For journal entries, only show as uploaded if there's real generated data (not mock)
        const generatedData = localStorage.getItem('generated_journal_entries');
        if (!generatedData) return false;
        
        try {
          const parsed = JSON.parse(generatedData);
          // Verify it's not mock data with hardcoded JE001, JE002, JE003
          const hasMockData = parsed && (
            (parsed.journalEntries && parsed.journalEntries.some((entry: any) => 
              entry.entryNo === 'JE001' || entry.entryNo === 'JE002' || entry.entryNo === 'JE003'
            )) ||
            (Array.isArray(parsed) && parsed.some((entry: any) => 
              entry.entryNo === 'JE001' || entry.entryNo === 'JE002' || entry.entryNo === 'JE003'
            ))
          );
          return !hasMockData; // Only return true if it's NOT mock data
        } catch (e) {
          return false;
        }
      }
      if (reqId === 'trial_balance' && docType === 'balance_sheet') return true;
      if (reqId === 'profit_loss_statement' && docType === 'profit_loss') return true;
      if (reqId === 'balance_sheet' && docType === 'balance_sheet') return true;
      if (reqId === 'cash_flow_statement' && docType === 'cash_transactions') return true;
      if (reqId === 'tds_certificates' && docType === 'debit_note') return true;
      if (reqId === 'fixed_asset_register' && docType === 'voucher') return true;
      
      // Fallback matching
      return docType === reqId || docType === reqId.replace('_', '') || 
             (docType === 'gst' && reqId.includes('gstr')) ||
             (docType === 'tds' && reqId.includes('tds')) ||
             (docType === 'journal' && reqId.includes('journal'));
    }) || [];

    return {
      ...req,
      isUploaded: matchingDocs.length > 0,
      uploadedFiles: matchingDocs.map(doc => doc.fileName || doc.originalName)
    };
  }), [documents, refreshTrigger]);

  // Calculate completion statistics (include derived documents like journal entries)
  const totalRequired = updatedRequirements.filter(req => 
    (req.documentType === 'primary' && req.isRequired) || 
    (req.documentType === 'derived' && req.id === 'journal_entries')
  ).length;
  const completedRequired = updatedRequirements.filter(req => 
    ((req.documentType === 'primary' && req.isRequired) || 
     (req.documentType === 'derived' && req.id === 'journal_entries')) && 
    req.isUploaded
  ).length;
  const completionPercentage = totalRequired > 0 ? (completedRequired / totalRequired) * 100 : 0;

  // Filter by category
  const categories = ['all', ...Array.from(new Set(updatedRequirements.map(req => req.category)))];
  const filteredRequirements = selectedCategory === 'all' 
    ? updatedRequirements 
    : updatedRequirements.filter(req => req.category === selectedCategory);

  // Get status icon
  const getStatusIcon = (requirement: DocumentRequirement) => {
    if (requirement.isUploaded) {
      return <CheckCircle className="h-5 w-5 text-green-600" />;
    } else if (requirement.isRequired) {
      return <XCircle className="h-5 w-5 text-red-600" />;
    } else {
      return <AlertCircle className="h-5 w-5 text-yellow-600" />;
    }
  };

  // Get priority badge
  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'high':
        return <Badge variant="destructive">High</Badge>;
      case 'medium':
        return <Badge variant="secondary">Medium</Badge>;
      case 'low':
        return <Badge variant="outline">Low</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  // Get document type badge
  const getDocumentTypeBadge = (documentType: string) => {
    switch (documentType) {
      case 'primary':
        return <Badge className="bg-blue-100 text-blue-800">Must Upload</Badge>;
      case 'derived':
        return <Badge className="bg-green-100 text-green-800">System Generated</Badge>;
      case 'calculated':
        return <Badge className="bg-purple-100 text-purple-800">Auto Calculated</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="badge-compliant">Completed</Badge>;
      case 'processing':
        return <Badge className="bg-accent/10 text-accent">Processing</Badge>;
      case 'failed':
        return <Badge className="badge-non-compliant">Failed</Badge>;
      default:
        return <Badge className="badge-pending">Uploaded</Badge>;
    }
  };

  const getDocumentTypeDisplay = (type: string) => {
    switch (type) {
      case 'journal': return 'Journal';
      case 'gst': return 'GST Returns';
      case 'tds': return 'TDS Certificate';
      case 'trial_balance': return 'Trial Balance';
      case 'fixed_asset_register': return 'Fixed Asset Register';
      case 'purchase_register': return 'Purchase Register';
      case 'sales_register': return 'Sales Register';
      case 'bank_statement': return 'Bank Statement';
      default: return 'Other';
    }
  };

  return (
    <PageLayout title="Document Upload">
      <div className="space-y-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Document Upload</h1>
          <p className="text-muted-foreground">
            Upload primary source documents - the system will automatically generate journal entries, reports, and compliance documents from your uploads
          </p>
        </div>

        {/* Completion Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Document Completion Status</span>
              <Badge variant="outline">
                {completedRequired}/{totalRequired} Complete
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Overall Progress</span>
                <span className="text-sm text-muted-foreground">
                  {completionPercentage.toFixed(1)}%
                </span>
              </div>
              <Progress value={completionPercentage} className="h-2" />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span>{completedRequired} Completed</span>
                </div>
                <div className="flex items-center space-x-2">
                  <XCircle className="h-4 w-4 text-red-600" />
                  <span>{totalRequired - completedRequired} Pending</span>
                </div>
                <div className="flex items-center space-x-2">
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                  <span>{updatedRequirements.filter(req => req.documentType === 'primary' && req.priority === 'high' && !req.isUploaded).length} High Priority</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Calendar className="h-4 w-4 text-blue-600" />
                  <span>{updatedRequirements.filter(req => req.documentType === 'primary' && req.dueDate && new Date(req.dueDate) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)).length} Due Soon</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="requirements">Document Requirements</TabsTrigger>
            <TabsTrigger value="upload">Upload Documents</TabsTrigger>
            <TabsTrigger value="uploaded">Uploaded Files</TabsTrigger>
          </TabsList>

          <TabsContent value="requirements" className="space-y-4">
            {/* Category Filter */}
            <Card>
              <CardHeader>
                <CardTitle>Filter by Category</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {categories.map(category => (
                    <Button
                      key={category}
                      variant={selectedCategory === category ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setSelectedCategory(category)}
                    >
                      {category === 'all' ? 'All Categories' : category}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Document Requirements Table */}
            <Card>
              <CardHeader>
                <CardTitle>
                  {selectedCategory === 'all' ? 'All Document Requirements' : `${selectedCategory} Requirements`}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[200px]">Document Name</TableHead>
                        <TableHead className="w-[120px]">Type</TableHead>
                        <TableHead className="w-[100px]">Priority</TableHead>
                        <TableHead className="w-[100px]">Status</TableHead>
                        <TableHead className="w-[120px]">Frequency</TableHead>
                        <TableHead className="w-[120px]">Due Date</TableHead>
                        <TableHead className="w-[150px]">File Types</TableHead>
                        <TableHead className="w-[200px]">Generated From</TableHead>
                        <TableHead className="w-[200px]">Compliance</TableHead>
                        <TableHead className="w-[120px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRequirements.map((requirement) => (
                        <TableRow key={requirement.id}>
                          <TableCell className="font-medium">
                            <div className="flex items-center space-x-2">
                              {getStatusIcon(requirement)}
                              <span>{requirement.name}</span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              {requirement.description}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getDocumentTypeBadge(requirement.documentType)}
                          </TableCell>
                          <TableCell>
                            {getPriorityBadge(requirement.priority)}
                          </TableCell>
                          <TableCell>
                            {requirement.isUploaded ? (
                              <Badge className="bg-green-100 text-green-800">
                                Complete
                              </Badge>
                            ) : requirement.documentType === 'primary' ? (
                              <Badge variant="destructive">
                                Must Upload
                              </Badge>
                            ) : (
                              <Badge variant="outline">
                                {requirement.canGenerate ? 'Can Generate' : 'Pending'}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-1">
                              <Calendar className="h-3 w-3" />
                              <span className="text-sm">{requirement.frequency}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {requirement.dueDate ? (
                              <span className="text-sm">
                                {new Date(requirement.dueDate).toLocaleDateString()}
                              </span>
                            ) : (
                              <span className="text-sm text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {requirement.fileTypes.map((type, index) => (
                                <Badge key={index} variant="secondary" className="text-xs">
                                  {type}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            {requirement.derivedFrom && requirement.derivedFrom.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {requirement.derivedFrom.map((source, index) => (
                                  <Badge key={index} variant="outline" className="text-xs">
                                    {documentRequirements.find(req => req.id === source)?.name || source}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-sm text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {requirement.compliance.map((comp, index) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  {comp}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col space-y-1">
                              {/* Primary Documents - Upload Actions */}
                              {requirement.documentType === 'primary' && !requirement.isUploaded && (
                                <div className="flex space-x-1">
                                  <Button 
                                    variant="default" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleUpload(requirement.id)}
                                  >
                                    <Upload className="h-3 w-3 mr-1" />
                                    Upload
                                  </Button>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleHelp(requirement.id, requirement.name)}
                                  >
                                    <HelpCircle className="h-3 w-3" />
                                  </Button>
                                </div>
                              )}
                              
                              {/* Primary Documents - View/Edit Actions */}
                              {requirement.documentType === 'primary' && requirement.isUploaded && (
                                <div className="flex space-x-1">
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleView(requirement.id, requirement.name)}
                                  >
                                    <Eye className="h-3 w-3 mr-1" />
                                    View
                                  </Button>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleEdit(requirement.id, requirement.name)}
                                  >
                                    <Edit className="h-3 w-3 mr-1" />
                                    Edit
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="text-xs text-destructive"
                                    onClick={() => handleDelete(requirement.id, requirement.name)}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              )}
                              
                              {/* Derived Documents - Generate Actions */}
                              {requirement.documentType === 'derived' && requirement.canGenerate && (
                                <div className="flex space-x-1">
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="text-xs"
                                    disabled={false}
                                    onClick={() => handleGenerate(requirement.id, requirement.name)}
                                  >
                                    <Cog className="h-3 w-3 mr-1" />
                                    Generate
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleDownload(requirement.id, requirement.name)}
                                  >
                                    <Download className="h-3 w-3" />
                                  </Button>
                                </div>
                              )}
                              
                              {/* Calculated Documents - Auto-Calculate Actions */}
                              {requirement.documentType === 'calculated' && (
                                <div className="flex space-x-1">
                                  <Button 
                                    variant="secondary" 
                                    size="sm" 
                                    className="text-xs"
                                    disabled={!documentRequirements.filter(req => req.documentType === 'derived').every(req => req.isUploaded)}
                                    onClick={() => handleCalculate(requirement.id, requirement.name)}
                                  >
                                    <Calculator className="h-3 w-3 mr-1" />
                                    Calculate
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleView(requirement.id, requirement.name)}
                                  >
                                    <FileText className="h-3 w-3" />
                                  </Button>
                                </div>
                              )}
                              
                              {/* View Generated/Calculated Documents */}
                              {(requirement.documentType === 'derived' || requirement.documentType === 'calculated') && requirement.isUploaded && (
                                <div className="flex space-x-1">
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleView(requirement.id, requirement.name)}
                                  >
                                    <Eye className="h-3 w-3 mr-1" />
                                    View
                                  </Button>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleDownload(requirement.id, requirement.name)}
                                  >
                                    <Download className="h-3 w-3 mr-1" />
                                    Export
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="text-xs"
                                    onClick={() => handleRefresh(requirement.id, requirement.name)}
                                  >
                                    <RefreshCw className="h-3 w-3" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="upload" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Upload Documents</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Upload your financial documents. The system will automatically classify and process them.
                </p>
              </CardHeader>
              <CardContent>
                <FileDropzone />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="uploaded" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Uploaded Documents</CardTitle>
              </CardHeader>
              <CardContent>
                {documentsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="loading-spinner h-8 w-8" />
                  </div>
                ) : !documents || documents.length === 0 ? (
                  <div className="empty-state">
                    <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No documents uploaded yet</p>
                    <p className="text-sm text-gray-400">Upload your first document to get started</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="table-header">Document</TableHead>
                          <TableHead className="table-header">Type</TableHead>
                          <TableHead className="table-header">Status</TableHead>
                          <TableHead className="table-header">Size</TableHead>
                          <TableHead className="table-header">Uploaded</TableHead>
                          <TableHead className="table-header">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {documents.map((doc) => (
                          <TableRow key={doc.id}>
                            <TableCell className="table-cell">
                              <div className="flex items-center space-x-2">
                                <FileText className="h-4 w-4 text-muted-foreground" />
                                <span className="font-medium">{doc.originalName}</span>
                              </div>
                            </TableCell>
                            <TableCell className="table-cell">
                              {doc.documentType ? getDocumentTypeDisplay(doc.documentType) : 'Unknown'}
                            </TableCell>
                            <TableCell className="table-cell">
                              {getStatusBadge(doc.status)}
                            </TableCell>
                            <TableCell className="table-cell">
                              {(doc.fileSize / 1024 / 1024).toFixed(2)} MB
                            </TableCell>
                            <TableCell className="table-cell">
                              {doc.createdAt ? formatDistanceToNow(new Date(doc.createdAt), { addSuffix: true }) : 'Unknown'}
                            </TableCell>
                            <TableCell className="table-cell">
                              <div className="flex items-center space-x-2">
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => setViewingDocument(doc)}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => handleDownloadDocument(doc.id, doc.originalName)}
                                >
                                  <Download className="h-4 w-4" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  className="text-destructive"
                                  onClick={() => handleDeleteDocument(doc.id, doc.originalName)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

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
                          Status
                        </label>
                        <Badge className="ml-2">{viewingDocument.status || 'Unknown'}</Badge>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                          File Size
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {viewingDocument.fileSize ? (viewingDocument.fileSize / 1024 / 1024).toFixed(2) + ' MB' : 'N/A'}
                        </p>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                          Uploaded
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {viewingDocument.createdAt ? formatDistanceToNow(new Date(viewingDocument.createdAt), { addSuffix: true }) : 'N/A'}
                        </p>
                      </div>
                      {extractedData && (
                        <div>
                          <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
                            Extraction Confidence
                          </label>
                          <p className="text-gray-900 dark:text-white">{extractedData.confidence || 'N/A'}%</p>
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

      {/* Edit Documents Dialog */}
      {editingDocuments && (
        <Dialog open={!!editingDocuments} onOpenChange={() => setEditingDocuments(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Documents - {editingDocuments.requirementName}</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-6">
              <div className="text-sm text-gray-600">
                Found {editingDocuments.documents.length} document(s) for this requirement.
              </div>
              
              {editingDocuments.documents.map((doc, index) => (
                <Card key={doc.id} className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <FileText className="h-8 w-8 text-blue-500" />
                      <div>
                        <h3 className="font-semibold">{doc.originalName}</h3>
                        <p className="text-sm text-gray-500">
                          {doc.documentType} • {doc.fileSize ? (doc.fileSize / 1024 / 1024).toFixed(2) + ' MB' : 'Unknown size'}
                        </p>
                      </div>
                    </div>
                    <Badge>{doc.status || 'Processed'}</Badge>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        setViewingDocument(doc);
                        setEditingDocuments(null);
                      }}
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      View Data
                    </Button>
                    
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={async () => {
                        try {
                          const token = localStorage.getItem('token') || localStorage.getItem('access_token');
                          const response = await fetch(`/api/documents/${doc.id}/download`, {
                            headers: { 'Authorization': `Bearer ${token}` },
                          });
                          
                          if (response.ok) {
                            const blob = await response.blob();
                            const url = window.URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = doc.originalName || 'download';
                            document.body.appendChild(a);
                            a.click();
                            window.URL.revokeObjectURL(url);
                            document.body.removeChild(a);
                            
                            toast({
                              title: "Download Started",
                              description: `Downloading ${doc.originalName}`,
                            });
                          } else {
                            throw new Error('Download failed');
                          }
                        } catch (error) {
                          toast({
                            title: "Download Failed",
                            description: `Could not download ${doc.originalName}`,
                            variant: "destructive",
                          });
                        }
                      }}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                    
                    <Button 
                      variant="destructive" 
                      size="sm"
                      onClick={async () => {
                        if (!confirm(`Are you sure you want to delete ${doc.originalName}? This action cannot be undone.`)) {
                          return;
                        }
                        
                        try {
                          const token = localStorage.getItem('token') || localStorage.getItem('access_token');
                          const response = await fetch(`/api/documents/${doc.id}`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${token}` },
                          });
                          
                          if (response.ok) {
                            toast({
                              title: "Document Deleted",
                              description: `Successfully deleted ${doc.originalName}`,
                            });
                            
                            setEditingDocuments(null);
                            setTimeout(() => window.location.reload(), 1000);
                          } else {
                            throw new Error('Delete failed');
                          }
                        } catch (error) {
                          toast({
                            title: "Delete Failed",
                            description: `Could not delete ${doc.originalName}`,
                            variant: "destructive",
                          });
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </Button>
                  </div>
                  
                  {index < editingDocuments.documents.length - 1 && (
                    <Separator className="mt-4" />
                  )}
                </Card>
              ))}
              
              <Card className="p-4 border-dashed border-2">
                <div className="text-center space-y-2">
                  <Upload className="h-8 w-8 mx-auto text-gray-400" />
                  <h3 className="font-medium">Replace Document</h3>
                  <p className="text-sm text-gray-500">
                    Upload a new file to replace existing documents for {editingDocuments.requirementName}
                  </p>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setEditingDocuments(null);
                      setActiveTab('upload');
                      toast({
                        title: "Upload Mode",
                        description: `Switched to upload tab for ${editingDocuments?.requirementName}`,
                      });
                    }}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Upload New Document
                  </Button>
                </div>
              </Card>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Journal Entries Viewing Dialog */}
      {viewingJournalEntries && (
        <Dialog open={!!viewingJournalEntries} onOpenChange={() => setViewingJournalEntries(null)}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Generated Journal Entries</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4">
                  <div className="text-sm text-gray-600">Total Entries</div>
                  <div className="text-2xl font-bold">{viewingJournalEntries.summary?.totalEntries || 0}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-sm text-gray-600">Total Debits</div>
                  <div className="text-2xl font-bold text-green-600">
                    ₹ {viewingJournalEntries.summary?.totalDebits?.toLocaleString('en-IN') || '0'}
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="text-sm text-gray-600">Total Credits</div>
                  <div className="text-2xl font-bold text-blue-600">
                    ₹ {viewingJournalEntries.summary?.totalCredits?.toLocaleString('en-IN') || '0'}
                  </div>
                </Card>
              </div>

              {/* Journal Entries Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Journal Entries ({viewingJournalEntries.summary?.period || 'Current Period'})</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Entry</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Reference</TableHead>
                          <TableHead>Account</TableHead>
                          <TableHead className="text-right">Debit Amount</TableHead>
                          <TableHead className="text-right">Credit Amount</TableHead>
                          <TableHead>Narration</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {viewingJournalEntries.journalEntries?.map((entry: any, index: number) => (
                          <TableRow key={index}>
                            <TableCell className="font-medium">{entry.journalId || entry.journal_id}</TableCell>
                            <TableCell>{entry.date || '2025-08-11'}</TableCell>
                            <TableCell>{entry.reference || entry.journalId || entry.journal_id}</TableCell>
                            <TableCell className="font-medium">{entry.accountName || entry.account_name}</TableCell>
                            <TableCell className="text-right font-medium text-green-600">
                              {(entry.debitAmount || entry.debit_amount) > 0 ? 
                                `₹ ${(entry.debitAmount || entry.debit_amount).toLocaleString('en-IN')}` : 
                                '0'}
                            </TableCell>
                            <TableCell className="text-right font-medium text-blue-600">
                              {(entry.creditAmount || entry.credit_amount) > 0 ? 
                                `₹ ${(entry.creditAmount || entry.credit_amount).toLocaleString('en-IN')}` : 
                                '0'}
                            </TableCell>
                            <TableCell className="text-sm text-gray-600 max-w-xs">
                              {entry.narration}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-3">
                <Button 
                  variant="outline"
                  onClick={() => {
                    // Download as JSON
                    const dataStr = JSON.stringify(viewingJournalEntries, null, 2);
                    const blob = new Blob([dataStr], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `journal_entries_${new Date().toISOString().split('T')[0]}.json`;
                    link.click();
                    URL.revokeObjectURL(url);
                    
                    toast({
                      title: "Export Complete",
                      description: "Journal entries exported to JSON file.",
                    });
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export JSON
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => {
                    // Download as CSV
                    const entries = viewingJournalEntries.journalEntries || [];
                    const headers = ['Entry No.', 'Date', 'Reference', 'Debit Account', 'Credit Account', 'Amount', 'Narration'];
                    const csvContent = [
                      headers.join(','),
                      ...entries.map((entry: any) => [
                        entry.entryNo,
                        entry.date,
                        `"${entry.reference}"`,
                        `"${entry.debitAccount}"`,
                        `"${entry.creditAccount}"`,
                        entry.amount,
                        `"${entry.narration}"`
                      ].join(','))
                    ].join('\n');
                    
                    const blob = new Blob([csvContent], { type: 'text/csv' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `journal_entries_${new Date().toISOString().split('T')[0]}.csv`;
                    link.click();
                    URL.revokeObjectURL(url);
                    
                    toast({
                      title: "Export Complete",
                      description: "Journal entries exported to CSV file.",
                    });
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
                <Button onClick={() => setViewingJournalEntries(null)}>
                  Close
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </PageLayout>
  );
}
