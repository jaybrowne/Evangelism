import { localDataSchema, type LocalData, type LocalDataStore } from './localData';

export class HttpLocalDataStore implements LocalDataStore {
  private readonly url = `${import.meta.env.BASE_URL}api/data`;

  async read(): Promise<LocalData> {
    const response = await fetch(this.url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not read local data: ${await response.text()}`);
    return localDataSchema.parse(await response.json());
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
