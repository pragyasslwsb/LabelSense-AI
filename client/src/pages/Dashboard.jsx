import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ScanLine, ShieldCheck, Sparkles, Upload, X,
  Sun, Moon, Leaf, Camera, Zap, Globe, Heart,
  ArrowRight, CheckCircle2
} from "lucide-react";
import OCRAnalyzer from "./OCRAnalyzer";

const DEMO_SAMPLE = {
  productName: "Classic Salted Potato Chips",
  brandName: "SampleBite — Fictional Demo Brand",
  netWeight: "50 g",
  servingSize: "25 g",
  vegNonVeg: "Vegetarian",
  claims: "Illustrative sample data",
  mrp: "₹20 (sample)",
  batchNo: "DEMO-BATCH-001",
  mfgDate: "01/11/2026 (sample)",
  expiryDate: "01/02/2027 (sample)",
  fssai: "DEMO-NOT-A-VALID-LICENSE",
  energy: "536 kcal / 100 g (sample)",
  protein: "6.5 g / 100 g (sample)",
  carbohydrates: "52 g / 100 g (sample)",
  totalSugar: "2 g / 100 g (sample)",
  addedSugar: "0 g / 100 g (sample)",
  dietaryFiber: "4 g / 100 g (sample)",
  totalFat: "34 g / 100 g (sample)",
  saturatedFat: "15 g / 100 g (sample)",
  transFat: "0 g / 100 g (sample)",
  cholesterol: "0 mg / 100 g (sample)",
  sodium: "520 mg / 100 g (sample)",
  allergens: "May contain traces of milk (sample declaration)",
  ingredients: "Potatoes, edible vegetable oil, salt, seasoning (illustrative sample)",
  manufacturer: "SampleBite Demo Foods — fictional manufacturer",
  customerCare: "demo@example.invalid (sample)",
  storage: "Store in a cool, dry place (sample)"
};
export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPage = location.pathname;
  const [front, setFront] = useState(null);
  const [back, setBack] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [theme, setTheme] = useState("dark");

  function handleUpload(event, side) {
    const file = event.target.files?.[0];
    if (!file) return;
    setDemoMode(false);

    if (!file.type.startsWith("image/")) {
      alert("Please select an image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image must be smaller than 5 MB.");
      return;
    }

    const data = {
      file,
      preview: URL.createObjectURL(file),
    };

    if (side === "front") {
      setFront(old => {
        if (old?.preview) URL.revokeObjectURL(old.preview);
        return data;
      });
    } else {
      setBack(old => {
        if (old?.preview) URL.revokeObjectURL(old.preview);
        return data;
      });
    }

    event.target.value = "";
  }

  function removeImage(side) {
    const current = side === "front" ? front : back;
    if (current?.preview) URL.revokeObjectURL(current.preview);

    if (side === "front") setFront(null);
    else setBack(null);
  }

  function UploadCard({ side, title, subtitle, description, data, number }) {
    return (
      <div className={`upload-card ${data ? "has-image" : ""}`}>
        <div className="upload-card-top">
          <span className="upload-number">{number}</span>
          <span className="upload-type">{subtitle}</span>
          {data && <CheckCircle2 size={19} className="success-icon" />}
        </div>

        {data ? (
          <div className="uploaded-content">
            <img src={data.preview} alt={title} className="uploaded-image" />
            <div className="uploaded-info">
              <strong>{title}</strong>
              <span>{data.file.name}</span>
            </div>
            <button className="remove-btn" onClick={() => removeImage(side)}>
              <X size={17} /> Remove
            </button>
          </div>
        ) : (
          <div className="upload-empty">
            <div className="upload-icon">
              {side === "front" ? <Camera size={30} /> : <ScanLine size={30} />}
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
            <label className="choose-btn">
              <Upload size={17} /> Choose Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) => handleUpload(e, side)}
              />
            </label>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="food-app" data-theme={theme}>
      <nav className="navbar">
        <button type="button" onClick={() => navigate("/")} className="brand">
          <span className="brand-icon"><Leaf size={25} /></span>
          <span>FoodLense <b>AI</b></span>
        </button>

        <div className="nav-links">
          <button type="button" onClick={() => navigate("/")}>Home</button>
          <button type="button" onClick={() => navigate("/features")}>Features</button>
          <button type="button" onClick={() => navigate("/scanner")}>Scanner</button>
          <button type="button" onClick={() => navigate("/results")}>Results</button>
        </div>

        <div className="nav-actions">
          <button
            className="theme-toggle"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
            title="Toggle light/dark theme"
          >
            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button type="button" onClick={() => navigate("/scanner")} className="nav-cta">
            Try Now <ArrowRight size={17} />
          </button>
        </div>
      </nav>

      <main>
        <section className="hero-section" id="home" style={{ display: currentPage === "/" ? "block" : "none" }}>
          <div className="hero-content">
            <div className="hero-tag">
              <Sparkles size={15} /> SMART FOOD INTELLIGENCE
            </div>

            <h1>
              Know What You Eat.
              <span> Choose What Is Better.</span>
            </h1>

            <p className="hero-description">
              Scan any food package and uncover its nutrition facts,
              ingredients, allergens and product information with AI.
            </p>

            <div className="hero-actions">
              <a href="#scanner" onClick={(e) => { e.preventDefault(); navigate("/scanner"); }} className="primary-btn">
                <Camera size={20} /> Scan Your Food <ArrowRight size={18} />
              </a>
              <span className="hero-note">
                <ShieldCheck size={17} /> Smarter food decisions
              </span>
            </div>

            <div className="hero-stats">
              <div><strong>AI</strong><span>Powered Analysis</span></div>
              <div><strong>360°</strong><span>Label Insights</span></div>
              <div><strong>Fast</strong><span>Information Extraction</span></div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="visual-glow"></div>
            <div className="floating-leaf leaf-one">✳</div>
            <div className="visual-card">
              <div className="visual-card-header">
                <span><span className="live-dot"></span> FOOD ANALYSIS</span>
                <Sparkles size={19} />
              </div>
              <div className="visual-food">
                <div className="food-emoji">🥗</div>
                <div>
                  <span>SMART SCANNING</span>
                  <h3>Your Food, Decoded.</h3>
                  <p>Nutrition • Ingredients • Safety</p>
                </div>
              </div>
              <div className="visual-progress">
                <div><span>AI Intelligence</span><b>Ready to scan</b></div>
                <div className="progress-track"><span></span></div>
              </div>
              <div className="visual-pills">
                <span>✦ Nutrition</span>
                <span>✓ Ingredients</span>
                <span>♡ Allergens</span>
              </div>
            </div>
            <div className="floating-badge">
              <ShieldCheck size={23} />
              <div><strong>Smart Insights</strong><span>Understand every label</span></div>
            </div>
          </div>
        </section>

        <section className="features-section" id="features" style={{ display: currentPage === "/features" ? "block" : "none" }}>
          <div className="section-heading">
            <span>WHY FOODLENSE AI?</span>
            <h2>Everything you need to <em>know.</em></h2>
            <p>Turn complex food labels into easy-to-understand information.</p>
          </div>

          <div className="features-grid">
            <article className="feature-card">
              <div className="feature-icon green"><Zap size={24} /></div>
              <h3>Instant Analysis</h3>
              <p>Extract product information from food packaging quickly.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon purple"><ShieldCheck size={24} /></div>
              <h3>Detailed Insights</h3>
              <p>Understand nutrition, ingredients and allergen declarations.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon orange"><Globe size={24} /></div>
              <h3>Food Intelligence</h3>
              <p>Get useful information from the details printed on packages.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon pink"><Heart size={24} /></div>
              <h3>Eat Mindfully</h3>
              <p>Make more informed food choices with understandable data.</p>
            </article>
          </div>
        </section>

        <section className="scanner-section" id="scanner" style={{ display: currentPage === "/scanner" || currentPage === "/results" ? "block" : "none" }}>
          <div className="section-heading">
            <span>YOUR FOOD SCANNER</span>
            <h2>Let's decode your <em>food.</em></h2>
            <p>Upload both sides of your food packaging to get started.</p>
          </div>

          <div className="scanner-panel" style={{ display: currentPage === "/results" ? "none" : "block" }}>
            <div className="scanner-panel-header">
              <div>
                <span className="scanner-eyebrow">STEP 01 — UPLOAD</span>
                <h3>Upload Product Images</h3>
                <p>Clear images help capture packaging details.</p>
              </div>
              <div className="scanner-icon"><ScanLine size={27} /></div>
            </div>

            <div className="upload-grid">
              <UploadCard
                side="front"
                number="01"
                title="Front Package"
                subtitle="PRODUCT VIEW"
                description="Upload the front side showing the product name and brand."
                data={front}
              />
              <UploadCard
                side="back"
                number="02"
                title="Back Package"
                subtitle="DETAILS VIEW"
                description="Upload the back side showing ingredients and nutrition facts."
                data={back}
              />
            </div>

            <div className="scan-footer">
              <span><ShieldCheck size={17} /> Your images are used for analysis.</span>
              <span className="upload-counter">{Number(!!front) + Number(!!back)} / 2 uploaded</span>
            </div>

            <div style={{display:"flex",justifyContent:"center",marginTop:"20px"}}>
              <button
                type="button"
                onClick={() => setDemoMode(true)}
                style={{
                  display:"inline-flex",alignItems:"center",gap:"9px",
                  padding:"13px 24px",borderRadius:"12px",
                  border:"1px solid rgba(16,185,129,.45)",
                  background:"linear-gradient(135deg,#10b981,#059669)",
                  color:"#022c22",fontWeight:800,fontSize:"14px",
                  cursor:"pointer",boxShadow:"0 8px 25px rgba(16,185,129,.18)"
                }}
              >
                <Sparkles size={18} /> Try Live Demo
              </button>
            </div>

            {(!front || !back) && (
              <div className="scan-hint">
                <Sparkles size={17} />
                Upload both images to unlock your food analysis.
              </div>
            )}
          </div>

          {(demoMode || (front && back)) && (
            <div className="analysis-area" id="results">
              <div className="analysis-heading">
                <div>
                  <span className="scanner-eyebrow">
                    {demoMode ? "INTERACTIVE PRODUCT DEMO" : "STEP 02 — AI ANALYSIS"}
                  </span>
                  <h2>Your Food Intelligence Report</h2>
                </div>
                {demoMode ? (
                  <button
                    type="button"
                    onClick={() => setDemoMode(false)}
                    style={{
                      padding:"10px 16px",borderRadius:"10px",
                      border:"1px solid rgba(148,163,184,.35)",
                      background:"transparent",color:"inherit",
                      cursor:"pointer",fontWeight:700
                    }}
                  >
                    Exit Demo ✕
                  </button>
                ) : (
                  <span className="analysis-ready"><span className="live-dot"></span> Images ready</span>
                )}
              </div>
              <OCRAnalyzer
                front={demoMode ? null : front.file}
                back={demoMode ? null : back.file}
                demoData={demoMode ? DEMO_SAMPLE : null}
              />
            </div>
          )}
        </section>

        <section className="how-section" style={{ display: currentPage === "/" ? "block" : "none" }}>
          <div className="section-heading">
            <span>SIMPLE PROCESS</span>
            <h2>How it <em>works.</em></h2>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <span>01</span><Camera size={29} />
              <h3>Upload Images</h3>
              <p>Upload the front and back of your food package.</p>
            </div>
            <div className="step-card">
              <span>02</span><Sparkles size={29} />
              <h3>AI Extraction</h3>
              <p>Let the AI process and extract available label information.</p>
            </div>
            <div className="step-card">
              <span>03</span><CheckCircle2 size={29} />
              <h3>Explore Results</h3>
              <p>View nutrition, ingredients and product information.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <button type="button" onClick={() => navigate("/")} className="brand">
          <span className="brand-icon"><Leaf size={22} /></span>
          <span>FoodLense <b>AI</b></span>
        </button>
        <p>Understand your food. Make informed choices.</p>
        <span>© 2026 FoodLense AI</span>
      </footer>
    </div>
  );
}




