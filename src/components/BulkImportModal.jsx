import { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import {
  Upload,
  AlertCircle,
  FileSpreadsheet,
  CheckCircle2,
  X,
  Building2,
  ArrowUpRight,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useBulkImportPatients } from '../hooks/usePatients';
import { useClinics } from '../hooks/useClinics';
import { usePlan } from '../hooks/usePlan';
import toast from 'react-hot-toast';

export default function BulkImportModal({ open, onClose }) {
  const { t } = useTranslation(['patients', 'common', 'subscription']);
  const { getLimit, openUpgradeModal } = usePlan();
  const maxBulkImportRows = getLimit('maxBulkImportRows');

  const { data: clinicsData } = useClinics();
  const clinics = Array.isArray(clinicsData) ? clinicsData : clinicsData?.clinics || [];

  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState([]);
  const [isParsing, setIsParsing] = useState(false);
  const [defaultClinicId, setDefaultClinicId] = useState('');
  const fileInputRef = useRef(null);

  const { mutateAsync: importPatients, isPending } = useBulkImportPatients();
  const exceedsRowCap = maxBulkImportRows !== null && parsedData.length > maxBulkImportRows;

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
    if (exceedsRowCap) {
      openUpgradeModal({
        defaultPlan: 'elite',
        triggerFeature: 'maxBulkImportRows',
        quotaInfo: { current: parsedData.length, limit: maxBulkImportRows },
      });
      return;
    }
    try {
      const payload = defaultClinicId
        ? { patients: parsedData, defaultClinicId }
        : parsedData;
      await importPatients(payload);
      toast.success(t('bulkImport.success', { count: parsedData.length }));
      resetModal();
    } catch (error) {
      toast.error(error.response?.data?.message || t('bulkImport.importFailed'));
    }
  };

  const resetModal = () => {
    setFile(null);
    setParsedData([]);
    setDefaultClinicId('');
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
            {maxBulkImportRows !== null && (
              <p className="text-xs font-semibold text-primary mt-3 tabular-nums">
                {t('bulkImport.batchLimitHint', { limit: maxBulkImportRows })}
              </p>
            )}
          </div>
        )}

        {file && !isParsing && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-base-200/50 p-4 rounded-xl border border-neutral-light/50 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileSpreadsheet size={24} className="text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold text-sm text-base-content truncate">{file.name}</p>
                  <p className="text-xs text-success flex items-center gap-1 font-semibold mt-0.5 tabular-nums">
                    <CheckCircle2 size={12} /> {t('bulkImport.foundValid', { count: parsedData.length })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setParsedData([]);
                }}
                className="btn btn-sm btn-ghost text-base-content/60 px-2 shrink-0"
              >
                <X size={16} /> {t('common:actions.clear')}
              </button>
            </div>

            {exceedsRowCap && (
              <div className="p-4 rounded-xl bg-amber-500/12 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-amber-700 dark:text-amber-300 text-sm">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <p className="font-medium tabular-nums">
                    {t('bulkImport.limitExceededWarning', {
                      count: parsedData.length,
                      limit: maxBulkImportRows,
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openUpgradeModal({
                      defaultPlan: 'elite',
                      triggerFeature: 'maxBulkImportRows',
                      quotaInfo: { current: parsedData.length, limit: maxBulkImportRows },
                    })
                  }
                  className="btn btn-xs btn-warning border-0 font-bold gap-1 shrink-0"
                >
                  <span>{t('subscription:badges.upgrade')}</span>
                  <ArrowUpRight size={13} className="rtl:-scale-x-100" />
                </button>
              </div>
            )}

            {/* Optional Default Clinic Selector */}
            {clinics.length > 0 && parsedData.length > 0 && (
              <div className="p-3.5 rounded-xl bg-base-100 border border-neutral-light flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-base-content/80">
                  <Building2 size={16} className="text-primary shrink-0" />
                  <span>{t('bulkImport.defaultClinicLabel')}</span>
                </div>
                <select
                  value={defaultClinicId}
                  onChange={(e) => setDefaultClinicId(e.target.value)}
                  className="select select-sm select-bordered rounded-lg w-full sm:w-64"
                >
                  <option value="">{t('bulkImport.noDefaultClinic')}</option>
                  {clinics.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {parsedData.length > 0 ? (
              <div className="border border-neutral-light/50 rounded-xl overflow-hidden max-h-[300px] overflow-y-auto overflow-x-auto">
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
                        <td dir="ltr" className="text-base-content/60 tabular-nums">{p.phone || '—'}</td>
                        <td className="text-base-content/60">{p.job || '—'}</td>
                        <td>{translateStatus(p.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedData.length > 50 && (
                  <div className="text-center p-2 text-xs text-base-content/50 bg-base-200/30 tabular-nums">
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
              <button type="button" onClick={resetModal} className="btn btn-ghost">
                {t('common:actions.cancel')}
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={parsedData.length === 0 || isPending || exceedsRowCap}
                className="btn btn-primary tabular-nums"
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
