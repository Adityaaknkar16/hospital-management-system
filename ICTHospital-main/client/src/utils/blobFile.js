import api from '../api/axios';

/**
 * Fetches an authenticated binary file (PDF or image) with bearer auth
 * and opens it safely in a new browser tab via an object URL.
 */
export const openAuthenticatedReportFile = async (apiRelativePath, fallbackFilename = 'report') => {
  const cleanPath = apiRelativePath.startsWith('/api/') ? apiRelativePath.slice(4) : apiRelativePath;
  const res = await api.get(cleanPath, { responseType: 'blob' });
  const contentType = res.headers?.['content-type'] || res.data?.type || 'application/octet-stream';
  const blob = new Blob([res.data], { type: contentType });
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
  if (!win) {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fallbackFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
};
