import React, { useState, useEffect, useMemo } from "react";
import { GoogleGenAI } from "@google/genai";
import "./OCRAnalyzer.css";
import FoodAssistant from "../components/FoodAssistant";

const hasVal = (v) =>
  v !== null &&
  v !== undefined &&
  String(v).trim() !== "" &&
  String(v).trim().toLowerCase() !== "not detected" &&
  String(v).trim().toLowerCase() !== "null";

const ALL_COLUMNS = [
  ["productName", "Product Name"],
  ["brandName", "Brand Name"],
  ["netWeight", "Net Weight"],
  ["servingSize", "Serving Size"],
  ["vegNonVeg", "Veg / Non-Veg"],
  ["claims", "Claims"],
  ["mrp", "MRP (₹)"],
  ["batchNo", "Batch / Lot No"],
  ["mfgDate", "Mfg / Pkd Date"],
  ["expiryDate", "Expiry / Best Before"],
  ["fssai", "FSSAI License No"],
  ["energy", "Energy / Calories"],
  ["protein", "Protein"],
  ["carbohydrates", "Carbohydrates"],
  ["totalSugar", "Total Sugar"],
  ["addedSugar", "Added Sugar"],
  ["dietaryFiber", "Dietary Fiber"],
  ["totalFat", "Total Fat"],
  ["saturatedFat", "Saturated Fat"],
  ["transFat", "Trans Fat"],
  ["cholesterol", "Cholesterol"],
  ["sodium", "Sodium"],
  ["allergens", "Allergens"],
  ["ingredients", "Ingredients"],
  ["manufacturer", "Manufacturer"],
  ["customerCare", "Customer Care"],
  ["storage", "Storage Info"],
];

const NUTRITION_FIELDS = [
  ["energy", "Energy / Calories"],
  ["totalFat", "Total Fat"],
  ["saturatedFat", "Saturated Fat"],
  ["transFat", "Trans Fat"],
  ["carbohydrates", "Carbohydrates"],
  ["totalSugar", "Total Sugar"],
  ["addedSugar", "Added Sugar"],
  ["protein", "Protein"],
  ["dietaryFiber", "Dietary Fibre"],
  ["cholesterol", "Cholesterol"],
  ["sodium", "Sodium"],
];

const SAFETY_FIELDS = [
  ["mfgDate", "Manufacturing Date"],
  ["expiryDate", "Expiry / Best Before"],
  ["batchNo", "Batch / Lot No"],
  ["fssai", "FSSAI License No"],
  ["mrp", "MRP"],
  ["customerCare", "Customer Care"],
  ["storage", "Storage Instructions"],
  ["manufacturer", "Manufacturer Details"],
];

const fileToInlinePart = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result.split(",")[1];
      resolve({ inlineData: { data: base64, mimeType: file.type || "image/jpeg" } });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const splitIngredients = (raw) => {
  if (!hasVal(raw)) return [];
  return raw
    .split(/,(?![^(]*\))/)
    .map((item) => item.trim().replace(/^\.+|\.+$/g, ""))
    .filter((item) => item.length > 0);
};

/* Minimal inline SVG icons */
const IconBox = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);

const IconChart = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

const IconLeaf = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
);

const IconAlert = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const IconShield = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

export default function OCRAnalyzer({ front, back, demoData = null }) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [isError, setIsError] = useState(false);
  const [result, setResult] = useState(null);

  const [frontPreviewUrl, setFrontPreviewUrl] = useState(null);

  useEffect(() => {
    if (!front) {
      setFrontPreviewUrl(null);
      return;
    }

    let url;

    try {
      url = URL.createObjectURL(front);
      setFrontPreviewUrl(url);
    } catch {
      setFrontPreviewUrl(null);
    }

    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [front]);

  useEffect(() => {
    setIsError(false);

    if (demoData) {
      const detected = ALL_COLUMNS.filter(([key]) => hasVal(demoData[key])).length;
      setResult({
        data: demoData,
        detected,
        total: ALL_COLUMNS.length,
        score: Math.round((detected / ALL_COLUMNS.length) * 100),
      });
      setStatus("Sample demo loaded — values are illustrative only.");
      return;
    }

    setResult(null);
    setStatus("");
  }, [front, back, demoData]);

  const handleAnalyze = async () => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      setIsError(true);
      setStatus("Error: .env file mein VITE_GEMINI_API_KEY add karein.");
      return;
    }
    if (!front && !back) return;

    setLoading(true);
    setResult(null);
    setIsError(false);
    setStatus("AI Vision se labels read ho rahe hain...");

    try {
      const ai = new GoogleGenAI({ apiKey });
      const parts = [
        {
          text: `You are a packaged food label OCR extractor. Read ALL visible text carefully from the provided front and/or back package images.
Separate side-by-side columns properly (do NOT mix Ingredients with Manufacturer or Nutrition).
Preserve exact decimal points (e.g. 6.3 g, not 63 g).
Return ONLY valid JSON with these exact keys (use "Not Detected" if not visible):
{
  "productName": "",
  "brandName": "",
  "netWeight": "",
  "servingSize": "",
  "vegNonVeg": "",
  "claims": "",
  "mrp": "",
  "batchNo": "",
  "mfgDate": "",
  "expiryDate": "",
  "fssai": "",
  "energy": "",
  "protein": "",
  "carbohydrates": "",
  "totalSugar": "",
  "addedSugar": "",
  "dietaryFiber": "",
  "totalFat": "",
  "saturatedFat": "",
  "transFat": "",
  "cholesterol": "",
  "sodium": "",
  "allergens": "",
  "ingredients": "",
  "manufacturer": "",
  "customerCare": "",
  "storage": ""
}`,
        },
      ];

      if (front) parts.push(await fileToInlinePart(front));
      if (back) parts.push(await fileToInlinePart(back));

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: [{ role: "user", parts }],
        config: { responseMimeType: "application/json" },
      });

      const parsed = JSON.parse(response.text);
      const detected = ALL_COLUMNS.filter(([k]) => hasVal(parsed[k])).length;

      setResult({
        data: parsed,
        detected,
        total: ALL_COLUMNS.length,
        score: Math.round((detected / ALL_COLUMNS.length) * 100),
      });
      setStatus("Scan complete!");
    } catch (err) {
      console.error(err);
      setIsError(true);
      setStatus("Error: " + (err.message || "API call failed."));
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!result) return;
    const headers = ALL_COLUMNS.map(([, label]) => `"${label}"`).join(",");
    const values = ALL_COLUMNS.map(([key]) =>
      `"${String(result.data[key] || "Not Detected").replace(/"/g, '""')}"`
    ).join(",");
    const blob = new Blob([`${headers}\n${values}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "labelsense_extracted.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const d = result?.data || {};
  const availableNutrition = NUTRITION_FIELDS.filter(([k]) => hasVal(d[k]));
  const availableSafety = SAFETY_FIELDS.filter(([k]) => hasVal(d[k]));
  const ingredientChips = splitIngredients(d.ingredients);
  const claimList = hasVal(d.claims) ? d.claims.split(",").map((c) => c.trim()).filter(Boolean) : [];
  const hasOverview = hasVal(d.productName) || hasVal(d.brandName) || hasVal(d.netWeight) || hasVal(d.vegNonVeg) || hasVal(d.mrp) || claimList.length > 0;

  const isVeg = hasVal(d.vegNonVeg) && !d.vegNonVeg.toLowerCase().includes("non") && d.vegNonVeg.toLowerCase().includes("veg");
  const isNonVeg = hasVal(d.vegNonVeg) && d.vegNonVeg.toLowerCase().includes("non");

  return (
    <div className="fi-root">
      {/* Action Bar */}
      <div className="fi-toolbar">
        <div className="fi-toolbar-left">
          <button
            className="fi-btn fi-btn-primary"
            onClick={handleAnalyze}
            disabled={loading || (!front && !back)}
          >
            {loading && <span className="fi-spinner" />}
            {loading ? "Analyzing Package..." : "Analyze & Extract Details"}
          </button>

          {result && (
            <button className="fi-btn fi-btn-outline" onClick={handleDownloadCsv}>
              Download CSV
            </button>
          )}
        </div>

        {status && (
          <span className={`fi-status ${isError ? "is-error" : ""}`}>
            {status}
          </span>
        )}
      </div>

      {result && (
        <div className="fi-stack">
          {demoData && (
            <div className="fi-demo-banner">
              <strong>✦ DEMO MODE — SAMPLE PRODUCT</strong>
              <span>
                This is fictional illustrative data for demonstration.
                It is not an actual scanned package or verified label.
              </span>
            </div>
          )}
          {/* 1. A. Main Product Overview Card */}
          {hasOverview && (
            <section className="fi-card">
              <div className="fi-card-header">
                <div className="fi-card-title-group">
                  <span className="fi-icon-badge"><IconBox /></span>
                  <div>
                    <h3 className="fi-card-title">Product Overview</h3>
                    <p className="fi-card-subtitle">Extracted identification & front-of-pack summary</p>
                  </div>
                </div>
                <span className="fi-badge accent">
                  {result.detected}/{result.total} fields extracted ({result.score}%)
                </span>
              </div>

              <div className="fi-overview-body">
                {demoData ? (
                  <div className="fi-demo-product-images">
                    <div className="fi-demo-image-item">
                      <img src="/demo/demo-chips-front.svg" alt="Fictional sample chips packet front" />
                      <span>FRONT — SAMPLE</span>
                    </div>
                    <div className="fi-demo-image-item">
                      <img src="/demo/demo-chips-back.svg" alt="Fictional sample chips packet back" />
                      <span>BACK — SAMPLE</span>
                    </div>
                  </div>
                ) : frontPreviewUrl ? (
                  <img src={frontPreviewUrl} alt={hasVal(d.productName) ? d.productName : "Uploaded food package"} className="fi-product-thumb" />
                ) : null}

                <div className="fi-overview-info">
                  {hasVal(d.brandName) && <div className="fi-brand-eyebrow">{d.brandName}</div>}
                  {hasVal(d.productName) && <h2 className="fi-product-name">{d.productName}</h2>}

                  <div className="fi-meta-pills">
                    {hasVal(d.netWeight) && <span className="fi-badge">Net Wt: {d.netWeight}</span>}
                    {hasVal(d.servingSize) && <span className="fi-badge">Serving: {d.servingSize}</span>}
                    {hasVal(d.mrp) && <span className="fi-badge accent">MRP: {d.mrp}</span>}
                    {hasVal(d.vegNonVeg) && (
                      <span className={`fi-badge ${isNonVeg ? "nonveg" : isVeg ? "veg" : ""}`}>
                        {(isVeg || isNonVeg) && <span className="fi-dot" />}
                        {d.vegNonVeg}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {claimList.length > 0 && (
                <div className="fi-claims-row">
                  <span className="fi-claims-label">Pack Claims:</span>
                  {claimList.map((claim, i) => (
                    <span className="fi-badge accent" key={i}>{claim}</span>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 2. C. Nutrition Facts Card */}
          {availableNutrition.length > 0 && (
            <section className="fi-card">
              <div className="fi-card-header">
                <div className="fi-card-title-group">
                  <span className="fi-icon-badge"><IconChart /></span>
                  <div>
                    <h3 className="fi-card-title">Nutrition Facts</h3>
                    <p className="fi-card-subtitle">Actual values extracted from the nutrition panel</p>
                  </div>
                </div>
                {hasVal(d.servingSize) && (
                  <span className="fi-badge">Basis / Serving: {d.servingSize}</span>
                )}
              </div>

              <div className="fi-nutrition-grid">
                {availableNutrition.map(([key, label]) => (
                  <div className="fi-nutri-mini" key={key}>
                    <span className="fi-nutri-label">{label}</span>
                    <span className="fi-nutri-value">{d[key]}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 3. B. Ingredients Card */}
          {hasVal(d.ingredients) && (
            <section className="fi-card">
              <div className="fi-card-header">
                <div className="fi-card-title-group">
                  <span className="fi-icon-badge"><IconLeaf /></span>
                  <div>
                    <h3 className="fi-card-title">Ingredients</h3>
                    <p className="fi-card-subtitle">Complete list preserved exactly as printed on pack</p>
                  </div>
                </div>
                {ingredientChips.length > 0 && (
                  <span className="fi-badge">{ingredientChips.length} items detected</span>
                )}
              </div>

              {ingredientChips.length > 1 && (
                <div className="fi-ingredients-chips">
                  {ingredientChips.map((item, idx) => (
                    <span className="fi-chip" key={idx}>{item}</span>
                  ))}
                </div>
              )}

              <div className="fi-raw-box">
                <strong>Original Extracted Text: </strong>
                {d.ingredients}
              </div>
            </section>
          )}

          {/* 4. D. Allergen Information Card */}
          <section className={`fi-card ${hasVal(d.allergens) ? "is-warning" : ""}`}>
            <div className="fi-card-header">
              <div className="fi-card-title-group">
                <span className={`fi-icon-badge ${hasVal(d.allergens) ? "warn" : ""}`}>
                  <IconAlert />
                </span>
                <div>
                  <h3 className="fi-card-title">Allergen Information</h3>
                  <p className="fi-card-subtitle">
                    {hasVal(d.allergens) ? "Declared allergen information found on label" : "No explicit allergen declaration extracted"}
                  </p>
                </div>
              </div>
              <span className={`fi-badge ${hasVal(d.allergens) ? "" : ""}`}>
                {hasVal(d.allergens) ? "Declared" : "Not Found"}
              </span>
            </div>

            {hasVal(d.allergens) ? (
              <p className="fi-allergen-text">{d.allergens}</p>
            ) : (
              <p className="fi-allergen-empty">
                Allergen information was not found on the uploaded packaging images. Always verify the physical label directly if you have severe allergies.
              </p>
            )}
          </section>

          {/* 5. E. Food Safety & Product Information Card */}
          {availableSafety.length > 0 && (
            <section className="fi-card">
              <div className="fi-card-header">
                <div className="fi-card-title-group">
                  <span className="fi-icon-badge"><IconShield /></span>
                  <div>
                    <h3 className="fi-card-title">Product & Packaging Details</h3>
                    <p className="fi-card-subtitle">Food safety, dates, FSSAI license & manufacturer info</p>
                  </div>
                </div>
                <span className="fi-badge">{availableSafety.length} details available</span>
              </div>

              <div className="fi-details-grid">
                {availableSafety.map(([key, label]) => {
                  const isWide = (key === "manufacturer" || key === "storage") && String(d[key]).length > 40;
                  return (
                    <div className={`fi-detail-tile ${isWide ? "is-wide" : ""}`} key={key}>
                      <span className="fi-detail-label">{label}</span>
                      <span className="fi-detail-value">{d[key]}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          <FoodAssistant product={d} />
        </div>
      )}
    </div>
  );
}

