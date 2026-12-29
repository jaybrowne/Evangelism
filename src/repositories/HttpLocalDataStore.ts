import { localDataSchema, type LocalData, type LocalDataStore } from './localData';

function migrateContactAddresses(data: any): any {
  if (!data.contacts) return data;
  
  for (const contact of data.contacts) {
    // Migration: If addressLine1 is missing/undefined but address exists, split it
    if ((typeof contact.addressLine1 !== 'string' || contact.addressLine1.trim() === '') && contact.address) {
      // Simple migration: use full address as addressLine1
      contact.addressLine1 = contact.address;
      contact.addressLine2 = '';
    }
    
    // Ensure all address fields exist as strings (even if empty)
    if (typeof contact.addressLine1 !== 'string') contact.addressLine1 = '';
    if (typeof contact.addressLine2 !== 'string') contact.addressLine2 = '';
    if (typeof contact.city !== 'string') contact.city = '';
    if (typeof contact.state !== 'string') contact.state = '';
    if (typeof contact.zip !== 'string') contact.zip = '';
  }
  
  return data;
}

export class HttpLocalDataStore implements LocalDataStore {
  private readonly url = `${import.meta.env.BASE_URL}api/data`;

  async read(): Promise<LocalData> {
    const response = await fetch(this.url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not read local data: ${await response.text()}`);
    
    const rawData = await response.json();
    const migratedData = migrateContactAddresses(rawData);
    return localDataSchema.parse(migratedData);
  }

  async write(data: LocalData): Promise<void> {
    const response = await fetch(this.url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error(`Could not save local data: ${await response.text()}`);
  }
}
