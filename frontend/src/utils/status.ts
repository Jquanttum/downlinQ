import type { VerifyResult } from '../services/api';
export type UiState = 'queued' | 'processing' | 'extracted' | 'download_available' | 'auth_required' | 'restricted' | 'unsupported' | 'failed';
export const LABEL: Record<UiState, string> = {
  queued: 'Queued', processing: 'Processing', extracted: 'Extracted (not verified)', download_available: 'Download available',
  auth_required: 'Authentication required', restricted: 'Restricted', unsupported: 'Unsupported', failed: 'Failed',
};
export function fromVerify(v: VerifyResult): UiState {
  if (v.verified) return 'download_available';
  if (v.status === 'auth_required' || v.status === 'restricted' || v.status === 'unsupported') return v.status;
  return 'failed';
}
export const formatSize = (n: number | null) => n == null ? null : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
