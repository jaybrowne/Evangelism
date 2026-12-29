import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { parseExcelFile, validateNewMover, checkDuplicateKey, type ParsedNewMover } from '@/lib/excelImport';
import { useSheetSession } from '@/hooks/sheetSession';
import { emptyContact } from '@/domain/contact';
import styles from './ImportContactsPage.module.css';

interface ImportPreview {
  mover: ParsedNewMover;
  errors: string[];
  isDuplicate: boolean;
}

export default function ImportContactsPage() {
  const navigate = useNavigate();
  const { repository } = useSheetSession();
  
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [imported, setImported] = useState(0);
  const [duplicatesBehavior, setDuplicatesBehavior] = useState<'skip' | 'update'>('skip');

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setError('');
    setFile(selectedFile);
    setPreview([]);
    setImported(0);

    try {
      setLoading(true);

      // Load existing contacts to check for duplicates
      const allContacts = await repository.listContacts();
      const duplicateKeys = new Set(
        allContacts.map((c: any) => checkDuplicateKey({
          fullName: c.name,
          addressLine1: c.addressLine1,
        } as ParsedNewMover))
      );

      // Parse file
      const movers = await parseExcelFile(selectedFile);

      // Create preview
      const previewData: ImportPreview[] = movers.map((mover: ParsedNewMover) => ({
        mover,
        errors: validateNewMover(mover),
        isDuplicate: duplicateKeys.has(checkDuplicateKey(mover)),
      }));

      setPreview(previewData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read file');
      setFile(null);
      setPreview([]);
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!file || preview.length === 0) return;

    try {
      setLoading(true);
      setError('');
      let importCount = 0;

      for (const item of preview) {
        // Skip if has validation errors
        if (item.errors.length > 0) continue;

        // Skip duplicates if configured
        if (item.isDuplicate && duplicatesBehavior === 'skip') continue;

        // Create contact from mover data
        const contact = emptyContact();
        contact.name = item.mover.fullName;
        contact.addressLine1 = item.mover.addressLine1;
        contact.addressLine2 = item.mover.addressLine2;
        contact.city = item.mover.city;
        contact.state = item.mover.state;
        contact.zip = item.mover.zip;
        contact.type = 'new mover';
        contact.dateAdded = item.mover.date;
        contact.cardNumber = item.mover.churchId;

        // Create or update
        if (item.isDuplicate && duplicatesBehavior === 'update') {
          // Find existing contact and update
          const existing = await repository.listContacts();
          const dup = existing.find((c: any) =>
            checkDuplicateKey({
              fullName: c.name,
              addressLine1: c.addressLine1,
            } as ParsedNewMover) === checkDuplicateKey(item.mover)
          );
          if (dup) {
            await repository.updateContact(dup.id, contact);
          } else {
            await repository.createContact(contact);
          }
        } else {
          await repository.createContact(contact);
        }

        importCount++;
      }

      setImported(importCount);
      
      // Show success message and navigate
      setTimeout(() => {
        navigate('/contacts');
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import contacts');
    } finally {
      setLoading(false);
    }
  };

  const validRecords = preview.filter(p => p.errors.length === 0);
  const errorRecords = preview.filter(p => p.errors.length > 0);
  const duplicateRecords = preview.filter(p => p.isDuplicate && p.errors.length === 0);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Import New Movers</h1>
        <p>Upload a new movers Excel file to import contacts</p>
      </div>

      {!preview.length && (
        <div className={styles.uploadSection}>
          <div className={styles.uploadBox}>
            <label htmlFor="file-input" className={styles.uploadLabel}>
              <input
                id="file-input"
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                disabled={loading}
                className={styles.fileInput}
              />
              <div className={styles.uploadContent}>
                <div className={styles.uploadIcon}>📁</div>
                <div className={styles.uploadText}>
                  {loading ? 'Reading file...' : 'Click to upload or drag and drop'}
                </div>
                <div className={styles.uploadHint}>Excel files (.xlsx, .xls)</div>
              </div>
            </label>
          </div>
        </div>
      )}

      {error && (
        <div className={styles.error}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {preview.length > 0 && imported === 0 && (
        <>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <div className={styles.statNumber}>{preview.length}</div>
              <div className={styles.statLabel}>Total records</div>
            </div>
            <div className={styles.stat}>
              <div className={styles.statNumber}>{validRecords.length}</div>
              <div className={styles.statLabel}>Valid</div>
            </div>
            {errorRecords.length > 0 && (
              <div className={styles.stat}>
                <div className={styles.statNumber}>{errorRecords.length}</div>
                <div className={styles.statLabel}>Errors</div>
              </div>
            )}
            {duplicateRecords.length > 0 && (
              <div className={styles.stat}>
                <div className={styles.statNumber}>{duplicateRecords.length}</div>
                <div className={styles.statLabel}>Duplicates</div>
              </div>
            )}
          </div>

          {duplicateRecords.length > 0 && (
            <div className={styles.optionSection}>
              <label className={styles.optionLabel}>
                <input
                  type="radio"
                  value="skip"
                  checked={duplicatesBehavior === 'skip'}
                  onChange={e => setDuplicatesBehavior(e.target.value as 'skip' | 'update')}
                />
                Skip duplicates ({duplicateRecords.length} records)
              </label>
              <label className={styles.optionLabel}>
                <input
                  type="radio"
                  value="update"
                  checked={duplicatesBehavior === 'update'}
                  onChange={e => setDuplicatesBehavior(e.target.value as 'skip' | 'update')}
                />
                Update existing contacts
              </label>
            </div>
          )}

          {errorRecords.length > 0 && (
            <div className={styles.errorsSection}>
              <h3>Records with errors ({errorRecords.length}):</h3>
              <div className={styles.errorsList}>
                {errorRecords.map((item, idx) => (
                  <div key={idx} className={styles.errorItem}>
                    <div className={styles.errorName}>{item.mover.fullName}</div>
                    <ul className={styles.errorDetails}>
                      {item.errors.map((err, errIdx) => (
                        <li key={errIdx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {validRecords.length > 0 && (
            <div className={styles.previewSection}>
              <h3>Preview ({validRecords.length} records to import):</h3>
              <div className={styles.previewList}>
                {validRecords.slice(0, 10).map((item, idx) => (
                  <div key={idx} className={`${styles.previewItem} ${item.isDuplicate ? styles.duplicate : ''}`}>
                    <div className={styles.previewName}>{item.mover.fullName}</div>
                    <div className={styles.previewAddress}>
                      {item.mover.addressLine1}
                      {item.mover.addressLine2 && ` / ${item.mover.addressLine2}`}
                    </div>
                    <div className={styles.previewCity}>
                      {item.mover.city}, {item.mover.state} {item.mover.zip}
                    </div>
                    {item.isDuplicate && (
                      <div className={styles.duplicateTag}>Duplicate</div>
                    )}
                  </div>
                ))}
                {validRecords.length > 10 && (
                  <div className={styles.previewMore}>
                    ... and {validRecords.length - 10} more
                  </div>
                )}
              </div>
            </div>
          )}

          <div className={styles.actions}>
            <button
              onClick={() => {
                setFile(null);
                setPreview([]);
                setError('');
              }}
              className={styles.buttonSecondary}
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={validRecords.length === 0 || loading}
              className={styles.buttonPrimary}
            >
              {loading ? 'Importing...' : `Import ${validRecords.length} Contacts`}
            </button>
          </div>
        </>
      )}

      {imported > 0 && (
        <div className={styles.success}>
          <div className={styles.successIcon}>✅</div>
          <div className={styles.successTitle}>Import successful!</div>
          <div className={styles.successMessage}>
            {imported} new mover{imported !== 1 ? 's' : ''} imported
          </div>
          <div className={styles.successSubtext}>Redirecting to contacts...</div>
        </div>
      )}
    </div>
  );
}
