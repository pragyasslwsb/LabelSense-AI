export const validateExtractedData = (data = {}) => {
  const entries = Object.entries(data);
  const detectedFields = entries.filter(([, v]) => v && v !== "Not Detected").length;
  const totalFields = entries.length || 1;
  return {
    totalFields,
    detectedFields,
    missingFields: totalFields - detectedFields,
    confidenceScore: Math.round((detectedFields / totalFields) * 100),
    isFssaiValid: /^\d{14}$/.test(data.fssai || ""),
  };
};
