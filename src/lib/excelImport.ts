/**
 * Excel import utilities for processing new movers lists
 */

export interface ExcelNewMover {
  'Church ID': string;
  'First Name': string;
  'Middle Initial': string;
  'Last Name': string;
  'Address': string;
  'Second Address Line': string;
  'CITY': string;
  'STATE': string;
  'ZIP5': string;
  'Date': string;
}

export interface ParsedNewMover {
  firstName: string;
  middleInitial: string;
  lastName: string;
  fullName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
  date: string;
  churchId: string;
}

/**
 * Parse Excel file and extract new mover records
 */
export async function parseExcelFile(file: File): Promise<ParsedNewMover[]> {
  // Check file type
  if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
    throw new Error('Please upload an Excel file (.xlsx or .xls)');
  }

  // Load XLSX library dynamically
  const { read, utils } = await import('xlsx');
  
  const arrayBuffer = await file.arrayBuffer();
  const workbook = read(arrayBuffer, { type: 'array' });
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  
  if (!worksheet) {
    throw new Error('No worksheets found in Excel file');
  }

  // Convert to JSON
  const rows = utils.sheet_to_json<ExcelNewMover>(worksheet);

  if (rows.length === 0) {
    throw new Error('Excel file contains no data');
  }

  // Parse and validate rows
  const parsed: ParsedNewMover[] = [];
  
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    
    // Skip if no first name
    if (!row['First Name'] || !row['First Name'].toString().trim()) {
      continue;
    }

    const firstName = row['First Name'].toString().trim();
    const lastName = row['Last Name']?.toString().trim() || '';
    const middleInitial = row['Middle Initial']?.toString().trim() || '';
    
    parsed.push({
      firstName,
      middleInitial,
      lastName,
      fullName: [firstName, middleInitial, lastName].filter(Boolean).join(' '),
      addressLine1: row['Address']?.toString().trim() || '',
      addressLine2: row['Second Address Line']?.toString().trim() || '',
      city: row['CITY']?.toString().trim() || '',
      state: row['STATE']?.toString().trim() || '',
      zip: row['ZIP5']?.toString().trim() || '',
      date: row['Date']?.toString().trim() || new Date().toISOString().split('T')[0],
      churchId: row['Church ID']?.toString().trim() || '',
    });
  }

  if (parsed.length === 0) {
    throw new Error('No valid rows found in Excel file');
  }

  return parsed;
}

/**
 * Validate parsed new mover data
 */
export function validateNewMover(mover: ParsedNewMover): string[] {
  const errors: string[] = [];

  if (!mover.fullName.trim()) {
    errors.push('Name is required');
  }

  if (!mover.addressLine1.trim()) {
    errors.push('Address is required');
  }

  if (!mover.city.trim()) {
    errors.push('City is required');
  }

  if (!mover.state.trim() || mover.state.length !== 2) {
    errors.push('State must be a 2-letter abbreviation');
  }

  if (!mover.zip.trim() || !/^\d{5}/.test(mover.zip)) {
    errors.push('ZIP code must be 5 digits');
  }

  return errors;
}

/**
 * Check if a new mover already exists (by name + address)
 */
export function checkDuplicateKey(mover: ParsedNewMover): string {
  return `${mover.fullName.toLowerCase()}|${mover.addressLine1.toLowerCase()}`;
}
