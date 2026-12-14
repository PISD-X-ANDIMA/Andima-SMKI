import { IT_DEPARTMENT_ID } from '@/lib/activity';

const MID_POSITION_IDS = new Set([
  '0ec333af-8737-413f-adab-841a3067e485', // Director
  '4acac2d4-8441-4cd8-bcd3-cf3ce4ca0ee0', // General Director
]);
const IT_POSITION_ID = '265c9357-105c-437c-a244-6897122f17c1'; // Information Technology

// Position IDs saved by registration; department does not determine the dashboard.
export function getLoginDestination(positionId: string | null | undefined): string | null {
  if (positionId && MID_POSITION_IDS.has(positionId)) return '/dashboard';
  if (positionId === IT_POSITION_ID) return '/smki/dashboard';
  return null;
}

// SMKI khusus tim IT. Akun jabatan MID (Director / General Director) selalu ditolak,
// walaupun departemennya IT.
export function canAccessSmki(positionId: string | null | undefined, departmentId: string | null | undefined): boolean {
  if (positionId && MID_POSITION_IDS.has(positionId)) return false;
  return positionId === IT_POSITION_ID || departmentId === IT_DEPARTMENT_ID;
}
