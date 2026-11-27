import { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import { Upload, AlertCircle, FileSpreadsheet, CheckCircle2, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useBulkImportPatients } from '../hooks/usePatients';
import toast from 'react-hot-toast';

export default function BulkImportModal({ open, onClose }) {
  const { t } = useTranslation(['patients', 'common']);
  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState([]);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef(null);

  const { mutateAsync: importPatients, isPending } = useBulkImportPatients();

  const translateStatus = (status) => {
    switch (status) {
      case 'Completed': return t('status.completed');
      case 'On-Hold': return t('status.onHold');
      case 'Dropped': return t('status.dropped');
      case 'Active':
      default: return t('status.active');
    }
  };

  // Smart Column Mapping Logic
  const mapRowToPatient = (row) => {
    const findValue = (possibleKeys) => {
      const foundKey = Object.keys(row).find(key =>
        possibleKeys.some(pk => key.toLowerCase().includes(pk.toLowerCase()))
      );
      return foundKey ? row[foundKey] : undefined;
    };

    const name = findValue(['name', 'full name', 'patient name']);
    const dateOfBirth = findValue(['date of birth', 'dob', 'birth date', 'age']);
    const phone = findValue(['phone', 'mobile', 'contact', 'number']);
    const insuranceCompany = findValue(['insurance', 'insurance company', 'rance']);
    const address = findValue(['address', 'location']);
    const job = findValue(['job', 'occupation', 'ob']);
    const statusStr = findValue(['status', 'state']);

    let status = 'Active';
    if (statusStr) {
      const s = String(statusStr).toLowerCase();
      if (s.includes('active')) status = 'Active';
      if (s.includes('hold')) status = 'On-Hold';
      if (s.includes('complete')) status = 'Completed';
      if (s.includes('drop')) status = 'Dropped';
    }

    let parsedDob = undefined;
    if (dateOfBirth) {
      if (typeof dateOfBirth === 'number') {
        parsedDob = new Date(Math.round((dateOfBirth - 25569) * 86400 * 1000)).toISOString();
      } else {
        parsedDob = String(dateOfBirth);
      }
    }

    return {
      name: name ? String(name).trim() : null,
      dateOfBirth: parsedDob,
      phone: phone ? String(phone).trim() : undefined,
      insuranceCompany: insuranceCompany ? String(insuranceCompany).trim() : undefined,
      address: address ? String(address).trim() : undefined,
      job: job ? String(job).trim() : undefined,
      status
    };
  };

  const handleFileUpload = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;
    setFile(selectedFile);
    parseFile(selectedFile);
  };

  const parseFile = (selectedFile) => {
    setIsParsing(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
        const mappedData = rawJson.map(mapRowToPatient).filter(p => !!p.name);
        setParsedData(mappedData);
      } catch {
        toast.error(t('bulkImport.parseError'));
      } finally {
        setIsParsing(false);
      }
    };
    reader.readAsBinaryString(selectedFile);
  };

  const handleImport = async () => {
    if (parsedData.length === 0) return;
    try {
      await importPatients(parsedData);
      toast.success(t('bulkImport.success', { count: parsedData.length }));
      onClose();
      setFile(null);
      setParsedData([]);
    } catch (error) {
      toast.error(error.response?.data?.message || t('bulkImport.importFailed'));
    }
  };

  const resetModal = () => {
    setFile(null);
    setParsedData([]);
    onClose();
  };

  return (
    <Modal open={open} onClose={resetModal} title={t('bulkImport.title')} size="lg">
      <div className="space-y-6">
        {!file && (
          <div
            className="border-2 border-dashed border-base-content/20 rounded-2xl p-10 flex flex-col items-center justify-center cursor-pointer hover:border-primary hover:bg-primary/5 transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              className="hidden"
            />
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-4">
              <Upload size={32} />
            </div>
            <h3 className="text-lg font-bold text-base-content mb-1">{t('bulkImport.uploadFile')}</h3>
            <p className="text-sm text-base-content/60 text-center max-w-sm">
              {t('bulkImport.description')}
            </p>
          </div>
        )}

        {file && !isParsing && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-base-200/50 p-4 rounded-xl border border-neutral-light/50">
              <div className="flex items-center gap-3">
                <FileSpreadsheet size={24} className="text-primary" />
                <div>
                  <p className="font-bold text-sm text-base-content">{file.name}</p>
                  <p className="text-xs text-success flex items-center gap-1 font-semibold mt-0.5">
                    <CheckCircle2 size={12} /> {t('bulkImport.foundValid', { count: parsedData.length })}
                  </p>
                </div>
              </div>
              <button onClick={() => setFile(null)} className="btn btn-sm btn-ghost text-base-content/60 px-2">
                <X size={16} /> {t('common:actions.clear')}
              </button>
            </div>

            {parsedData.length > 0 ? (
              <div className="border border-neutral-light/50 rounded-xl overflow-hidden max-h-[300px] overflow-y-auto">
                <table className="table table-sm w-full text-xs">
                  <thead className="bg-base-200/50 sticky top-0">
                    <tr>
                      <th>{t('common:labels.name')}</th>
                      <th>{t('common:labels.phone')}</th>
                      <th>{t('fields.job')}</th>
                      <th>{t('fields.patientStatus')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedData.slice(0, 50).map((p, i) => (
                      <tr key={i}>
                        <td className="font-semibold">{p.name}</td>
                        <td className="text-base-content/60">{p.phone || '—'}</td>
                        <td className="text-base-content/60">{p.job || '—'}</td>
                        <td>{translateStatus(p.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedData.length > 50 && (
                  <div className="text-center p-2 text-xs text-base-content/50 bg-base-200/30">
                    {t('bulkImport.showingCount', { shown: 50, total: parsedData.length })}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 bg-error/10 text-error rounded-xl flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p className="text-sm font-medium">{t('bulkImport.noValidNames')}</p>
              </div>
            )}

            <div className="pt-4 flex justify-end gap-3">
              <button onClick={resetModal} className="btn btn-ghost">{t('common:actions.cancel')}</button>
              <button
                onClick={handleImport}
                disabled={parsedData.length === 0 || isPending}
                className="btn btn-primary"
              >
                {isPending ? t('bulkImport.importing') : t('bulkImport.importBtn', { count: parsedData.length })}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
