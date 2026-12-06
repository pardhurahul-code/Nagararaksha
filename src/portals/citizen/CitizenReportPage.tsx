import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Sparkles,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Camera,
  Video,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { INDIA_GEOGRAPHY, VIOLATION_CATEGORIES } from '../../shared/indiaGeography';
import { InteractiveMap } from '../../components/InteractiveMap';

interface UploadedMediaItem {
  uploadId: string;
  fileName: string;
  mimeType: string;
  mediaType: 'IMAGE' | 'VIDEO';
  fileSize: number;
  exifStripped: boolean;
  perceptualHash: string;
  previewDataUrl?: string;
}

interface AiAnalysisPayload {
  detectedVehicle: string;
  detectedPlate: string | null;
  plateConfidence: number;
  multipleVehicles: boolean;
  candidateVehicles: { description: string; plate: string | null; confidence: number }[];
  suggestedViolation: string;
  violationConfidence: number;
  visualObservations: string;
  evidenceQualityScore: number;
  qualitySuggestions: string[];
  authenticityFlag: 'CLEAR' | 'REVIEW_RECOMMENDED' | 'SUSPICIOUS';
  authenticityNotes: string;
  videoSummary: string | null;
  neutralSummary: string;
  needsHumanReview: boolean;
}

export const CitizenReportPage: React.FC = () => {
  const { citizenFetch, citizenUser, t } = useApp();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialStateObj =
    INDIA_GEOGRAPHY.find((s) => s.name === citizenUser?.state) || INDIA_GEOGRAPHY[0];
  const initialDistrictObj =
    initialStateObj.districts.find((d) => d.name === citizenUser?.district) ||
    initialStateObj.districts[0];
  const initialCityObj =
    initialDistrictObj?.cities.find((c) => c.name === citizenUser?.city) ||
    initialDistrictObj?.cities[0];

  const [uploadedFiles, setUploadedFiles] = useState<UploadedMediaItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const [aiResult, setAiResult] = useState<AiAnalysisPayload | null>(null);

  const [vehicleNumber, setVehicleNumber] = useState('');
  const [noPlate, setNoPlate] = useState(false);
  const [violationCategory, setViolationCategory] = useState('FOOTPATH_PARKING');
  const [notes, setNotes] = useState('');

  const [stateName, setStateName] = useState(initialStateObj.name);
  const [districtName, setDistrictName] = useState(initialDistrictObj?.name || '');
  const [cityName, setCityName] = useState(initialCityObj?.name || '');
  const [municipality, setMunicipality] = useState(initialCityObj?.municipality || '');
  const [locality, setLocality] = useState('');
  const [roadStreet, setRoadStreet] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: initialCityObj?.lat || 28.6139,
    lng: initialCityObj?.lng || 77.209,
  });
  const [geocoding, setGeocoding] = useState(false);

  const currentStateObj =
    INDIA_GEOGRAPHY.find((s) => s.name === stateName) || INDIA_GEOGRAPHY[0];
  const currentDistrictObj =
    currentStateObj.districts.find((d) => d.name === districtName) ||
    currentStateObj.districts[0];

  const handleStateChange = (st: string) => {
    setStateName(st);
    const obj = INDIA_GEOGRAPHY.find((s) => s.name === st) || INDIA_GEOGRAPHY[0];
    const dist = obj.districts[0];
    const ct = dist?.cities[0];
    setDistrictName(dist?.name || '');
    setCityName(ct?.name || '');
    setMunicipality(ct?.municipality || '');
    if (ct) setCoords({ lat: ct.lat, lng: ct.lng });
  };

  const handleDistrictChange = (dName: string) => {
    setDistrictName(dName);
    const dist = currentStateObj.districts.find((d) => d.name === dName);
    const ct = dist?.cities[0];
    setCityName(ct?.name || '');
    setMunicipality(ct?.municipality || '');
    if (ct) setCoords({ lat: ct.lat, lng: ct.lng });
  };

  const handleCityChange = (cName: string) => {
    setCityName(cName);
    const ct = currentDistrictObj?.cities.find((c) => c.name === cName);
    if (ct) {
      setMunicipality(ct.municipality);
      setCoords({ lat: ct.lat, lng: ct.lng });
    }
  };

  const reverseGeocodeCoords = async (lat: number, lng: number) => {
    setGeocoding(true);
    try {
      const res = await fetch(`/api/geocode/reverse?lat=${lat}&lng=${lng}`);
      const data = await res.json();
      if (res.ok && data.address) {
        setAddress(data.address);
        if (data.roadStreet) setRoadStreet(data.roadStreet);
        if (data.locality) setLocality(data.locality);
      } else if (data?.fallback?.address) {
        setAddress(data.fallback.address);
      }
    } catch {
      // keep manual address editable
    } finally {
      setGeocoding(false);
    }
  };

  const handleDetectGps = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Click the map to drop a GPS pin.');
      return;
    }
    setGeocoding(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCoords(next);
        void reverseGeocodeCoords(next.lat, next.lng);
      },
      () => {
        setGeocoding(false);
        setError('Unable to access device GPS. Select your city or click directly on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const remaining = 3 - uploadedFiles.length;
    if (remaining <= 0) {
      setError('Maximum 3 photos or videos allowed per report.');
      return;
    }
    const chosen = Array.from(fileList).slice(0, remaining);
    const formData = new FormData();
    chosen.forEach((f) => formData.append('files', f));

    setUploading(true);
    try {
      const data = await citizenFetch<{ files: UploadedMediaItem[] }>('/api/citizen/media/upload', {
        method: 'POST',
        body: formData,
      });
      setUploadedFiles((prev) => [...prev, ...data.files].slice(0, 3));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAiExtract = async () => {
    if (uploadedFiles.length === 0) {
      setError('Upload at least one photo or video first, then click AI Extract.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const data = await citizenFetch<{ analysis: AiAnalysisPayload }>('/api/citizen/ai/analyze-evidence', {
        method: 'POST',
        body: JSON.stringify({
          uploadIds: uploadedFiles.map((f) => f.uploadId),
          state: stateName,
          city: cityName,
          address,
          notes,
        }),
      });
      setAiResult(data.analysis);
      if (data.analysis.detectedPlate && !noPlate) {
        setVehicleNumber(data.analysis.detectedPlate);
      }
      if (data.analysis.suggestedViolation) {
        setViolationCategory(data.analysis.suggestedViolation);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'AI extraction failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setDuplicateWarning(null);

    if (!noPlate && !vehicleNumber.trim()) {
      setError('Enter the vehicle registration number or check "No Number Plate Visible".');
      return;
    }
    if (!address.trim()) {
      setError('Provide a road/street address or click the map to auto-fill.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await citizenFetch<{
        report: { reportCode: string };
        duplicateAlert?: { matchedCode: string; reasons: string[] } | null;
      }>('/api/citizen/reports', {
        method: 'POST',
        body: JSON.stringify({
          uploadIds: uploadedFiles.map((f) => f.uploadId),
          vehicleNumber: noPlate ? null : vehicleNumber.trim().toUpperCase(),
          noPlate,
          violationCategory,
          notes,
          state: stateName,
          district: districtName,
          city: cityName,
          municipality,
          locality,
          roadStreet,
          address,
          latitude: coords.lat,
          longitude: coords.lng,
          aiResult,
        }),
      });

      setSuccessMsg(`Report ${res.report.reportCode} saved and routed to ${cityName}, ${stateName} Traffic Authority.`);
      if (res.duplicateAlert) {
        setDuplicateWarning(
          `Probable duplicate of ${res.duplicateAlert.matchedCode} (${res.duplicateAlert.reasons.join(', ')}). Grouped for Commissioner review.`
        );
      }
      setTimeout(() => navigate('/citizen/reports'), 1600);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
          AI-Assisted Civic Reporting · National Multi-State Routing
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">{t.reportForm.title}</h1>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold">{successMsg}</div>
            {duplicateWarning && <div className="text-xs mt-1 text-amber-500">{duplicateWarning}</div>}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Media Evidence Upload */}
        <section className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">01. Photographic or Video Evidence</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.reportForm.uploadEvidence}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAiExtract}
              disabled={analyzing || uploadedFiles.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{analyzing ? t.reportForm.analyzingEvidence : t.reportForm.aiExtractPlate}</span>
            </button>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFilesSelected(e.dataTransfer.files);
            }}
            className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center hover:border-amber-500/70 transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.mp4,.mov,image/jpeg,image/png,video/mp4,video/quicktime"
              multiple
              capture="environment"
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
              id="evidence-file-input"
            />
            <Upload className="w-6 h-6 mx-auto text-amber-500 mb-2" />
            <p className="text-sm font-medium">
              {uploading ? 'Uploading & stripping EXIF metadata...' : 'Drag and drop evidence files here'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              JPG, JPEG, PNG (max 10 MB) · MP4, MOV (max 50 MB) · Up to 3 files
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium hover:bg-amber-500 hover:text-slate-950 transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Choose Files or Camera</span>
              </button>
            </div>
          </div>

          {uploadedFiles.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {uploadedFiles.map((f) => (
                <div
                  key={f.uploadId}
                  className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F14]"
                >
                  {f.mediaType === 'IMAGE' && f.previewDataUrl ? (
                    <img
                      src={f.previewDataUrl}
                      alt={f.fileName}
                      className="w-full h-36 object-cover"
                    />
                  ) : (
                    <div className="w-full h-36 flex flex-col items-center justify-center text-slate-400">
                      <Video className="w-7 h-7 mb-1 text-amber-500" />
                      <span className="text-xs">Video Evidence Ready</span>
                    </div>
                  )}
                  <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{f.fileName}</div>
                      <div className="text-[11px] text-slate-500">
                        {(f.fileSize / 1024).toFixed(0)} KB · {f.exifStripped ? 'EXIF stripped' : 'Verified'}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${f.fileName}`}
                      onClick={() =>
                        setUploadedFiles((prev) => prev.filter((x) => x.uploadId !== f.uploadId))
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Structured AI Analysis Output */}
          {aiResult && (
            <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <div className="text-sm font-semibold">Gemini Vision Evidence Analysis</div>
                <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Quality: <strong className="text-amber-500">{aiResult.evidenceQualityScore}/100</strong> ·
                  Authenticity: <strong>{aiResult.authenticityFlag.replace(/_/g, ' ')}</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Detected Registration:</span>
                  <div className="font-mono font-semibold text-sm mt-0.5">
                    {aiResult.detectedPlate || 'Not clearly legible'} ({aiResult.plateConfidence}%)
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Suggested Violation:</span>
                  <div className="font-semibold text-sm mt-0.5">
                    {aiResult.suggestedViolation.replace(/_/g, ' ')} ({aiResult.violationConfidence}%)
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Vehicle Observed:</span>
                  <div className="font-medium text-sm mt-0.5">{aiResult.detectedVehicle}</div>
                </div>
              </div>

              {aiResult.multipleVehicles && aiResult.candidateVehicles.length > 1 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-semibold text-amber-500 mb-1.5">
                    Multiple vehicles detected — select the vehicle involved in the violation:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {aiResult.candidateVehicles.map((cand, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => cand.plate && setVehicleNumber(cand.plate)}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#141A23] border border-slate-300 dark:border-slate-700 text-xs hover:border-amber-500"
                      >
                        {cand.description} {cand.plate ? `(${cand.plate})` : '(Unreadable plate)'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {aiResult.visualObservations}
              </p>
              {aiResult.videoSummary && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <strong>Video Summary:</strong> {aiResult.videoSummary}
                </p>
              )}
              {aiResult.qualitySuggestions.length > 0 && (
                <div className="text-xs text-slate-500">
                  Suggestions: {aiResult.qualitySuggestions.join(' · ')}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Step 2: Vehicle & Violation Details */}
        <section className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">02. Vehicle &amp; Violation Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="report-plate" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {t.reportForm.vehicleNumber}
              </label>
              <div className="flex gap-2">
                <input
                  id="report-plate"
                  type="text"
                  disabled={noPlate}
                  value={noPlate ? '' : vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                  placeholder="e.g., AP39AB1234 or 22BH1234AA"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 font-mono text-sm uppercase disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={handleAiExtract}
                  disabled={analyzing || uploadedFiles.length === 0 || noPlate}
                  className="px-3.5 py-2 rounded-xl border border-amber-500/60 text-amber-600 dark:text-amber-400 text-xs font-semibold hover:bg-amber-500 hover:text-slate-950 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  AI Extract
                </button>
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={noPlate}
                  onChange={(e) => {
                    setNoPlate(e.target.checked);
                    if (e.target.checked) setViolationCategory('NO_NUMBER_PLATE');
                  }}
                  className="rounded accent-amber-500"
                />
                <span>{t.reportForm.noPlateOption}</span>
              </label>
            </div>

            <div>
              <label htmlFor="report-category" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {t.reportForm.violationCategory}
              </label>
              <select
                id="report-category"
                value={violationCategory}
                onChange={(e) => setViolationCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
              >
                {VIOLATION_CATEGORIES.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.label} ({cat.legalSection})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Human officers review context signage before any enforcement action.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="report-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.reportForm.notes}
            </label>
            <textarea
              id="report-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe exact obstruction, nearby landmark, or visible traffic sign..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
        </section>

        {/* Step 3: National Indian Location & Interactive Map */}
        <section className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">03. Nationwide Incident Location &amp; GPS</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                India → State/UT → District → City → Municipality → Road → GPS Pin
              </p>
            </div>
            <button
              type="button"
              onClick={handleDetectGps}
              disabled={geocoding}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium hover:bg-amber-500 hover:text-slate-950 transition-colors whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{geocoding ? 'Locating...' : t.reportForm.detectGps}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="loc-state" className="block text-xs font-medium text-slate-500 mb-1">
                State / Union Territory
              </label>
              <select
                id="loc-state"
                value={stateName}
                onChange={(e) => handleStateChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
              >
                {INDIA_GEOGRAPHY.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="loc-district" className="block text-xs font-medium text-slate-500 mb-1">
                District
              </label>
              <select
                id="loc-district"
                value={districtName}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
              >
                {currentStateObj.districts.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="loc-city" className="block text-xs font-medium text-slate-500 mb-1">
                City / Town
              </label>
              <select
                id="loc-city"
                value={cityName}
                onChange={(e) => handleCityChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
              >
                {(currentDistrictObj?.cities || []).map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="loc-muni" className="block text-xs font-medium text-slate-500 mb-1">
                Municipality / Corporation
              </label>
              <input
                id="loc-muni"
                type="text"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="loc-locality" className="block text-xs font-medium text-slate-500 mb-1">
                Locality / Area
              </label>
              <input
                id="loc-locality"
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="e.g., Benz Circle / Indiranagar"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="loc-address" className="block text-xs font-medium text-slate-500 mb-1">
                {t.reportForm.address} *
              </label>
              <input
                id="loc-address"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street name, landmark, city, pincode"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <InteractiveMap
            center={coords}
            zoom={13}
            heightClass="h-72"
            mode="picker"
            pickedPosition={coords}
            onPickPosition={(pos) => {
              setCoords(pos);
              void reverseGeocodeCoords(pos.lat, pos.lng);
            }}
          />

          <div className="flex items-center justify-between text-xs font-mono text-slate-500 tabular-nums">
            <span>
              GPS: {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
            </span>
            <span>Jurisdiction auto-routed to {cityName}, {stateName}</span>
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/citizen/dashboard')}
            className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition-colors"
          >
            {submitting ? 'Submitting to PostgreSQL...' : t.reportForm.submitReport}
          </button>
        </div>
      </form>
    </div>
  );
};
