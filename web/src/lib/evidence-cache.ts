const STORAGE_KEY = "civicresolve_evidence_previews_v1";

interface EvidencePreviewEntry {
  beforeUrl?: string;
  afterUrl?: string;
}

function readStore(): Record<string, EvidencePreviewEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStore(data: Record<string, EvidencePreviewEntry>) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function saveComplaintPhotoPreview(complaintId: string, dataUrl: string) {
  const store = readStore();
  store[`complaint:${complaintId}`] = {
    ...store[`complaint:${complaintId}`],
    beforeUrl: dataUrl,
  };
  writeStore(store);
}

export function saveAttemptPhotoPreviews(
  attemptId: string,
  complaintId: string,
  previews: { beforeUrl?: string; afterUrl?: string }
) {
  const store = readStore();
  store[`attempt:${attemptId}`] = {
    ...store[`attempt:${attemptId}`],
    ...previews,
  };
  if (previews.beforeUrl) {
    store[`complaint:${complaintId}`] = {
      ...store[`complaint:${complaintId}`],
      beforeUrl: previews.beforeUrl,
    };
  }
  writeStore(store);
}

export function getAttemptPhotoPreviews(
  attemptId?: string,
  complaintId?: string
): EvidencePreviewEntry {
  const store = readStore();
  const attemptEntry = attemptId ? store[`attempt:${attemptId}`] : undefined;
  const complaintEntry = complaintId ? store[`complaint:${complaintId}`] : undefined;
  return {
    beforeUrl: attemptEntry?.beforeUrl || complaintEntry?.beforeUrl,
    afterUrl: attemptEntry?.afterUrl,
  };
}
