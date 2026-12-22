# 🥗 LabelSense AI – Smart Food Label Analyzer

**Understand What You Eat. Make Smarter Food Choices.**

LabelSense AI is an AI-powered food label analyzer that helps users understand packaged food products by scanning or uploading food label images. It extracts important nutritional information and ingredients, analyzes food labels, and provides AI-powered insights to help users make more informed food choices.

## ✨ Features

- 📸 **Food Label Scanner:** Upload food label images for analysis.
- 🔍 **OCR-Based Extraction:** Extracts text and relevant information from food packaging.
- 🧪 **Ingredient Analysis:** Understand ingredients present in packaged foods.
- 📊 **Nutrition Insights:** View nutritional information in a structured format.
- 🤖 **AI Food Assistant:** Ask questions about ingredients, nutrition, and food labels.
- 💡 **Smart Food Insights:** Get easy-to-understand explanations of food label information.
- 📱 **Responsive UI:** User-friendly interface across desktop and mobile devices.

## 🛠️ Tech Stack

**Frontend**
- React.js
- Vite
- JavaScript
- CSS

**Backend**
- Node.js
- Express.js

**AI & Processing**
- Google Gemini API
- Tesseract.js (OCR)

**Deployment**
- Vercel – Frontend
- Render – Backend
- GitHub – Version Control

## ⚙️ How It Works

1. Upload an image of a packaged food label.
2. The application processes the image using OCR.
3. Extracted information is analyzed and organized into relevant fields.
4. AI helps interpret ingredients and nutritional information.
5. Users can interact with the AI assistant to ask food-related questions.

## 🚀 Live Demo

- **Frontend:** [Add Your Vercel Deployment URL]
- **Backend:** https://labelsense-ai-api.onrender.com

## 💻 Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/LabelSense-AI.git
cd LabelSense-AI
```

### 2. Install Backend Dependencies

```bash
npm install
```

### 3. Install Frontend Dependencies

```bash
cd client
npm install
```

### 4. Configure Environment Variables

Create `.env` files and configure the required environment variables.

**Backend `.env`:**

```env
PORT=10000
GEMINI_API_KEY=your_gemini_api_key
```

**Frontend `.env`:**

```env
VITE_API_URL=http://localhost:10000
```

Never commit API keys or secret environment variables to GitHub.

### 5. Run the Application

Start the backend:

```bash
npm run dev
```

Start the frontend in another terminal:

```bash
cd client
npm run dev
```

Open the local URL displayed by Vite in your browser.

## 📂 Project Structure

```text
LabelSense-AI/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── ...
│   └── package.json
│
├── server.js
├── package.json
├── .gitignore
└── README.md
```

## 🎯 Project Objective

The objective of LabelSense AI is to make food label information easier to understand through OCR technology and artificial intelligence. It aims to simplify the process of interpreting ingredients and nutritional information for everyday users.

## 🔮 Future Enhancements

- Barcode-based product identification.
- Advanced nutritional comparisons.
- Personalized food recommendations.
- Multi-language food label support.
- Improved ingredient and allergen detection.

## ⚠️ Disclaimer

LabelSense AI provides informational insights based on extracted food label data. It is not a substitute for professional medical or dietary advice. Always verify important nutritional and allergen information from the original packaging.

## 👩‍💻 Author

**Pragya Jain**

B.Tech Information Technology | Aspiring Software Developer

- GitHub: [@pragyasslwsb](https://github.com/pragyasslwsb)

---

⭐ If you find LabelSense AI interesting, consider giving this repository a star!

**Built with ❤️ using React, Node.js, and AI.**
