/**
 * Workflow Documentation Editor Component
 * Story 3.5: Workflow Library Management
 * Provides markdown editor with preview for workflow documentation
 */

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Typography,
  ToggleButtonGroup,
  ToggleButton,
  Paper,
} from '@mui/material';
import {
  Edit as EditIcon,
  Visibility as VisibilityIcon,
  ViewColumn as ViewColumnIcon,
} from '@mui/icons-material';

interface WorkflowDocumentationEditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
}

type ViewMode = 'edit' | 'preview' | 'split';

/**
 * Simple markdown renderer
 * Handles basic markdown syntax: headers, bold, italic, lists, code blocks
 */
const renderMarkdown = (markdown: string): string => {
  if (!markdown) return '<p style="color: #999;">No documentation provided.</p>';

  let html = markdown;

  // Headers (h1-h6)
  html = html.replace(/^######\s+(.*)$/gm, '<h6>$1</h6>');
  html = html.replace(/^#####\s+(.*)$/gm, '<h5>$1</h5>');
  html = html.replace(/^####\s+(.*)$/gm, '<h4>$1</h4>');
  html = html.replace(/^###\s+(.*)$/gm, '<h3>$1</h3>');
  html = html.replace(/^##\s+(.*)$/gm, '<h2>$1</h2>');
  html = html.replace(/^#\s+(.*)$/gm, '<h1>$1</h1>');

  // Code blocks
  html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');

  // Italic
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/_(.+?)_/g, '<em>$1</em>');

  // Unordered lists
  html = html.replace(/^\*\s+(.*)$/gm, '<li>$1</li>');
  html = html.replace(/^-\s+(.*)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');

  // Ordered lists
  html = html.replace(/^\d+\.\s+(.*)$/gm, '<li>$1</li>');

  // Line breaks
  html = html.replace(/\n\n/g, '</p><p>');
  html = html.replace(/\n/g, '<br/>');

  // Wrap in paragraphs if not already wrapped
  if (!html.startsWith('<h') && !html.startsWith('<ul') && !html.startsWith('<ol') && !html.startsWith('<pre')) {
    html = `<p>${html}</p>`;
  }

  return html;
};

export const WorkflowDocumentationEditor: React.FC<WorkflowDocumentationEditorProps> = ({
  value,
  onChange,
  readOnly = false,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>(readOnly ? 'preview' : 'edit');

  const handleViewModeChange = (_event: React.MouseEvent<HTMLElement>, newMode: ViewMode | null) => {
    if (newMode !== null) {
      setViewMode(newMode);
    }
  };

  const renderedMarkdown = renderMarkdown(value);

  if (readOnly) {
    return (
      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight="bold" gutterBottom>
            Documentation
          </Typography>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              bgcolor: 'grey.50',
              '& h1': { fontSize: '2em', fontWeight: 'bold', mt: 2, mb: 1 },
              '& h2': { fontSize: '1.5em', fontWeight: 'bold', mt: 2, mb: 1 },
              '& h3': { fontSize: '1.25em', fontWeight: 'bold', mt: 1.5, mb: 0.75 },
              '& h4': { fontSize: '1.1em', fontWeight: 'bold', mt: 1.5, mb: 0.75 },
              '& h5': { fontSize: '1em', fontWeight: 'bold', mt: 1, mb: 0.5 },
              '& h6': { fontSize: '0.9em', fontWeight: 'bold', mt: 1, mb: 0.5 },
              '& code': {
                bgcolor: 'grey.200',
                px: 0.5,
                py: 0.25,
                borderRadius: 1,
                fontFamily: 'monospace',
                fontSize: '0.9em',
              },
              '& pre': {
                bgcolor: 'grey.900',
                color: 'white',
                p: 2,
                borderRadius: 1,
                overflow: 'auto',
                '& code': { bgcolor: 'transparent', color: 'white' },
              },
              '& ul, & ol': { pl: 3, my: 1 },
              '& li': { my: 0.5 },
              '& p': { my: 1 },
            }}
            dangerouslySetInnerHTML={{ __html: renderedMarkdown }}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" fontWeight="bold">
            Workflow Documentation
          </Typography>
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            onChange={handleViewModeChange}
            size="small"
          >
            <ToggleButton value="edit">
              <EditIcon fontSize="small" sx={{ mr: 0.5 }} />
              Edit
            </ToggleButton>
            <ToggleButton value="preview">
              <VisibilityIcon fontSize="small" sx={{ mr: 0.5 }} />
              Preview
            </ToggleButton>
            <ToggleButton value="split">
              <ViewColumnIcon fontSize="small" sx={{ mr: 0.5 }} />
              Split
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
          Supports markdown: # Headers, **bold**, *italic*, `code`, - lists
        </Typography>

        {/* Edit View */}
        {viewMode === 'edit' && (
          <TextField
            multiline
            fullWidth
            rows={12}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Enter workflow documentation using markdown...&#10;&#10;Example:&#10;## Overview&#10;This workflow handles...&#10;&#10;## Steps&#10;1. First step&#10;2. Second step&#10;&#10;**Important**: Always check..."
            sx={{
              '& .MuiInputBase-input': {
                fontFamily: 'monospace',
                fontSize: '0.9em',
              },
            }}
          />
        )}

        {/* Preview View */}
        {viewMode === 'preview' && (
          <Paper
            elevation={0}
            sx={{
              p: 2,
              minHeight: 300,
              bgcolor: 'grey.50',
              border: 1,
              borderColor: 'divider',
              '& h1': { fontSize: '2em', fontWeight: 'bold', mt: 2, mb: 1 },
              '& h2': { fontSize: '1.5em', fontWeight: 'bold', mt: 2, mb: 1 },
              '& h3': { fontSize: '1.25em', fontWeight: 'bold', mt: 1.5, mb: 0.75 },
              '& h4': { fontSize: '1.1em', fontWeight: 'bold', mt: 1.5, mb: 0.75 },
              '& h5': { fontSize: '1em', fontWeight: 'bold', mt: 1, mb: 0.5 },
              '& h6': { fontSize: '0.9em', fontWeight: 'bold', mt: 1, mb: 0.5 },
              '& code': {
                bgcolor: 'grey.200',
                px: 0.5,
                py: 0.25,
                borderRadius: 1,
                fontFamily: 'monospace',
                fontSize: '0.9em',
              },
              '& pre': {
                bgcolor: 'grey.900',
                color: 'white',
                p: 2,
                borderRadius: 1,
                overflow: 'auto',
                '& code': { bgcolor: 'transparent', color: 'white' },
              },
              '& ul, & ol': { pl: 3, my: 1 },
              '& li': { my: 0.5 },
              '& p': { my: 1 },
            }}
            dangerouslySetInnerHTML={{ __html: renderedMarkdown }}
          />
        )}

        {/* Split View */}
        {viewMode === 'split' && (
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Typography variant="caption" color="text.secondary" gutterBottom>
                Editor
              </Typography>
              <TextField
                multiline
                fullWidth
                rows={12}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Enter documentation..."
                sx={{
                  '& .MuiInputBase-input': {
                    fontFamily: 'monospace',
                    fontSize: '0.9em',
                  },
                }}
              />
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography variant="caption" color="text.secondary" gutterBottom>
                Preview
              </Typography>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  height: 300,
                  overflow: 'auto',
                  bgcolor: 'grey.50',
                  border: 1,
                  borderColor: 'divider',
                  '& h1': { fontSize: '2em', fontWeight: 'bold', mt: 2, mb: 1 },
                  '& h2': { fontSize: '1.5em', fontWeight: 'bold', mt: 2, mb: 1 },
                  '& h3': { fontSize: '1.25em', fontWeight: 'bold', mt: 1.5, mb: 0.75 },
                  '& h4': { fontSize: '1.1em', fontWeight: 'bold', mt: 1.5, mb: 0.75 },
                  '& h5': { fontSize: '1em', fontWeight: 'bold', mt: 1, mb: 0.5 },
                  '& h6': { fontSize: '0.9em', fontWeight: 'bold', mt: 1, mb: 0.5 },
                  '& code': {
                    bgcolor: 'grey.200',
                    px: 0.5,
                    py: 0.25,
                    borderRadius: 1,
                    fontFamily: 'monospace',
                    fontSize: '0.9em',
                  },
                  '& pre': {
                    bgcolor: 'grey.900',
                    color: 'white',
                    p: 2,
                    borderRadius: 1,
                    overflow: 'auto',
                    '& code': { bgcolor: 'transparent', color: 'white' },
                  },
                  '& ul, & ol': { pl: 3, my: 1 },
                  '& li': { my: 0.5 },
                  '& p': { my: 1 },
                }}
                dangerouslySetInnerHTML={{ __html: renderedMarkdown }}
              />
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default WorkflowDocumentationEditor;
